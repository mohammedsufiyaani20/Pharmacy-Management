<?php
declare(strict_types=1);

/**
 * Shared application header + sidebar layout.
 * Expects $pageTitle (string) and $activePage (string) before include.
 */

$user = require_login();
$pdo  = get_db();

// Live alert badge count for sidebar (low stock + expiring within 30 days or expired)
$alertCount = (int) $pdo->query("
    SELECT COUNT(*) FROM medicines
    WHERE quantity <= reorder_level
       OR expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
")->fetchColumn();

$flash = get_flash();
$pageTitle  = $pageTitle ?? 'Pharmacy Management System';
$activePage = $activePage ?? 'dashboard';
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($pageTitle) ?> — Pharmacy Management System</title>
  <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<div class="app-shell">
  <aside class="sidebar">
    <div class="sidebar-header">
      <div class="brand-icon">Rx</div>
      <div>
        <div class="brand-title">PharmaCare DBMS</div>
        <div class="brand-sub">Management System</div>
      </div>
    </div>

    <nav class="sidebar-nav">
      <a class="nav-link <?= $activePage === 'dashboard' ? 'active' : '' ?>" href="dashboard.php">
        <span>Dashboard</span>
        <?php if ($alertCount > 0): ?>
          <span class="nav-pill" title="Active stock or expiry alerts"><?= $alertCount ?></span>
        <?php endif; ?>
      </a>
      <a class="nav-link <?= $activePage === 'medicines' ? 'active' : '' ?>" href="medicines.php">
        <span>Medicines Inventory</span>
      </a>
      <a class="nav-link <?= $activePage === 'prescriptions' ? 'active' : '' ?>" href="prescriptions.php">
        <span>Prescriptions</span>
      </a>
      <a class="nav-link <?= $activePage === 'reports' ? 'active' : '' ?>" href="reports.php">
        <span>Reports &amp; Export</span>
      </a>
      <?php if (is_admin()): ?>
        <a class="nav-link <?= $activePage === 'users' ? 'active' : '' ?>" href="users.php">
          <span>User Management</span>
        </a>
      <?php endif; ?>
    </nav>

    <div class="sidebar-footer">
      <div class="user-chip">
        <div class="name"><?= e($user['full_name']) ?></div>
        <div class="role"><?= e($user['role']) ?></div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm btn-block" onclick="openLogoutModal()">
        Logout
      </button>
    </div>
  </aside>

  <div class="main-area">
    <header class="topbar">
      <h1><?= e($pageTitle) ?></h1>
      <div class="topbar-actions">
        <a href="prescriptions.php?action=new" class="btn btn-primary btn-sm">+ New Prescription</a>
        <a href="export.php?type=medicines" class="btn btn-secondary btn-sm">Download CSV</a>
      </div>
    </header>

    <main class="content">
      <?php if ($flash !== null): ?>
        <div class="alert alert-<?= e($flash['type'] === 'success' ? 'success' : ($flash['type'] === 'warning' ? 'warning' : 'error')) ?>">
          <?= e($flash['message']) ?>
        </div>
      <?php endif; ?>
