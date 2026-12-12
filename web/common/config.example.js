/*
 * TuboTV - configurazione dell'app (uguale per tutte le famiglie).
 * Copia questo file in `config.js` (e in `tizen/config.tv.js` per la TV) e riempi i valori.
 *
 * Qui NON ci sono chiavi YouTube: ogni famiglia crea la sua al primo avvio, nel proprio account.
 * Ci sono solo gli identificativi dei client OAuth del progetto Google di TuboTV: sono pubblici
 * per natura (finiscono comunque nelle pagine web). Il "segreto" del client TV, per quel tipo di
 * client, secondo Google non è un vero segreto.
 *
 * Lasciando i valori vuoti l'app gira in "modalità prova": dati finti e salvataggio nel browser.
 */
window.TUBO_CONFIG = {
  google: {
    // Google Cloud Console → API e servizi → Credenziali → ID client OAuth "Applicazione web".
    webClientId: "",
    // ID client OAuth "TV e dispositivi con input limitato" (stesso progetto) e il suo segreto.
    tvClientId: "",
    tvClientSecret: ""
  },

  // Pagina HTTPS con il lettore YouTube (serve alla TV, che gira da file://). Vuoto = ../player.html
  playerUrl: "",

  // Ogni quanto la TV controlla le serie (minuti) e la configurazione (secondi).
  catalogRefreshMinutes: 180,
  configPollSeconds: 60
};
