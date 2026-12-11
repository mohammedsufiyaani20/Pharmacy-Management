<?php
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

$currentUser = api_require_admin();
$pdo         = get_db();
$method      = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $rows = $pdo->query("
        SELECT u.id, u.username, u.full_name, u.role, u.created_at,
               (SELECT COUNT(*) FROM prescriptions p WHERE p.user_id = u.id) AS rx_count
        FROM users u
        ORDER BY u.id ASC
    ")->fetchAll();
    json_response(['users' => $rows]);
}

if ($method === 'POST') {
    $body     = read_json_body();
    $username = trim((string) ($body['username'] ?? ''));
    $fullName = trim((string) ($body['full_name'] ?? ''));
    $role     = (string) ($body['role'] ?? 'pharmacist');
    $password = (string) ($body['password'] ?? '');

    if ($username === '' || $fullName === '' || strlen($password) < 6 || !in_array($role, ['admin', 'pharmacist'], true)) {
        json_error('Username, full name, valid role, and password (min 6 chars) are required.', 422);
    }

    try {
        $stmt = $pdo->prepare('INSERT INTO users (username, full_name, password, role) VALUES (?, ?, ?, ?)');
        $stmt->execute([$username, $fullName, password_hash($password, PASSWORD_DEFAULT), $role]);
        json_response(['id' => (int) $pdo->lastInsertId()], 201);
    } catch (PDOException $e) {
        json_error("Username \"{$username}\" already exists.", 409);
    }
}

if ($method === 'PUT') {
    $body   = read_json_body();
    $id     = (int) ($body['id'] ?? 0);
    $action = (string) ($body['action'] ?? '');

    if ($id <= 0) {
        json_error('Invalid user ID.', 422);
    }

    if ($action === 'role') {
        $role = (string) ($body['role'] ?? 'pharmacist');
        if ($id === $currentUser['id']) {
            json_error('You cannot change your own active role.', 422);
        }
        if (!in_array($role, ['admin', 'pharmacist'], true)) {
            json_error('Invalid role.', 422);
        }
        $stmt = $pdo->prepare('UPDATE users SET role = ? WHERE id = ?');
        $stmt->execute([$role, $id]);
        json_response(['ok' => true]);
    }

    if ($action === 'reset_password') {
        $newPass = (string) ($body['new_password'] ?? '');
        if (strlen($newPass) < 6) {
            json_error('Password must be at least 6 characters.', 422);
        }
        $stmt = $pdo->prepare('UPDATE users SET password = ? WHERE id = ?');
        $stmt->execute([password_hash($newPass, PASSWORD_DEFAULT), $id]);
        json_response(['ok' => true]);
    }

    json_error('Unsupported user update action.', 422);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? (read_json_body()['id'] ?? 0));
    if ($id <= 0) {
        json_error('Invalid user ID.', 422);
    }
    if ($id === $currentUser['id']) {
        json_error('You cannot delete your own account while signed in.', 422);
    }
    try {
        $stmt = $pdo->prepare('DELETE FROM users WHERE id = ?');
        $stmt->execute([$id]);
        json_response(['ok' => true]);
    } catch (PDOException $e) {
        json_error('Cannot delete this user because they have linked prescriptions.', 409);
    }
}

json_error('Method not allowed.', 405);
