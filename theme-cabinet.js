/* Simulateur aux couleurs d'un cabinet, en mode intégré. Le nom et la couleur sont dans l'ancre de l'adresse
   (#couleur=…&cabinet=…) : le navigateur ne l'envoie jamais au serveur. Pure DOM, 0 cookie. */
(function () {
  "use strict";

  function rvb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    return m ? [0, 2, 4].map(function (i) { return parseInt(m[1].slice(i, i + 2), 16); }) : null;
  }
  function enHex(c) { return "#" + c.map(function (x) { return ("0" + Math.round(x).toString(16)).slice(-2); }).join("").toUpperCase(); }
  function luminance(c) {
    var l = c.map(function (x) { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  }
  function contraste(a, b) {
    var x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function vers(c, cible, part) { return c.map(function (x) { return x + (cible - x) * part; }); }

  /* Trois teintes tirées d'une seule couleur, toujours lisibles : boutons et liens à 4,5:1 sur blanc et sur le fond clair, texte à 12:1. */
  function palette(hex) {
    var base = rvb(hex);
    if (!base) { return null; }
    var clair = vers(base, 255, 0.9), vif = base, fonce, i;
    for (i = 0; i <= 100 && contraste(vif, clair) < 4.6; i += 1) { vif = vers(base, 0, i / 100); }
    fonce = vif;
    for (i = 0; i <= 100 && contraste(fonce, clair) < 12; i += 1) { fonce = vers(vif, 0, i / 100); }
    return { vif: enHex(vif), fonce: enHex(fonce), clair: enHex(clair), ajustee: enHex(vif) !== enHex(base) };
  }
  /* \p{C} : caractères de contrôle, invisibles ou qui inversent le sens de lecture. */
  function nettoyerNom(nom) { return Array.from(String(nom || "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim()).slice(0, 60).join("").trim(); }
  function ancre(couleur, nom) {
    var morceaux = [], c = rvb(couleur), n = nettoyerNom(nom);
    if (c) { morceaux.push("couleur=" + enHex(c).slice(1)); }
    if (n) { morceaux.push("cabinet=" + encodeURIComponent(n).replace(/'/g, "%27")); }
    return morceaux.length ? "#" + morceaux.join("&") : "";
  }
  function lire(hash) {
    var p = new URLSearchParams(String(hash || "").replace(/^#/, ""));
    return { couleur: rvb(p.get("couleur")) ? "#" + p.get("couleur").toUpperCase() : "", cabinet: nettoyerNom(p.get("cabinet")) };
  }

  /* Une ancre de navigation (#resultat) ne dit rien du cabinet : le thème en place reste. Une ancre vide le retire. */
  function concerne(hash) { return !/^#./.test(hash || "") || /[#&](couleur|cabinet)=/.test(hash); }

  var api = { palette: palette, ancre: ancre, lire: lire, concerne: concerne, courante: "", contraste: function (a, b) { return contraste(rvb(a), rvb(b)); } };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_THEME = api; }
  if (typeof document === "undefined" || !/[?&]embed=1(?:&|$)/.test(window.location.search)) { return; }

  function appliquer() {
    if (!concerne(window.location.hash)) { return; }
    var t = lire(window.location.hash), p = palette(t.couleur), racine = document.documentElement.style;
    api.courante = ancre(t.couleur, t.cabinet);
    [["--trajectoire", "vif"], ["--nuit", "fonce"], ["--brume", "clair"]].forEach(function (v) {
      if (p) { racine.setProperty(v[0], p[v[1]]); } else { racine.removeProperty(v[0]); }
    });
    var nom = document.querySelector(".cabinet-nom"), titre = document.querySelector("main h1");
    if (!t.cabinet) { if (nom) { nom.remove(); } return; }
    if (!nom && titre) {
      nom = document.createElement("p");
      nom.className = "cabinet-nom";
      titre.before(nom);
    }
    if (nom) { nom.textContent = t.cabinet; }
  }
  window.addEventListener("hashchange", appliquer);
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", appliquer); }
  appliquer();
})();
