<?php
declare(strict_types=1);

// Stesse rotte e stesse risposte di apps/server (Node): web app ed estensione non cambiano.
// Solo GET e POST: alcuni hosting rifiutano gli altri metodi.

// PHP 8.0 non ha array_is_list
if (!function_exists('array_is_list')) {
    function array_is_list(array $a): bool
    {
        return $a === [] || array_keys($a) === range(0, count($a) - 1);
    }
}

const DURATA_SESSIONE = 30 * 24 * 3600;
const COOKIE = 'sb_sessione';
const MASSIMO_INIZIALE = 10000;
const MASSIMO_AL_GIORNO = 500;

/** Interrompe la richiesta con uno stato HTTP e un messaggio per l'utente. */
final class Esito extends Exception
{
    public function __construct(public int $stato, string $messaggio = '')
    {
        parent::__construct($messaggio);
    }
}

function rispondi(int $stato, mixed $dati = null): void
{
    http_response_code($stato);
    header('cache-control: no-store');
    header('x-content-type-options: nosniff');
    header('referrer-policy: no-referrer');
    if ($dati === null) return;
    header('content-type: application/json; charset=utf-8');
    echo json_encode($dati, JSON_UNESCAPED_UNICODE);
}

function q(PDO $db, string $sql, array $valori = []): PDOStatement
{
    $s = $db->prepare($sql);
    $s->execute($valori);
    return $s;
}

function uno(PDO $db, string $sql, array $valori = []): ?array
{
    return q($db, $sql, $valori)->fetch() ?: null;
}

function nuovoToken(): string
{
    return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
}

function impronta(string $t): string
{
    return hash('sha256', $t);
}

function cifraPassword(string $password): string
{
    if (defined('PASSWORD_ARGON2ID'))
        return password_hash($password, PASSWORD_ARGON2ID, ['memory_cost' => 19456, 'time_cost' => 2, 'threads' => 1]);
    // bcrypt legge solo 72 byte: prima si riassume la password
    return password_hash(base64_encode(hash('sha384', $password, true)), PASSWORD_BCRYPT, ['cost' => 12]);
}

function passwordCorretta(string $password, string $salvata): bool
{
    if (str_starts_with($salvata, '$2')) $password = base64_encode(hash('sha384', $password, true));
    return password_verify($password, $salvata);
}

function esige(bool $condizione): void
{
    if (!$condizione) throw new Esito(400, 'Dati non validi.');
}

function soloCampi(array $dati, array $campi): bool
{
    return count($dati) === count($campi) && !array_diff($campi, array_keys($dati));
}

/** Legge il corpo JSON e accetta esattamente i campi previsti. */
function corpo(array $campi, array $facoltativi = []): array
{
    $testo = (string) file_get_contents('php://input', false, null, 0, 16385);
    if (strlen($testo) > 16384) throw new Esito(413, 'Richiesta non valida.');
    $dati = json_decode($testo, true, 8);
    esige(is_array($dati));
    esige(soloCampi($dati, array_merge($campi, array_values(array_intersect($facoltativi, array_keys($dati))))));
    return $dati;
}

function email(mixed $v): string
{
    esige(is_string($v) && strlen($v) <= 200 && filter_var($v, FILTER_VALIDATE_EMAIL) !== false);
    return strtolower($v);
}

function testo(mixed $v, int $massimo, int $minimo = 0): string
{
    esige(is_string($v));
    $lunghezza = preg_match_all('/./us', $v);
    esige($lunghezza !== false && $lunghezza >= $minimo && $lunghezza <= $massimo);
    return $v;
}

/** Conta il tentativo (prima di ogni lavoro) e dice se è ancora entro il limite. */
function consuma(PDO $db, string $chiave, int $massimo, int $secondi): bool
{
    $adesso = time();
    $k = impronta($chiave);
    // l'ordine conta: MySQL assegna da sinistra, n deve vedere il vecchio fino_a
    q($db, 'INSERT INTO tentativi VALUES (?, 1, ?)
            ON DUPLICATE KEY UPDATE n = IF(fino_a <= ?, 1, n + 1), fino_a = IF(fino_a <= ?, ?, fino_a)',
        [$k, $adesso + $secondi, $adesso, $adesso, $adesso + $secondi]);
    return (int) uno($db, 'SELECT n FROM tentativi WHERE chiave = ?', [$k])['n'] <= $massimo;
}

