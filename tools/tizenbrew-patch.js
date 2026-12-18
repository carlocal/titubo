/*
 * Tubotì - corregge due bug di TizenBrew 2.0.5 (servizio, file service-nextgen/service/dist/index.js).
 *
 * TizenBrew (https://github.com/reisxd/TizenBrew) è software libero GPL-3.0 di Reis Can: questa
 * correzione si applica al suo pacchetto ufficiale ed è distribuita con la stessa licenza.
 * Diagnosi e correzione: issue #151 del repository TizenBrew (SergioazCosta, giuliowishermes).
 *
 *  1. Avvio automatico perso: dopo il riavvio in debug il segnale "avvia il modulo"
 *     (CanLaunchModules) partiva verso la finestra vecchia, già chiusa. Ora aspetta la finestra
 *     nuova (evento Ready) e viene consegnato lì.
 *  2. Apertura di un modulo da un'altra app (app control):
 *     a) al primo avvio la lista dei moduli non è ancora caricata: si aspetta che lo sia;
 *     b) la richiesta non veniva mai cancellata e "restava appiccicata" ai lanci successivi.
 *
 * Uso: node tools/tizenbrew-patch.js <cartella del pacchetto TizenBrew estratto>
 */
"use strict";
const fs = require("fs");
const path = require("path");

const dir = process.argv[2];
if (!dir) { console.error("Uso: node tools/tizenbrew-patch.js <cartella TizenBrew estratta>"); process.exit(1); }
const file = path.join(dir, "service-nextgen", "service", "dist", "index.js");
let src = fs.readFileSync(file, "utf8");

if (src.indexOf("TUBOTI-PATCH") >= 0) { console.log("Già corretto."); process.exit(0); }

function replaceOnce(label, from, to) {
  const n = src.split(from).length - 1;
  if (n !== 1) { console.error("Punto non trovato (o non unico) per: " + label + " (trovati " + n + ")"); process.exit(2); }
  src = src.replace(from, () => to);
  console.log("ok: " + label);
}

// 1. CanLaunchModules solo alla finestra pronta
replaceOnce("1 - consegna al Ready (invio)",
  "function sendClientInformation(clientConn, data) {\n",
  "function sendClientInformation(clientConn, data) {\n" +
  "  // TUBOTI-PATCH: CanLaunchModules (9) solo a una finestra pronta, altrimenti in attesa del Ready.\n" +
  "  if (data && data.type === 9) {\n" +
  "    var readyConn = clientConn.get('wsConn');\n" +
  "    if (readyConn && readyConn.isReady && readyConn.connection && readyConn.connection.readyState === WebSocket.OPEN) {\n" +
  "      setTimeout(function () { readyConn.send(data); }, 500);\n" +
  "    } else {\n" +
  "      global.__tubotiPendingLaunch = data;\n" +
  "    }\n" +
  "    return;\n" +
  "  }\n");

replaceOnce("1 - consegna al Ready (ricezione)",
  "        case Events.Ready:\n          {\n            wsConn.isReady = true;\n            services.set('wsConn', wsConn);\n",
  "        case Events.Ready:\n          {\n            wsConn.isReady = true;\n            services.set('wsConn', wsConn);\n" +
  "            if (global.__tubotiPendingLaunch) { var pendingLaunch = global.__tubotiPendingLaunch; global.__tubotiPendingLaunch = null; wsConn.send(pendingLaunch); } // TUBOTI-PATCH\n");

// 2a. App control con lista moduli non ancora caricata
replaceOnce("2a - app control al primo avvio",
  "        case Events.AppControlData:\n          {\n            var moduleMetadata",
  "        case Events.AppControlData:\n          {\n" +
  "            if (!modulesCache) { // TUBOTI-PATCH: lista moduli non ancora pronta\n" +
  "              var acMsg = message;\n" +
  "              loadModules().then(function (m) { if (!modulesCache) modulesCache = m; ws.emit('message', acMsg); });\n" +
  "              break;\n" +
  "            }\n" +
  "            var moduleMetadata");

// 2b. Richiesta app control cancellata dopo l'uso
replaceOnce("2b - app control non appiccicato",
  "            args: appControlData.args\n          });\n          sendClientInformation(clientConn, data);\n",
  "            args: appControlData.args\n          });\n" +
  "          appControlData.module = null; appControlData.args = null; // TUBOTI-PATCH\n" +
  "          sendClientInformation(clientConn, data);\n");

fs.writeFileSync(file, src);
console.log("TizenBrew corretto: " + file);
