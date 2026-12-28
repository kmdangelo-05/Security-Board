<?php
// Copiare in config.php e compilare. Il pacchetto Altervista lo genera da solo.
return [
    'app_origin' => 'https://nomeutente.altervista.org',
    'db_dsn' => 'mysql:host=localhost;dbname=my_nomeutente;charset=utf8mb4',
    'db_utente' => 'nomeutente',
    'db_password' => '',
    'mittente' => 'Security Board <no-reply@nomeutente.altervista.org>',
    // solo per le prove: se è un percorso, le email finiscono in quel file invece di partire
    'posta_file' => null,
];
