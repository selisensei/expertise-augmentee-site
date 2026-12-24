(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", FINE = "\u202f", MAX = 500;
  var LA_POSTE = "356000000";
  /* Préfixes des numéros de TVA étrangers : pays de l'Union, Irlande du Nord, Royaume-Uni et Suisse. */
  var ETRANGER = /^(?:(?:AT|BE|BG|CH|CHE|CY|CZ|DE|DK|EE|EL|ES|FI|GB|GR|HR|HU|IE|IT|LT|LU|LV|MT|NL|NO|PL|PT|RO|SE|SI|SK|US|XI)\d|ATU\d|ES[A-Z]\d)(?=(?:.*\d){4})[0-9A-Z+*]{4,15}$/;

  /* Clé de Luhn : un chiffre sur deux est doublé en partant de la droite ; la somme doit être un multiple de 10. */
  function luhn(chiffres) {
    var somme = 0;
    for (var i = 0; i < chiffres.length; i += 1) {
      var n = +chiffres.charAt(chiffres.length - 1 - i) * (i % 2 ? 2 : 1);
      somme += n > 9 ? n - 9 : n;
    }
    return somme % 10 === 0;
  }
  function sirenValide(s) { return /^\d{9}$/.test(s) && !/^0+$/.test(s) && luhn(s); }
  function siretValide(s) {
    if (!/^\d{14}$/.test(s) || !sirenValide(s.slice(0, 9))) { return false; }
    if (luhn(s)) { return true; }
    /* Établissements de La Poste : la somme des chiffres est un multiple de 5. */
    return s.slice(0, 9) === LA_POSTE && s.split("").reduce(function (t, c) { return t + +c; }, 0) % 5 === 0;
  }
  function cleTva(siren) { return ("0" + (12 + 3 * (+siren % 97)) % 97).slice(-2); }

  function grouper(s) {
    var morceaux = [s.slice(0, 3), s.slice(3, 6), s.slice(6, 9)];
    if (s.length > 9) { morceaux.push(s.slice(9)); }
    return morceaux.join(FINE);
  }

  /* Un numéro saisi, espaces, points et tirets admis. Rend { saisie, type, valide, siren, siret, tva, raison }. */
  function analyser(saisie) {
    var brut = String(saisie || "").trim(), n = brut.toUpperCase().replace(/[\s.\-\u2010-\u2015]/g, "");
    var r = { saisie: brut, type: null, valide: false, aVerifier: false, siren: null, siret: null, tva: null, raison: "" };
    if (/^FR[0-9A-Z]{2}\d{9}$/.test(n)) {
      r.type = "TVA";
      var siren = n.slice(4), cle = n.slice(2, 4);
      if (!sirenValide(siren)) { r.raison = "Le SIREN contenu dans ce numéro (" + grouper(siren) + ") est faux" + FINE + ": un chiffre est erroné ou deux sont inversés."; return r; }
      r.siren = siren; r.tva = "FR" + cleTva(siren) + siren;
      if (!/^\d{2}$/.test(cle)) { r.raison = "Cette clé contient une lettre" + FINE + ": elle ne se vérifie pas par le calcul. Contrôlez le numéro sur VIES."; r.tva = null; r.aVerifier = true; return r; }
      if (n !== r.tva) { r.raison = "La clé devrait être " + cleTva(siren) + " et non " + cle + "."; return r; }
      r.valide = true;
      return r;
    }
    if (/^\d{14}$/.test(n)) {
      r.type = "SIRET";
      if (siretValide(n)) { r.valide = true; r.siret = n; r.siren = n.slice(0, 9); r.tva = "FR" + cleTva(r.siren) + r.siren; }
      else if (sirenValide(n.slice(0, 9))) { r.siren = n.slice(0, 9); r.raison = "Le SIREN est cohérent, mais les cinq derniers chiffres (l’établissement) contiennent une erreur."; }
      else { r.raison = "Un chiffre est erroné, ou deux chiffres sont inversés."; }
      return r;
    }
    if (/^\d{9}$/.test(n)) {
      r.type = "SIREN";
      if (sirenValide(n)) { r.valide = true; r.siren = n; r.tva = "FR" + cleTva(n) + n; }
      else { r.raison = "Un chiffre est erroné, ou deux chiffres sont inversés."; }
      return r;
    }
    if (/^\d+$/.test(n)) {
      r.raison = "Ce numéro a " + n.length + " chiffre" + (n.length > 1 ? "s" : "") + FINE + ": il en faut 9 pour un SIREN et 14 pour un SIRET." + (n.length >= 6 && n.length <= 8 || n.length === 13 ? " Un tableur a pu effacer un zéro au début." : n.length === 11 ? " Un numéro de TVA français commence par FR." : "");
    } else if (/^\d(?:[.,]\d+)?E\+?\d+$/i.test(brut)) {
      r.raison = "Votre tableur a abrégé ce numéro. Mettez la colonne au format Texte ou Nombre, puis copiez-la de nouveau.";
    } else if (ETRANGER.test(n)) {
      r.aVerifier = true;
      r.raison = "Seuls les numéros français se vérifient ici. Pour un autre pays de l’Union européenne, utilisez VIES.";
    } else {
      r.raison = "Aucun SIREN, SIRET ou numéro de TVA français reconnu.";
    }
    return r;
  }

  /* Une ligne peut venir d'un tableur : nom, code postal et numéro dans des cellules différentes. On cherche donc cellule
     par cellule, et seulement les groupements usuels (3 chiffres, 3, 3, puis 5), pour ne pas coller un code postal au SIREN. */
  var S = "[\\s.\\-]?", SIREN = "\\d{3}" + S + "\\d{3}" + S + "\\d{3}";
  var RE_FR = new RegExp("(?:^|[^A-Za-z0-9])(FR" + S + "[0-9A-Z]{2}" + S + SIREN + ")(?!\\d)", "i");
  var RE_SIRET = new RegExp("(?:^|[^\\d])(" + SIREN + S + "(?:\\d{5}|\\d{2}\\s\\d{3}|\\d{3}\\s\\d{2}))(?!\\d)");
  var RE_SIREN = new RegExp("(?:^|[^\\d])(" + SIREN + ")(?!\\d)");
  /* Pays dont le numéro peut avoir neuf chiffres, comme un SIREN : le code écrit à part suffit alors à semer le doute. */
  var NEUF = "DE|EE|EL|GR|PT|LT|GB|XI|BG|BE|CZ|RO|NO|US|CH|CHE";
  var RE_DOUTE = new RegExp("(?:^|[^A-Za-z0-9])(" + NEUF + ")[\\s:.\\-]+" + SIREN + "(?!\\d)");
  var PAYS = new RegExp("^(?:" + NEUF + "|allemagne|autriche|belgique|bulgarie|chypre|croatie|danemark|espagne|estonie|finlande|gr[eè]ce|hongrie|irlande|italie|lettonie|lituanie|luxembourg|malte|norv[eè]ge|pays-bas|pologne|portugal|r[ée]publique tch[eè]que|roumanie|royaume-uni|slovaquie|slov[ée]nie|su[eè]de|suisse|[ée]tats-unis|germany|belgium|spain|italy)$", "i");
  var DOUTE = "Un code ou un nom de pays accompagne ce numéro" + FINE + ": il est peut-être étranger. Vérifiez-le sur VIES, ou cherchez l’entreprise dans l’annuaire officiel.";
  function compact(s) { return s.toUpperCase().replace(/[\s.\-\u2010-\u2015]/g, ""); }
  function doute(saisie, raison) { return { saisie: saisie, type: null, valide: false, aVerifier: true, siren: null, siret: null, tva: null, raison: raison }; }
  /* « SIREN 732 829 320 » : le mot désigne le numéro, il n'en fait pas partie. */
  function sansMots(c) { return c.replace(/(^|[^A-Za-zÀ-ÿ])(?:sirene?|siret|rcs|tva|vat|intracommunautaire|intra|n°|num[ée]ro)(?![A-Za-zÀ-ÿ])[\s:]*/gi, "$1 ").replace(/^[\s:]+/, "").trim(); }

  /* Tous les numéros d'une cellule, chacun avec sa lecture. */
  function chercher(brute) {
    var c = sansMots(brute), trouves = [], m;
    if (/^\d(?:[.,]\d+)?E\+?\d+$/i.test(c)) { return [analyser(c)]; }
    /* « DE 732 829 320 » occupe toute la cellule : c'est un numéro étranger, pas un SIREN. */
    if (/^[A-Z]{2,3}[\s.\-]*[0-9A-Z]?[\d\s.\-]+[0-9A-Z]{0,3}$/i.test(c) && ETRANGER.test(compact(c))) { return [analyser(c)]; }
    /* « DE732829320 » collé, n'importe où ; de même pour deux lettres inconnues devant neuf chiffres ou plus. */
    c = c.replace(/[A-Za-z0-9+*][A-Za-z0-9+*.\-]*/g, function (mot) {
      var n = compact(mot);
      if (ETRANGER.test(n)) { trouves.push(analyser(mot)); return "#"; }
      if (/^(?!FR)[A-Z]{2}\d{9,}[A-Z]{0,3}$/.test(n)) { trouves.push(doute(mot, "Les lettres " + n.slice(0, 2) + " devant ce numéro ne correspondent pas à un numéro français. Vérifiez d’où il vient.")); return "#"; }
      return mot;
    });
    var ambigu = RE_DOUTE.test(c);
    while ((m = RE_FR.exec(c) || RE_SIRET.exec(c) || RE_SIREN.exec(c))) {
      var pris = m[1], n = compact(pris);
      /* « 732829320 75001 » : un SIREN puis un code postal. Le numéro d'établissement d'un SIRET commence par 00. */
      if (/^\d{14}$/.test(n) && !/\d{14}/.test(pris) && n.slice(9, 11) !== "00" && sirenValide(n.slice(0, 9))) { pris = RE_SIREN.exec(pris)[1]; }
      trouves.push(ambigu && /^\d{9}$/.test(compact(pris)) ? doute(pris.trim(), DOUTE) : analyser(pris));
      c = c.replace(pris, " # ");
    }
    if (!trouves.length && /^\d{9}$|^\d{14}$/.test(compact(c))) { trouves.push(analyser(c)); }
    return trouves;
  }
  /* Deux chiffres d'écart au plus : c'est le même numéro, mal recopié. Au-delà, c'est autre chose, un code client par exemple. */
  function proche(a, b) {
    for (var i = 0, n = 0; i < 9; i++) { if (a[i] !== b[i]) { n++; } }
    return n <= 2;
  }
  function analyserLigne(ligne) {
    var cellules = [];
    ligne = ligne.replace(/(^|[\t;|,])\s*FR\s*[\t;|,]\s*(?=\d{2}[\s.\-]?\d{3}[\s.\-]?\d{3}[\s.\-]?\d{3}(?!\d))/i, "$1FR ");
    ligne.split(/[\t;|]/).forEach(function (c) {
      cellules = cellules.concat(/^\s*\d,\d+E\+?\d+\s*$/i.test(c) ? [c] : c.split(","));
    });
    var tous = [], pays = cellules.some(function (c) { return PAYS.test(c.trim()); });
    cellules.forEach(function (c) { tous = tous.concat(chercher(c)); });
    if (pays) { tous = tous.map(function (x) { return /^\d{9}$/.test(compact(x.saisie)) ? doute(x.saisie, DOUTE) : x; }); }
    var bons = tous.filter(function (x) { return x.valide; }), autres = tous.filter(function (x) { return !x.valide; }), r;
    if (!tous.length) {
      /* Aucun numéro complet : on garde la cellule la plus chiffrée, pour dire ce qui manque. */
      var seule = cellules.filter(function (c) { return /^\d{5,}$/.test(compact(c)); });
      r = analyser(seule.length === 1 ? seule[0] : ligne);
      r.nom = "";
      return r;
    }
    if (!bons.length) {
      r = autres.filter(function (x) { return x.aVerifier; })[0] || autres[0];
    } else {
      r = bons.filter(function (x) { return x.siret; })[0] || bons[0];
      /* Une clé ou un établissement faux, un chiffre mal recopié, ou le même numéro sous un autre pays : l'erreur passe devant. */
      var faux = autres.filter(function (x) {
        var n = compact(x.saisie);
        return x.type === "TVA" || x.siren || x.aVerifier && n.indexOf(r.siren) >= 0 || x.type && proche(n.slice(0, 9), r.siren);
      })[0];
      if (faux) { r = faux; }
      else if (bons.some(function (x) { return x.siren !== r.siren; })) {
        r = { saisie: bons.map(function (x) { return x.saisie; }).join(", "), type: null, valide: false, aVerifier: false, siren: null, siret: null, tva: null, raison: "Cette ligne contient les numéros de deux entreprises différentes." };
      } else if (autres.length) { r.remarque = "Autre numéro non retenu" + FINE + ": " + autres[0].saisie; }
    }
    var nom = ligne;
    tous.forEach(function (x) { nom = nom.replace(x.saisie, " "); });
    r.nom = sansMots(nom).replace(/[\t;|,]+/g, " ").replace(/\s+/g, " ").trim();
    return r;
  }
  var TITRE = /^(?:nom|nom du client|clients?|soci[ée]t[ée]s?|entreprises?|num[ée]ros?|raison sociale|d[ée]nomination|pays|ville|code postal|adresse|.*\b(?:siren|siret|tva)\b.*)$/i;
  function analyserListe(texte) {
    var lignes = String(texte || "").split(/\r?\n/).filter(function (l) { return l.trim(); });
    /* La ligne de titre d'un tableau n'est pas un client. */
    if (lignes.length > 1 && !/\d/.test(lignes[0]) && lignes[0].split(/[\t;|,]/).every(function (c) { return !c.trim() || TITRE.test(c.trim()); })) { lignes.shift(); }
    var vus = {}, lignesSiren = {}, resultats = lignes.slice(0, MAX).map(function (l, i) {
      var r = analyserLigne(l);
      if (r.valide) {
        var cle = r.siret || r.siren;
        r.doublon = !!vus[cle];
        vus[cle] = true;
        /* Même SIREN sous un autre numéro : deux établissements peuvent être deux clients, ce n’est donc pas un doublon. */
        if (!r.doublon && lignesSiren[r.siren]) { r.remarque = ["Même entreprise que le numéro " + lignesSiren[r.siren], r.remarque].filter(Boolean).join(". "); }
        lignesSiren[r.siren] = lignesSiren[r.siren] || r.saisie;
      }
      return r;
    });
    return {
      resultats: resultats, ignorees: Math.max(0, lignes.length - MAX),
      valides: resultats.filter(function (r) { return r.valide; }).length,
      aVerifier: resultats.filter(function (r) { return r.aVerifier; }).length,
      doublons: resultats.filter(function (r) { return r.doublon; }).length
    };
  }

  /* Le tableau à recoller dans un tableur : colonnes séparées par des tabulations. Une cellule qui commence par
     « = », « + », « - » ou « @ » serait lue comme une formule : une apostrophe la neutralise. */
  function cellule(s) { s = String(s || "").replace(/[\t\r\n]+/g, " "); return /^[=+\-@]/.test(s) ? "'" + s : s; }
  function enTableur(liste) {
    return [["Nom", "Numéro saisi", "Contrôle", "SIREN", "SIRET", "Numéro de TVA", "Remarque"]].concat(liste.resultats.map(function (r) {
      return [r.nom, r.saisie, r.valide ? "Cohérent" : r.aVerifier ? "À vérifier sur VIES" : "À corriger", r.siren, r.siret, r.valide ? r.tva : "", r.valide ? [r.doublon ? "Déjà dans la liste" : "", r.remarque || ""].filter(Boolean).join(". ") : r.raison];
    })).map(function (l) { return l.map(cellule).join("\t"); }).join("\n");
  }

  function boutonCopier(texte, libelle) {
    var etat = EA.el("span", { "class": "aide", role: "status" });
    var b = EA.el("button", { type: "button", "class": "secondaire", "data-hors-impression": "" }, libelle);
    b.addEventListener("click", function () {
      var echec = function () { etat.textContent = " La copie est bloquée par le navigateur" + FINE + ": sélectionnez le texte à la main."; };
      if (!navigator.clipboard) { echec(); return; }
      navigator.clipboard.writeText(texte).then(function () { etat.textContent = " Copié."; }, echec);
    });
    return EA.el("p", null, b, etat);
  }

  function verifications(r) {
    return EA.el("ul", null,
      EA.el("li", null, "L’entreprise existe-t-elle encore" + FINE + "? ", EA.el("a", { href: "https://annuaire-entreprises.data.gouv.fr/entreprise/" + r.siren }, "Ouvrir sa fiche officielle")),
      EA.el("li", null, "Le numéro de TVA est-il actif" + FINE + "? ", EA.el("a", { href: "https://ec.europa.eu/taxation_customs/vies/" }, "Le contrôler sur VIES, le service de la Commission européenne")));
  }

  function rendreUn(r) {
    if (!r.valide) {
      return [EA.el("p", { "class": "grand" }, r.aVerifier ? "À vérifier sur VIES" : r.type ? "Ce numéro est à corriger" : "Numéro non reconnu"), EA.el("p", { "class": "alerte", role: "alert" }, r.raison)]
        .concat(r.type === "TVA" && r.tva ? [EA.el("p", null, "Pour ce SIREN, le calcul donne ", EA.el("strong", null, "FR" + NBSP + r.tva.slice(2, 4) + NBSP + grouper(r.siren)), ".")] : []);
    }
    return [
      /* Espaces ordinaires : sur un écran étroit, la ligne se coupe entre deux groupes, jamais au milieu d'un nombre. */
      EA.el("p", { "class": "grand" }, "FR " + r.tva.slice(2, 4) + " " + grouper(r.siren).split(FINE).join(" ")),
      EA.el("p", null, "C’est le numéro de TVA qui correspond au ", r.siret ? "SIRET " + grouper(r.siret) : "SIREN " + grouper(r.siren), ". Le ", r.type === "TVA" ? "numéro" : r.type, " saisi est cohérent."),
      boutonCopier(r.tva, "Copier le numéro de TVA"),
      EA.el("h3", null, "Avant de l’utiliser"), verifications(r),
      EA.el("details", { "class": "origines detail-calcul" }, EA.el("summary", null, "Le détail du calcul"),
        EA.el("p", null, "Reste de " + grouper(r.siren) + " divisé par 97" + NBSP + ": " + (+r.siren % 97) + ". Clé" + NBSP + ": (12 + 3 × " + (+r.siren % 97) + ") modulo 97 = " + cleTva(r.siren) + "."))
    ];
  }

  function rendreListe(l) {
    var faux = l.resultats.length - l.valides - l.aVerifier;
    var noeuds = [
      EA.el("p", { "class": "grand" }, faux ? faux + " numéro" + (faux > 1 ? "s" : "") + " à corriger sur " + l.resultats.length : l.aVerifier ? "Aucun numéro français à corriger" : "Les " + l.resultats.length + " numéros sont cohérents"),
      l.aVerifier ? EA.el("p", null, l.aVerifier + " numéro" + (l.aVerifier > 1 ? "s" : "") + " à vérifier sur ", EA.el("a", { href: "https://ec.europa.eu/taxation_customs/vies/" }, "VIES"), NBSP + ": étranger, incertain, ou clé avec une lettre.") : null,
      l.doublons ? EA.el("p", null, l.doublons + " ligne" + (l.doublons > 1 ? "s répètent" : " répète") + " un numéro déjà présent.") : null,
      l.ignorees ? EA.el("p", { "class": "alerte", role: "alert" }, "Seules les " + MAX + " premières lignes sont contrôlées" + FINE + ": " + l.ignorees + " ligne" + (l.ignorees > 1 ? "s restent" : " reste") + " à coller ensuite.") : null,
      boutonCopier(enTableur(l), "Copier le tableau pour un tableur")
    ];
    var ordre = l.resultats.map(function (r, i) { return [r, i]; }).sort(function (a, b) { function rang(r) { return r.valide ? 2 : r.aVerifier ? 1 : 0; } return (rang(a[0]) - rang(b[0])) || a[1] - b[1]; });
    noeuds.push(EA.el("div", { "class": "table-defilante", tabindex: "0", role: "region", "aria-label": "Résultat du contrôle" }, EA.el("table", null,
      EA.el("caption", null, "Les numéros à corriger d’abord"),
      EA.el("thead", null, EA.el("tr", null, ["Entreprise ou numéro saisi", "Numéro de TVA et contrôle"].map(function (t) { return EA.el("th", { scope: "col" }, t); }))),
      EA.el("tbody", null, ordre.map(function (x) {
        var r = x[0];
        return EA.el("tr", null, EA.el("th", { scope: "row" }, r.nom ? r.nom + NBSP + ": " + r.saisie : r.saisie),
          /* Deux colonnes seulement : le tableau tient sur un téléphone, sans défiler. */
          EA.el("td", null, r.valide ? [r.tva + " ", EA.el("span", { "class": "aide" }, (r.doublon ? "Cohérent, déjà dans la liste" : "Cohérent") + (r.remarque ? ". " + r.remarque : ""))] : EA.el("strong", null, r.raison)));
      })))));
    noeuds.push(EA.el("p", null, "Un numéro cohérent n’est pas forcément celui du bon client" + FINE + ": vérifiez le nom sur l’", EA.el("a", { href: "https://annuaire-entreprises.data.gouv.fr/" }, "Annuaire des entreprises"), "."));
    return noeuds;
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      var f = document.getElementById("formulaire");
      if (!f || !f.numeros) { return; }
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var l = analyserListe(f.numeros.value), zone = document.getElementById("resultat-contenu"), res = document.getElementById("resultat");
        EA.remplacer(zone, !l.resultats.length ? EA.el("p", { "class": "alerte", role: "alert" }, "Saisissez au moins un numéro.")
          : l.resultats.length === 1 ? rendreUn(l.resultats[0]) : rendreListe(l));
        res.hidden = false;
        res.focus();
      });
    });
  }
  if (typeof document !== "undefined" && document.getElementById && document.getElementById("numeros")) {
    window.EA_EXEMPLES = [
      { label: "Une liste de 5 clients", valeurs: { numeros: "Client A\t732 829 320\nClient B\t552 032 543\nClient C\tFR27552032534\nClient D\tDE123456789\nClient E\t73282932000074" } },
      { label: "Un SIRET", valeurs: { numeros: "732 829 320 00074" } },
      { label: "Une clé de TVA fausse", valeurs: { numeros: "FR99552032534" } }
    ];
  }
  window.EA_NUMERO_TVA = { luhn: luhn, cleTva: cleTva, analyser: analyser, analyserListe: analyserListe, enTableur: enTableur };
})();
