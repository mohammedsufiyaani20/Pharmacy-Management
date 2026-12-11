<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/helpers.php';

/**
 * Returns the currently authenticated user session payload, or null.
 *
 * @return array{id: int, username: string, full_name: string, role: string}|null
 */
function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

/**
 * Requires an authenticated session, otherwise redirects to login.php.
 */
function require_login(): array
{
    $user = current_user();
    if ($user === null) {
        header('Location: login.php');
        exit;
    }
    return $user;
}

/**
 * Requires the authenticated user to hold one of the allowed roles.
 *
 * @param string[] $roles
 */
function require_role(array $roles): array
{
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) {
        set_flash('error', 'Access denied: you do not have permission to view that page.');
        header('Location: dashboard.php');
        exit;
    }
    return $user;
}

/**
 * Checks if current user is an administrator.
 */
function is_admin(): bool
{
    $user = current_user();
    return $user !== null && $user['role'] === 'admin';
}
