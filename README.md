# Titubo

YouTube per i bambini, solo con i canali scelti dai genitori.

- **Telefono (genitore)**: pagina web installabile su Android come app (`web/genitore/`).
- **TV (bambini)**: app web Tizen per Samsung TV (`web/tv/` + `tizen/config.xml`).
- **In mezzo**: Firebase (accesso + database Firestore, piano gratuito) e YouTube Data API v3.

## Cosa c'è

| Cartella | Contenuto |
|---|---|
| `web/common/` | Codice comune: regole (`rules.js`), YouTube (`youtube.js`), catalogo (`catalog.js`), archivio Firebase/locale (`store.js`), logo, configurazione |
| `web/genitore/` | App del genitore: canali, serie, video singoli, video nascosti, limiti, profili, cronologia, collegamento TV |
| `web/tv/` | App della TV: navigazione col telecomando, canali, serie, ricerca, continua a guardare, preferiti |
| `web/player.html` | Lettore ufficiale YouTube in pagina HTTPS (evita l'errore 153) |
| `web/tests/` | Test automatici (si aprono nel browser) |
| `tizen/config.xml` | Descrizione dell'app per la TV |
| `tools/` | `build-tizen.ps1` (pacchetto e installazione sulla TV), `make-icons.ps1` (icone) |
| `firestore.rules`, `firebase.json` | Regole di sicurezza del database e pubblicazione delle pagine |

**Modalità prova**: se `web/common/config.js` ha i campi vuoti, tutto funziona con dati finti e
salvataggio nel browser. Telefono e TV vanno aperti come due schede dello stesso browser.

## Provare sul computer (2 minuti)

```bash
python -m http.server 8080 --directory web
```

Poi apri nel browser:

- TV: http://localhost:8080/tv/ (frecce, Invio = OK, Esc = Indietro)
- Telefono: http://localhost:8080/genitore/ (in un'altra scheda)
- Test: http://localhost:8080/tests/

Sul telefono: scheda **TV** → scrivi il codice mostrato dalla TV → **Collega**. Poi scheda
**Canali** → cerca "scienza" → **Approva** → accendi una serie. Entro un minuto la TV si aggiorna.

---

# Guida passo passo per la versione vera

Ci vuole circa un'ora la prima volta. I passi 1-5 si fanno dal computer, il 6-7 con la TV.

## Passo 1 – Un account Google
Usa il tuo account Google (Gmail). Servirà per YouTube API e Firebase, entrambi gratuiti.

## Passo 2 – Progetto Firebase
1. Vai su https://console.firebase.google.com → **Crea un progetto** → nome `tubo-famiglia`
   (Google Analytics: puoi disattivarlo).
2. Annota l'**ID progetto** (es. `tubo-famiglia-1a2b3`): lo vedi sotto il nome.
3. Menu **Build → Authentication → Inizia**. Nella scheda *Metodo di accesso* attiva:
   - **Email/password** (il genitore)
   - **Anonimo** (la TV)
4. Menu **Build → Firestore Database → Crea database** → posizione `eur3 (Europe)` →
   **Modalità produzione**.
5. Sempre in Firestore, scheda **Regole**: cancella tutto, incolla il contenuto di
   `firestore.rules` e premi **Pubblica**.
6. Ingranaggio ⚙ → **Impostazioni progetto** → in basso *Le tue app* → icona `</>` (Web) →
   nome `tubo` → **Registra**. Copia i valori `apiKey` e `projectId`.

## Passo 3 – Chiave YouTube
1. Vai su https://console.cloud.google.com e in alto scegli il progetto `tubo-famiglia`
   (è lo stesso di Firebase).
2. **API e servizi → Libreria** → cerca **YouTube Data API v3** → **Abilita**.
3. **API e servizi → Credenziali → Crea credenziali → Chiave API**. Poi **Modifica chiave**:
   - *Restrizioni API*: solo **YouTube Data API v3**.
   - *Restrizioni applicazione*: **Siti web**, aggiungi `https://ID-PROGETTO.web.app/*`
     e, per le prove, `http://localhost:8080/*`.
4. Crea una **seconda chiave** per la TV, con *Restrizioni API* = YouTube Data API v3 e
   *Restrizioni applicazione* = Nessuna (la TV non manda l'indirizzo del sito).

## Passo 4 – Configurazione
1. Apri `web/common/config.js` e riempi:
   ```js
   youtubeApiKey: "LA-CHIAVE-WEB",
   firebase: { apiKey: "APIKEY-FIREBASE", projectId: "ID-PROGETTO" },
   ```
2. Copia `web/common/config.js` in `tizen/config.tv.js` e lì metti la **chiave TV** al posto
   della chiave web.
3. Questi due file sono nel `.gitignore`: **non caricarli mai in un repository pubblico**.
4. Prova di nuovo sul computer (`python -m http.server ...`): ora il telefono chiede email e
   password. Crea il tuo account con **Crea un account**.

## Passo 5 – Pubblicare la pagina del telefono e il lettore
1. Installa lo strumento Firebase (Node.js portatile + firebase-tools in
   `%LOCALAPPDATA%\tubo-tools`, niente installazioni nel sistema). Dalla cartella `tubo`:
   ```bash
   powershell -ExecutionPolicy Bypass -File tools\install-firebase.ps1
   ```
   (Lo strumento "autonomo" `firebase.tools/bin/win` su questo PC si blocca all'avvio: non usarlo.)
2. Accedi e pubblica (alle domande su Gemini e statistiche si può rispondere `n`):
   ```bash
   tools\firebase.cmd login
   ```
   ```bash
   tools\firebase.cmd deploy --project ID-PROGETTO --only hosting,firestore:rules
   ```
   Ripeti il `deploy` ogni volta che cambi qualcosa in `web/`.
3. Ora hai:
   - `https://ID-PROGETTO.web.app/genitore/` → pagina del genitore
   - `https://ID-PROGETTO.web.app/player.html` → lettore usato dalla TV
4. **Sul telefono Android**: apri il primo indirizzo con Chrome, accedi, poi menu ⋮ →
   **Installa app** (o *Aggiungi a schermata Home*). Compare l'icona Tubo.

## Passo 6 – Preparare la TV (una volta sola)
1. **TV e computer sulla stessa Wi-Fi.**
2. Sul computer, trova il suo indirizzo IP: apri un terminale e scrivi `ipconfig`,
   leggi *Indirizzo IPv4* (es. `192.168.1.20`).
3. Sulla TV trova il suo IP: **Impostazioni → Generale → Rete → Stato rete → Impostazioni IP**
   (es. `192.168.1.50`).
4. **Modalità sviluppatore** sulla TV:
   - Apri **App** (la schermata delle app Samsung).
   - Col telecomando digita `1` `2` `3` `4` `5` (se il telecomando non ha numeri, usa il tasto
     `123` per farli comparire sullo schermo).
   - Nella finestra: **Developer mode = On**, *Host PC IP* = IP del computer → **OK**.
   - **Spegni e riaccendi** la TV (tieni premuto il tasto di accensione finché si riavvia).
   Attenzione: l'indirizzo che finisce in `.254` (o `.1`) di solito è il **router**, non la TV.
5. Installa **Tizen Studio 6.1** in `C:\tizen-studio` (accetti le licenze Tizen/Samsung).
   Se alla fine si apre la finestra *Package Manager*, chiudila:
   ```bash
   powershell -ExecutionPolicy Bypass -File tools\install-tizen.ps1
   ```
6. Estensioni TV e certificato Samsung (senza privilegi di amministratore):
   ```bash
   powershell -ExecutionPolicy Bypass -File tools\tizen-pkg.ps1 install --accept-license TV-SAMSUNG-Public-WebAppDevelopment,cert-add-on
   ```
7. Collega la TV (usa il suo IP):
   ```bash
   C:\tizen-studio\tools\sdb.exe connect IP-DELLA-TV
   ```
   Deve rispondere `connected to ...:26101`. Il Certificate Manager si apre con
   `C:\tizen-studio\tools\certificate-manager\certificate-manager.exe`.
8. **Tools → Certificate Manager → +** → **Samsung** → **TV** → nome profilo **`Tubo`**:
   - crea un nuovo certificato autore (nome a scelta, una password che scegli tu: annotala);
   - accedi con un account Samsung quando richiesto;
   - certificato distributore: privilegio **Public**, e assicurati che compaia il **DUID**
     della TV (la TV deve essere collegata come al punto 7).

## Passo 7 – Installare Tubo sulla TV
Dalla cartella `tubo`, in un terminale PowerShell:

```bash
powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -TvIp 192.168.1.50
```

(usa l'IP della tua TV). Lo script crea `Tubo.wgt`, lo installa e lo avvia.
Sulla TV compare un **codice di 6 cifre**: sul telefono vai in **TV**, scrivilo e premi
**Collega**. Fatto: da ora Tubo è tra le app della TV.

## Uso quotidiano
- **Canali**: cerca con il `@nome` del canale (es. `@geopop`, `@kodami`), poi **Approva**.
  All'inizio tutte le serie sono spente: accendi quelle che vuoi. I nuovi episodi arrivano da soli.
- **Nascondere un video**: apri una serie (tocca il titolo) → **Nascondi**. Vale anche se la
  serie è approvata. Si può fare anche dalla **Cronologia**.
- **Canali senza serie**: *Scegli tra gli ultimi video del canale* e approva i singoli video.
- **Regole**: limiti giornalieri, orari feriali e del weekend, filtro Shorts, video nascosti.
- **＋ Bambino**: un profilo per ogni bambino, ognuno con i suoi canali e limiti.
  Sulla TV comparirà "Chi guarda?".

### Telecomando
| Tasto | Liste | Video |
|---|---|---|
| Frecce | muovono la selezione | ◀ ▶ = indietro/avanti 10 s, ▲ ▼ = menu (pausa, ♥ preferito, esci) |
| OK | apre | pausa/play |
| Indietro | schermata precedente | torna alla lista |

A fine video si torna alla lista: niente riproduzione automatica.

## Note
- **Pubblicità**: il lettore ufficiale YouTube può mostrarla. È voluto: non si aggirano le
  regole di YouTube.
- **Quota YouTube** (10.000 unità/giorno gratis): leggere una serie costa 1 unità ogni 50 video;
  la TV rilegge le serie ogni 3 ore. La ricerca per nome sul telefono costa 100 unità,
  quella per `@nome` 1 unità.
- **Filtro Shorts**: approssimativo, basato sulla durata (di default sotto i 65 secondi).
- **TV vecchie**: il codice evita le funzioni JavaScript recenti; dovrebbe funzionare sulle
  Samsung dal 2018 in poi.
- **Il certificato** della modalità sviluppatore può scadere: se l'app sparisce, ripeti il passo 7.
