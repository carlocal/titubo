# Tubotì

> 🤖 Developed with **Claude Opus 5.5** by Anthropic: code, TV and phone apps, tests and guide.

**YouTube for kids, with only the channels chosen by parents.**
🇮🇹 [Guida in italiano](README.md)

<img src="web/common/logo.svg" width="140" alt="Tubotì logo">

- 📱 On your **smartphone** you choose which channels and videos to watch, and which not.
- 📺 On the **TV** (Samsung, Android TV, Google TV) kids see only that, **with no unexpected suggestions**: no free search, no recommended videos, no autoplay.
- 🔒 **Free and serverless**: data lives in **your** Google Drive and uses **your** YouTube quota. No subscription, nobody else's server.

## How it works

**1. Install the app on your smartphone and TV.** On the phone it opens in the browser and can be added to the Home screen; the TV (Samsung, Android TV, Google TV) is linked once, by scanning a QR code.

**2. Choose the right content for each child.** For each child you pick the channels and turn on only the series you want to show, for example the seasons of *Art Attack Italiano*.

<img src="web/img/phone-artattack.jpg" width="260" alt="The phone app: the Art Attack Italiano channel with seasons 5 and 6 turned on">

**3. Watch them together on the TV.** The TV shows only what you chose: no inappropriate or unexpected suggestions, no autoplay.

<img src="web/img/tv-artattack.jpg" width="640" alt="The TV: a simple page with only the Art Attack Italiano channel">

## Why Tubotì

YouTube and YouTube Kids choose what to show children with an algorithm built for one precise goal: keeping them in front of the screen as long as possible, maximising views. Video thumbnails, the choice of colours and shapes, autoplay: they are all techniques designed to push the numbers up, not to offer chosen content. Any form of control in a system like this is short-lived: creators with kid-bait content will always be rewarded (and with AI-generated content, increasingly so).

**Tubotì aims to be a mindful alternative.** No recommended videos without an upstream selection, no autoplay: we parents choose the channels on their TV, calmly and without them around, and then we watch together. Breaking the cycle of suggestions and the race for views is necessary to make mindful choices and give the time spent in front of the TV, which we hope will keep shrinking, nobler reasons: **fun and curiosity**.

---

## What you need

- A **Google account** (Gmail).
- A **phone** (Android or iPhone).
- A **TV**: Android TV / Google TV. **Samsung: for now only for people comfortable with computers** (you need a PC and a personal Samsung certificate, see below).
- **Tubotì isn't verified by Google yet**: Google will show a warning (tap **Continue**, see below) and for now it allows at most 100 families.
  > 👪 **Families: 1 / 100** — counts those who created the automatic YouTube key; the number comes from the Google Cloud Console and is updated by hand (last check: 14 Dec 2026).

---

## 1. On the phone (5 minutes)

1. Open **https://carlocal.github.io/tubotv/genitore/**
2. Install the page as an app:
   - **Android (Chrome):** menu ⋮ → **Install app** (or *Add to Home screen*).
   - **iPhone (Safari):** Share button → **Add to Home Screen**.
3. Choose the **language**.
4. Tap **Sign in with Google** and pick your account.
   > ⚠️ Google will show **"Google hasn't verified this app"**. That's normal until Google verifies Tubotì: tap **Continue** (or **Advanced** → **Go to Tubotì**). Then **keep the permissions ticked** and tap **Continue**.
5. **Set up YouTube** → tap **Create my key**.
   - Google asks for a Google Cloud permission: again **Continue** and keep it ticked.
   - If it says *"accept the Google Cloud terms"*: open the link, tap **Agree**, go back to Tubotì and tap **Create my key** again.
   - In a few seconds Tubotì creates a free YouTube key that is **yours**.
