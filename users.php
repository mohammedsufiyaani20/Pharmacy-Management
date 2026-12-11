<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

$currentUser = require_role(['admin']);
$pdo         = get_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = (string) ($_POST['action'] ?? '');

    if ($action === 'create') {
        $username = trim((string) ($_POST['username'] ?? ''));
        $fullName = trim((string) ($_POST['full_name'] ?? ''));
        $role     = (string) ($_POST['role'] ?? 'pharmacist');
        $password = (string) ($_POST['password'] ?? '');

        if ($username === '' || $fullName === '' || strlen($password) < 6 || !in_array($role, ['admin', 'pharmacist'], true)) {
            set_flash('error', 'Provide a username, full name, valid role, and password (min 6 characters).');
        } else {
            try {
                $stmt = $pdo->prepare('INSERT INTO users (username, full_name, password, role) VALUES (?, ?, ?, ?)');
                $stmt->execute([$username, $fullName, password_hash($password, PASSWORD_DEFAULT), $role]);
                set_flash('success', "User \"{$username}\" created with role {$role}.");
            } catch (PDOException $e) {
                set_flash('error', "Username \"{$username}\" already exists.");
            }
        }
        header('Location: users.php');
        exit;
    }

    if ($action === 'role') {
        $id   = (int) ($_POST['id'] ?? 0);
        $role = (string) ($_POST['role'] ?? 'pharmacist');

        if ($id === $currentUser['id']) {
            set_flash('error', 'You cannot change your own active role.');
        } elseif (!in_array($role, ['admin', 'pharmacist'], true)) {
            set_flash('error', 'Invalid role selected.');
        } else {
            $stmt = $pdo->prepare('UPDATE users SET role = ? WHERE id = ?');
            $stmt->execute([$role, $id]);
            set_flash('success', 'User role updated.');
        }
        header('Location: users.php');
        exit;
    }

    if ($action === 'reset_password') {
        $id          = (int) ($_POST['id'] ?? 0);
        $newPassword = (string) ($_POST['new_password'] ?? '');

        if (strlen($newPassword) < 6) {
            set_flash('error', 'New password must be at least 6 characters.');
        } else {
            $stmt = $pdo->prepare('UPDATE users SET password = ? WHERE id = ?');
            $stmt->execute([password_hash($newPassword, PASSWORD_DEFAULT), $id]);
            set_flash('success', 'Password reset successfully.');
        }
        header('Location: users.php');
        exit;
    }

    if ($action === 'delete') {
        $id = (int) ($_POST['id'] ?? 0);
        if ($id === $currentUser['id']) {
            set_flash('error', 'You cannot delete your own account while signed in.');
        } else {
            try {
                $stmt = $pdo->prepare('DELETE FROM users WHERE id = ?');
                $stmt->execute([$id]);
                set_flash('success', 'User removed successfully.');
            } catch (PDOException $e) {
                set_flash('error', 'Cannot delete this user because they have linked prescriptions.');
            }
        }
        header('Location: users.php');
        exit;
    }
}

$pageTitle  = 'User Management (RBAC)';
$activePage = 'users';
require_once __DIR__ . '/includes/header.php';

$users = $pdo->query('
    SELECT u.id, u.username, u.full_name, u.role, u.created_at,
           (SELECT COUNT(*) FROM prescriptions p WHERE p.user_id = u.id) AS rx_count
    FROM users u
    ORDER BY u.id ASC
')->fetchAll();
?>

<section class="card">
  <div class="card-header">
    <h2>Add User Account</h2>
  </div>
  <div class="card-body">
    <form method="post" action="users.php">
      <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
      <input type="hidden" name="action" value="create">
      <div class="form-grid">
        <div class="form-group">
          <label for="username">Username</label>
          <input type="text" id="username" name="username" placeholder="e.g. john_pharma" required>
        </div>
        <div class="form-group">
          <label for="full_name">Full Name</label>
          <input type="text" id="full_name" name="full_name" placeholder="e.g. John Doe" required>
        </div>
        <div class="form-group">
          <label for="role">Role</label>
          <select id="role" name="role">
            <option value="pharmacist">Pharmacist</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div class="form-group">
          <label for="password">Password (min 6 chars)</label>
          <input type="password" id="password" name="password" minlength="6" placeholder="••••••" required>
        </div>
      </div>
      <div style="margin-top: 14px;">
        <button type="submit" class="btn btn-primary">+ Create User</button>
      </div>
    </form>
  </div>
</section>

<section class="card">
  <div class="card-header">
    <h2>Registered Users (<?= count($users) ?>)</h2>
  </div>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Username</th>
          <th>Full Name</th>
          <th>Role</th>
          <th>Prescriptions</th>
          <th>Created</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($users as $u): ?>
          <tr>
            <td class="num">#<?= (int) $u['id'] ?></td>
            <td><strong><?= e($u['username']) ?></strong></td>
            <td><?= e($u['full_name']) ?></td>
            <td>
              <span class="badge <?= $u['role'] === 'admin' ? 'badge-success' : 'badge-neutral' ?>">
                <?= e(ucfirst($u['role'])) ?>
              </span>
            </td>
            <td class="num"><?= (int) $u['rx_count'] ?></td>
            <td class="num"><?= e(substr((string) $u['created_at'], 0, 10)) ?></td>
            <td>
              <div class="actions-cell">
                <?php if ((int) $u['id'] !== $currentUser['id']): ?>
                  <form method="post" action="users.php" style="display:inline-flex; gap:4px;">
                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                    <input type="hidden" name="action" value="role">
                    <input type="hidden" name="id" value="<?= (int) $u['id'] ?>">
                    <input type="hidden" name="role" value="<?= $u['role'] === 'admin' ? 'pharmacist' : 'admin' ?>">
                    <button type="submit" class="btn btn-secondary btn-sm">
                      Make <?= $u['role'] === 'admin' ? 'Pharmacist' : 'Admin' ?>
                    </button>
                  </form>
                <?php endif; ?>

                <form method="post" action="users.php" style="display:inline-flex; gap:4px;">
                  <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                  <input type="hidden" name="action" value="reset_password">
                  <input type="hidden" name="id" value="<?= (int) $u['id'] ?>">
                  <input type="password" name="new_password" minlength="6" placeholder="New pass" style="width:110px; padding:4px 8px; font-size:12px;" required>
                  <button type="submit" class="btn btn-secondary btn-sm">Reset</button>
                </form>

                <?php if ((int) $u['id'] !== $currentUser['id']): ?>
                  <form method="post" action="users.php" onsubmit="return confirm('Delete user <?= e($u['username']) ?>?');">
                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                    <input type="hidden" name="action" value="delete">
                    <input type="hidden" name="id" value="<?= (int) $u['id'] ?>">
                    <button type="submit" class="btn btn-danger btn-sm">Delete</button>
                  </form>
                <?php endif; ?>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</section>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
