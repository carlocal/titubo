# Tubotì

> 🤖 Sviluppato con **Claude Opus 5.5** di Anthropic: codice, app TV e telefono, test e guida.

**YouTube per bambini, solo con i canali scelti dai genitori.**
🇬🇧 [English guide](README.en.md)

<img src="web/common/logo.svg" width="140" alt="Logo Tubotì">

- 📱 Sul tuo **smartphone** scegli quali canali e video vedere, e quali no.
- 📺 Sulla **TV** (Samsung, Android TV, Google TV) i bambini vedono solo quello, **senza suggerimenti inaspettati**: niente ricerca libera, niente video consigliati, niente riproduzione automatica.
- 🔒 **Gratis e senza server**: i dati stanno nel **tuo** Google Drive e usi la **tua** quota YouTube. Nessun abbonamento, nessun server di qualcun altro.

## Come funziona

**1. Installa l'app su smartphone e su TV.** Sul telefono si apre dal browser e si aggiunge alla schermata Home; sulla TV (Samsung, Android TV, Google TV) si collega una volta sola, inquadrando un codice QR.

**2. Scegli i contenuti adatti a ogni bambino.** Per ogni bambino scegli i canali e accendi solo le serie che vuoi mostrare, per esempio le stagioni di *Art Attack Italiano*.

<img src="web/img/phone-artattack.jpg" width="260" alt="L'app sul telefono: il canale Art Attack Italiano con le stagioni 5 e 6 accese">

**3. Guardateli insieme alla TV.** Sulla TV c'è solo quello che hai scelto: niente suggerimenti inappropriati o inaspettati, niente riproduzione automatica.

<img src="web/img/tv-artattack.jpg" width="640" alt="La TV: una pagina semplice con solo il canale Art Attack Italiano">

## Perché Tubotì

