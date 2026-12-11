<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

$user = require_login();
$pdo  = get_db();

// Handle creating a new prescription with atomic inventory deduction
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'create') {
    verify_csrf();
    $patientName = trim((string) ($_POST['patient_name'] ?? ''));
    $doctorName  = trim((string) ($_POST['doctor_name'] ?? ''));
    $rxDate      = trim((string) ($_POST['prescription_date'] ?? date('Y-m-d')));
    $notes       = trim((string) ($_POST['notes'] ?? ''));
    $medIds      = $_POST['medicine_id'] ?? [];
    $quantities  = $_POST['qty'] ?? [];

    // Aggregate quantities per medicine ID to avoid duplicate key issues on junction table
    $requestedItems = [];
    if (is_array($medIds) && is_array($quantities)) {
        foreach ($medIds as $idx => $rawMedId) {
            $medId = (int) $rawMedId;
            $qty   = (int) ($quantities[$idx] ?? 0);
            if ($medId > 0 && $qty > 0) {
                $requestedItems[$medId] = ($requestedItems[$medId] ?? 0) + $qty;
            }
        }
    }

    if ($patientName === '' || $doctorName === '' || $rxDate === '' || empty($requestedItems)) {
        set_flash('error', 'Please enter patient name, doctor name, date, and at least one medicine with quantity.');
        header('Location: prescriptions.php?action=new');
        exit;
    }

    try {
        $pdo->beginTransaction();

        $totalAmount = 0.0;
        $lineItems   = [];

        $lockStmt = $pdo->prepare('SELECT id, name, price, quantity, expiry_date FROM medicines WHERE id = ? FOR UPDATE');
        $today    = date('Y-m-d');

        foreach ($requestedItems as $medId => $qty) {
            $lockStmt->execute([$medId]);
            $med = $lockStmt->fetch();
            if (!$med) {
                throw new RuntimeException('Selected medicine was not found.');
            }
            if ($med['expiry_date'] < $today) {
                throw new RuntimeException("Cannot dispense \"{$med['name']}\" because it expired on {$med['expiry_date']}.");
            }
            if ((int) $med['quantity'] < $qty) {
                throw new RuntimeException("Insufficient stock for \"{$med['name']}\" (available: {$med['quantity']}, requested: {$qty}).");
            }

            $unitPrice    = (float) $med['price'];
            $totalAmount += $unitPrice * $qty;
            $lineItems[]  = [
                'medicine_id' => $medId,
                'quantity'    => $qty,
                'unit_price'  => $unitPrice,
            ];
        }

        $insertRx = $pdo->prepare('
            INSERT INTO prescriptions (patient_name, doctor_name, prescription_date, user_id, notes, total_amount)
            VALUES (?, ?, ?, ?, ?, ?)
        ');
        $insertRx->execute([$patientName, $doctorName, $rxDate, $user['id'], $notes !== '' ? $notes : null, $totalAmount]);
        $rxId = (int) $pdo->lastInsertId();

        $insertItem = $pdo->prepare('
            INSERT INTO prescription_medicines (prescription_id, medicine_id, quantity, unit_price)
            VALUES (?, ?, ?, ?)
        ');
        $deductStock = $pdo->prepare('UPDATE medicines SET quantity = quantity - ? WHERE id = ?');

        foreach ($lineItems as $item) {
            $insertItem->execute([$rxId, $item['medicine_id'], $item['quantity'], $item['unit_price']]);
            $deductStock->execute([$item['quantity'], $item['medicine_id']]);
        }

        $pdo->commit();
        set_flash('success', "Prescription #{$rxId} created and stock updated.");
        header("Location: prescriptions.php?view={$rxId}");
        exit;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        set_flash('error', $e->getMessage());
        header('Location: prescriptions.php?action=new');
        exit;
    }
}

$pageTitle  = 'Prescriptions & Dispensing';
$activePage = 'prescriptions';
require_once __DIR__ . '/includes/header.php';

// View single prescription receipt
$viewRx = null;
$viewItems = [];
if (isset($_GET['view'])) {
    $viewId = (int) $_GET['view'];
    $stmt = $pdo->prepare('
        SELECT p.*, u.full_name AS pharmacist_name, u.username
        FROM prescriptions p
        JOIN users u ON u.id = p.user_id
        WHERE p.id = ?
    ');
    $stmt->execute([$viewId]);
    $viewRx = $stmt->fetch() ?: null;

    if ($viewRx) {
        $itemStmt = $pdo->prepare('
            SELECT pm.quantity, pm.unit_price, m.name, m.category, m.manufacturer
            FROM prescription_medicines pm
            JOIN medicines m ON m.id = pm.medicine_id
            WHERE pm.prescription_id = ?
            ORDER BY m.name ASC
        ');
        $itemStmt->execute([$viewId]);
        $viewItems = $itemStmt->fetchAll();
    }
}

$showForm = isset($_GET['action']) && $_GET['action'] === 'new';

// Active dispensable medicines (in stock and not expired)
$dispensableMeds = $pdo->query('
    SELECT id, name, category, price, quantity, expiry_date
    FROM medicines
    WHERE quantity > 0 AND expiry_date >= CURDATE()
    ORDER BY name ASC
')->fetchAll();

$prescriptions = $pdo->query('
    SELECT p.*, u.username AS created_by,
           (SELECT COALESCE(SUM(pm.quantity), 0) FROM prescription_medicines pm WHERE pm.prescription_id = p.id) AS total_items
    FROM prescriptions p
    JOIN users u ON u.id = p.user_id
    ORDER BY p.id DESC
')->fetchAll();
?>

<?php if ($viewRx): ?>
  <section class="card">
    <div class="card-header">
      <h2>Prescription #<?= (int) $viewRx['id'] ?> Summary</h2>
      <div class="actions-cell no-print">
        <button type="button" class="btn btn-secondary btn-sm" onclick="window.print()">Print Receipt</button>
        <a href="prescriptions.php" class="btn btn-secondary btn-sm">Close</a>
      </div>
    </div>
    <div class="card-body">
      <div class="form-grid" style="margin-bottom: 18px;">
        <div><strong>Patient:</strong> <?= e($viewRx['patient_name']) ?></div>
        <div><strong>Doctor:</strong> <?= e($viewRx['doctor_name']) ?></div>
        <div><strong>Date:</strong> <?= e($viewRx['prescription_date']) ?></div>
        <div><strong>Dispensed By:</strong> <?= e($viewRx['pharmacist_name']) ?> (<?= e($viewRx['username']) ?>)</div>
      </div>
      <?php if (!empty($viewRx['notes'])): ?>
        <p style="margin-bottom: 14px; color: var(--text-muted);"><strong>Notes:</strong> <?= e($viewRx['notes']) ?></p>
      <?php endif; ?>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Category</th>
              <th>Unit Price</th>
              <th>Qty</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($viewItems as $item): ?>
              <tr>
                <td><strong><?= e($item['name']) ?></strong> <small style="color: var(--text-light);">(<?= e($item['manufacturer']) ?>)</small></td>
                <td><?= e($item['category']) ?></td>
                <td class="num"><?= e(format_currency($item['unit_price'])) ?></td>
                <td class="num"><?= (int) $item['quantity'] ?></td>
                <td class="num"><strong><?= e(format_currency((float) $item['unit_price'] * (int) $item['quantity'])) ?></strong></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
          <tfoot>
            <tr>
              <th colspan="4" style="text-align: right;">Total Amount:</th>
              <th class="num"><?= e(format_currency($viewRx['total_amount'])) ?></th>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  </section>
<?php endif; ?>

<?php if ($showForm || !$viewRx): ?>
<section class="card no-print">
  <div class="card-header">
    <h2>Create New Prescription &amp; Dispense</h2>
  </div>
  <div class="card-body">
    <?php if (empty($dispensableMeds)): ?>
      <div class="alert alert-warning">No non-expired in-stock medicines are currently available to dispense.</div>
    <?php else: ?>
      <form method="post" action="prescriptions.php" id="rxForm">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="create">

        <div class="form-grid" style="margin-bottom: 16px;">
          <div class="form-group">
            <label for="patient_name">Patient Name</label>
            <input type="text" id="patient_name" name="patient_name" placeholder="e.g. Aarav Sharma" required>
          </div>
          <div class="form-group">
            <label for="doctor_name">Doctor Name</label>
            <input type="text" id="doctor_name" name="doctor_name" placeholder="e.g. Dr. Priya Menon" required>
          </div>
          <div class="form-group">
            <label for="prescription_date">Prescription Date</label>
            <input type="date" id="prescription_date" name="prescription_date" value="<?= e(date('Y-m-d')) ?>" required>
          </div>
          <div class="form-group">
            <label for="notes">Clinical Notes (Optional)</label>
            <input type="text" id="notes" name="notes" placeholder="Dosage or instructions">
          </div>
        </div>

        <h3 style="font-size: 13.5px; margin-bottom: 10px; color: var(--text-muted);">Medicines to Dispense</h3>
        <div id="rxLines" style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px;">
          <div class="rx-line form-grid" style="align-items: end;">
            <div class="form-group">
              <label>Medicine</label>
              <select name="medicine_id[]" class="med-select" required>
                <option value="">Select medicine...</option>
                <?php foreach ($dispensableMeds as $m): ?>
                  <option value="<?= (int) $m['id'] ?>" data-price="<?= e($m['price']) ?>" data-stock="<?= (int) $m['quantity'] ?>">
                    <?= e($m['name']) ?> — <?= e(format_currency($m['price'])) ?> (Stock: <?= (int) $m['quantity'] ?>)
                  </option>
                <?php endforeach; ?>
              </select>
            </div>
            <div class="form-group">
              <label>Quantity</label>
              <input type="number" name="qty[]" class="med-qty" min="1" value="1" required>
            </div>
            <div class="form-group">
              <button type="button" class="btn btn-secondary btn-sm remove-line" onclick="removeRxLine(this)">Remove</button>
            </div>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="addRxLine()">+ Add Another Medicine</button>
          <div style="display: flex; align-items: center; gap: 14px;">
            <strong>Estimated Total: <span id="rxTotal">₹0.00</span></strong>
            <button type="submit" class="btn btn-primary">Dispense &amp; Deduct Stock</button>
          </div>
        </div>
      </form>
    <?php endif; ?>
  </div>
</section>
<?php endif; ?>

<section class="card no-print">
  <div class="card-header">
    <h2>Prescription History (<?= count($prescriptions) ?>)</h2>
  </div>
  <?php if (empty($prescriptions)): ?>
    <div class="empty-state">No prescriptions have been recorded yet.</div>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Rx #</th>
            <th>Patient</th>
            <th>Doctor</th>
            <th>Date</th>
            <th>Units</th>
            <th>Total</th>
            <th>Pharmacist</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($prescriptions as $rx): ?>
            <tr>
              <td class="num">#<?= (int) $rx['id'] ?></td>
              <td><strong><?= e($rx['patient_name']) ?></strong></td>
              <td><?= e($rx['doctor_name']) ?></td>
              <td class="num"><?= e($rx['prescription_date']) ?></td>
              <td class="num"><?= (int) $rx['total_items'] ?></td>
              <td class="num"><strong><?= e(format_currency($rx['total_amount'])) ?></strong></td>
              <td><?= e($rx['created_by']) ?></td>
              <td><a href="prescriptions.php?view=<?= (int) $rx['id'] ?>" class="btn btn-secondary btn-sm">View / Print</a></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</section>

<script>
function updateRxTotal() {
  let total = 0;
  document.querySelectorAll('#rxLines .rx-line').forEach(function (row) {
    const sel = row.querySelector('.med-select');
    const qtyInput = row.querySelector('.med-qty');
    const opt = sel.options[sel.selectedIndex];
    const price = opt && opt.dataset.price ? parseFloat(opt.dataset.price) : 0;
    const stock = opt && opt.dataset.stock ? parseInt(opt.dataset.stock, 10) : 0;
    if (stock > 0) {
      qtyInput.max = stock;
    } else {
      qtyInput.removeAttribute('max');
    }
    const qty = parseInt(qtyInput.value || '0', 10);
    if (price > 0 && qty > 0) {
      total += price * qty;
    }
  });
  const totalEl = document.getElementById('rxTotal');
  if (totalEl) totalEl.textContent = '₹' + total.toFixed(2);
}

function addRxLine() {
  const container = document.getElementById('rxLines');
  const first = container.querySelector('.rx-line');
  const clone = first.cloneNode(true);
  clone.querySelector('.med-select').selectedIndex = 0;
  clone.querySelector('.med-qty').value = 1;
  container.appendChild(clone);
  updateRxTotal();
}

function removeRxLine(btn) {
  const container = document.getElementById('rxLines');
  if (container.querySelectorAll('.rx-line').length > 1) {
    btn.closest('.rx-line').remove();
    updateRxTotal();
  }
}

const rxLinesEl = document.getElementById('rxLines');
if (rxLinesEl) {
  rxLinesEl.addEventListener('change', updateRxTotal);
  rxLinesEl.addEventListener('input', updateRxTotal);
  updateRxTotal();
}
</script>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