function limita(PDO $db, string $rotta, int $massimo = 10): void
{
    if (!consuma($db, "$rotta " . ($_SERVER['REMOTE_ADDR'] ?? ''), $massimo, 60))
        throw new Esito(429, 'Troppi tentativi, riprova tra un minuto.');
}

function sessione(PDO $db): array
{
    $t = $_COOKIE[COOKIE] ?? '';
    $u = is_string($t) && $t !== ''
        ? uno($db, 'SELECT u.id, u.email, u.pseudonimo FROM sessioni s JOIN utenti u ON u.id = s.utente
                    WHERE s.hash = ? AND s.scade > ?', [impronta($t), time()])
        : null;
    return $u ?? throw new Esito(401, 'Accedi per continuare.');
}

function cookie(array $config, string $valore, int $scade): void
{
    setcookie(COOKIE, $valore, [
        'expires' => $scade,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Strict',
        'secure' => str_starts_with($config['app_origin'], 'https:'),
    ]);
}

function invia(array $config, string $a, string $oggetto, string $testo): void
{
    if (!empty($config['posta_file'])) {
        file_put_contents($config['posta_file'], "[email per $a] $oggetto\n$testo\n", FILE_APPEND);
        return;
    }
    $intestazioni = ['From' => $config['mittente'], 'Content-Type' => 'text/plain; charset=utf-8', 'MIME-Version' => '1.0'];
    if (!mail($a, '=?UTF-8?B?' . base64_encode($oggetto) . '?=', $testo, $intestazioni))
        error_log('Security Board: invio email fallito');
}

function creaToken(PDO $db, string $utente, string $tipo): string
{
    $t = nuovoToken();
    q($db, 'INSERT INTO token VALUES (?, ?, ?, ?)', [impronta($t), $utente, $tipo, time() + ($tipo === 'recupero' ? 3600 : 86400)]);
    return $t;
}

/** Token monouso: viene consumato anche se scaduto. */
function consumaToken(PDO $db, string $t, string $tipo): ?string
{
    $db->beginTransaction();
    $riga = uno($db, 'SELECT utente, scade FROM token WHERE hash = ? AND tipo = ? FOR UPDATE', [impronta($t), $tipo]);
    q($db, 'DELETE FROM token WHERE hash = ? AND tipo = ?', [impronta($t), $tipo]);
    $db->commit();
    return $riga && (int) $riga['scade'] > time() ? $riga['utente'] : null;
}

function registrazione(PDO $db, array $config): void
{
    limita($db, 'registrazione');
    $d = corpo(['email', 'password', 'pseudonimo', 'etaMinima']);
    $email = email($d['email']);
    $password = testo($d['password'], 128, 10);
    esige(is_string($d['pseudonimo']) && preg_match('/^[A-Za-z0-9_]{3,20}\z/', $d['pseudonimo']) === 1);
    esige($d['etaMinima'] === true);
    if (uno($db, 'SELECT 1 FROM utenti WHERE pseudonimo = ?', [$d['pseudonimo']]))
        throw new Esito(409, 'Pseudonimo già in uso.');
    $hash = cifraPassword($password); // sempre, per non rivelare le email dal tempo di risposta
    if (uno($db, 'SELECT 1 FROM utenti WHERE email = ?', [$email])) {
        invia($config, $email, 'Security Board: hai già un account', "Se hai dimenticato la password: {$config['app_origin']}/recupero");
    } else {
        $id = bin2hex(random_bytes(16));
        q($db, 'INSERT INTO utenti (id, email, password, pseudonimo, creato) VALUES (?, ?, ?, ?, ?)',
            [$id, $email, $hash, $d['pseudonimo'], gmdate('Y-m-d\TH:i:s\Z')]);
        invia($config, $email, 'Security Board: conferma la tua email',
            "{$config['app_origin']}/verifica?token=" . creaToken($db, $id, 'verifica'));
    }
    rispondi(201, ['messaggio' => 'Controlla la tua email per confermare l’account.']);
}

function accesso(PDO $db, array $config): void
{
    limita($db, 'accesso');
    $d = corpo(['email', 'password']);
    $email = email($d['email']);
    $password = testo($d['password'], 128);
    // stretto per email+indirizzo (un estraneo non blocca il titolare), largo per account
    $coppia = "accesso $email " . ($_SERVER['REMOTE_ADDR'] ?? '');
    if (!consuma($db, $coppia, 10, 900) || !consuma($db, "accesso $email", 100, 900))
        throw new Esito(429, 'Troppi tentativi, riprova tra qualche minuto.');
    $u = uno($db, 'SELECT id, password, verificato, pseudonimo FROM utenti WHERE email = ?', [$email]);
    // senza utente si fa comunque un calcolo dello stesso peso
    $valida = $u ? passwordCorretta($password, $u['password']) : (cifraPassword($password) === '');
    if (!$u || !$valida) throw new Esito(401, 'Email o password non corretti.');
    q($db, 'DELETE FROM tentativi WHERE chiave IN (?, ?)', [impronta($coppia), impronta("accesso $email")]);
    if (!(int) $u['verificato']) throw new Esito(403, 'Conferma prima la tua email.');
    $t = nuovoToken();
    q($db, 'INSERT INTO sessioni VALUES (?, ?, ?)', [impronta($t), $u['id'], time() + DURATA_SESSIONE]);
    cookie($config, $t, time() + DURATA_SESSIONE);
    rispondi(200, ['id' => $u['id'], 'email' => $email, 'pseudonimo' => $u['pseudonimo']]);
}

// l'estensione rilegge punti e serie prima del primo invio; 204 se non c'è ancora nulla
function recupera(PDO $db): void
{
    $intestazione = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $riga = preg_match('/^Bearer ([\w-]+)\z/', $intestazione, $m)
        ? uno($db, 'SELECT utente FROM sync_token WHERE hash = ?', [impronta($m[1])])
        : null;
    if (!$riga) throw new Esito(401, 'Token non valido.');
    $profilo = uno($db, 'SELECT dati FROM profili WHERE utente = ?', [$riga['utente']]);
    $dati = uno($db, 'SELECT punti, streak, competitiva FROM punteggi WHERE utente = ?', [$riga['utente']]);
    if (!$dati) {
        rispondi(204);
        return;
    }
    rispondi(200, [
        'punti' => (int) $dati['punti'], 'streak' => (int) $dati['streak'], 'competitiva' => (bool) $dati['competitiva'],
        'profilo' => $profilo ? json_decode($profilo['dati'], true) : null,
    ]);
}

function sincronizza(PDO $db): void
{
    $intestazione = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $riga = preg_match('/^Bearer ([\w-]+)\z/', $intestazione, $m)
        ? uno($db, 'SELECT utente FROM sync_token WHERE hash = ?', [impronta($m[1])])
        : null;
    if (!$riga) throw new Esito(401, 'Token non valido.');

    // profilo è facoltativo: le estensioni precedenti non lo inviano
    $d = corpo(['punti', 'streak', 'competitiva', 'settimane'], ['profilo']);
    $intero = fn (mixed $v) => is_int($v) && $v >= 0 && $v <= 2147483647;
    $numero = fn (mixed $v, float $max) => $v === null || ((is_int($v) || is_float($v)) && $v >= 0 && $v <= $max);
    esige($intero($d['punti']) && $intero($d['streak']) && is_bool($d['competitiva']));
    esige(is_array($d['settimane']) && array_is_list($d['settimane']) && count($d['settimane']) <= 12);
    foreach ($d['settimane'] as $s) {
        esige(is_array($s) && soloCampi($s, ['settimana', 'mtvdMedioSec', 'mdaMedioSec', 'tassoRecidiva', 'n']));
        esige(is_string($s['settimana']) && preg_match('/^\d{4}-W\d{2}\z/', $s['settimana']) === 1);
        esige($numero($s['mtvdMedioSec'], PHP_FLOAT_MAX) && $numero($s['mdaMedioSec'], PHP_FLOAT_MAX));
        esige($numero($s['tassoRecidiva'], 1) && $intero($s['n']));
    }

    $p = $d['profilo'] ?? null;
    if ($p !== null) {
        esige(is_array($p) && soloCampi($p, ['missioni', 'badge', 'ultimoGiorno', 'penalita']) && is_bool($p['penalita']));
        foreach (['missioni', 'badge'] as $campo) {
            esige(is_array($p[$campo]) && array_is_list($p[$campo]) && count($p[$campo]) <= 40);
            foreach ($p[$campo] as $v) testo($v, 40);
        }
        esige($p['ultimoGiorno'] === null
            || (is_string($p['ultimoGiorno']) && preg_match('/^\d{4}-\d{2}-\d{2}\z/', $p['ultimoGiorno']) === 1));
    }

    $utente = $riga['utente'];
    // fuori dalla transazione: al primo uso la tabella viene creata
    uno($db, 'SELECT 1 FROM profili WHERE utente = ?', [$utente]);
    $adesso = time();
    $db->beginTransaction();
    $prima = uno($db, 'SELECT rif_punti, rif_quando FROM punteggi WHERE utente = ? FOR UPDATE', [$utente]);
    // il tetto si misura da un riferimento che avanza solo dopo un giorno intero
    $trascorsi = $prima ? intdiv($adesso - (int) $prima['rif_quando'], 86400) : 0;
    $tetto = $prima ? (int) $prima['rif_punti'] + MASSIMO_AL_GIORNO * max(1, $trascorsi) : MASSIMO_INIZIALE;
    if ($d['punti'] > $tetto) {
        $db->rollBack();
        throw new Esito(422, 'Punteggio non plausibile.');
    }
    $nuovo = !$prima || $trascorsi >= 1;
    q($db, 'REPLACE INTO punteggi VALUES (?, ?, ?, ?, ?, ?)', [
        $utente, $d['punti'], $d['streak'], (int) $d['competitiva'],
        $nuovo ? $d['punti'] : $prima['rif_punti'],
        $nuovo ? $adesso : $prima['rif_quando'],
    ]);
    foreach ($d['settimane'] as $s)
        q($db, 'REPLACE INTO metriche VALUES (?, ?, ?, ?, ?, ?)',
            [$utente, $s['settimana'], $s['mtvdMedioSec'], $s['mdaMedioSec'], $s['tassoRecidiva'], $s['n']]);
    if ($p !== null) q($db, 'REPLACE INTO profili VALUES (?, ?)', [$utente, json_encode($p)]);
    $db->commit();
    rispondi(204);
}

function classifica(PDO $db): void
{
    sessione($db);
    $righe = q($db, 'SELECT u.pseudonimo, p.punti, p.streak FROM punteggi p JOIN utenti u ON u.id = p.utente
                     WHERE p.competitiva = 1 ORDER BY p.punti DESC, u.pseudonimo LIMIT 20')->fetchAll();
    rispondi(200, array_map(
        fn (array $r) => ['pseudonimo' => $r['pseudonimo'], 'punti' => (int) $r['punti'], 'streak' => (int) $r['streak']],
        $righe,
    ));
}

function esporta(PDO $db): void
{
    $u = sessione($db);
    $creato = uno($db, 'SELECT creato FROM utenti WHERE id = ?', [$u['id']])['creato'];
    rispondi(200, [
        'account' => ['email' => $u['email'], 'pseudonimo' => $u['pseudonimo'], 'creato' => $creato],
        'punteggio' => uno($db, 'SELECT punti, streak, competitiva FROM punteggi WHERE utente = ?', [$u['id']]),
        'profilo' => uno($db, 'SELECT dati FROM profili WHERE utente = ?', [$u['id']])['dati'] ?? null,
        'metriche' => q($db, 'SELECT settimana, mtvd, mda, recidiva, n FROM metriche WHERE utente = ?', [$u['id']])->fetchAll(),
    ]);
}

function instrada(PDO $db, array $config, string $metodo, string $percorso): void
{
    switch ("$metodo $percorso") {
        case 'POST /api/registrazione':
            registrazione($db, $config);
            return;
        case 'POST /api/verifica':
            limita($db, 'verifica');
            $d = corpo(['token']);
            $utente = consumaToken($db, testo($d['token'], 100), 'verifica') ?? throw new Esito(400, 'Link non valido o scaduto.');
            q($db, 'UPDATE utenti SET verificato = 1 WHERE id = ?', [$utente]);
            rispondi(204);
            return;
        case 'POST /api/accesso':
            accesso($db, $config);
            return;
        case 'POST /api/uscita':
            if (is_string($_COOKIE[COOKIE] ?? null)) q($db, 'DELETE FROM sessioni WHERE hash = ?', [impronta($_COOKIE[COOKIE])]);
            cookie($config, '', 1);
            rispondi(204);
            return;
        case 'GET /api/me':
            rispondi(200, sessione($db));
            return;
        case 'POST /api/recupero':
            limita($db, 'recupero');
            $email = email(corpo(['email'])['email']);
            $u = uno($db, 'SELECT id FROM utenti WHERE email = ?', [$email]);
            if ($u) invia($config, $email, 'Security Board: nuova password',
                "{$config['app_origin']}/reimposta?token=" . creaToken($db, $u['id'], 'recupero'));
            rispondi(202, ['messaggio' => 'Se l’email è registrata, riceverai un link.']);
            return;
        case 'POST /api/reimposta':
            limita($db, 'reimposta');
            $d = corpo(['token', 'password']);
            $token = testo($d['token'], 100);
            $password = testo($d['password'], 128, 10);
            $utente = consumaToken($db, $token, 'recupero') ?? throw new Esito(400, 'Link non valido o scaduto.');
            // chi ha ricevuto il link controlla l'email: l'account risulta anche verificato
            q($db, 'UPDATE utenti SET password = ?, verificato = 1 WHERE id = ?', [cifraPassword($password), $utente]);
            q($db, 'DELETE FROM sessioni WHERE utente = ?', [$utente]);
            q($db, 'DELETE FROM sync_token WHERE utente = ?', [$utente]);
            rispondi(204);
            return;
        case 'POST /api/sync/token':
            $u = sessione($db);
            $t = nuovoToken();
            q($db, 'DELETE FROM sync_token WHERE utente = ?', [$u['id']]);
            q($db, 'INSERT INTO sync_token VALUES (?, ?)', [impronta($t), $u['id']]);
            rispondi(200, ['token' => $t]);
            return;
        case 'POST /api/sync/revoca':
            // revoca del consenso: si cancellano anche i dati già inviati
            $u = sessione($db);
            foreach (['sync_token', 'punteggi', 'metriche', 'profili'] as $tabella) q($db, "DELETE FROM $tabella WHERE utente = ?", [$u['id']]);
            rispondi(204);
            return;
        case 'GET /api/sync/stato':
            $u = sessione($db);
            rispondi(200, ['attiva' => uno($db, 'SELECT 1 FROM sync_token WHERE utente = ?', [$u['id']]) !== null]);
            return;
        case 'GET /api/sync':
            recupera($db);
            return;
        case 'POST /api/sync':
            sincronizza($db);
            return;
        case 'GET /api/classifica':
            classifica($db);
            return;
        case 'GET /api/account/esporta':
            esporta($db);
            return;
        case 'POST /api/account/cancella':
            limita($db, 'cancella', 5);
            $u = sessione($db);
            $password = testo(corpo(['password'])['password'], 128);
            $riga = uno($db, 'SELECT password FROM utenti WHERE id = ?', [$u['id']]);
            if (!passwordCorretta($password, $riga['password'])) throw new Esito(401, 'Password non corretta.');
            q($db, 'DELETE FROM utenti WHERE id = ?', [$u['id']]); // il resto va a cascata
            cookie($config, '', 1);
            rispondi(204);
            return;
        default:
            throw new Esito(404, 'Non trovato.');
    }
}

function esegui(array $config): void
{
    ini_set('display_errors', '0'); // un errore non deve mostrare percorsi o credenziali
    $metodo = $_SERVER['REQUEST_METHOD'];
    $percorso = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    try {
        // difesa CSRF: chi modifica deve venire dalla web app (l'estensione usa il token, non il cookie)
        $origine = $_SERVER['HTTP_ORIGIN'] ?? null;
        if ($metodo !== 'GET' && $metodo !== 'HEAD' && $percorso !== '/api/sync' && $origine && $origine !== $config['app_origin'])
            throw new Esito(403, 'Origine non consentita.');

        $db = new PDO($config['db_dsn'], $config['db_utente'], $config['db_password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        try {
            instrada($db, $config, $metodo, $percorso);
        } catch (PDOException $e) {
            if ($e->getCode() !== '42S02') throw $e; // tabella mancante: primo avvio
            foreach (require __DIR__ . '/schema.php' as $sql) $db->exec($sql);
            instrada($db, $config, $metodo, $percorso);
        }
        if (random_int(1, 100) === 1)
            foreach (['sessioni' => 'scade', 'token' => 'scade', 'tentativi' => 'fino_a'] as $tabella => $campo)
                q($db, "DELETE FROM $tabella WHERE $campo < ?", [time()]);
    } catch (Esito $e) {
        rispondi($e->stato, ['messaggio' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('Security Board: ' . $e);
        rispondi(500, ['messaggio' => 'Errore del server.']);
    }
}
