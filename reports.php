<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

$pageTitle  = 'Reports & Data Extraction';
$activePage = 'reports';
require_once __DIR__ . '/includes/header.php';

$fromDate = trim((string) ($_GET['from'] ?? date('Y-m-01')));
$toDate   = trim((string) ($_GET['to'] ?? date('Y-m-d')));

// 1. Category-wise inventory summary (SQL GROUP BY query)
$categoryReport = $pdo->query("
    SELECT category,
           COUNT(*) AS sku_count,
           COALESCE(SUM(quantity), 0) AS total_units,
           COALESCE(SUM(price * quantity), 0) AS valuation
    FROM medicines
    GROUP BY category
    ORDER BY valuation DESC
")->fetchAll();

// 2. Top dispensed medicines across prescriptions (SQL JOIN + GROUP BY)
$topDispensedStmt = $pdo->prepare("
    SELECT m.name, m.category,
           SUM(pm.quantity) AS units_dispensed,
           SUM(pm.quantity * pm.unit_price) AS revenue
    FROM prescription_medicines pm
    JOIN prescriptions p ON p.id = pm.prescription_id
    JOIN medicines m ON m.id = pm.medicine_id
    WHERE p.prescription_date BETWEEN ? AND ?
    GROUP BY m.id, m.name, m.category
    ORDER BY units_dispensed DESC
");
$topDispensedStmt->execute([$fromDate, $toDate]);
$topDispensed = $topDispensedStmt->fetchAll();

// 3. Low stock & expiry restock report
$restockReport = $pdo->query("
    SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level
    FROM medicines
    WHERE quantity <= reorder_level
       OR expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    ORDER BY quantity ASC, expiry_date ASC
")->fetchAll();
?>

<section class="card no-print">
  <div class="card-header">
    <h2>Export &amp; Query Controls</h2>
    <div class="actions-cell">
      <a href="export.php?type=medicines" class="btn btn-primary btn-sm">Export All Medicines (CSV)</a>
      <a href="export.php?type=alerts" class="btn btn-secondary btn-sm">Export Low Stock &amp; Expiry (CSV)</a>
      <a href="export.php?type=prescriptions&amp;from=<?= e($fromDate) ?>&amp;to=<?= e($toDate) ?>" class="btn btn-secondary btn-sm">Export Prescriptions (CSV)</a>
      <button type="button" class="btn btn-secondary btn-sm" onclick="window.print()">Print Report</button>
    </div>
  </div>
  <div class="card-body">
    <form method="get" action="reports.php" class="filter-bar">
      <label for="from">Sales From:</label>
      <input type="date" id="from" name="from" value="<?= e($fromDate) ?>">
      <label for="to">To:</label>
      <input type="date" id="to" name="to" value="<?= e($toDate) ?>">
      <button type="submit" class="btn btn-primary btn-sm">Run Report</button>
    </form>
  </div>
</section>

<div class="grid-2">
  <section class="card">
    <div class="card-header">
      <h2>Inventory Valuation by Category</h2>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Category</th>
            <th>Medicines</th>
            <th>Total Units</th>
            <th>Stock Value</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($categoryReport as $row): ?>
            <tr>
              <td><strong><?= e($row['category']) ?></strong></td>
              <td class="num"><?= (int) $row['sku_count'] ?></td>
              <td class="num"><?= (int) $row['total_units'] ?></td>
              <td class="num"><strong><?= e(format_currency($row['valuation'])) ?></strong></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </section>

  <section class="card">
    <div class="card-header">
      <h2>Dispensed Medicines (<?= e($fromDate) ?> to <?= e($toDate) ?>)</h2>
    </div>
    <?php if (empty($topDispensed)): ?>
      <div class="empty-state">No prescriptions dispensed in this date range.</div>
    <?php else: ?>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Category</th>
              <th>Units</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($topDispensed as $row): ?>
              <tr>
                <td><strong><?= e($row['name']) ?></strong></td>
                <td><?= e($row['category']) ?></td>
                <td class="num"><?= (int) $row['units_dispensed'] ?></td>
                <td class="num"><strong><?= e(format_currency($row['revenue'])) ?></strong></td>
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
    <h2>Restock &amp; Expiry Action Report (<?= count($restockReport) ?>)</h2>
  </div>
  <?php if (empty($restockReport)): ?>
    <div class="empty-state">Inventory is healthy with no pending alerts.</div>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Medicine</th>
            <th>Manufacturer</th>
            <th>Expiry Date</th>
            <th>Qty / Reorder</th>
            <th>Alert Flags</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($restockReport as $med): $st = medicine_status($med); ?>
            <tr>
              <td class="num">#<?= (int) $med['id'] ?></td>
              <td><strong><?= e($med['name']) ?></strong></td>
              <td><?= e($med['manufacturer']) ?></td>
              <td class="num"><?= e($med['expiry_date']) ?></td>
              <td class="num"><?= (int) $med['quantity'] ?> / <?= (int) $med['reorder_level'] ?></td>
              <td>
                <span class="badge <?= e($st['stock_class']) ?>"><?= e($st['stock_label']) ?></span>
                <?php if ($st['days_left'] <= 30): ?>
                  <span class="badge <?= e($st['expiry_class']) ?>"><?= e($st['expiry_label']) ?></span>
                <?php endif; ?>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</section>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
