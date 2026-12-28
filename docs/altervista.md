# Messa in produzione su Altervista (solo File Manager)

Altervista esegue PHP e MySQL, non Node: in produzione l'API è quella di `apps/server-php`, con le stesse rotte del server Node usato in locale. Le tabelle si creano da sole alla prima richiesta.

## 1. Preparare l'account (una volta sola)

1. Creare il sito `nomeutente.altervista.org`.
2. Nel pannello: attivare il **database MySQL**, l'**HTTPS** (certificato gratuito) e scegliere **PHP 8.1 o superiore**.

## 2. Preparare i file sul proprio computer

```bash
npm install
npm run pacchetto:altervista -- https://nomeutente.altervista.org
```

Il risultato è in `dist/altervista/`.

## 3. Controllare la configurazione

Aprire `dist/altervista/sito/app/config.php`. Lo script compila i valori abituali di Altervista (database `my_nomeutente`, utente `nomeutente`, password vuota): confrontarli con quelli mostrati nel pannello.

## 4. Caricare con il File Manager

1. Cancellare la pagina iniziale predefinita (`index.html` o `index.php`) già presente nella cartella principale.
2. Caricare nella cartella principale **il contenuto** di `dist/altervista/sito/`, compresa la sottocartella `app/`. Se il File Manager sa estrarre gli archivi, basta caricare `sito.zip` ed estrarlo lì.
3. Controllare che ci siano i due file `.htaccess` (nella cartella principale e in `app/`). Sono file nascosti: sul Mac si vedono nel Finder con `⌘ ⇧ .`

## 5. Estensione

In `chrome://extensions` attivare «Modalità sviluppatore», scegliere «Carica estensione non pacchettizzata» e indicare `dist/altervista/estensione`. Per il Chrome Web Store vedere [deploy.md](deploy.md): lì l'ID cambia e va ricostruita la web app con `VITE_EXTENSION_ID=<id> npm run pacchetto:altervista -- …`.

## 6. Verifica dopo il caricamento

| Controllo | Risultato atteso |
|---|---|
| `https://nomeutente.altervista.org/api/me` | `{"messaggio":"Accedi per continuare."}` |
| `https://nomeutente.altervista.org/app/config.php` | accesso negato |
| Registrazione dal sito | arriva l'email di conferma (guardare anche nello spam) |
| Impostazioni → competitiva e condivisione, poi «Classifica» | compare il proprio pseudonimo |

## Se qualcosa non va

- **«Troppi reindirizzamenti»**: togliere le tre righe «solo HTTPS» da `.htaccess`.
- **«Errore del server»**: dati del database sbagliati in `config.php`, o database non attivato. Il dettaglio è nel registro errori del pannello.
- **Le email non arrivano**: il sito usa la funzione `mail()` di PHP; controllare nel pannello che l'invio sia abilitato e quali limiti ha.
- **La condivisione si spegne da sola**: il server non riceve il token dell'estensione; controllare che `.htaccess` sia quello del pacchetto.

## Aggiornare

Rifare il passo 2 e ricaricare i file sopra quelli vecchi. I dati restano nel database. Se `config.php` è stato modificato a mano, non sovrascriverlo.

> Il server PHP è provato in automatico con PHP e MySQL (`apps/server/test/php.test.ts`). Non è ancora stato provato su un account Altervista reale.