6. Add channels: type the channel's **@handle** (e.g. `@artattackitaliano8218`) → **Approve** → **turn on the series** you want to show.
   - If a channel posts all kinds of videos but has one series you like, choose **Series** and paste the series link (the one with `list=`) → **Approve**. With **🏠 Show on the home screen** the series appears on the TV with its own picture, instead of the channel (this works for any channel's series).

Done! Tubotì created a **"Tubotì"** folder in your Google Drive: **don't delete it**, it holds your choices.

> 📤 **Sharing with other families:** in the **Channels** tab tap **Share**: you send a link (WhatsApp, email…) with the channels and series picked for that child. Whoever opens it in their Tubotì sees them and adds them as a new child with one tap. Times and minutes aren't shared.

> 💻 **From a PC too:** open the same address (**https://carlocal.github.io/tubotv/genitore/**) and sign in with the same Google account. On a wide screen you get the menu on the left and the **TV preview** always visible on the right, updated after every change. Phone and PC see the same choices.

---

## 2. On the TV

### Android TV / Google TV (Sony Bravia, Philips, TCL, Chromecast with Google TV…)

1. **Turn on developer options** (once):
   Settings → System → About → press **Build** (or *Android TV OS build*) **7 times**.
2. From the TV's Play Store install the **Downloader** app (by AFTVnews).
3. Settings → Apps → Security & restrictions → **Unknown sources** → allow **Downloader**.
4. Open Downloader and type this address:
   **`https://github.com/carlocal/tubotv/releases/latest/download/tubotv-androidtv.apk`**
   → download → **Install** → **Open**.
5. The TV shows a **code** with a **QR**. With your phone **scan the QR** (or go to **google.com/device**) and type the code.
   Pick **the same Google account** as on the phone.
   > ⚠️ Here too Google will say the app isn't verified: tap **Continue** and allow.
6. Tubotì is ready. You'll find it among the TV's apps.

When a new version comes out, Tubotì asks you by itself: press **Install**.

### Samsung TV (Tizen)

> ⚠️ **For now Samsung is only for people comfortable with computers.** Tubotì isn't in the Samsung app store, and Samsung doesn't allow installing outside apps in a simple way.

You need a Windows PC with **Tizen Studio**, the TV in **developer mode** and a **personal Samsung certificate** tied to your own TV (each family must create its own: one made for another TV won't work). See the [technical guide](#technical-guide-do-it-yourself) below. Once installed, Tubotì updates by itself.

---

## 3. Everyday use

| Remote | In lists | In a video |
|---|---|---|
| Arrows | move the selection | ◀ ▶ = back/forward 10 s · ▲ ▼ = menu |
| OK | opens | pause / play |
| Back | goes back (from home: exits) | back to the list |

In the **video menu** (▲ ▼): pause, ♥ favourite, **subtitles**, **speed**, exit.

**Ads.** Tubotì uses YouTube's official player, so ads may appear (we don't bypass them: those are YouTube's rules).
- **Android TV / Google TV:** when **"Skip"** appears, open the video menu → **🖱 Pointer** → move the arrow with the remote's arrows → **OK** to tap *Skip*. **Back** closes the pointer.
- **Samsung:** plug a **mouse** (USB or Bluetooth) into the TV and click *Skip*.

From the phone:
- **Channels:** approve channels and turn series on; new episodes arrive by themselves. Tap a series to **hide** single episodes.
- **Rules:** minutes per day, hours, Shorts filter.
- **＋ Child:** one profile per child (the TV will ask "Who's watching?").
- **History:** what was watched and for how long.
- **TV:** connected TVs (with **Disconnect**), language, YouTube key.

---

## FAQ

- **"Google hasn't verified this app"** → tap **Continue** (or *Advanced* → *Go to Tubotì*). Tubotì is free and Google hasn't verified it yet.
- **The TV asks for the code again** → this happens if you remove Tubotì's access from your Google account or disconnect the TV from the phone: scan the QR and enter the code again.
- **What does Tubotì see in my Drive?** Only the files it creates in the "Tubotì" folder. Nothing else.
- **Does it cost anything?** No. The YouTube key is yours and free (10,000 units a day, more than enough).
- **There's a "Tuboti" (or "TuboTV", the old name) project in my Google Cloud: what is it?** Tubotì created it for **your YouTube key**. **Don't delete it**, or videos stop loading (if that happens: on the phone → **TV** tab → **Change key**).
- **Privacy:** Tubotì has no server: phone and TV talk directly to Google (Drive and YouTube). Details in the [privacy policy](https://carlocal.github.io/tubotv/privacy.html).

---

## Technical guide (do it yourself)

<details>
<summary>Open</summary>

### How it's built
| Folder | Contents |
|---|---|
| `web/` | The app: `genitore/` (phone), `tv/` (TV), `player.html` (YouTube player), `common/` (shared code), `tests/` (automatic tests) |
| `tizen/` | Samsung: `config.xml` and `shell/` (the "shell" that opens the app from GitHub Pages) |
| `android/` | Android TV / Google TV: minimal Java app with WebView and pointer |
| `tools/` | PowerShell scripts (see below) |
| `.github/workflows/pages.yml` | Publishes `web/` to GitHub Pages on every change to `main` |

**How it works:** the real app is a web page on GitHub Pages. The TV apps (Samsung and Android) are light "shells" that open it: every published change reaches the TVs the next time they turn on, without reinstalling. Each family's data lives in **its own** Google Drive ("Tubotì" folder, `drive.file` permission); on first run each family creates **its own** YouTube key in **its own** Google Cloud.

### Scripts in `tools/`
| Script | What it does |
|---|---|
| `install-git.ps1` | Portable Git and GitHub CLI (then `tools\gh.cmd auth login`) |
| `publish-github.ps1` | First publish: creates the repository, stores the Google IDs in its settings, turns on Pages |
| `install-tizen.ps1`, `tizen-pkg.ps1` | Tizen Studio and Samsung extensions |
| `build-tizen.ps1` | Samsung package (shell) and install on the TV |
| `install-android.ps1` | Portable Java 17 and Android SDK (`-Emulator` for the Google TV emulator, `-Uninstall` to remove them) |
| `build-android.ps1` | Signed Android TV APK (`-AllowHttp` only for tests with a local server) |
| `run-emulator.ps1` | Starts the Google TV emulator |
| `make-icons.ps1` | Icons and banner from the logo (`web/common/logo.svg`) |

### Publishing your own copy
1. **Fork** the repository and turn on **GitHub Pages** (Settings → Pages → *GitHub Actions*).
2. Create a **Google Cloud** project and enable: Google Drive API, Cloud Resource Manager API, Service Usage API, API Keys API.
3. **Google Auth Platform**:
   - consent screen: audience *External*, home page `https://<user>.github.io/<repo>/`, privacy policy `…/privacy.html`;
   - two OAuth clients: *Web application* with origin `https://<user>.github.io` (and `http://localhost:8080` for testing) and *TVs and Limited Input devices*;
   - **Audience → Publish app** ("In production"): otherwise the TV's access expires every 7 days.
4. In the repository → Settings → Secrets and variables → Actions:
   variables `TITUBO_WEB_CLIENT_ID`, `TITUBO_TV_CLIENT_ID`; secret `TITUBO_TV_CLIENT_SECRET`
   (or run `tools\publish-github.ps1`, which reads them from `tizen\config.tv.js`).
5. Every push to `main` publishes the app to `https://<user>.github.io/<repo>/`.

The Google IDs are **not** in the code: `web/common/config.js` and `tizen/config.tv.js` are excluded from git (template: `web/common/config.example.js`).

### Samsung TV
1. TV: **Apps** → type `12345` → **Developer mode On** → PC's IP → restart the TV.
2. PC: `tools\install-tizen.ps1`, then `tools\tizen-pkg.ps1 install --accept-license TV-SAMSUNG-Public-WebAppDevelopment,cert-add-on`.
3. Certificate Manager: **Samsung → TV** profile named `Tubo` (with the TV's DUID).
4. `powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -TvIp <TV IP>`
   Builds the **shell** that opens the app from GitHub Pages (address taken from the linked repository, or `-AppUrl`). With `-Full` it puts the whole app in the package instead.

### Android TV / Google TV
1. `tools\install-android.ps1` (portable Java 17 + Android SDK; accepts the Android SDK license).
2. `tools\build-android.ps1` → `android\build\tubotv-androidtv-<version>.apk` (version in `android\version.txt`).
   The first time it creates the signing key in `android\signing\` (excluded from git: **keep it**, it's needed for updates).
3. Publish the APK in **Releases** with the fixed name `tubotv-androidtv.apk`: the app checks for new versions by itself.

### Testing on a computer
`python -m http.server 8080 --directory web` → http://localhost:8080/tv/ , /genitore/ , /tests/
With an empty `web/common/config.js` (copy of `config.example.js`) everything runs in **demo mode** with fake data.

</details>
