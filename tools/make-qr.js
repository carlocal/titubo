/*
 * Tubotì - genera i QR code delle guide (web/img/qr/*.svg) con la stessa libreria dell'app
 * (web/common/qrcode.min.js, qrcode-generator, licenza MIT).
 * Uso: node tools/make-qr.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const lib = fs.readFileSync(path.join(root, "web", "common", "qrcode.min.js"), "utf8");
const sandbox = {};
vm.runInNewContext(lib + "\nthis.qrcode = qrcode;", sandbox);
const qrcode = sandbox.qrcode;

const SITE = "https://carlocal.github.io/tubotv/";
const CODES = {
  "genitore": SITE + "genitore/",                                              // app del genitore
  "installa": SITE + "installa/",                                              // guida (IT)
  "install-en": SITE + "en/install/",                                          // guida (EN)
  "apk": SITE + "tv.apk",                                                      // app Android TV
  "downloader": "https://play.google.com/store/apps/details?id=com.esaba.downloader",
  "sendfiles": "https://play.google.com/store/apps/details?id=com.yablio.sendfilestotv"
};

const outDir = path.join(root, "web", "img", "qr");
fs.mkdirSync(outDir, { recursive: true });
for (const name of Object.keys(CODES)) {
  const qr = qrcode(0, "M");
  qr.addData(CODES[name]);
  qr.make();
  // SVG scalabile, nero su bianco con margine: si legge bene anche stampato o da un altro schermo.
  let svg = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });
  svg = svg.replace("<svg ", '<svg role="img" aria-label="QR: ' + CODES[name] + '" ');
  fs.writeFileSync(path.join(outDir, name + ".svg"), svg + "\n");
  console.log(name + ".svg -> " + CODES[name]);
}
