/* Palette de recherche rapide (Ctrl+K ou /). 100 % DOM pur, zéro cookie, zéro requête réseau. */
(function () {
  "use strict";

  var BADGES = {
    constante: "Chiffre officiel",
    outil: "Simulateur",
    dossier: "Synthèse 2027",
    publication: "Analyse",
    fiche: "Fiche",
    repere: "Repère",
    glossaire: "Glossaire"
  };

  var MAX_RESULTATS = 10;

  function normaliser(texte) {
    return String(texte || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[’'`]/g, " ")
      .replace(/[^a-z0-9€%]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function urlSure(url) {
    var u = String(url || "").trim();
    if (!u || u.indexOf("/") === 0) { return false; }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u)) { return false; }
    return /^[\w./-]+\.html(?:#[\w-]+)?$/.test(u);
  }

  function preparer(entrees) {
    if (!Array.isArray(entrees)) { return []; }
    var out = [];
    for (var i = 0; i < entrees.length; i += 1) {
      var item = entrees[i];
      if (!item || !urlSure(item.url)) { continue; }
      out.push({
        idx: i,
        type: String(item.type || ""),
        titre: String(item.titre || ""),
        url: String(item.url || ""),
        resume: String(item.resume || ""),
        rubrique: String(item.rubrique || ""),
        mots: String(item.mots || ""),
        nTitre: normaliser(item.titre),
        nResume: normaliser(item.resume),
        nRubrique: normaliser(item.rubrique),
        nMots: normaliser(item.mots)
      });
    }
    return out;
  }

  function marquerScore(item, requete, jetons) {
    if (!jetons.length) {
      if (item.type === "constante") { return 5; }
      if (item.type === "outil") { return 4; }
      if (item.type === "dossier") { return 3.5; }
      if (item.type === "repere") { return 3; }
      if (item.type === "fiche") { return 2; }
      return 1;
    }
    var score = 0;
    if (requete.length >= 2) {
      if (item.nTitre === requete) { score += 80; }
      else if (item.nTitre.indexOf(requete) === 0) { score += 55; }
      else if (item.nTitre.indexOf(requete) !== -1) { score += 40; }
      else if (item.nResume.indexOf(requete) !== -1) { score += 12; }
    }
    for (var i = 0; i < jetons.length; i += 1) {
      var tok = jetons[i];
      var s = 0;
      if (item.nTitre.indexOf(tok) !== -1) {
        s += 14;
        if (item.nTitre === tok || item.nTitre.indexOf(tok) === 0 || item.nTitre.indexOf(" " + tok) !== -1) {
          s += 8;
        }
      }
      if (item.nResume.indexOf(tok) !== -1) { s += 5; }
      if (item.nRubrique && item.nRubrique.indexOf(tok) !== -1) { s += 4; }
      if (item.nMots.indexOf(tok) !== -1) { s += 3; }
      if (s === 0) { return 0; }
      score += s;
    }
    if (item.type === "outil") { score += 2; }
    return score;
  }

  function rechercher(index, requeteBrute, limite) {
    var max = typeof limite === "number" && limite > 0 ? limite : MAX_RESULTATS;
    var requete = normaliser(requeteBrute);
    var jetons = requete ? requete.split(" ") : [];
    var correspondances = [];
    for (var i = 0; i < index.length; i += 1) {
      var item = index[i];
      var score = marquerScore(item, requete, jetons);
      if (score > 0) {
        correspondances.push({ item: item, score: score });
      }
    }
    correspondances.sort(function (a, b) {
      if (b.score !== a.score) { return b.score - a.score; }
      return a.item.idx - b.item.idx;
    });
    return correspondances.slice(0, max).map(function (c) { return c.item; });
  }

  var api = {
    BADGES: BADGES,
    normaliser: normaliser,
    urlSure: urlSure,
    preparer: preparer,
    rechercher: rechercher
  };

  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_PALETTE = api; }
  if (typeof document === "undefined") { return; }

  var scriptActuel = document.currentScript;
  var racine = (scriptActuel && scriptActuel.dataset && scriptActuel.dataset.racine) || "";

  function el(tag, classe, texte) {
    var n = document.createElement(tag);
    if (classe) { n.className = classe; }
    if (texte !== undefined && texte !== null) { n.textContent = texte; }
    return n;
  }

  function estChampSaisie(cible) {
    if (!cible || !cible.tagName) { return false; }
    var tag = cible.tagName.toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") { return true; }
    if (cible.isContentEditable) { return true; }
    if (typeof cible.getAttribute === "function" && cible.getAttribute("contenteditable") === "true") {
      return true;
    }
    return false;
  }

  var fond = null;
  var boite = null;
  var champ = null;
  var statut = null;
  var liste = null;
  var lienComplet = null;
  var index = null;
  var chargementEnCours = false;
  var erreurChargement = false;
  var dernierFocus = null;
  var actifIdx = -1;
  var itemsAffiches = [];

  function construirePalette() {
    if (fond) { return; }
    fond = el("div", "ea-palette-fond");
    fond.hidden = true;
    fond.setAttribute("role", "dialog");
    fond.setAttribute("aria-modal", "true");
    fond.setAttribute("aria-label", "Recherche rapide");

    boite = el("div", "ea-palette");

    var entete = el("div", "ea-palette-entete");
    champ = el("input", "ea-palette-champ");
    champ.type = "search";
    champ.maxLength = 140;
    champ.autocomplete = "off";
    champ.placeholder = "Rechercher un outil, une analyse, une fiche, un repère…";
    champ.setAttribute("aria-label", "Rechercher sur L’Expertise Augmentée");
    champ.setAttribute("aria-controls", "ea-palette-liste");
    champ.setAttribute("aria-autocomplete", "list");

    var btnFermer = el("button", "ea-palette-fermer", "Fermer");
    btnFermer.type = "button";
    btnFermer.setAttribute("aria-label", "Fermer la recherche rapide");
    btnFermer.addEventListener("click", fermer);

    entete.appendChild(champ);
    entete.appendChild(btnFermer);

    statut = el("p", "ea-palette-statut");
    statut.setAttribute("role", "status");
    statut.setAttribute("aria-live", "polite");

    liste = el("ul", "ea-palette-liste");
    liste.id = "ea-palette-liste";
    liste.setAttribute("role", "listbox");

    var aide = el("div", "ea-palette-aide");
    var raccourcis = el("span", null, "Flèches pour naviguer · Entrée pour ouvrir · Échap pour fermer");
    lienComplet = el("a", null, "Recherche complète →");
    lienComplet.setAttribute("href", racine + "recherche.html");
    aide.appendChild(raccourcis);
    aide.appendChild(lienComplet);

    boite.appendChild(entete);
    boite.appendChild(statut);
    boite.appendChild(liste);
    boite.appendChild(aide);
    fond.appendChild(boite);
    document.body.appendChild(fond);

    fond.addEventListener("click", function (e) {
      if (e.target === fond) { fermer(); }
    });

    champ.addEventListener("input", afficher);

    champ.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        deplacer(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        deplacer(-1);
      } else if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        validerSelection();
      } else if (e.key === "Escape") {
        e.preventDefault();
        fermer();
      }
    });
  }

  function majSelection(nouvelIndex) {
    var enfants = liste ? liste.children : [];
    if (!enfants.length) {
      actifIdx = -1;
      if (champ) { champ.removeAttribute("aria-activedescendant"); }
      return;
    }
    if (nouvelIndex < 0) { nouvelIndex = enfants.length - 1; }
    if (nouvelIndex >= enfants.length) { nouvelIndex = 0; }
    actifIdx = nouvelIndex;
    for (var i = 0; i < enfants.length; i += 1) {
      var estActif = i === actifIdx;
      enfants[i].setAttribute("aria-selected", estActif ? "true" : "false");
      enfants[i].classList.toggle("actif", estActif);
      if (estActif) {
        champ.setAttribute("aria-activedescendant", enfants[i].id);
        if (typeof enfants[i].scrollIntoView === "function") {
          enfants[i].scrollIntoView({ block: "nearest" });
        }
      }
    }
  }

  function deplacer(delta) {
    if (!liste || !liste.children.length) { return; }
    if (actifIdx === -1) {
      majSelection(delta > 0 ? 0 : liste.children.length - 1);
    } else {
      majSelection(actifIdx + delta);
    }
  }

  function validerSelection() {
    if (liste && actifIdx >= 0 && liste.children[actifIdx]) {
      var lien = liste.children[actifIdx].querySelector("a");
      if (lien) {
        lien.click();
        return;
      }
    }
    if (lienComplet) {
      lienComplet.click();
    }
  }

  function assurerIndex() {
    if (index) { return; }
    if (Array.isArray(window.EA_RECHERCHE)) {
      index = preparer(window.EA_RECHERCHE);
      return;
    }
    if (chargementEnCours) { return; }
    chargementEnCours = true;
    erreurChargement = false;
    var s = document.createElement("script");
    s.setAttribute("src", racine + "recherche.js");
    s.onload = function () {
      chargementEnCours = false;
      if (Array.isArray(window.EA_RECHERCHE)) {
        index = preparer(window.EA_RECHERCHE);
      } else {
        erreurChargement = true;
      }
      afficher();
    };
    s.onerror = function () {
      chargementEnCours = false;
      erreurChargement = true;
      afficher();
    };
    document.head.appendChild(s);
  }

  function vider(noeud) {
    while (noeud.firstChild) {
      noeud.removeChild(noeud.firstChild);
    }
  }

  function afficher() {
    if (!fond || fond.hidden) { return; }
    var requete = (champ && champ.value ? champ.value : "").trim();
    if (lienComplet) {
      lienComplet.setAttribute("href", requete ? racine + "recherche.html?q=" + encodeURIComponent(requete) : racine + "recherche.html");
    }
    vider(liste);
    itemsAffiches = [];
    actifIdx = -1;
    if (champ) { champ.removeAttribute("aria-activedescendant"); }

    if (!index) {
      if (erreurChargement) {
        statut.textContent = "Index indisponible. Ouvrez la recherche complète.";
      } else {
        statut.textContent = "Chargement de l’index…";
        assurerIndex();
      }
      return;
    }

    itemsAffiches = rechercher(index, requete, MAX_RESULTATS);
    if (!itemsAffiches.length) {
      statut.textContent = "Aucun résultat pour « " + requete + " ».";
      return;
    }

    if (!requete) {
      statut.textContent = "Accès rapides (" + itemsAffiches.length + " suggestions)";
    } else {
      statut.textContent = itemsAffiches.length + (itemsAffiches.length > 1 ? " résultats" : " résultat");
    }

    var fragment = document.createDocumentFragment();
    for (var i = 0; i < itemsAffiches.length; i += 1) {
      var item = itemsAffiches[i];
      var li = el("li", "ea-palette-item");
      li.id = "ea-palette-opt-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");

      var a = el("a");
      a.setAttribute("href", racine + item.url);

      var badge = el("span", "ea-palette-badge", BADGES[item.type] || item.type || "Page");
      badge.setAttribute("data-type", item.type || "page");

      var corps = el("span", "ea-palette-corps");
      var titre = el("span", "ea-palette-titre", item.titre);
      corps.appendChild(titre);
      if (item.resume) {
        var resume = el("span", "ea-palette-resume", item.resume);
        corps.appendChild(resume);
      }

      a.appendChild(badge);
      a.appendChild(corps);
      li.appendChild(a);

      (function (pos) {
        li.addEventListener("mouseenter", function () { majSelection(pos); });
      })(i);

      fragment.appendChild(li);
    }
    liste.appendChild(fragment);
    majSelection(0);
  }

  function estOuverte() {
    return Boolean(fond && !fond.hidden);
  }

  function ouvrir() {
    construirePalette();
    if (estOuverte()) { return; }
    /* navigation.js a déjà sa fenêtre de recherche : une seule s'ouvre, toujours la même. */
    if (typeof window.EA_RECHERCHE_RAPIDE === "function") { window.EA_RECHERCHE_RAPIDE(); return; }
    dernierFocus = document.activeElement;
    fond.hidden = false;
    assurerIndex();
    afficher();
    champ.focus();
    champ.select();
  }

  function fermer() {
    if (!estOuverte()) { return; }
    fond.hidden = true;
    if (dernierFocus && typeof dernierFocus.focus === "function") {
      try { dernierFocus.focus(); } catch (_e) {}
    }
    dernierFocus = null;
  }

  function basculer() {
    if (estOuverte()) { fermer(); }
    else { ouvrir(); }
  }

  function ajouterBoutonEntete() {
    if (document.querySelector("[data-ouvrir-palette]")) { return; }
    if (document.querySelector('.menu a[href$="recherche.html"]')) { return; }
    var cible = document.querySelector("header.entete .entete-interne") || document.querySelector("header.entete");
    if (!cible) { return; }
    var btn = el("button", "ea-palette-bouton");
    btn.type = "button";
    btn.setAttribute("data-ouvrir-palette", "1");
    btn.setAttribute("aria-label", "Recherche rapide (Ctrl+K)");
    btn.setAttribute("aria-keyshortcuts", "Control+k Meta+k /");
    var lib = el("span", null, "Rechercher");
    var kbd = el("kbd", null, "Ctrl K");
    btn.appendChild(lib);
    btn.appendChild(kbd);
    cible.appendChild(btn);
  }

  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented) { return; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key || "").toLowerCase() === "k") {
      e.preventDefault();
      basculer();
      return;
    }
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !estOuverte() && !estChampSaisie(e.target)) {
      e.preventDefault();
      ouvrir();
      return;
    }
    if (e.key === "Escape" && estOuverte()) {
      e.preventDefault();
      fermer();
    }
  });

  document.addEventListener("click", function (e) {
    var cible = e.target;
    if (!cible || typeof cible.closest !== "function") { return; }
    var declencheur = cible.closest("[data-ouvrir-palette]");
    if (declencheur) {
      e.preventDefault();
      ouvrir();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ajouterBoutonEntete);
  } else {
    ajouterBoutonEntete();
  }
})();
