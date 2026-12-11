<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

if (current_user() !== null) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
$usernameInput = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $usernameInput = trim((string) ($_POST['username'] ?? ''));
    $password      = (string) ($_POST['password'] ?? '');

    if ($usernameInput === '' || $password === '') {
        $error = 'Please enter both username and password.';
    } else {
        try {
            $pdo = get_db();
            $stmt = $pdo->prepare('SELECT id, username, full_name, password, role FROM users WHERE username = ? LIMIT 1');
            $stmt->execute([$usernameInput]);
            $user = $stmt->fetch();

            if ($user && password_verify($password, $user['password'])) {
                session_regenerate_id(true);
                $_SESSION['user'] = [
                    'id'        => (int) $user['id'],
                    'username'  => $user['username'],
                    'full_name' => $user['full_name'],
                    'role'      => $user['role'],
                ];
                set_flash('success', 'Welcome back, ' . $user['full_name'] . '!');
                header('Location: dashboard.php');
                exit;
            }
            $error = 'Invalid username or password.';
        } catch (Throwable $e) {
            $error = 'Database connection failed. Ensure MySQL is running in XAMPP (' . $e->getMessage() . ').';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Login — Pharmacy Management System</title>
  <link rel="stylesheet" href="assets/css/style.css">
</head>
<body class="auth-body">
  <div class="auth-card">
    <div class="auth-brand">
      <div class="brand-icon">Rx</div>
      <div>
        <h1>PharmaCare DBMS</h1>
        <p>Pharmacy Management System</p>
      </div>
    </div>

    <?php if ($error !== ''): ?>
      <div class="alert alert-error"><?= e($error) ?></div>
    <?php endif; ?>

    <form method="post" action="login.php" novalidate>
      <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

      <div class="form-group">
        <label for="username">Username</label>
        <input type="text" id="username" name="username" value="<?= e($usernameInput) ?>" placeholder="Enter username" required autofocus>
      </div>

      <div class="form-group">
        <label for="password">Password</label>
        <input type="password" id="password" name="password" placeholder="Enter password" required>
      </div>

      <button type="submit" class="btn btn-primary btn-block">Sign In</button>
    </form>

    <div class="demo-box">
      <div><strong>Admin:</strong> <code>admin</code> / <code>admin123</code></div>
      <div><strong>Pharmacist:</strong> <code>pharmacist</code> / <code>pharma123</code></div>
    </div>
  </div>
</body>
</html>
