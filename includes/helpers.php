<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

/**
 * Escapes output safely for HTML rendering.
 */
function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Formats currency amounts consistently.
 */
function format_currency(float|string $amount): string
{
    return '₹' . number_format((float) $amount, 2);
}

/**
 * Stores a one-time flash message in the session.
 */
function set_flash(string $type, string $message): void
{
    $_SESSION['flash'] = [
        'type'    => $type,
        'message' => $message,
    ];
}

/**
 * Retrieves and clears the current flash message, if any.
 *
 * @return array{type: string, message: string}|null
 */
function get_flash(): ?array
{
    if (!isset($_SESSION['flash'])) {
        return null;
    }
    $flash = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $flash;
}

/**
 * Generates or returns the session CSRF token.
 */
function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/**
 * Verifies submitted CSRF token on POST requests.
 */
function verify_csrf(): void
{
    $submitted = $_POST['csrf_token'] ?? '';
    $expected  = $_SESSION['csrf_token'] ?? '';
    if ($expected === '' || !hash_equals($expected, (string) $submitted)) {
        http_response_code(403);
        exit('Invalid security token. Please refresh the page and try again.');
    }
}

/**
 * Computes stock and expiry status metadata for a medicine row.
 *
 * @return array{stock_label: string, stock_class: string, expiry_label: string, expiry_class: string, days_left: int}
 */
function medicine_status(array $med): array
{
    $qty     = (int) $med['quantity'];
    $reorder = (int) ($med['reorder_level'] ?? 15);

    if ($qty <= 0) {
        $stockLabel = 'Out of Stock';
        $stockClass = 'badge-danger';
    } elseif ($qty <= $reorder) {
        $stockLabel = 'Low Stock';
        $stockClass = 'badge-warning';
    } else {
        $stockLabel = 'In Stock';
        $stockClass = 'badge-success';
    }

    $today = new DateTimeImmutable('today');
    $exp   = new DateTimeImmutable($med['expiry_date']);
    $days  = (int) $today->diff($exp)->format('%r%a');

    if ($days < 0) {
        $expiryLabel = 'Expired';
        $expiryClass = 'badge-danger';
    } elseif ($days <= 30) {
        $expiryLabel = "Expiring ({$days}d)";
        $expiryClass = 'badge-warning';
    } else {
        $expiryLabel = 'Valid';
        $expiryClass = 'badge-neutral';
    }

    return [
        'stock_label'  => $stockLabel,
        'stock_class'  => $stockClass,
        'expiry_label' => $expiryLabel,
        'expiry_class' => $expiryClass,
        'days_left'    => $days,
    ];
}
