/* Assistant en bas d'écran : questions et réponses écrites d'avance. DOM pur, aucune requête extérieure, rien d'enregistré. */
(function () {
  "use strict";

  var MOTS_VIDES = " a ai au aux avec ce ces cette client clients combien comment dans de des du elle en entreprise est et faire faut il je l la le les leur ma mes mon ne nous on ou par pas plus pour quand que quel quelle quelles quels qui quoi sa se ses si son sur un une vos votre vous y ";
  var SYNONYMES = { salarie: "salaire", embaucher: "embauche", recruter: "embauche", impaye: "retard", impayee: "retard", impayes: "retard", relance: "retard", autoentrepreneur: "micro", auto: "micro", bic: "micro", kilometre: "voiture", kilometres: "voiture", vehicule: "voiture", bail: "loyer", ilc: "loyer", rsi: "tva", ca3: "tva", ca12: "tva", dividende: "dividendes", smic: "taux", pass: "taux", bareme: "taux", baremes: "taux", licencier: "licenciement", intelligence: "ia", chatgpt: "ia", date: "echeances", dates: "echeances", calendrier: "echeances", is: "societes" };

  function mots(texte) {
    return String(texte || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ")
      .filter(function (m) { return m && MOTS_VIDES.indexOf(" " + m + " ") < 0; })
      .map(function (m) { m = Object.prototype.hasOwnProperty.call(SYNONYMES, m) ? SYNONYMES[m] : m; return m.length > 4 ? m.replace(/(?:es|s|x|e)$/, "") : m; });
  }

  /* Toutes les questions, à plat, avec le guide qui y répond. */
  function aPlat(d) {
    var sortie = [];
    function ajouter(q, cle) { sortie.push({ q: q, cle: cle }); (q.suites || []).forEach(function (s) { ajouter(s, cle); }); }
    ajouter(d.commencer, "auguste");
    d.univers.forEach(function (u) { u.questions.forEach(function (q) { ajouter(q, u.cle); }); });
    return sortie;
  }

  /* Un mot trouvé dans la question compte 3, dans un lien 2, dans la réponse 1. Il faut qu'au moins un mot soit dans la question ou un lien. */
  function chercher(d, texte, nombre) {
    var cherches = mots(texte);
    return aPlat(d).map(function (x) {
      var qs = mots(x.q.question), ls = mots((x.q.liens || []).map(function (l) { return l.libelle; }).join(" ")), rs = mots(x.q.reponse), fort = false, score = 0;
      cherches.forEach(function (m) {
        if (qs.indexOf(m) >= 0) { score += 3; fort = true; } else if (ls.indexOf(m) >= 0) { score += 2; fort = true; } else if (rs.indexOf(m) >= 0) { score += 1; }
      });
      return { q: x.q, cle: x.cle, score: fort ? score / Math.sqrt(cherches.length || 1) : 0 };
    }).filter(function (x) { return x.score >= 1.7; }).sort(function (a, b) { return b.score - a.score; }).slice(0, nombre || 3);
  }

  /* Questions proposées d'abord sur une page : adresse exacte, sinon le préfixe le plus long, sinon la liste commune. */
  function pourPage(d, page, guide) {
    var liste = d.pages.exact[page];
    if (!liste) {
      var prefixe = Object.keys(d.pages.prefixes).filter(function (p) { return page.indexOf(p) === 0; }).sort(function (a, b) { return b.length - a.length; })[0];
      liste = prefixe ? d.pages.prefixes[prefixe] : d.pages.defaut;
    }
    var plat = aPlat(d), sortie = [], vus = {};
    function ajouter(q, cle) { if (!vus[q.question]) { vus[q.question] = true; sortie.push({ q: q, cle: cle }); } }
    liste.forEach(function (e) {
      if (e.ref === "@univers") {
        var u = d.univers.filter(function (x) { return x.cle === guide; })[0];
        if (u) { u.questions.slice(0, e.nombre || 2).forEach(function (q) { ajouter(q, guide); }); }
      } else if (e.ref) {
        plat.forEach(function (x) { if (x.q.id === e.ref) { ajouter(x.q, x.cle); } });
      } else { ajouter(e, guide); }
    });
    return sortie.slice(0, 4);
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { chercher: chercher, pourPage: pourPage, aPlat: aPlat }; }
  if (typeof document === "undefined") { return; }

  var script = document.currentScript;
  if (!script || /[?&]embed=1(?:&|$)/.test(location.search) || /^#embed(?:$|&|=1)/.test(location.hash)) { return; }
  var racine = script.getAttribute("data-racine") || "", page = script.getAttribute("data-page") || "", guide = script.getAttribute("data-guide") || "auguste";
  var NOMS = { antoine: "Antoine", ines: "Inès", claire: "Claire", hugo: "Hugo", auguste: "Auguste" };
  var fil, saisie, panneau, lanceur, donnees = null, enAttente = "", panne = false;

  function el(tag, attrs, enfants) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] !== null) { n.setAttribute(k, attrs[k]); } });
    [].concat(enfants || []).forEach(function (e) { if (e) { n.appendChild(typeof e === "string" ? document.createTextNode(e) : e); } });
    return n;
  }
  function visage(cle, taille) { return el("img", { src: racine + "mascottes/" + cle + ".webp", width: taille, height: taille, alt: NOMS[cle] }); }

  function choix(liste) {
    return el("ul", { "class": "assistant-choix" }, liste.map(function (x) {
      var b = el("button", { type: "button" }, x.q.question);
      b.addEventListener("click", function () { repondre(x); fil.focus({ preventScroll: true }); });
      return el("li", null, b);
    }));
  }
  function dire(cle, enfants) {
    Array.prototype.forEach.call(fil.querySelectorAll(".assistant-choix"), function (n) { n.remove(); });
    var bulle = el("div", { "class": "assistant-message" }, [visage(cle, 40), el("div", { "class": "assistant-bulle" }, enfants)]);
    fil.appendChild(bulle);
    return bulle;
  }
  function demander(texte) { fil.appendChild(el("p", { "class": "assistant-demande" }, texte)); }
  function montrer(noeud) { fil.scrollTop = Math.max(0, noeud.offsetTop - fil.offsetTop - 8); }
  function liens(q) {
    var utiles = (q.liens || []).filter(function (l) { return l.href !== page; });
    return utiles.length ? el("ul", { "class": "assistant-liens" }, utiles.map(function (l) {
      return el("li", null, el("a", { href: racine + l.href }, l.libelle));
    })) : null;
  }
  function autres(q, cle) {
    var suites = (q.suites || []).map(function (s) { return { q: s, cle: cle }; });
    if (suites.length > 2) { return suites; }
    return suites.concat(pourPage(donnees, page, guide).filter(function (x) { return x.q !== q; })).slice(0, 3);
  }
  function repondre(x) {
    demander(x.q.question);
    var question = fil.lastChild;
    dire(x.cle, [el("p", null, x.q.reponse), liens(x.q)]);
    fil.appendChild(choix(autres(x.q, x.cle)));
    montrer(question);
  }
  function traiter(texte) {
    var trouves = chercher(donnees, texte, 3);
    demander(texte);
    var question = fil.lastChild;
    if (trouves.length && (trouves.length === 1 || trouves[0].score >= trouves[1].score * 1.5)) {
      dire(trouves[0].cle, [el("p", null, trouves[0].q.reponse), liens(trouves[0].q)]);
      fil.appendChild(choix(autres(trouves[0].q, trouves[0].cle)));
    } else {
      dire("auguste", [el("p", null, trouves.length ? "Voici les questions les plus proches." : donnees.repli),
        el("ul", { "class": "assistant-liens" }, el("li", null, el("a", { href: racine + "recherche.html#q=" + encodeURIComponent(texte) }, "Chercher sur tout le site")))]);
      if (trouves.length) { fil.appendChild(choix(trouves)); }
    }
    montrer(question);
  }
  function accueillir() {
    var u = donnees.univers.filter(function (x) { return x.cle === guide; })[0];
    fil.replaceChildren();
    dire(guide, el("p", null, page === "index.html" ? "Quelle question vous pose votre client\u202f? Choisissez-en une, ou écrivez la vôtre." : u.accueil));
    fil.appendChild(choix(pourPage(donnees, page, guide)));
  }

  function fermer() { panneau.hidden = true; lanceur.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("assistant-ouvert"); lanceur.focus(); }
  function ouvrir() {
    if (!panneau) { construire(); }
    lanceur.parentNode.classList.remove("descend");
    panneau.hidden = false; lanceur.setAttribute("aria-expanded", "true"); document.documentElement.classList.add("assistant-ouvert");
    panneau.querySelector("h2").focus();
    if (donnees) { return; }
    if (window.EA_ASSISTANT) { donnees = window.EA_ASSISTANT; accueillir(); return; }
    fil.replaceChildren(el("p", null, "Je prépare les réponses…"));
    var s = el("script", { src: racine + "assistant-donnees.js" + (script.src.split("?")[1] ? "?" + script.src.split("?")[1] : "") });
    s.onload = function () { donnees = window.EA_ASSISTANT; accueillir(); if (enAttente) { traiter(enAttente); enAttente = ""; } };
    s.onerror = function () { s.remove(); panne = true; saisie.value = saisie.value || enAttente; enAttente = ""; fil.replaceChildren(el("p", null, "Les réponses n’ont pas pu être chargées. "), el("a", { href: racine + "recherche.html" }, "Ouvrir la recherche")); };
    document.head.appendChild(s);
  }
  function construire() {
    var croix = el("button", { type: "button", "class": "assistant-fermer", "aria-label": "Fermer l’assistant" }, "×");
    croix.addEventListener("click", fermer);
    fil = el("div", { "class": "assistant-fil", role: "log", "aria-live": "polite", tabindex: "0", "aria-label": "Conversation" });
    saisie = el("input", { id: "assistant-q", type: "search", maxlength: "140", autocomplete: "off", placeholder: "Ex. facture impayée" });
    var form = el("form", { "class": "assistant-saisie" }, [el("label", { "for": "assistant-q" }, "Votre question"), el("div", null, [saisie, el("button", { type: "submit" }, "Demander")])]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = saisie.value.trim();
      if (!t) { saisie.focus(); return; }
      if (panne) { window.location.href = racine + "recherche.html#q=" + encodeURIComponent(t); return; }
      saisie.value = "";
      if (donnees) { traiter(t); } else { enAttente = t; }
    });
    panneau = el("section", { "class": "assistant-panneau", id: "assistant-panneau", role: "dialog", "aria-labelledby": "assistant-titre" }, [
      el("div", { "class": "assistant-tete" }, [el("h2", { id: "assistant-titre", tabindex: "-1" }, "Une question sur un dossier\u202f?"), croix]),
      fil, form, el("p", { "class": "assistant-mention" }, "Réponses écrites d’avance, sans IA. Information générale, pas un conseil personnalisé.")]);
    panneau.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); fermer(); } });
    lanceur.parentNode.appendChild(panneau);
  }

  lanceur = el("button", { type: "button", "class": "assistant-lanceur", "aria-expanded": "false", "aria-controls": "assistant-panneau", "aria-label": "Une question\u202f? Ouvrir l’assistant" }, [visage(guide, 48), el("span", { "aria-hidden": "true" }, "Une question\u202f?")]);
  lanceur.addEventListener("click", function () { if (panneau && !panneau.hidden) { fermer(); } else { ouvrir(); } });
  var boite = el("div", { "class": "assistant" }, lanceur);
  document.body.appendChild(boite);
  /* Le bouton ne couvre pas la lecture (style.css) : languette dans la marge sur grand écran, visage seul en dessous. Sur téléphone, il s'efface
     en descendant, et revient en remontant, en fin de page et au clavier. Panneau ouvert, rien ne bouge. */
  var repere = 0;
  function suivre() {
    if (panneau && !panneau.hidden) { return; }
    var y = Math.max(0, window.scrollY), fin = y + window.innerHeight >= document.documentElement.scrollHeight - 24;
    if (fin || y <= 8) { boite.classList.remove("descend"); } else if (Math.abs(y - repere) < 8) { return; } else { boite.classList.toggle("descend", y > repere); }
    repere = y;
  }
  if (window.addEventListener && boite.classList) {
    window.addEventListener("scroll", suivre, { passive: true });
    document.addEventListener("keydown", function () { boite.classList.remove("descend"); });
  }
  /* À l'accueil, le bouton s'efface tant que le grand calcul est à l'écran : il en recouvrait les montants. Sur téléphone, il attend
     aussi que la rédaction soit passée : il mordait sur la carte « À la une ». */
  var scene = typeof document.querySelector === "function" ? document.querySelector("[data-scene-calcul]") || (window.matchMedia && window.matchMedia("(max-width: 40rem)").matches ? document.querySelector("[data-redaction]") : null) : null;
  /* Sur une colonne, il s'efface aussi tant que « À décider » est à l'écran : il en couvrait la fin des lignes. */
  var decision = typeof document.querySelector === "function" && window.matchMedia && window.matchMedia("(max-width: 62rem)").matches ? document.querySelector("main aside.decider") : null;
  var devant = [];
  if (window.IntersectionObserver && (scene || decision)) {
    var guet = new IntersectionObserver(function (es) {
      es.forEach(function (e) { devant = devant.filter(function (x) { return x !== e.target; }).concat(e.isIntersecting ? e.target : []); });
      lanceur.style.visibility = devant.length ? "hidden" : "";
    });
    [scene, decision].forEach(function (x) { if (x) { guet.observe(x); } });
  }
  /* L'invitation à suivre la page LinkedIn, chargée une fois la page prête et seulement à l'arrivée sur le site. */
  if (window.addEventListener && document.referrer !== undefined && (document.referrer + "/").indexOf(location.origin + "/") !== 0) {
    window.addEventListener("load", function () {
      document.head.appendChild(el("script", { src: racine + "invitation.js" + (script.src.split("?")[1] ? "?" + script.src.split("?")[1] : ""), "data-racine": racine, "data-page": page, "data-guide": guide }));
    });
  }
})();
