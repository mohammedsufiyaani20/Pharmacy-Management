<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';

$user = require_login();
$pdo  = get_db();

// Handle POST actions (Add, Update, Delete) before output
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = (string) ($_POST['action'] ?? '');

    if ($action === 'add' || $action === 'update') {
        $id           = (int) ($_POST['id'] ?? 0);
        $name         = trim((string) ($_POST['name'] ?? ''));
        $category     = trim((string) ($_POST['category'] ?? ''));
        $manufacturer = trim((string) ($_POST['manufacturer'] ?? ''));
        $expiryDate   = trim((string) ($_POST['expiry_date'] ?? ''));
        $price        = (float) ($_POST['price'] ?? -1);
        $quantity     = (int) ($_POST['quantity'] ?? -1);
        $reorderLevel = (int) ($_POST['reorder_level'] ?? 15);

        if ($name === '' || $category === '' || $manufacturer === '' || $expiryDate === '' || $price < 0 || $quantity < 0 || $reorderLevel < 0) {
            set_flash('error', 'Please fill in all medicine fields with valid non-negative values.');
        } else {
            if ($action === 'add') {
                $stmt = $pdo->prepare('
                    INSERT INTO medicines (name, category, manufacturer, expiry_date, price, quantity, reorder_level)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                ');
                $stmt->execute([$name, $category, $manufacturer, $expiryDate, $price, $quantity, $reorderLevel]);
                set_flash('success', "Medicine \"{$name}\" added to inventory.");
            } else {
                $stmt = $pdo->prepare('
                    UPDATE medicines
                    SET name = ?, category = ?, manufacturer = ?, expiry_date = ?, price = ?, quantity = ?, reorder_level = ?
                    WHERE id = ?
                ');
                $stmt->execute([$name, $category, $manufacturer, $expiryDate, $price, $quantity, $reorderLevel, $id]);
                set_flash('success', "Medicine \"{$name}\" updated successfully.");
            }
        }
        header('Location: medicines.php');
        exit;
    }

    if ($action === 'delete') {
        if (!is_admin()) {
            set_flash('error', 'Only administrators can delete medicine records.');
            header('Location: medicines.php');
            exit;
        }
        $id = (int) ($_POST['id'] ?? 0);
        try {
            $stmt = $pdo->prepare('DELETE FROM medicines WHERE id = ?');
            $stmt->execute([$id]);
            set_flash('success', 'Medicine deleted successfully.');
        } catch (PDOException $e) {
            set_flash('error', 'Cannot delete this medicine because it is referenced in existing prescriptions.');
        }
        header('Location: medicines.php');
        exit;
    }
}

$pageTitle  = 'Medicines Inventory';
$activePage = 'medicines';
require_once __DIR__ . '/includes/header.php';

// Editing record lookup
$editMed = null;
if (isset($_GET['edit'])) {
    $editId = (int) $_GET['edit'];
    $stmt = $pdo->prepare('SELECT * FROM medicines WHERE id = ?');
    $stmt->execute([$editId]);
    $editMed = $stmt->fetch() ?: null;
}

// Search & Filters
$search   = trim((string) ($_GET['q'] ?? ''));
$category = trim((string) ($_GET['category'] ?? ''));
$filter   = trim((string) ($_GET['filter'] ?? 'all'));

$where  = [];
$params = [];

if ($search !== '') {
    $where[]  = '(name LIKE ? OR manufacturer LIKE ? OR category LIKE ?)';
    $like     = '%' . $search . '%';
    $params[] = $like;
    $params[] = $like;
    $params[] = $like;
}

if ($category !== '') {
    $where[]  = 'category = ?';
    $params[] = $category;
}

if ($filter === 'low_stock') {
    $where[] = 'quantity <= reorder_level';
} elseif ($filter === 'expiring') {
    $where[] = 'expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)';
} elseif ($filter === 'expired') {
    $where[] = 'expiry_date < CURDATE()';
}

$sql = 'SELECT * FROM medicines';
if (!empty($where)) {
    $sql .= ' WHERE ' . implode(' AND ', $where);
}
$sql .= ' ORDER BY id DESC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$medicines = $stmt->fetchAll();

$categories = $pdo->query('SELECT DISTINCT category FROM medicines ORDER BY category ASC')->fetchAll(PDO::FETCH_COLUMN);
?>

<section class="card">
  <div class="card-header">
    <h2><?= $editMed ? 'Edit Medicine #' . (int) $editMed['id'] : 'Add New Medicine' ?></h2>
    <?php if ($editMed): ?>
      <a href="medicines.php" class="btn btn-secondary btn-sm">Cancel Edit</a>
    <?php endif; ?>
  </div>
  <div class="card-body">
    <form method="post" action="medicines.php">
      <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
      <input type="hidden" name="action" value="<?= $editMed ? 'update' : 'add' ?>">
      <?php if ($editMed): ?>
        <input type="hidden" name="id" value="<?= (int) $editMed['id'] ?>">
      <?php endif; ?>

      <div class="form-grid">
        <div class="form-group">
          <label for="name">Medicine Name</label>
          <input type="text" id="name" name="name" value="<?= e($editMed['name'] ?? '') ?>" placeholder="e.g. Paracetamol 500mg" required>
        </div>
        <div class="form-group">
          <label for="category">Category</label>
          <input type="text" id="category" name="category" list="categorySuggestions" value="<?= e($editMed['category'] ?? '') ?>" placeholder="e.g. Analgesic" required>
          <datalist id="categorySuggestions">
            <option value="Analgesic">
            <option value="Antibiotic">
            <option value="Antipyretic">
            <option value="Antihistamine">
            <option value="Antacid">
            <option value="Cold & Flu">
            <option value="Vitamin & Supplement">
          </datalist>
        </div>
        <div class="form-group">
          <label for="manufacturer">Manufacturer</label>
          <input type="text" id="manufacturer" name="manufacturer" value="<?= e($editMed['manufacturer'] ?? '') ?>" placeholder="e.g. Cipla Ltd" required>
        </div>
        <div class="form-group">
          <label for="expiry_date">Expiry Date</label>
          <input type="date" id="expiry_date" name="expiry_date" value="<?= e($editMed['expiry_date'] ?? '') ?>" required>
        </div>
        <div class="form-group">
          <label for="price">Price (₹)</label>
          <input type="number" id="price" name="price" step="0.01" min="0" value="<?= e($editMed['price'] ?? '') ?>" placeholder="0.00" required>
        </div>
        <div class="form-group">
          <label for="quantity">Quantity</label>
          <input type="number" id="quantity" name="quantity" min="0" value="<?= e($editMed['quantity'] ?? '') ?>" placeholder="0" required>
        </div>
        <div class="form-group">
          <label for="reorder_level">Reorder Alert Level</label>
          <input type="number" id="reorder_level" name="reorder_level" min="0" value="<?= e($editMed['reorder_level'] ?? 15) ?>" required>
        </div>
      </div>

      <div style="margin-top: 14px;">
        <button type="submit" class="btn btn-primary">
          <?= $editMed ? 'Save Changes' : '+ Add Medicine' ?>
        </button>
      </div>
    </form>
  </div>
</section>

<section class="card">
  <div class="card-header">
    <h2>Medicines List (<?= count($medicines) ?>)</h2>
    <form method="get" action="medicines.php" class="filter-bar">
      <input type="text" name="q" value="<?= e($search) ?>" placeholder="Search name, manufacturer...">
      <select name="category">
        <option value="">All Categories</option>
        <?php foreach ($categories as $cat): ?>
          <option value="<?= e($cat) ?>" <?= $category === $cat ? 'selected' : '' ?>><?= e($cat) ?></option>
        <?php endforeach; ?>
      </select>
      <select name="filter">
        <option value="all" <?= $filter === 'all' ? 'selected' : '' ?>>All Statuses</option>
        <option value="low_stock" <?= $filter === 'low_stock' ? 'selected' : '' ?>>Low / Out of Stock</option>
        <option value="expiring" <?= $filter === 'expiring' ? 'selected' : '' ?>>Expiring (<= 30 days) &amp; Expired</option>
        <option value="expired" <?= $filter === 'expired' ? 'selected' : '' ?>>Expired Only</option>
      </select>
      <button type="submit" class="btn btn-secondary btn-sm">Filter</button>
      <?php if ($search !== '' || $category !== '' || $filter !== 'all'): ?>
        <a href="medicines.php" class="btn btn-secondary btn-sm">Reset</a>
      <?php endif; ?>
    </form>
  </div>

  <?php if (empty($medicines)): ?>
    <div class="empty-state">No medicines matched your search criteria.</div>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Medicine</th>
            <th>Category</th>
            <th>Manufacturer</th>
            <th>Expiry Date</th>
            <th>Price</th>
            <th>Qty</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($medicines as $med): $st = medicine_status($med); ?>
            <tr>
              <td class="num">#<?= (int) $med['id'] ?></td>
              <td><strong><?= e($med['name']) ?></strong></td>
              <td><?= e($med['category']) ?></td>
              <td><?= e($med['manufacturer']) ?></td>
              <td class="num"><?= e($med['expiry_date']) ?></td>
              <td class="num"><?= e(format_currency($med['price'])) ?></td>
              <td class="num"><?= (int) $med['quantity'] ?></td>
              <td>
                <span class="badge <?= e($st['stock_class']) ?>"><?= e($st['stock_label']) ?></span>
                <?php if ($st['days_left'] <= 30): ?>
                  <span class="badge <?= e($st['expiry_class']) ?>"><?= e($st['expiry_label']) ?></span>
                <?php endif; ?>
              </td>
              <td>
                <div class="actions-cell">
                  <a href="medicines.php?edit=<?= (int) $med['id'] ?>" class="btn btn-secondary btn-sm">Edit</a>
                  <?php if (is_admin()): ?>
                    <form method="post" action="medicines.php" onsubmit="return confirm('Delete <?= e($med['name']) ?>?');">
                      <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                      <input type="hidden" name="action" value="delete">
                      <input type="hidden" name="id" value="<?= (int) $med['id'] ?>">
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
  <?php endif; ?>
</section>

<?php require_once __DIR__ . '/includes/footer.php'; ?>
