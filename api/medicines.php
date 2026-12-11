<?php
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

api_require_user();
$pdo    = get_db();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $rows = $pdo->query('SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level, created_at, updated_at FROM medicines ORDER BY id DESC')->fetchAll();
    json_response(['medicines' => $rows]);
}

if ($method === 'POST') {
    $body         = read_json_body();
    $name         = trim((string) ($body['name'] ?? ''));
    $category     = trim((string) ($body['category'] ?? ''));
    $manufacturer = trim((string) ($body['manufacturer'] ?? ''));
    $expiryDate   = trim((string) ($body['expiry_date'] ?? ''));
    $price        = (float) ($body['price'] ?? -1);
    $quantity     = (int) ($body['quantity'] ?? -1);
    $reorderLevel = (int) ($body['reorder_level'] ?? 15);

    if ($name === '' || $category === '' || $manufacturer === '' || $expiryDate === '' || $price < 0 || $quantity < 0 || $reorderLevel < 0) {
        json_error('Please provide valid medicine details and non-negative values.', 422);
    }

    $stmt = $pdo->prepare('INSERT INTO medicines (name, category, manufacturer, expiry_date, price, quantity, reorder_level) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $stmt->execute([$name, $category, $manufacturer, $expiryDate, $price, $quantity, $reorderLevel]);
    $id = (int) $pdo->lastInsertId();

    $row = $pdo->query("SELECT * FROM medicines WHERE id = {$id}")->fetch();
    json_response(['medicine' => $row], 201);
}

if ($method === 'PUT') {
    $body         = read_json_body();
    $id           = (int) ($body['id'] ?? 0);
    $name         = trim((string) ($body['name'] ?? ''));
    $category     = trim((string) ($body['category'] ?? ''));
    $manufacturer = trim((string) ($body['manufacturer'] ?? ''));
    $expiryDate   = trim((string) ($body['expiry_date'] ?? ''));
    $price        = (float) ($body['price'] ?? -1);
    $quantity     = (int) ($body['quantity'] ?? -1);
    $reorderLevel = (int) ($body['reorder_level'] ?? 15);

    if ($id <= 0 || $name === '' || $category === '' || $manufacturer === '' || $expiryDate === '' || $price < 0 || $quantity < 0 || $reorderLevel < 0) {
        json_error('Invalid medicine update payload.', 422);
    }

    $stmt = $pdo->prepare('UPDATE medicines SET name = ?, category = ?, manufacturer = ?, expiry_date = ?, price = ?, quantity = ?, reorder_level = ? WHERE id = ?');
    $stmt->execute([$name, $category, $manufacturer, $expiryDate, $price, $quantity, $reorderLevel, $id]);

    $rowStmt = $pdo->prepare('SELECT * FROM medicines WHERE id = ?');
    $rowStmt->execute([$id]);
    json_response(['medicine' => $rowStmt->fetch()]);
}

if ($method === 'DELETE') {
    api_require_admin();
    $id = (int) ($_GET['id'] ?? (read_json_body()['id'] ?? 0));
    if ($id <= 0) {
        json_error('Missing medicine ID.', 422);
    }
    try {
        $stmt = $pdo->prepare('DELETE FROM medicines WHERE id = ?');
        $stmt->execute([$id]);
        json_response(['ok' => true]);
    } catch (PDOException $e) {
        json_error('Cannot delete this medicine because it is referenced in existing prescriptions.', 409);
    }
}

json_error('Method not allowed.', 405);