YouTube e YouTube Kids scelgono cosa mostrare ai bambini con un algoritmo costruito per un obiettivo preciso: tenerli davanti allo schermo il più a lungo possibile, massimizzando le visualizzazioni. Le anteprime dei video, la scelta dei colori e delle forme, la riproduzione automatica: sono tutte tecniche pensate per far crescere i numeri, non per offrire contenuti scelti. Qualsiasi forma di controllo in un sistema del genere è effimera: gli youtuber con contenuti acchiappa-bambini saranno sempre premiati (e con i contenuti generati con l'AI lo saranno sempre di più).

**Tubotì vuole essere un'alternativa consapevole.** Niente video consigliati senza criteri di selezione a monte, niente riproduzione automatica: siamo noi genitori a scegliere i canali della loro TV, con calma e senza di loro, e poi li guardiamo insieme. Rompere il meccanismo dei suggerimenti e della corsa alle visualizzazioni è necessario per fare scelte consapevoli e restituire al tempo passato davanti alla TV, che speriamo sia sempre meno, ragioni più nobili: **svago e curiosità**.

---

## Installazione

👉 **Guida passo per passo, con i QR: [carlocal.github.io/tubotv/installa](https://carlocal.github.io/tubotv/installa/)**

<img src="web/img/qr/installa.svg" width="130" alt="QR della guida d'installazione">

Ti servono: un **account Google** (Gmail), un **telefono** (Android o iPhone) e una **TV** Android TV / Google TV oppure Samsung (dal 2017; serve un PC una volta sola).

- **Tubotì non è ancora verificato da Google**: Google mostrerà un avviso (si supera con **Continua**, vedi sotto) e per ora accetta al massimo 100 famiglie.
  > 👪 **Famiglie: 1 / 100** — conta chi ha creato la chiave YouTube automatica; il numero viene dalla Google Cloud Console e si aggiorna a mano (ultimo controllo: 14/12/2026).

---

## 1. Sul telefono (3 minuti)

<img src="web/img/qr/genitore.svg" width="130" alt="QR per aprire Tubotì sul telefono">

1. Inquadra il QR o apri **https://carlocal.github.io/tubotv/genitore/**
2. Installa la pagina come app:
   - **Android (Chrome):** menu ⋮ → **Installa app** (o *Aggiungi a schermata Home*).
   - **iPhone (Safari):** pulsante Condividi → **Aggiungi alla schermata Home**.
3. Scegli la **lingua**.
4. Premi **Accedi con Google** e scegli il tuo account.
   > ⚠️ Google mostrerà **"Google non ha verificato questa app"**. È normale finché Google non ha verificato Tubotì: premi **Continua** (oppure **Avanzate** → **Vai a Tubotì**). Poi **lascia spuntati i permessi** e premi **Continua**.
5. **Prepara YouTube** → premi **Crea la mia chiave**.
   - Google chiede un permesso su Google Cloud: di nuovo **Continua** e lascia spuntato.
   - Se compare *"accetta i termini di Google Cloud"*: apri il link, premi **Accetta**, torna su Tubotì e premi di nuovo **Crea la mia chiave**.
   - In pochi secondi Tubotì crea una chiave YouTube **tua**, gratuita.
6. Aggiungi i canali: scrivi il **@nome** del canale (es. `@artattackitaliano8218`) → **Approva** → **accendi le serie** che vuoi mostrare.
   - Se un canale ha video di ogni tipo ma una serie che ti piace, scegli **Serie** e incolla il link della serie (quello con `list=`) → **Approva**. Con **🏠 Mostra in home** la serie compare sulla TV con la sua immagine, al posto del canale (si può fare anche per le serie di qualsiasi canale).

Fatto! Tubotì ha creato nel tuo Google Drive una cartella **"Tubotì"**: **non cancellarla**, contiene le tue scelte.

> 📤 **Condividere con altre famiglie:** nella scheda **Canali** premi **Condividi**: parte un link (WhatsApp, mail…) con i canali e le serie scelti per quel bambino. Chi lo apre nel suo Tubotì li vede e li aggiunge come nuovo bambino con un tocco. Orari e minuti non vengono condivisi.

> 💻 **Anche dal PC:** apri lo stesso indirizzo (**https://carlocal.github.io/tubotv/genitore/**) e accedi con lo stesso account Google. Su uno schermo largo hai il menu a sinistra e l'**anteprima della TV** sempre visibile a destra, che si aggiorna a ogni modifica. Telefono e PC vedono le stesse scelte.

---

## 2. Sulla TV

### Android TV / Google TV (Sony, Philips, TCL, Hisense, Chromecast con Google TV, box Android)

<img src="web/img/qr/downloader.svg" width="130" alt="QR dell'app Downloader sul Play Store">

1. Inquadra il QR con il telefono: si apre l'app **Downloader** sul Play Store → freccia accanto a **Installa** → scegli la tua **TV**.
2. Sulla TV: **Impostazioni → App → Sicurezza e limitazioni → Origini sconosciute** → accendi **Downloader**.
3. Apri Downloader e scrivi **`carlocal.github.io/tubotv/tv.apk`** → **Installa** → **Apri**.
4. Sulla TV compare un **QR**: inquadralo con il telefono e scegli **lo stesso account Google**.

Gli aggiornamenti arrivano da soli (Tubotì chiede: premi **Installa**). Non riesci a scrivere l'indirizzo? Nella [guida](https://carlocal.github.io/tubotv/installa/#android) c'è anche il metodo dal telefono con *Send files to TV*.
Altre TV (LG, ecc.): attacca una chiavetta **Google TV** e segui questi passi.

### Samsung TV (dal 2017, con TizenBrew)

Samsung non permette di installare app da fuori in modo semplice: si usa **[TizenBrew](https://github.com/reisxd/TizenBrew)**, un'app libera che apre Tubotì e toglie la pubblicità. Serve un **PC una volta sola**, sulla stessa Wi-Fi della TV.

1. Sul PC: `ipconfig` (Windows) → annota l'**Indirizzo IPv4**.
2. TV: **App** → digita `12345` → **Developer mode: On** → **Host PC IP** = indirizzo del PC → OK → riavvia la TV.
3. PC: scarica e apri **[TizenBrew Installer](https://github.com/reisxd/TizenBrewInstaller/releases/latest)** → **Install TizenBrew** (sulle TV recenti chiede l'account Samsung).
4. TV: **App** → `12345` → **Host PC IP** = `127.0.0.1` → OK → riavvia.
5. Apri **TizenBrew** → icona **📦** in alto → **Add GitHub module** → scrivi **`carlocal/tubotv@main/tizenbrew`**.
6. Icona **⚙️** → **Autolaunch** → **Tubotì**. Riapri TizenBrew: parte Tubotì; inquadra il QR sulla TV.

> ⚠️ Alla prima accensione TizenBrew a volte dice *"Launch Service failed"*: chiudilo e riaprilo. TizenBrew porta con sé anche **TizenTube** (YouTube completo): se la TV è dei bambini, toglilo dal Module Manager (📦).

---

## 3. Uso quotidiano

| Telecomando | Nelle liste | Nel video |
|---|---|---|
| Frecce | muovono la selezione | ◀ ▶ = indietro/avanti 10 s · ▲ ▼ = menu |
| OK | apre | pausa / play |
| Indietro | torna indietro (dalla home: esce) | torna alla lista |

Nel **menu del video** (▲ ▼): pausa, ♥ preferito, **sottotitoli**, **velocità**, esci.

**Pubblicità.** Su **Android TV / Google TV** e su **Samsung con TizenBrew** Tubotì toglie la pubblicità di YouTube. Se una parte comunque, la silenzia, la porta alla fine e la copre con il piccione *"Un attimo… arriva il video!"*: il bambino non la vede e quei secondi non contano nei suoi minuti.
> 🧪 Per ora in alto a sinistra sulla TV c'è un piccolo riquadro di prova (*Modulo ✓ · lettore ✓ · tolte · partite · coperte…*): se qualcosa non va, mandaci una foto.

Dal telefono:
- **Canali:** approva canali e accendi le serie; i nuovi episodi arrivano da soli. Tocca una serie per **nascondere** singoli episodi.
- **Regole:** minuti al giorno, orari, filtro Shorts.
- **＋ Bambino:** un profilo per ogni bambino (sulla TV comparirà "Chi guarda?").
- **Cronologia:** cosa è stato visto e per quanto.
- **TV:** TV collegate (con **Scollega**), lingua, chiave YouTube.

---

## Domande frequenti

- **"Google non ha verificato questa app"** → premi **Continua** (o *Avanzate* → *Vai a Tubotì*). Tubotì è gratuito e Google non lo ha ancora verificato.
- **La TV chiede di nuovo il codice** → succede se togli l'accesso a Tubotì dal tuo account Google o se scolleghi la TV dal telefono: inquadra il QR e rifai il codice.
- **Cosa vede Tubotì del mio Drive?** Solo i file che crea lui nella cartella "Tubotì". Non vede nient'altro.
- **Costa qualcosa?** No. La chiave YouTube è tua e gratuita (10.000 unità al giorno, più che sufficienti).
- **Nel mio Google Cloud c'è un progetto "Tuboti" (o "TuboTV", il nome di prima): cos'è?** L'ha creato Tubotì per la **tua chiave YouTube**. **Non cancellarlo**, altrimenti i video smettono di caricarsi (in quel caso: sul telefono → scheda **TV** → **Cambia chiave**).
- **Privacy:** Tubotì non ha server: telefono e TV parlano direttamente con Google (Drive e YouTube). Dettagli nell'[informativa privacy](https://carlocal.github.io/tubotv/privacy.html).

---

## Guida tecnica (per chi installa da sé)

<details>
<summary>Apri</summary>

### Com'è fatto
| Cartella | Cosa c'è |
|---|---|
| `web/` | L'app: `genitore/` (telefono), `tv/` (TV), `player.html` (lettore YouTube), `common/` (codice comune), `tests/` (test automatici) |
| `tizen/` | Samsung: `config.xml` e `shell/` (il "guscio" che apre l'app da GitHub Pages; se trova TizenBrew apre il modulo) |
| `tizenbrew/` | Modulo TizenBrew (`package.json`, `userScript.js`): gestisce la pubblicità nel lettore YouTube. Lo stesso script lo usa l'app Android |
| `android/` | Android TV / Google TV: app Java minima con WebView, puntatore e script della pubblicità (`AdModule.java`) |
| `tools/` | Script PowerShell (vedi sotto) |
| `.github/workflows/pages.yml` | Pubblica `web/` su GitHub Pages a ogni modifica di `main` |

**Come funziona:** l'app vera è una pagina web su GitHub Pages. Le app TV (Samsung e Android) sono "gusci" leggeri che la aprono: ogni modifica pubblicata arriva sulle TV alla prossima accensione, senza reinstallare. I dati di ogni famiglia stanno nel **suo** Google Drive (cartella "Tubotì", permesso `drive.file`); ogni famiglia crea al primo avvio la **sua** chiave YouTube nel **suo** Google Cloud.

### Script in `tools/`
| Script | A cosa serve |
|---|---|
| `install-git.ps1` | Git e GitHub CLI portatili (poi `tools\gh.cmd auth login`) |
| `publish-github.ps1` | Prima pubblicazione: crea il repository, salva gli identificativi Google nelle impostazioni, attiva Pages |
| `install-tizen.ps1`, `tizen-pkg.ps1` | Tizen Studio ed estensioni Samsung |
| `build-tizen.ps1` | Pacchetto Samsung (guscio) e installazione sulla TV |
| `install-android.ps1` | Java 17 e Android SDK portatili (`-Emulator` per l'emulatore Google TV, `-Uninstall` per toglierli) |
| `build-android.ps1` | APK Android TV firmato (`-AllowHttp` solo per prove con un server locale) |
| `run-emulator.ps1` | Avvia l'emulatore Google TV |
| `make-icons.ps1` | Icone e banner dal logo (`web/common/logo.svg`) |
| `make-qr.js` | QR code delle guide (`web/img/qr/`) |
| `tizenbrew-patch.js` | Corregge due bug di TizenBrew 2.0.5 (avvio automatico, apertura da altra app) |

### Pubblicare la propria copia
1. Fai un **fork** del repository e attiva **GitHub Pages** (Settings → Pages → *GitHub Actions*).
2. Crea un progetto su **Google Cloud** e attiva: Google Drive API, Cloud Resource Manager API, Service Usage API, API Keys API.
3. **Google Auth Platform**:
   - schermata di consenso: pubblico *Esterno*, pagina iniziale `https://<utente>.github.io/<repo>/`, informativa `…/privacy.html`;
   - due client OAuth: *Applicazione web* con origine `https://<utente>.github.io` (e `http://localhost:8080` per le prove) e *TV e dispositivi con input limitato*;
   - **Pubblico → Pubblica app** ("In produzione"): senza questo l'accesso della TV scade ogni 7 giorni.
4. Nel repository → Settings → Secrets and variables → Actions:
   variabili `TITUBO_WEB_CLIENT_ID`, `TITUBO_TV_CLIENT_ID`; segreto `TITUBO_TV_CLIENT_SECRET`
   (oppure lancia `tools\publish-github.ps1`, che li prende da `tizen\config.tv.js`).
5. Ogni push su `main` pubblica l'app su `https://<utente>.github.io/<repo>/`.

Gli identificativi Google **non** sono nel codice: `web/common/config.js` e `tizen/config.tv.js` sono esclusi da git (modello: `web/common/config.example.js`).

### Samsung TV
1. TV: app **App** → digita `12345` → **Developer mode On** → IP del PC → riavvia la TV.
2. PC: `tools\install-tizen.ps1`, poi `tools\tizen-pkg.ps1 install --accept-license TV-SAMSUNG-Public-WebAppDevelopment,cert-add-on`.
3. Certificate Manager: profilo **Samsung → TV** chiamato `Tubo` (con il DUID della TV).
4. `powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -TvIp <IP della TV>`
   Crea il **guscio** che apre l'app da GitHub Pages (indirizzo preso dal repository collegato, oppure `-AppUrl`). Con `-Full` mette invece tutta l'app nel pacchetto.
   Se sulla TV c'è **TizenBrew**, l'icona Tubotì apre direttamente il modulo `gh/<utente>/<repo>@main/tizenbrew` (`-NoTizenBrew` per non farlo).
5. **TizenBrew corretto** (facoltativo): scarica `TizenBrewStandalone-Old.wgt` dalle [release di TizenBrew](https://github.com/reisxd/TizenBrew/releases), estrailo, `node tools\tizenbrew-patch.js <cartella>`, togli `author-signature.xml` e `signature1.xml`, poi `tizen package -t wgt -s Tubo -- <cartella>` e `tizen install`. Corregge l'avvio automatico che si perde e l'errore della prima apertura dall'icona Tubotì.
6. Modulo: dopo una modifica a `tizenbrew/` svuota la cache di jsDelivr (`https://purge.jsdelivr.net/gh/<utente>/<repo>@main/tizenbrew/userScript.js`) e riapri TizenBrew.

### Android TV / Google TV
1. `tools\install-android.ps1` (Java 17 + Android SDK portatili; accetta la licenza Android SDK).
2. `tools\build-android.ps1` → `android\build\tubotv-androidtv-<versione>.apk` (versione in `android\version.txt`).
   La prima volta crea la chiave di firma in `android\signing\` (esclusa da git: **conservala**, serve per gli aggiornamenti).
3. Pubblica l'APK nelle **Releases** con il nome fisso `tubotv-androidtv.apk` (l'app controlla da sola se c'è una versione nuova) e copialo in `web/tv.apk` (l'indirizzo corto da scrivere in Downloader).
4. La pubblicità: l'app inserisce nella pagina del lettore YouTube lo script `tizenbrew/userScript.js` (scaricato da jsDelivr, con una copia salvata nell'app). Prova: `build-android.ps1 -AppUrl https://<utente>.github.io/<repo>/tests/` apre `web/tests/tv/`, che mostra cosa riporta lo script.

### Prove sul computer
`python -m http.server 8080 --directory web` → http://localhost:8080/tv/ , /genitore/ , /tests/
Con `web/common/config.js` vuoto (copia di `config.example.js`) tutto gira in **modalità prova**, con dati finti.

</details>
