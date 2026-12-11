<?php
declare(strict_types=1);

/**
 * Database configuration and PDO connection helper.
 * Automatically provisions `pharmacy_db` from database/schema.sql if missing.
 */

define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'pharmacy_db');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') !== false ? getenv('DB_PASS') : '');

/**
 * Returns a shared PDO connection to the pharmacy database.
 */
function get_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    try {
        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_PORT, DB_NAME);
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        // Ensure tables exist even if database was created manually without importing schema.sql
        $stmt = $pdo->query("SHOW TABLES LIKE 'users'");
        if ($stmt->fetchColumn() === false) {
            bootstrap_schema($pdo);
        }
        return $pdo;
    } catch (PDOException $e) {
        // Error code 1049 = Unknown database; create & seed automatically from schema.sql
        if ((int) ($e->errorInfo[1] ?? 0) === 1049) {
            $rootDsn = sprintf('mysql:host=%s;port=%s;charset=utf8mb4', DB_HOST, DB_PORT);
            $rootPdo = new PDO($rootDsn, DB_USER, DB_PASS, $options);
            bootstrap_schema($rootPdo);

            $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_PORT, DB_NAME);
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
            return $pdo;
        }
        throw $e;
    }
}

/**
 * Executes database/schema.sql statements sequentially.
 */
function bootstrap_schema(PDO $connection): void
{
    $schemaPath = __DIR__ . '/../database/schema.sql';
    if (!is_file($schemaPath)) {
        throw new RuntimeException('Database schema file not found at database/schema.sql.');
    }

    $sql = file_get_contents($schemaPath);
    if ($sql === false) {
        throw new RuntimeException('Unable to read database/schema.sql.');
    }

    // Strip single-line SQL comments and split by semicolon at line ends
    $lines = preg_split('/\R/', $sql) ?: [];
    $cleanLines = array_filter($lines, static function (string $line): bool {
        return !preg_match('/^\s*--/', $line);
    });
    $cleanSql = implode("\n", $cleanLines);
    $statements = array_filter(array_map('trim', explode(";\n", $cleanSql)));

    foreach ($statements as $statement) {
        if ($statement !== '') {
            $connection->exec($statement);
        }
    }
}
