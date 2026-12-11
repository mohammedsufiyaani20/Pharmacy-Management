<?php
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

api_require_user();
$pdo = get_db();

$from = trim((string) ($_GET['from'] ?? date('Y-m-01')));
$to   = trim((string) ($_GET['to'] ?? date('Y-m-d')));

$categoryReport = $pdo->query("
    SELECT category,
           COUNT(*) AS sku_count,
           COALESCE(SUM(quantity), 0) AS total_units,
           COALESCE(SUM(price * quantity), 0) AS valuation
    FROM medicines
    GROUP BY category
    ORDER BY valuation DESC
")->fetchAll();

$topStmt = $pdo->prepare("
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
$topStmt->execute([$from, $to]);
$topDispensed = $topStmt->fetchAll();

$alerts = $pdo->query("
    SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level
    FROM medicines
    WHERE quantity <= reorder_level
       OR expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    ORDER BY quantity ASC, expiry_date ASC
")->fetchAll();

json_response([
    'from'            => $from,
    'to'              => $to,
    'category_report' => $categoryReport,
    'top_dispensed'   => $topDispensed,
    'alerts'          => $alerts,
]);
