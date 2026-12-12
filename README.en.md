# Titubo

**YouTube for kids, with only the channels mum and dad choose.**
🇮🇹 [Guida in italiano](README.md)

<img src="web/common/logo.svg" width="140" alt="Titubo logo">

- On the **phone** you choose channels and series, time limits and hours.
- On the **TV** kids see only that, with the remote. No free search, no recommended videos, no autoplay.
- Works on **Samsung TV (Tizen)** and **Android TV / Google TV** (Sony, Philips, TCL, Chromecast with Google TV…).
- It's **free**: data lives in **your** Google Drive and uses **your** YouTube quota. No subscription, nobody else's server.

---

## What you need

- A **Google account** (Gmail).
- A **phone** (Android or iPhone).
- A **TV**: Android TV / Google TV, or Samsung (on Samsung installing is more technical, see below).
- **Titubo is in testing**: for now Google only lets invited accounts in. Write to **tuboappfamily@gmail.com** with the Gmail address you'll use and you'll be added.

---

## 1. On the phone (5 minutes)

1. Open **https://carlocal.github.io/titubo/genitore/**
2. Install the page as an app:
   - **Android (Chrome):** menu ⋮ → **Install app** (or *Add to Home screen*).
   - **iPhone (Safari):** Share button → **Add to Home Screen**.
3. Choose the **language**.
4. Tap **Sign in with Google** and pick your account.
   > ⚠️ Google will show **"Google hasn't verified this app"**. That's normal while Titubo is in testing: tap **Continue** (or **Advanced** → **Go to Titubo**). Then **keep the permissions ticked** and tap **Continue**.
5. **Set up YouTube** → tap **Create my key**.
   - Google asks for a Google Cloud permission: again **Continue** and keep it ticked.
   - If it says *"accept the Google Cloud terms"*: open the link, tap **Agree**, go back to Titubo and tap **Create my key** again.
   - In a few seconds Titubo creates a free YouTube key that is **yours**.
6. Add channels: type the channel's **@handle** (e.g. `@natgeokids`) → **Approve** → **turn on the series** you want to show.

Done! Titubo created a **"Titubo"** folder in your Google Drive: **don't delete it**, it holds your choices.

---

## 2. On the TV

### Android TV / Google TV (Sony Bravia, Philips, TCL, Chromecast with Google TV…)

1. **Turn on developer options** (once):
   Settings → System → About → press **Build** (or *Android TV OS build*) **7 times**.
2. From the TV's Play Store install the **Downloader** app (by AFTVnews).
3. Settings → Apps → Security & restrictions → **Unknown sources** → allow **Downloader**.
4. Open Downloader and type this address:
   **`https://github.com/carlocal/titubo/releases/latest/download/titubo-androidtv.apk`**
   → download → **Install** → **Open**.
5. The TV shows a **code** with a **QR**. With your phone **scan the QR** (or go to **google.com/device**) and type the code.
   Pick **the same Google account** as on the phone.
   > ⚠️ Here too Google will say the app isn't verified: tap **Continue** and allow.
6. Titubo is ready. You'll find it among the TV's apps.

When a new version comes out, Titubo asks you by itself: press **Install**.

### Samsung TV (Tizen)

Samsung doesn't allow installing apps outside its store without a computer: you need **developer mode** and **Tizen Studio** on a Windows PC. It's for handy people: see the [technical guide](#technical-guide-do-it-yourself) below. Once installed, Titubo updates by itself.

---

## 3. Everyday use

| Remote | In lists | In a video |
|---|---|---|
| Arrows | move the selection | ◀ ▶ = back/forward 10 s · ▲ ▼ = menu |
| OK | opens | pause / play |
| Back | goes back (from home: exits) | back to the list |

In the **video menu** (▲ ▼): pause, ♥ favourite, **subtitles**, **speed**, exit.

**Ads.** Titubo uses YouTube's official player, so ads may appear (we don't bypass them: those are YouTube's rules).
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

- **"Google hasn't verified this app"** → tap **Continue** (or *Advanced* → *Go to Titubo*). Titubo is in testing and Google verifies it later.
- **The TV asks for the code again after a few days** → while Titubo is in testing Google expires the TV's access every 7 days: scan the QR and enter the code again.
- **What does Titubo see in my Drive?** Only the files it creates in the "Titubo" folder. Nothing else.
- **Does it cost anything?** No. The YouTube key is yours and free (10,000 units a day, more than enough).
- **Privacy:** Titubo has no server: phone and TV talk directly to Google (Drive and YouTube).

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
| `tools/` | PowerShell scripts to install tools, build and publish |
| `.github/workflows/pages.yml` | Publishes `web/` to GitHub Pages on every change |

### Publishing your own copy
1. **Fork** the repository and turn on **GitHub Pages** (Settings → Pages → *GitHub Actions*).
2. Create a **Google Cloud** project and enable: Google Drive API, Cloud Resource Manager API, Service Usage API, API Keys API.
3. **Google Auth Platform**: consent screen (External), test users, and two OAuth clients:
   - *Web application* with origin `https://<user>.github.io` (and `http://localhost:8080` for testing);
   - *TVs and Limited Input devices*.
4. In the repository → Settings → Secrets and variables → Actions:
   variables `TITUBO_WEB_CLIENT_ID`, `TITUBO_TV_CLIENT_ID`; secret `TITUBO_TV_CLIENT_SECRET`.
5. Every push to `main` publishes the app to `https://<user>.github.io/<repo>/`.

### Samsung TV
1. TV: **Apps** → type `12345` → **Developer mode On** → PC's IP → restart the TV.
2. PC: `tools\install-tizen.ps1`, then `tools\tizen-pkg.ps1 install --accept-license TV-SAMSUNG-Public-WebAppDevelopment,cert-add-on`.
3. Certificate Manager: **Samsung → TV** profile named `Tubo` (with the TV's DUID).
4. `powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -TvIp <TV IP>`

### Android TV
1. `tools\install-android.ps1` (portable Java 17 + Android SDK; accepts the Android SDK license).
2. `tools\build-android.ps1` → `android\build\titubo-androidtv-<version>.apk`.
   The first time it creates the signing key in `android\signing\` (excluded from git: **keep it**, it's needed for updates).

### Testing on a computer
`python -m http.server 8080 --directory web` → http://localhost:8080/tv/ , /genitore/ , /tests/
With an empty `web/common/config.js` (copy of `config.example.js`) everything runs in **demo mode** with fake data.

</details>
