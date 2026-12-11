<?php
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

api_require_user();
$pdo = get_db();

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

$lowStock = $pdo->query("
    SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level
    FROM medicines
    WHERE quantity <= reorder_level
    ORDER BY quantity ASC, name ASC
")->fetchAll();

$expiring = $pdo->query("
    SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level
    FROM medicines
    WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    ORDER BY expiry_date ASC
")->fetchAll();

$categories = $pdo->query("
    SELECT category, COUNT(*) AS sku_count, COALESCE(SUM(quantity), 0) AS total_units, COALESCE(SUM(price * quantity), 0) AS valuation
    FROM medicines
    GROUP BY category
    ORDER BY valuation DESC
")->fetchAll();

$recentPrescriptions = $pdo->query("
    SELECT p.id, p.patient_name, p.doctor_name, p.prescription_date, p.total_amount, u.username AS created_by
    FROM prescriptions p
    JOIN users u ON u.id = p.user_id
    ORDER BY p.id DESC
    LIMIT 6
")->fetchAll();

json_response([
    'stats' => [
        'total_medicines'     => (int) $stats['total_medicines'],
        'total_units'         => (int) $stats['total_units'],
        'inventory_value'     => (float) $stats['inventory_value'],
        'low_stock_count'     => (int) $stats['low_stock_count'],
        'expiry_alert_count'  => (int) $stats['expiry_alert_count'],
        'total_prescriptions' => (int) $rxStats['total_prescriptions'],
        'total_revenue'       => (float) $rxStats['total_revenue'],
    ],
    'low_stock'            => $lowStock,
    'expiring'             => $expiring,
    'categories'           => $categories,
    'recent_prescriptions' => $recentPrescriptions,
]);
