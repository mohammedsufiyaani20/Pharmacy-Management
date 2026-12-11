<?php
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

$user   = api_require_user();
$pdo    = get_db();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $prescriptions = $pdo->query("
        SELECT p.id, p.patient_name, p.doctor_name, p.prescription_date, p.notes, p.total_amount, p.created_at,
               u.username AS created_by, u.full_name AS pharmacist_name
        FROM prescriptions p
        JOIN users u ON u.id = p.user_id
        ORDER BY p.id DESC
    ")->fetchAll();

    $itemsStmt = $pdo->query("
        SELECT pm.prescription_id, pm.medicine_id, pm.quantity, pm.unit_price, m.name, m.category, m.manufacturer
        FROM prescription_medicines pm
        JOIN medicines m ON m.id = pm.medicine_id
        ORDER BY m.name ASC
    ");
    $itemsByRx = [];
    foreach ($itemsStmt->fetchAll() as $item) {
        $itemsByRx[(int) $item['prescription_id']][] = [
            'medicine_id'  => (int) $item['medicine_id'],
            'name'         => $item['name'],
            'category'     => $item['category'],
            'manufacturer' => $item['manufacturer'],
            'quantity'     => (int) $item['quantity'],
            'unit_price'   => (float) $item['unit_price'],
        ];
    }

    foreach ($prescriptions as &$rx) {
        $rxId = (int) $rx['id'];
        $rx['id']           = $rxId;
        $rx['total_amount'] = (float) $rx['total_amount'];
        $rx['items']        = $itemsByRx[$rxId] ?? [];
    }
    unset($rx);

    json_response(['prescriptions' => $prescriptions]);
}

if ($method === 'POST') {
    $body        = read_json_body();
    $patientName = trim((string) ($body['patient_name'] ?? ''));
    $doctorName  = trim((string) ($body['doctor_name'] ?? ''));
    $rxDate      = trim((string) ($body['prescription_date'] ?? date('Y-m-d')));
    $notes       = trim((string) ($body['notes'] ?? ''));
    $items       = $body['items'] ?? [];

    $requested = [];
    if (is_array($items)) {
        foreach ($items as $item) {
            $medId = (int) ($item['medicine_id'] ?? 0);
            $qty   = (int) ($item['quantity'] ?? 0);
            if ($medId > 0 && $qty > 0) {
                $requested[$medId] = ($requested[$medId] ?? 0) + $qty;
            }
        }
    }

    if ($patientName === '' || $doctorName === '' || $rxDate === '' || empty($requested)) {
        json_error('Patient, doctor, date, and at least one medicine are required.', 422);
    }

    try {
        $pdo->beginTransaction();

        $totalAmount = 0.0;
        $lineItems   = [];
        $today       = date('Y-m-d');
        $lockStmt    = $pdo->prepare('SELECT id, name, price, quantity, expiry_date FROM medicines WHERE id = ? FOR UPDATE');

        foreach ($requested as $medId => $qty) {
            $lockStmt->execute([$medId]);
            $med = $lockStmt->fetch();
            if (!$med) {
                throw new RuntimeException('Selected medicine not found.');
            }
            if ($med['expiry_date'] < $today) {
                throw new RuntimeException("Cannot dispense \"{$med['name']}\" because it expired on {$med['expiry_date']}.");
            }
            if ((int) $med['quantity'] < $qty) {
                throw new RuntimeException("Insufficient stock for \"{$med['name']}\" (available: {$med['quantity']}).");
            }

            $unitPrice    = (float) $med['price'];
            $totalAmount += $unitPrice * $qty;
            $lineItems[]  = [
                'medicine_id' => $medId,
                'quantity'    => $qty,
                'unit_price'  => $unitPrice,
            ];
        }

        $insertRx = $pdo->prepare('INSERT INTO prescriptions (patient_name, doctor_name, prescription_date, user_id, notes, total_amount) VALUES (?, ?, ?, ?, ?, ?)');
        $insertRx->execute([$patientName, $doctorName, $rxDate, $user['id'], $notes !== '' ? $notes : null, $totalAmount]);
        $rxId = (int) $pdo->lastInsertId();

        $insertItem = $pdo->prepare('INSERT INTO prescription_medicines (prescription_id, medicine_id, quantity, unit_price) VALUES (?, ?, ?, ?)');
        $deduct     = $pdo->prepare('UPDATE medicines SET quantity = quantity - ? WHERE id = ?');

        foreach ($lineItems as $item) {
            $insertItem->execute([$rxId, $item['medicine_id'], $item['quantity'], $item['unit_price']]);
            $deduct->execute([$item['quantity'], $item['medicine_id']]);
        }

        $pdo->commit();
        json_response(['id' => $rxId, 'total_amount' => $totalAmount], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        json_error($e->getMessage(), 422);
    }
}

json_error('Method not allowed.', 405);
