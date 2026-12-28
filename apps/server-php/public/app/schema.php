<?php
// Eseguito da solo alla prima richiesta: non serve phpMyAdmin.
return [
    'CREATE TABLE IF NOT EXISTS utenti (
        id CHAR(32) PRIMARY KEY, email VARCHAR(200) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL,
        pseudonimo VARCHAR(20) NOT NULL UNIQUE, verificato TINYINT NOT NULL DEFAULT 0, creato VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS sessioni (
        hash CHAR(64) PRIMARY KEY, utente CHAR(32) NOT NULL, scade BIGINT NOT NULL,
        FOREIGN KEY (utente) REFERENCES utenti(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS token (
        hash CHAR(64) PRIMARY KEY, utente CHAR(32) NOT NULL, tipo VARCHAR(10) NOT NULL, scade BIGINT NOT NULL,
        FOREIGN KEY (utente) REFERENCES utenti(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS sync_token (
        hash CHAR(64) PRIMARY KEY, utente CHAR(32) NOT NULL UNIQUE,
        FOREIGN KEY (utente) REFERENCES utenti(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS punteggi (
        utente CHAR(32) PRIMARY KEY, punti INT NOT NULL, streak INT NOT NULL, competitiva TINYINT NOT NULL,
        rif_punti INT NOT NULL, rif_quando BIGINT NOT NULL, KEY classifica (competitiva, punti),
        FOREIGN KEY (utente) REFERENCES utenti(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS metriche (
        utente CHAR(32) NOT NULL, settimana CHAR(8) NOT NULL, mtvd DOUBLE NULL, mda DOUBLE NULL,
        recidiva DOUBLE NULL, n INT NOT NULL, PRIMARY KEY (utente, settimana),
        FOREIGN KEY (utente) REFERENCES utenti(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS tentativi (
        chiave CHAR(64) PRIMARY KEY, n INT NOT NULL, fino_a BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
];
