<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

$pageTitle  = 'Dashboard';
$activePage = 'dashboard';
require_once __DIR__ . '/includes/header.php';

// Aggregate KPI metrics
$stats = $pdo->query("
    SELECT
      COUNT(*) AS total_medicines,
      COALESCE(SUM(quantity), 0) AS total_units,
      COALESCE(SUM(price * quantity), 0) AS inventory_value,
      SUM(CASE WHEN quantity <= reorder_level THEN 1 ELSE 0 END) AS low_stock_count,
      SUM(CASE WHEN expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS expiry_alert_count
    FROM medicines
")->fetch();

$rxStats = $pdo->query("
    SELECT
      COUNT(*) AS total_prescriptions,
      COALESCE(SUM(total_amount), 0) AS total_revenue
    FROM prescriptions
")->fetch();

// Low stock alerts (Future Work #1)
$lowStockMeds = $pdo->query("
    SELECT id, name, category, quantity, reorder_level, expiry_date
    FROM medicines
    WHERE quantity <= reorder_level
    ORDER BY quantity ASC, name ASC
    LIMIT 8
")->fetchAll();

// Expiring / expired alerts (Future Work #2)
$expiringMeds = $pdo->query("
    SELECT id, name, manufacturer, expiry_date, quantity, reorder_level
    FROM medicines
    WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    ORDER BY expiry_date ASC
    LIMIT 8
")->fetchAll();

// Recent prescriptions
$recentRx = $pdo->query("
    SELECT p.id, p.patient_name, p.doctor_name, p.prescription_date, p.total_amount, u.username AS created_by
    FROM prescriptions p
    JOIN users u ON u.id = p.user_id
    ORDER BY p.id DESC
    LIMIT 6
")->fetchAll();
?>

<div class="kpi-grid">
  <div class="kpi-card">
    <div class="kpi-label">Total Medicines</div>
    <div class="kpi-value"><?= (int) $stats['total_medicines'] ?></div>
    <div class="kpi-sub"><?= (int) $stats['total_units'] ?> units in stock</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">Inventory Value</div>
    <div class="kpi-value"><?= e(format_currency($stats['inventory_value'])) ?></div>
    <div class="kpi-sub">Active catalog valuation</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">Low Stock Alerts</div>
    <div class="kpi-value" style="color: <?= (int) $stats['low_stock_count'] > 0 ? 'var(--warning)' : 'var(--success)' ?>">
      <?= (int) $stats['low_stock_count'] ?>
    </div>
    <div class="kpi-sub">At or below reorder level</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">Expiry Alerts</div>
    <div class="kpi-value" style="color: <?= (int) $stats['expiry_alert_count'] > 0 ? 'var(--danger)' : 'var(--success)' ?>">
      <?= (int) $stats['expiry_alert_count'] ?>
    </div>
    <div class="kpi-sub">Expired or within 30 days</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">Prescriptions</div>
    <div class="kpi-value"><?= (int) $rxStats['total_prescriptions'] ?></div>
    <div class="kpi-sub">Total dispensed: <?= e(format_currency($rxStats['total_revenue'])) ?></div>
  </div>
</div>

<div class="grid-2">
  <section class="card">
    <div class="card-header">
      <h2>Low Stock Alerts</h2>
      <a href="medicines.php?filter=low_stock" class="btn btn-secondary btn-sm">View All</a>
    </div>
    <?php if (empty($lowStockMeds)): ?>
      <div class="empty-state">All medicines are sufficiently stocked.</div>
    <?php else: ?>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Stock</th>
              <th>Reorder At</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($lowStockMeds as $med): $st = medicine_status($med); ?>
              <tr>
                <td>
                  <strong><?= e($med['name']) ?></strong><br>
                  <small style="color: var(--text-light);"><?= e($med['category']) ?></small>
                </td>
                <td class="num"><?= (int) $med['quantity'] ?></td>
                <td class="num"><?= (int) $med['reorder_level'] ?></td>
                <td><span class="badge <?= e($st['stock_class']) ?>"><?= e($st['stock_label']) ?></span></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    <?php endif; ?>
  </section>

  <section class="card">
    <div class="card-header">
      <h2>Expiry Notifications (Next 30 Days)</h2>
      <a href="medicines.php?filter=expiring" class="btn btn-secondary btn-sm">View All</a>
    </div>
    <?php if (empty($expiringMeds)): ?>
      <div class="empty-state">No medicines are expired or expiring within 30 days.</div>
    <?php else: ?>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Expiry Date</th>
              <th>Qty</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($expiringMeds as $med): $st = medicine_status($med); ?>
              <tr>
                <td>
                  <strong><?= e($med['name']) ?></strong><br>
                  <small style="color: var(--text-light);"><?= e($med['manufacturer']) ?></small>
                </td>
                <td class="num"><?= e($med['expiry_date']) ?></td>
                <td class="num"><?= (int) $med['quantity'] ?></td>
                <td><span class="badge <?= e($st['expiry_class']) ?>"><?= e($st['expiry_label']) ?></span></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    <?php endif; ?>
  </section>
</div>

<section class="card">
  <div class="card-header">
    <h2>Recent Prescriptions</h2>
    <div class="actions-cell">
      <a href="prescriptions.php?action=new" class="btn btn-primary btn-sm">+ Dispense Prescription</a>
      <a href="prescriptions.php" class="btn btn-secondary btn-sm">All Prescriptions</a>
    </div>
  </div>
  <?php if (empty($recentRx)): ?>
    <div class="empty-state">No prescriptions recorded yet.</div>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Rx #</th>
            <th>Patient</th>
            <th>Doctor</th>
            <th>Date</th>
            <th>Handled By</th>
            <th>Total</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($recentRx as $rx): ?>
            <tr>
              <td class="num">#<?= (int) $rx['id'] ?></td>
              <td><?= e($rx['patient_name']) ?></td>
              <td><?= e($rx['doctor_name']) ?></td>
              <td class="num"><?= e($rx['prescription_date']) ?></td>
              <td><?= e($rx['created_by']) ?></td>
              <td class="num"><strong><?= e(format_currency($rx['total_amount'])) ?></strong></td>
              <td><a href="prescriptions.php?view=<?= (int) $rx['id'] ?>" class="btn btn-secondary btn-sm">View</a></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</section>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
