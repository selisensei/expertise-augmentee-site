/* Invitation à suivre la page LinkedIn : une petite carte, après une vraie lecture. DOM pur, aucune requête extérieure, rien d'enregistré.
   Sans mémoire : seule la page par laquelle on arrive sur le site peut l'afficher (assistant.js la charge). Une page rechargée, ou un
   navigateur qui cache la page précédente, compte donc comme une arrivée.
   Elle ne prend jamais le focus, ne paraît pas dans une page remise à un client, ne bloque rien et s'efface dès qu'elle gênerait. */
(function () {
  "use strict";
  var LECTURE = 0.55, SECONDES = 20;
  var PAGES_SANS = ["404.html", "accessibilite.html", "confidentialite.html", "contact.html", "corrections.html", "mentions-legales.html", "recherche.html", "suivre.html"];

  /* L'arrivée : aucune page du site avant celle-ci. */
  function arrivee(precedente, origine) { return !precedente || (precedente + "/").indexOf(origine + "/") !== 0; }
  function permise(page) { return PAGES_SANS.indexOf(page) < 0 && page.indexOf("integrer/") !== 0; }
  function assezLu(part, secondes) { return part >= LECTURE && secondes >= SECONDES; }

  if (typeof module !== "undefined" && module.exports) { module.exports = { arrivee: arrivee, permise: permise, assezLu: assezLu }; }
  if (typeof document === "undefined") { return; }

  var script = document.currentScript, racine = script.getAttribute("data-racine") || "", guide = script.getAttribute("data-guide");
  var lien = document.querySelector('.pied-canaux a[href*="linkedin.com/company/"]');
  if (!lien || !permise(script.getAttribute("data-page") || "") || !arrivee(document.referrer, location.origin)) { return; }

  var GUIDES = {
    antoine: ["Antoine", "comptabilité et fiscalité", "L’impôt, la TVA et les comptes expliqués simplement."],
    claire: ["Claire", "juriste", "Les règles qui changent, avec des mots clairs."],
    ines: ["Inès", "gestionnaire de paie", "Ce qui change pour la paie et les salariés."],
    hugo: ["Hugo", "directeur financier", "La trésorerie et les chiffres du dirigeant."],
    auguste: ["Auguste", "veille et calendrier", "Les dates à ne pas manquer, au bon moment."]
  };
  if (!GUIDES[guide]) { guide = "auguste"; }
  var fiche = GUIDES[guide], debut = Date.now(), carte = null, minuteur = null, avant = null;

  function el(tag, attrs, enfants) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    (enfants || []).forEach(function (e) { n.appendChild(typeof e === "string" ? document.createTextNode(e) : e); });
    return n;
  }
  function part() {
    var h = document.documentElement;
    return (window.scrollY + window.innerHeight) / Math.max(1, h.scrollHeight);
  }
  function aLEcran(n) {
    var r = n.getBoundingClientRect();
    return r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
  }
  /* Une page remise à un client, montrée en réunion ou intégrée ailleurs ne porte aucun appel à s'abonner. */
  function reservee() { return /mode-embed|mode-presentation|vue-client/.test(document.documentElement.className + " " + document.body.className); }
  /* Le lecteur est occupé : un champ, l'assistant ou le menu est ouvert, ou une réponse est collée en bas. */
  function occupe() {
    var a = document.activeElement;
    return reservee() || document.hidden || (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || document.documentElement.classList.contains("assistant-ouvert") ||
      !!document.querySelector("dialog[open], .repere-lecture > button[aria-expanded=\"true\"], .reponse-boite:not(.est-vide):not(.est-lue)") ||
      Array.prototype.some.call(document.querySelectorAll(".menu-panneau"), function (n) { return !!n.checkVisibility && n.checkVisibility(); });
  }
  function finir() {
    window.removeEventListener("scroll", regarder);
    clearInterval(minuteur);
  }
  function fermer() {
    if (!carte) { return; }
    var dedans = carte.contains(document.activeElement);
    document.removeEventListener("focusin", ceder);
    document.removeEventListener("keydown", echapper);
    document.documentElement.classList.remove("invitation-ouverte");
    carte.remove(); carte = null;
    /* Fermée au clavier, elle rend la place à l'élément d'où venait le lecteur. */
    if (dedans && avant && avant.isConnected) { avant.focus({ preventScroll: true }); }
  }
  /* Un élément atteint au clavier n'est jamais caché par la carte. */
  function ceder(ev) {
    if (!carte) { return; }
    if (carte.contains(ev.target)) { if (ev.relatedTarget && !carte.contains(ev.relatedTarget)) { avant = ev.relatedTarget; } return; }
    var a = carte.getBoundingClientRect(), b = ev.target.getBoundingClientRect();
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName) || (b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top)) { fermer(); }
  }
  function echapper(ev) { if (ev.key === "Escape") { fermer(); } }
  function montrer() {
    var croix = el("button", { type: "button", "class": "invitation-fermer", "aria-label": "Fermer l’invitation" }, ["×"]);
    croix.addEventListener("click", fermer);
    carte = el("aside", { "class": "invitation", "aria-label": "Suivre la page LinkedIn" }, [
      el("img", { src: racine + "mascottes/" + guide + ".webp", width: "56", height: "56", alt: "" }),
      el("div", {}, [
        el("p", { "class": "invitation-titre" }, ["La suite se lit sur LinkedIn"]),
        el("p", {}, [fiche[2]]),
        el("p", { "class": "invitation-guide" }, [fiche[0] + ", " + fiche[1]]),
        el("a", { "class": "bouton", href: lien.href, rel: "noreferrer" }, ["Suivre la page"])
      ]), croix]);
    document.addEventListener("keydown", echapper);
    document.addEventListener("focusin", ceder);
    var feuille = el("link", { rel: "stylesheet", href: racine + "invitation.css" + (script.src.split("?")[1] ? "?" + script.src.split("?")[1] : "") });
    feuille.onload = function () { if (carte && !reservee()) { document.documentElement.classList.add("invitation-ouverte"); document.body.appendChild(carte); } };
    document.head.appendChild(feuille);
  }
  function regarder() {
    /* La même invitation, déjà lue dans la page, suffit. */
    if (Array.prototype.some.call(document.querySelectorAll(".suivre-article, .bande-linkedin"), aLEcran)) { finir(); return; }
    if (assezLu(part(), (Date.now() - debut) / 1000) && !occupe()) { finir(); montrer(); }
  }
  window.addEventListener("scroll", regarder, { passive: true });
  minuteur = setInterval(regarder, 2000);
})();
