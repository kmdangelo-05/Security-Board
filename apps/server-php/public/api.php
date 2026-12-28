<?php
declare(strict_types=1);

// Con il server di prova di PHP (php -S) questo file fa anche da .htaccess.
if (PHP_SAPI === 'cli-server') {
    $percorso = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (str_starts_with($percorso, '/app/')) {
        http_response_code(403);
        return true;
    }
    if (!str_starts_with($percorso, '/api/')) {
        if (is_file(__DIR__ . $percorso)) return false;
        header('content-type: text/html; charset=utf-8');
        if (is_file(__DIR__ . '/index.html')) readfile(__DIR__ . '/index.html');
        return true;
    }
}

require __DIR__ . '/app/server.php';
esegui(require __DIR__ . '/app/config.php');
