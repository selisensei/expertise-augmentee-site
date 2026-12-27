/* « Adapter » (24/12/2026) : le lecteur règle l'affichage d'un simulateur, le présente à son client, ou en garde l'adresse en favori.
   Les réglages tiennent dans l'ancre (#…ea-vue=g1-ot), que le navigateur n'envoie jamais au serveur. Rien n'est enregistré, DOM pur. */
(function () {
  "use strict";
  /* Code : la disposition (c, g, e), la taille (0, 1, 2), puis les parties masquées. */
  var MASQUES = { f: ["sans-figures", "Les graphiques"], t: ["sans-tableaux", "Les tableaux"], o: ["sans-origines", "L’origine des chiffres"],
    e: ["sans-exemples", "Les exemples types"], c: ["sans-conseils", "Le conseil du guide"] };
  var DISPOSITIONS = [["c", "Côte à côte"], ["g", "Résultat en grand"], ["e", "L’un sous l’autre"]];
  var TAILLES = [["0", "Normal"], ["1", "Grand"], ["2", "Très grand"]];
  var NEUTRE = "c0";

  /* Un code inconnu ou abîmé redonne l'affichage de départ. */
  function lireVue(ancre) {
    var m = /[#&]ea-vue=([cge])([012])(?:-([ftoec]{1,5}))?(?=&|$)/.exec(String(ancre || ""));
    return m ? { disposition: m[1], taille: m[2], masques: Object.keys(MASQUES).filter(function (k) { return (m[3] || "").indexOf(k) !== -1; }) } : null;
  }
  function ecrireVue(vue) { return vue.disposition + vue.taille + (vue.masques.length ? "-" + vue.masques.join("") : ""); }
  /* L'adresse à garder : les valeurs du lecteur s'il le veut, puis son affichage. */
  function adresse(page, scenario, vue) {
    var code = ecrireVue(vue), morceaux = [];
    if (scenario) { morceaux.push("s=" + scenario); }
    if (code !== NEUTRE) { morceaux.push("ea-vue=" + code); }
    return page + (morceaux.length ? "#" + morceaux.join("&") : "");
  }

  var api = { lireVue: lireVue, ecrireVue: ecrireVue, adresse: adresse };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ADAPTER = api; }
  if (typeof document === "undefined") { return; }

  var atelier = document.querySelector(".atelier-simulateur"), form = document.getElementById("formulaire"), J = window.EA_JUSTIFICATIF;
  if (!atelier || !form || !window.EA || document.querySelector("#alerte-calcul:not([hidden])") || !J || !J.scenario || J.estModeEmbed(window.location.search, window.location.hash) || (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue)) { return; }
  var el = window.EA.el, racine = document.documentElement, page = window.location.href.split("#")[0];
  /* Un fichier, une liste ou un texte libre ne tient pas dans une adresse : ces outils n'y gardent que l'affichage. */
  var sansValeurs = Boolean(form.querySelector("textarea, input[type=file]"));
  var vue = lireVue(window.location.hash) || { disposition: atelier.getAttribute("data-disposition") || "c", taille: "0", masques: [] };

  function appliquer() {
    atelier.classList.toggle("dispo-grand", vue.disposition === "g");
    atelier.classList.toggle("dispo-empile", vue.disposition === "e");
    racine.classList.toggle("texte-1", vue.taille === "1");
    racine.classList.toggle("texte-2", vue.taille === "2");
    Object.keys(MASQUES).forEach(function (k) { atelier.classList.toggle(MASQUES[k][0], vue.masques.indexOf(k) !== -1); });
    /* Un lien déjà suivi garde l'ancien affichage dans son adresse : il prend le nouveau. */
    document.querySelectorAll('a[href*="#ea-vue="]').forEach(poser);
  }
  /* L'affichage choisi, écrit dans l'adresse d'un lien. L'affichage de départ n'y laisse rien. */
  function poser(lien) {
    var code = ecrireVue(vue);
    lien.hash = code === NEUTRE ? "" : "ea-vue=" + code;
  }
  appliquer();

  function bouton(texte, attrs, geste) {
    var b = el("button", Object.assign({ type: "button" }, attrs), texte);
    b.addEventListener("click", geste);
    return b;
  }
  function groupe(titre, choix, champ) {
    var boutons = choix.map(function (c) {
      return bouton(c[1], { "data-choix": c[0] }, function () { vue[champ] = c[0]; appliquer(); marquer(); });
    });
    function marquer() { boutons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-choix") === vue[champ])); }); }
    marques.push(marquer);
    return el("fieldset", { "data-groupe": champ }, el("legend", null, titre), el("div", { "class": "adapter-choix" }, boutons));
  }
  var marques = [];
  function toutMarquer() { marques.forEach(function (f) { f(); }); }

  /* Seules les parties que cet outil possède vraiment sont proposées. */
  var presentes = { f: ".figure-outil, .courbe", t: ".lecture-vue table", o: ".origines", e: ".atelier-scenarios", c: ".mascotte-calcul" };
  var lignes = Object.keys(MASQUES).map(function (k) {
    var case_ = el("input", { type: "checkbox", "data-partie": k });
    case_.addEventListener("change", function () {
      vue.masques = Object.keys(MASQUES).filter(function (x) { return x === k ? !case_.checked : vue.masques.indexOf(x) !== -1; });
      appliquer();
    });
    marques.push(function () { case_.checked = vue.masques.indexOf(k) === -1; });
    return { cle: k, noeud: el("label", null, case_, el("span", null, MASQUES[k][1])) };
  });
  function proposer() { lignes.forEach(function (l) { l.noeud.hidden = !atelier.querySelector(presentes[l.cle]); l.noeud.style.display = l.noeud.hidden ? "none" : ""; }); }

  var statut = el("p", { role: "status" });
  function garder(avecValeurs) {
    var lien = adresse(page, avecValeurs ? J.scenario() : "", vue);
    try { window.history.replaceState(null, "", lien); } catch (_e) { statut.textContent = "Votre navigateur refuse de changer l’adresse de cette page."; return; }
    statut.textContent = "L’adresse de la page est prête. Ajoutez-la à vos favoris (Ctrl + D, ou le menu de votre téléphone)."
      + (avecValeurs ? " Vos montants sont dans cette adresse : toute personne qui l’a peut les lire, et votre navigateur la garde dans son historique." : "");
  }
  var panneau = el("div", { "class": "adapter-panneau", id: "adapter-panneau", role: "group", "aria-label": "Adapter l’affichage", hidden: true },
    groupe("Disposition", DISPOSITIONS, "disposition"),
    groupe("Taille du texte", TAILLES, "taille"),
    el("fieldset", null, el("legend", null, "Afficher"), lignes.map(function (l) { return l.noeud; })),
    el("fieldset", null, el("legend", null, "Retrouver cette page"),
      el("div", { "class": "adapter-choix" },
        sansValeurs ? null : bouton("Garder mes chiffres et mon affichage", { "data-adresse": "valeurs" }, function () { garder(true); }),
        bouton("Garder mon affichage seul", { "data-adresse": "affichage" }, function () { garder(false); }),
        bouton("Revenir au départ", { "data-adresse": "depart" }, revenir)),
      el("p", null, "Rien n’est enregistré sur ce site : votre page tient dans une adresse, à mettre en favori."), statut));
  function revenir() {
    vue = { disposition: atelier.getAttribute("data-disposition") || "c", taille: "0", masques: [] };
    appliquer();
    toutMarquer();
    if (window.EA_ATELIER) { window.EA_ATELIER.revenirExemple(form); }
    try { window.history.replaceState(null, "", page); } catch (_e) { /* L'adresse reste comme elle est. */ }
    /* Un fichier n'a pas de valeur de départ : son résultat reste, que ce soit celui du lecteur ou celui de l'exemple. */
    statut.textContent = !form.querySelector("input[type=file]") ? "L’affichage et les valeurs d’exemple sont revenus."
      : "L’affichage de départ est revenu." + (document.getElementById("resultat").hidden ? "" : " Le résultat du contrôle reste affiché.");
  }
  toutMarquer();
  var ouvrir = bouton("Adapter l’affichage", { "class": "secondaire", "aria-expanded": "false", "aria-controls": "adapter-panneau" }, function () {
    panneau.hidden = !panneau.hidden;
    ouvrir.setAttribute("aria-expanded", String(!panneau.hidden));
    proposer();
  });
  var presenter = bouton("Présenter à mon client", { "class": "secondaire", "data-presenter": "", hidden: true }, entrer);
  var barre = el("div", { "class": "adapter-barre" }, ouvrir, presenter);
  /* Sur téléphone, la saisie et la réponse passent avant les réglages d'affichage. */
  atelier[window.matchMedia("(max-width: 62rem)").matches ? "append" : "prepend"](el("div", { "class": "adapter" }, barre, panneau));
  /* La comparaison (dossier-croise.js) pose ici ses deux gestes. */
  api.barre = barre;
  document.dispatchEvent(new CustomEvent("ea:adapter"));

  /* « Présenter » : la lecture client en grand, avec les réglages. Il faut une réponse et sa lecture client. */
  var avant = null, sortie = bouton("Quitter la présentation", { "class": "presentation-sortie" }, sortir);
  function lecture(nom) { var b = atelier.querySelector('[data-lecture="' + nom + '"]'); if (b) { b.click(); } }
  function entrer() {
    var ouverte = atelier.querySelector('[data-lecture][aria-pressed="true"]');
    avant = ouverte ? ouverte.getAttribute("data-lecture") : "dossier";
    document.body.classList.add("mode-presentation");
    document.body.appendChild(sortie);
    lecture("client");
    window.scrollTo(0, 0);
    sortie.focus({ preventScroll: true });
  }
  function sortir() {
    if (!avant) { return; }
    document.body.classList.remove("mode-presentation");
    sortie.remove();
    lecture(avant);
    avant = null;
    presenter.focus();
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && avant) { sortir(); } });
  function suivre() { presenter.hidden = !avant && !atelier.querySelector('[data-lecture="client"]'); }
  new MutationObserver(suivre).observe(document.getElementById("resultat-contenu"), { childList: true });
  suivre();

  /* Un favori ouvert dans l'onglet où l'outil est déjà affiché : ses valeurs et son affichage reviennent. */
  window.addEventListener("hashchange", function () {
    var h = window.location.hash, lue = lireVue(h);
    if (lue) { vue = lue; appliquer(); toutMarquer(); }
    if (/^#s=(?!ea-client=)/.test(h)) { J.restaurer(h); }
  });
  /* L'affichage choisi suit le lecteur d'un simulateur à l'autre, par l'adresse seulement. */
  document.addEventListener("click", function (e) {
    var lien = e.target instanceof Element && e.target.closest("a[href]");
    if (!lien || ecrireVue(vue) === NEUTRE || lien.hash || lien.origin !== window.location.origin || !/\/outils\/(?!index)[a-z0-9-]+\.html$/.test(lien.pathname)) { return; }
    poser(lien);
  }, true);
})();
