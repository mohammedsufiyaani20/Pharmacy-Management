<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

require_login();
$pdo = get_db();

$type = (string) ($_GET['type'] ?? 'medicines');
$date = date('Y-m-d');

header('Content-Type: text/csv; charset=utf-8');
header("Content-Disposition: attachment; filename=\"{$type}_{$date}.csv\"");

$out = fopen('php://output', 'w');
if ($out === false) {
    exit('Unable to open export stream.');
}

// UTF-8 BOM so Excel opens currency & characters cleanly
fwrite($out, "\xEF\xBB\xBF");

if ($type === 'alerts') {
    fputcsv($out, ['ID', 'Name', 'Category', 'Manufacturer', 'Expiry Date', 'Price', 'Quantity', 'Reorder Level']);
    $rows = $pdo->query("
        SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level
        FROM medicines
        WHERE quantity <= reorder_level
           OR expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
        ORDER BY quantity ASC, expiry_date ASC
    ");
    foreach ($rows as $row) {
        fputcsv($out, $row);
    }
} elseif ($type === 'prescriptions') {
    $from = trim((string) ($_GET['from'] ?? '1970-01-01'));
    $to   = trim((string) ($_GET['to'] ?? '2099-12-31'));

    fputcsv($out, ['Rx ID', 'Patient Name', 'Doctor Name', 'Date', 'Handled By', 'Total Amount', 'Notes']);
    $stmt = $pdo->prepare("
        SELECT p.id, p.patient_name, p.doctor_name, p.prescription_date, u.username, p.total_amount, COALESCE(p.notes, '')
        FROM prescriptions p
        JOIN users u ON u.id = p.user_id
        WHERE p.prescription_date BETWEEN ? AND ?
        ORDER BY p.id DESC
    ");
    $stmt->execute([$from, $to]);
    while ($row = $stmt->fetch(PDO::FETCH_NUM)) {
        fputcsv($out, $row);
    }
} else {
    fputcsv($out, ['ID', 'Name', 'Category', 'Manufacturer', 'Expiry Date', 'Price', 'Quantity', 'Reorder Level']);
    $rows = $pdo->query('SELECT id, name, category, manufacturer, expiry_date, price, quantity, reorder_level FROM medicines ORDER BY id ASC');
    foreach ($rows as $row) {
        fputcsv($out, $row);
    }
}

fclose($out);
exit;
