# Giustificazione dei permessi

| Permesso | Motivo |
|---|---|
| Accesso a tutti i siti (`<all_urls>`) | Il rischio può trovarsi su qualunque pagina: lo script la analizza in locale e mostra l'avviso. |
| `cookies` | Contare i cookie di tracciamento e cancellarli quando l'utente preme «Cancella traccianti». |
| `storage` | Salvare nel browser, cifrati, punti, missioni e impostazioni. |
| `unlimitedStorage` | Tenere in locale l'elenco pubblico dei domini di phishing, di circa 11 MB. |
| `alarms` | Aggiornare l'elenco ogni 12 ore e inviare le medie ogni 24 ore se l'utente ha acconsentito. |
| `externally_connectable` (solo il dominio della web app) | Mostrare nella web app i progressi salvati nell'estensione. |

**Codice remoto:** nessuno. L'elenco scaricato contiene solo nomi di dominio, trattati come dati.
