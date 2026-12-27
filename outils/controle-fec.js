/* Contrôle d'un fichier des écritures comptables (FEC). Tout se passe ici : le fichier est lu par blocs dans le
   navigateur, aucune requête n'est faite, rien n'est enregistré. Ce que le fichier contient ne passe que par textContent. */
(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", FINE = "\u202f";
  var MONTRES = 10, GARDES = 1000, BLOC = 1048576;

  /* Les 18 champs, dans l'ordre de l'article A. 47 A-1 du LPF (VII, 1°). */
  var CHAMPS = ["JournalCode", "JournalLib", "EcritureNum", "EcritureDate", "CompteNum", "CompteLib", "CompAuxNum", "CompAuxLib", "PieceRef",
    "PieceDate", "EcritureLib", "Debit", "Credit", "EcritureLet", "DateLet", "ValidDate", "Montantdevise", "Idevise"];
  /* Variantes admises par l'administration : « Montant » et « Sens », et l'ancien nom des comptes auxiliaires (schéma XSD de la DGFiP). */
  var VARIANTES = { compteauxnum: "CompAuxNum", compteauxlib: "CompAuxLib", montant: "Montant", sens: "Sens" };
  var OBLIGATOIRES = ["JournalCode", "JournalLib", "EcritureNum", "EcritureDate", "CompteNum", "CompteLib", "PieceRef", "PieceDate", "EcritureLib", "ValidDate"];
  var FACULTATIFS = ["CompAuxNum", "CompAuxLib", "EcritureLet", "DateLet", "Montantdevise", "Idevise"];
  var SEPARATEURS = [["\t", "tabulation"], ["|", "barre verticale"], [";", "point-virgule"], [",", "virgule"]];

  var BOFIP = "BOFiP, BOI-CF-IOR-60-40-20, ", QR = "DGFiP, questions-réponses sur le FEC, ", LPF = "article A. 47 A-1 du LPF, ";
  /* « corriger » : un texte officiel fixe la règle. « regarder » : un indice, qui peut avoir une bonne explication. */
  var CONTROLES = [
    { id: "nom", niveau: "corriger", titre: "Nom du fichier", texte: "Le nom attendu est le SIREN, puis FEC, puis la date de clôture\u00a0: 123456782FEC20261231, par exemple.", source: LPF + "IX" },
    { id: "separateur", niveau: "corriger", titre: "Séparateur des champs", texte: "Les champs se séparent par une tabulation ou une barre verticale. Le point-virgule n’est pas admis.", source: QR + "8.9" },
    { id: "entete", niveau: "corriger", titre: "Noms des 18 champs", texte: "La première ligne doit porter les 18 noms prévus. Une colonne ajoutée à la fin est admise si elle a un nom.", source: BOFIP + "§ 10 et 70" },
    { id: "ordre", niveau: "corriger", titre: "Ordre des champs", texte: "Les 18 champs prévus viennent en premier, dans l’ordre du texte.", source: LPF + "VII" },
    { id: "structure", niveau: "corriger", titre: "Nombre de champs par ligne", texte: "Chaque ligne doit avoir autant de champs que la première. Un libellé qui contient le séparateur suffit à décaler la ligne.", source: QR + "8.7" },
    { id: "vides", niveau: "corriger", titre: "Champs obligatoires vides", texte: "Ces champs doivent être remplis. Sans pièce, pour des à-nouveaux par exemple, votre entreprise choisit une référence et une date conventionnelles, et les explique dans le descriptif remis avec le fichier.", source: BOFIP + "§ 70, 180 et 190" },
    { id: "dates", niveau: "corriger", titre: "Dates", texte: "Une date s’écrit AAAAMMJJ, sans séparateur\u00a0: 20261231 pour le 31 décembre 2026.", source: QR + "8.2" },
    { id: "montants", niveau: "corriger", titre: "Montants", texte: "Débit et crédit portent chacun un nombre, zéro du côté qui ne bouge pas. Avec Montant et Sens, le sens s’écrit D ou C, ou bien +1 ou -1.", source: BOFIP + "§ 210 à 230" },
    { id: "cotes", niveau: "corriger", titre: "Débit et crédit sur la même ligne", texte: "Une ligne va au débit ou au crédit. L’autre côté doit être à zéro.", source: BOFIP + "§ 210" },
    { id: "comptes", niveau: "corriger", titre: "Numéros de compte", texte: "Un numéro de compte commence par trois chiffres.", source: "schéma XSD de la DGFiP" },
    { id: "equilibre", niveau: "corriger", titre: "Équilibre de chaque écriture", texte: "Dans une écriture, le total des débits est égal au total des crédits.", source: QR + "8.12" },
    { id: "total", niveau: "corriger", titre: "Équilibre du fichier", texte: "Sur tout le fichier aussi, le total des débits est égal au total des crédits.", source: QR + "8.12" },
    { id: "blancs", niveau: "corriger", titre: "Champs inutilisés mal remplis", texte: "Un champ sans information reste vide\u00a0: ni zéro, ni espace.", source: BOFIP + "§ 70" },
    { id: "accents", niveau: "regarder", titre: "Caractères et accents", texte: "Des accents sont abîmés ou le codage est inhabituel. Le jeu de caractères admis est fixé par l’article A. 47 A-1, XII\u00a0: vérifiez le réglage de l’export." },
    { id: "presentation", niveau: "regarder", titre: "Présentation du fichier", texte: "Ces écarts ne gênent pas la lecture ici, mais ils s’éloignent du modèle officiel." },
    { id: "ecrits", niveau: "regarder", titre: "Écriture des montants", texte: "Les exemples officiels s’écrivent 3150,00\u00a0: une virgule, deux décimales, pas d’espace." },
    { id: "nuls", niveau: "regarder", titre: "Lignes sans montant", texte: "Débit et crédit sont tous les deux à zéro, sans montant en devise." },
    { id: "suite", niveau: "regarder", titre: "Numéros d’écriture manquants", texte: "La suite des numéros ne doit pas avoir de trou. L’administration admet qu’un logiciel en laisse, par exemple pour un brouillard non validé\u00a0: préparez l’explication, et ne renumérotez jamais les écritures.", source: BOFIP + "§ 100, et " + QR + "1.14" },
    { id: "recul", niveau: "regarder", titre: "Écritures dans le désordre", texte: "Numéros et dates devraient avancer ensemble. Une saisie à plusieurs peut l’expliquer\u00a0: l’administration peut demander pourquoi.", source: QR + "8.11" },
    { id: "journaux", niveau: "regarder", titre: "Même numéro dans plusieurs journaux", texte: "Une numérotation propre à chaque journal est admise. Dites-le dans le descriptif remis avec le fichier.", source: BOFIP + "§ 100" },
    { id: "exercice", niveau: "regarder", titre: "Dates hors de l’exercice", texte: "Le fichier porte sur un seul exercice. Si le vôtre ne dure pas douze mois, indiquez ses dates dans le formulaire.", source: BOFIP + "§ 20" },
    { id: "deuxdates", niveau: "regarder", titre: "Une écriture, plusieurs dates", texte: "Les lignes d’une même écriture portent en principe la même date." },
    { id: "validation", niveau: "regarder", titre: "Dates de validation à vérifier", texte: "Une écriture se valide en principe le jour où elle est passée, ou plus tard. Une validation avant l’écriture, ou plus de deux ans après, vient souvent d’un mauvais réglage de l’export." },
    { id: "lettrage", niveau: "regarder", titre: "Lettrage incomplet", texte: "Le code de lettrage et sa date vont ensemble. Donnez les deux si votre logiciel les connaît.", source: BOFIP + "§ 70 et 240" }
  ];

  /* ---- Lecture d'une valeur ---- */
  function court(s) { s = String(s); return s.length > 60 ? s.slice(0, 59) + "…" : s; }
  function cle(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]/g, "").toLowerCase(); }
  function pluriel(n, un, plusieurs) { return EA.nombre(n, 0) + NBSP + (n > 1 ? plusieurs : un); }
  function argent(centimes) { var x = Math.round(centimes) / 100; return EA.euros(x === 0 ? 0 : x); }
  function dateLisible(d) { return EA.dateTexte(d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6)); }

  function dateValide(s) {
    if (!/^\d{8}$/.test(s)) { return false; }
    var a = +s.slice(0, 4), m = +s.slice(4, 6), j = +s.slice(6);
    return a >= 1900 && m >= 1 && m <= 12 && j >= 1 && j <= new Date(Date.UTC(a, m, 0)).getUTCDate();
  }

  /* Un montant en centimes. `ecart` dit en quoi l'écriture s'éloigne des exemples officiels ; NaN si ce n'est pas un nombre. */
  var USUEL = /^-?\d+(?:,\d{1,2})?$/;
  function lireMontant(s) {
    if (USUEL.test(s)) { return { c: Math.round(+s.replace(",", ".") * 100), ecart: "" }; }
    var net = s.replace(/[\s\u00a0\u202f]/g, "");
    if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(net)) { return { c: NaN, ecart: "" }; }
    var decimales = (net.split(/[.,]/)[1] || "").length;
    return {
      c: decimales > 2 ? +net.replace(",", ".") * 100 : Math.round(+net.replace(",", ".") * 100),
      ecart: net !== s ? "espace dans le nombre" : net.indexOf(".") >= 0 ? "point au lieu de la virgule" : decimales > 2 ? "plus de deux décimales" : ""
    };
  }

  /* « 123456782FEC20261231.txt ». Un suffixe (« _01 ») est admis pour un fichier découpé par période. */
  function lireNom(nom) {
    var base = String(nom || "").replace(/\.[A-Za-z]{2,4}$/, ""), m = /^(\d{9})FEC(\d{8})(_[A-Za-z0-9]{1,10})?$/.exec(base);
    if (!m) { return { siren: null, cloture: null, motif: "Nom lu" + NBSP + ": " + court(nom) }; }
    var T = window.EA_NUMERO_TVA, motifs = [], siren = !T || T.analyser(m[1]).valide, date = dateValide(m[2]);
    if (!siren) { motifs.push("le SIREN " + m[1] + " contient une erreur"); }
    if (!date) { motifs.push("la date de clôture " + m[2] + " n’existe pas"); }
    return { siren: m[1], cloture: date ? m[2] : null, motif: motifs.length ? "Dans ce nom, " + motifs.join(" et ") : "" };
  }

  /* Douze mois qui finissent à la clôture. */
  function debutParDefaut(fin) {
    var suivant = new Date(Date.UTC(+fin.slice(0, 4), +fin.slice(4, 6) - 1, +fin.slice(6) + 1));
    return new Date(Date.UTC(suivant.getUTCFullYear() - 1, suivant.getUTCMonth(), suivant.getUTCDate())).toISOString().slice(0, 10).replace(/-/g, "");
  }

  /* ---- Le contrôle, ligne après ligne ---- */
  function creer(options) {
    options = options || {};
    var groupes = {}, nonFaits = {}, reste = "", numero = 0, vides = 0, erreur = "";
    var separateur = "", nbChamps = 0, place = {}, guillemets = false, parSens = false, prete = false;
    var lignes = 0, ecartees = 0, illisibles = 0, debit = 0, credit = 0, ecritures = [], index = new Map(), derniere = null, derniereCle = null;
    var journaux = new Map(), comptes = new Map(), datesVues = new Map(), champsVides = {};
    var nom = lireNom(options.nom), fin = options.fin || nom.cloture, debut = options.debut || (fin ? debutParDefaut(fin) : null);

    function signaler(id, ligne, detail) {
      var g = groupes[id] || (groupes[id] = { n: 0, cas: [] });
      g.n += 1;
      if (g.cas.length < GARDES) { g.cas.push({ ligne: ligne, detail: detail }); }
    }
    if (nom.motif) { signaler("nom", 0, nom.motif); }

    function ajouter(texte) {
      if (erreur) { return; }
      var tout = reste + texte, garde = tout.charAt(tout.length - 1) === "\r" ? 1 : 0; // un retour chariot final attend peut-être sa fin de ligne
      var morceaux = (garde ? tout.slice(0, -1) : tout).split(/\r\n|\n|\r/);
      reste = morceaux.pop() + (garde ? "\r" : "");
      if (reste.length > 4 * BLOC) { erreur = "Ce fichier n’a pas de fins de ligne reconnues" + FINE + ": ce n’est pas un FEC en texte."; return; }
      for (var i = 0; i < morceaux.length && !erreur; i += 1) { lire(morceaux[i]); }
    }

    function lire(ligne) {
      numero += 1;
      if (!prete) { if (ligne.trim()) { commencer(ligne.replace(/^\uFEFF/, "")); } return; }
      if (!/[^\s|;,]/.test(ligne)) { vides += 1; return; }
      if (vides) { signaler("presentation", numero - vides, vides > 1 ? vides + " lignes vides au milieu du fichier" : "ligne vide au milieu du fichier"); vides = 0; }
      controler(ligne);
    }

    /* La première ligne : séparateur, noms, ordre. */
    function commencer(ligne) {
      if (/^\s*</.test(ligne)) { erreur = "Ce fichier est au format XML. Cet outil lit seulement les FEC en texte, avec des tabulations ou des barres verticales."; return; }
      var meilleur = SEPARATEURS.map(function (s) { return { car: s[0], nom: s[1], n: ligne.split(s[0]).length }; }).sort(function (a, b) { return b.n - a.n; })[0];
      if (meilleur.n < 8 || meilleur.car === ",") { erreur = "Ce fichier ne ressemble pas à un FEC" + FINE + ": sa première ligne ne sépare pas 18 champs par des tabulations ou des barres verticales."; return; }
      separateur = meilleur.car;
      if (separateur === ";") { signaler("separateur", numero, "séparateur trouvé" + NBSP + ": " + meilleur.nom); }
      var noms = ligne.split(separateur).map(function (n) { return n.trim(); });
      guillemets = noms.filter(function (n) { return /^".*"$/.test(n); }).length > 3;
      if (guillemets) { noms = noms.map(sansGuillemets); signaler("presentation", numero, "des guillemets entourent les champs"); }
      nbChamps = noms.length;
      var connus = {}, reconnus = noms.map(function (n) {
        var k = cle(n), officiel = VARIANTES[k] || CHAMPS.filter(function (c) { return c.toLowerCase() === k; })[0] || null;
        if (officiel && connus[officiel]) { signaler("entete", numero, "« " + court(n) + " » apparaît deux fois"); return null; }
        if (officiel) { connus[officiel] = true; }
        return officiel;
      });
      prete = true;
      if (Object.keys(connus).length < 4) {
        if (nbChamps < CHAMPS.length) { erreur = "Les noms des champs manquent en première ligne, et les lignes n’ont pas 18 champs" + FINE + ": ce fichier ne peut pas être lu comme un FEC."; return; }
        signaler("entete", numero, "la première ligne ne contient pas les noms des champs" + FINE + ": les colonnes sont lues dans l’ordre officiel");
        CHAMPS.forEach(function (c, i) { place[c] = i; });
        nonFaits.ordre = "les noms des champs manquent";
        controler(ligne);
        return;
      }
      reconnus.forEach(function (c, i) { if (c) { place[c] = i; } });
      parSens = connus.Montant && connus.Sens && !(connus.Debit && connus.Credit);
      var attendus = CHAMPS.map(function (c) { return parSens && c === "Debit" ? "Montant" : parSens && c === "Credit" ? "Sens" : c; });
      attendus.forEach(function (c) { if (!connus[c]) { signaler("entete", numero, "champ absent" + NBSP + ": " + c); } });
      noms.forEach(function (n, i) {
        if (!n) { signaler("entete", numero, "colonne " + (i + 1) + " sans nom"); }
        else if (reconnus[i] && attendus.indexOf(n) < 0 && !(cle(n) in VARIANTES)) { signaler("presentation", numero, "« " + court(n) + " » s’écrit " + reconnus[i]); }
        else if (!reconnus[i] && i < CHAMPS.length) { signaler("entete", numero, "colonne " + (i + 1) + ", nom non prévu" + NBSP + ": " + court(n)); }
      });
      var presents = attendus.filter(function (c) { return connus[c]; });
      var lus = reconnus.filter(function (c) { return c && presents.indexOf(c) >= 0; });
      presents.forEach(function (c, i) { if (lus[i] !== c) { signaler("ordre", numero, "au rang " + (i + 1) + ", " + c + " est attendu, " + lus[i] + " est trouvé"); } });
    }
    function sansGuillemets(v) { return /^".*"$/.test(v) ? v.slice(1, -1).replace(/""/g, "\"").trim() : v; }

    function dateConnue(s) {
      var v = datesVues.get(s);
      if (v === undefined) { v = dateValide(s); if (datesVues.size < 20000) { datesVues.set(s, v); } }
      return v;
    }

    function controler(ligne) {
      var brut = ligne.split(separateur);
      if (brut.length !== nbChamps) {
        signaler("structure", numero, pluriel(brut.length, "champ", "champs") + " au lieu de " + nbChamps);
        if (brut.length > nbChamps || brut.length < 13) { ecartees += 1; return; } // ligne décalée : la lire fausserait tout le reste
      }
      lignes += 1;
      var v = {}, c, i;
      for (c in place) { v[c] = (brut[place[c]] || "").trim(); if (guillemets) { v[c] = sansGuillemets(v[c]); } }

      for (i = 0; i < OBLIGATOIRES.length; i += 1) {
        c = OBLIGATOIRES[i];
        if (v[c] === "") { champsVides[c] = (champsVides[c] || 0) + 1; signaler("vides", numero, c + " est vide"); }
      }
      for (i = 0; i < FACULTATIFS.length; i += 1) {
        c = FACULTATIFS[i];
        if (v[c] === undefined) { continue; }
        if (v[c] === "") { if (/^\s+$/.test(brut[place[c]])) { signaler("blancs", numero, c + " ne contient que des espaces"); } }
        else if (/^0+(?:[.,]0+)?$/.test(v[c]) && (c !== "Montantdevise" || !v.Idevise) && c !== "DateLet") { signaler("blancs", numero, c + " contient " + v[c] + " au lieu de rester vide"); }
      }
      ["EcritureDate", "PieceDate", "ValidDate", "DateLet"].forEach(function (d) {
        if (v[d] && !dateConnue(v[d])) { signaler("dates", numero, d + NBSP + ": " + court(v[d])); }
      });
      if (v.CompteNum && !/^\d{3}/.test(v.CompteNum)) { signaler("comptes", numero, "CompteNum" + NBSP + ": " + court(v.CompteNum)); }
      if (v.EcritureLet !== undefined && v.DateLet !== undefined && !v.EcritureLet !== !v.DateLet) { signaler("lettrage", numero, v.EcritureLet ? "code " + court(v.EcritureLet) + " sans date" : "date " + court(v.DateLet) + " sans code"); }
      if (/\uFFFD|Ã[\u0080-\u00bf\u0152-\u2122]|â‚¬/.test(ligne)) { signaler("accents", numero, court(v.EcritureLib || v.CompteLib || ligne)); }

      /* Montants, en centimes. */
      var d = 0, k = 0, ko = false;
      function montant(champ) {
        if (v[champ] === undefined) { return 0; }
        if (v[champ] === "") { signaler("montants", numero, champ + " est vide"); return 0; }
        var m = lireMontant(v[champ]);
        if (isNaN(m.c)) { ko = true; signaler("montants", numero, champ + NBSP + ": " + court(v[champ])); return 0; }
        if (m.ecart) { signaler("ecrits", numero, champ + " " + court(v[champ]) + NBSP + ": " + m.ecart); }
        return m.c;
      }
      if (parSens) {
        var x = montant("Montant"), brutSens = brut[place.Sens] || "", sens = v.Sens.toUpperCase();
        if (guillemets) { brutSens = v.Sens; }
        if (["D", "C", "+1", "-1"].indexOf(brutSens) < 0) { signaler("montants", numero, "Sens" + NBSP + ": " + (brutSens ? "« " + court(brutSens) + " »" : "vide")); }
        if (sens === "D" || sens === "+1") { d = x; } else if (sens === "C" || sens === "-1") { k = x; } else { ko = true; }
      } else {
        d = montant("Debit"); k = montant("Credit");
        if (d !== 0 && k !== 0) { signaler("cotes", numero, "débit " + argent(d) + ", crédit " + argent(k)); }
      }
      if (ko) { illisibles += 1; }
      else if (d === 0 && k === 0 && !/[1-9]/.test(v.Montantdevise || "")) { signaler("nuls", numero, "compte " + court(v.CompteNum || "") + (v.EcritureLib ? ", " + court(v.EcritureLib) : "")); }
      debit += d; credit += k;

      /* Écriture : un numéro, dans un journal. */
      var date = v.EcritureDate && dateConnue(v.EcritureDate) ? v.EcritureDate : null;
      if (date && fin && (date < debut || date > fin)) { signaler("exercice", numero, "EcritureDate" + NBSP + ": " + dateLisible(date)); }
      if (date && v.ValidDate && dateConnue(v.ValidDate)) {
        if (v.ValidDate < date) { signaler("validation", numero, "validée le " + dateLisible(v.ValidDate) + ", avant l’écriture du " + dateLisible(date)); }
        else if (+v.ValidDate > +date + 20000) { signaler("validation", numero, "validée le " + dateLisible(v.ValidDate) + ", plus de deux ans après l’écriture"); }
      }
      var code = v.JournalCode || "";
      if (v.EcritureNum) {
        var id = code + "\u0000" + v.EcritureNum;
        if (id !== derniereCle) {
          derniereCle = id;
          derniere = index.get(id);
          if (!derniere) { derniere = { journal: code, num: v.EcritureNum, ligne: numero, date: date, solde: 0, ko: false, dates: false }; index.set(id, derniere); ecritures.push(derniere); }
        }
        derniere.solde += d - k;
        derniere.ko = derniere.ko || ko;
        if (date && !derniere.date) { derniere.date = date; }
        if (date && derniere.date !== date && !derniere.dates) { derniere.dates = true; signaler("deuxdates", numero, "écriture " + court(v.EcritureNum) + NBSP + ": " + dateLisible(derniere.date) + " et " + dateLisible(date)); }
      }
      var j = journaux.get(code);
      if (!j) { j = { code: code, nom: v.JournalLib || "", lignes: 0, ecritures: 0, debit: 0, credit: 0 }; journaux.set(code, j); }
      j.lignes += 1; j.debit += d; j.credit += k;
      if (v.CompteNum) {
        var n = comptes.get(v.CompteNum);
        if (!n) { n = { num: v.CompteNum, nom: v.CompteLib || "", solde: 0 }; comptes.set(v.CompteNum, n); }
        n.solde += d - k;
      }
    }

    /* La suite des numéros, vue sur tout le fichier puis journal par journal : on garde la lecture qui laisse le moins de trous. */
    function suites() {
      var sansFin = 0, doubles = new Map(), memes = [];
      ecritures.forEach(function (e) {
        var m = /^(.*?)(\d{1,15})$/.exec(e.num);
        if (m) { e.prefixe = m[1]; e.n = +m[2]; } else { sansFin += 1; e.n = null; }
        var autre = doubles.get(e.num);
        if (autre && autre.journal !== e.journal) { memes.push([e, autre]); } else { doubles.set(e.num, e); }
      });
      if (sansFin) { signaler("suite", 0, pluriel(sansFin, "numéro ne finit", "numéros ne finissent") + " pas par un chiffre" + FINE + ": leur suite n’est pas contrôlée"); }
      function lireSuite(parJournal) {
        var series = new Map(), trous = [];
        ecritures.forEach(function (e) {
          if (e.n === null) { return; }
          var id = (parJournal ? e.journal + "\u0000" : "") + e.prefixe, s = series.get(id);
          if (!s) { s = []; series.set(id, s); }
          s.push(e);
        });
        var triees = Array.from(series.values()).map(function (s) {
          var t = s.slice().sort(function (a, b) { return a.n - b.n || a.ligne - b.ligne; });
          for (var i = 1; i < t.length; i += 1) { if (t[i].n - t[i - 1].n > 1) { trous.push([t[i - 1], t[i]]); } }
          return { fichier: s, triee: t };
        });
        return { trous: trous, series: triees };
      }
      var global = lireSuite(false), local = lireSuite(true), parJournal = local.trous.length < global.trous.length || (memes.length > 0 && local.trous.length === global.trous.length);
      var choix = parJournal ? local : global;
      var ou = function (e) { return parJournal && e.journal ? " (journal " + court(e.journal) + ")" : ""; };
      choix.trous.sort(function (a, b) { return a[1].ligne - b[1].ligne; }).forEach(function (t) { signaler("suite", t[1].ligne, "après " + court(t[0].num) + " vient " + court(t[1].num) + ou(t[1])); });
      memes.forEach(function (m) { signaler("journaux", m[0].ligne, "numéro " + court(m[0].num) + " dans les journaux " + court(m[1].journal) + " et " + court(m[0].journal)); });
      choix.series.forEach(function (s) {
        var i, a, b;
        for (i = 1; i < s.fichier.length; i += 1) {
          a = s.fichier[i - 1]; b = s.fichier[i];
          if (b.n < a.n) { signaler("recul", b.ligne, "le numéro " + court(b.num) + " est placé après le " + court(a.num) + ou(b)); }
        }
        for (i = 1; i < s.triee.length; i += 1) {
          a = s.triee[i - 1]; b = s.triee[i];
          if (a.date && b.date && b.date < a.date) { signaler("recul", b.ligne, "le numéro " + court(b.num) + " est daté du " + dateLisible(b.date) + ", avant le " + court(a.num) + " (" + dateLisible(a.date) + ")" + ou(b)); }
        }
      });
      if (groupes.recul) { groupes.recul.cas.sort(function (x, y) { return x.ligne - y.ligne; }); }
      return sansFin < ecritures.length;
    }

    function finir() {
      if (!erreur && reste) { lire(reste.replace(/\r$/, "")); reste = ""; }
      if (!erreur && !prete) { erreur = "Ce fichier est vide."; }
      if (!erreur && !lignes) { erreur = ecartees ? "Aucune ligne n’a le même nombre de champs que la première" + FINE + ": le fichier ne peut pas être contrôlé." : "Ce fichier ne contient aucune écriture après la ligne des noms."; }
      if (erreur) { return { erreur: erreur }; }

      var a = function (c) { return place[c] !== undefined; }, montants = parSens || (a("Debit") && a("Credit"));
      function sauter(ids, motif) { ids.forEach(function (id) { if (!groupes[id]) { nonFaits[id] = motif; } }); }
      if (a("EcritureNum")) {
        ecritures.forEach(function (e) {
          var j = journaux.get(e.journal);
          j.ecritures += 1;
          if (montants && !e.ko && Math.round(e.solde) !== 0) { signaler("equilibre", e.ligne, "écriture " + court(e.num) + (e.journal ? ", journal " + court(e.journal) : "") + NBSP + ": écart de " + argent(Math.abs(e.solde))); }
        });
        if (!ecritures.length || !suites()) { sauter(["suite", "recul"], "aucun numéro d’écriture ne finit par un chiffre"); }
      } else { sauter(["equilibre", "suite", "recul", "journaux", "deuxdates"], "le champ EcritureNum manque"); }
      if (!montants) { ["montants", "cotes", "equilibre", "total", "ecrits", "nuls"].forEach(function (id) { delete groupes[id]; nonFaits[id] = "les montants manquent"; }); }
      else if (Math.round(debit - credit) !== 0) { signaler("total", 0, "débit " + argent(debit) + ", crédit " + argent(credit) + NBSP + ": écart de " + argent(Math.abs(debit - credit))); }
      if (parSens) { nonFaits.cotes = "sans objet avec Montant et Sens"; }
      if (!fin) { nonFaits.exercice = "la date de clôture est inconnue"; }
      else if (!a("EcritureDate")) { nonFaits.exercice = "le champ EcritureDate manque"; }

      var trouves = CONTROLES.filter(function (c) { return groupes[c.id]; }).map(function (c) {
        return { id: c.id, niveau: c.niveau, titre: c.titre, texte: c.texte, source: c.source || "", n: groupes[c.id].n, cas: groupes[c.id].cas };
      });
      return {
        erreur: "", nom: options.nom || "", siren: nom.siren, exercice: fin ? { debut: debut, fin: fin } : null,
        separateur: SEPARATEURS.filter(function (s) { return s[0] === separateur; })[0][1],
        ecritures: ecritures.length, lignes: lignes, ecartees: ecartees, illisibles: illisibles, montants: montants, debit: Math.round(debit) / 100, credit: Math.round(credit) / 100,
        trouves: trouves, champsVides: champsVides,
        faits: CONTROLES.filter(function (c) { return !nonFaits[c.id]; }).map(function (c) { return c.titre; }),
        nonFaits: CONTROLES.filter(function (c) { return nonFaits[c.id]; }).map(function (c) { return { titre: c.titre, motif: nonFaits[c.id] }; }),
        cloture: cloturer()
      };
    }

    /* Ce que le fichier dit de l'exercice : journaux, mois, résultat, comptes d'attente. */
    function cloturer() {
      var mois = new Map(), charges = 0, produits = 0, attente = [];
      ecritures.forEach(function (e) { if (e.date) { var m = e.date.slice(0, 6); mois.set(m, (mois.get(m) || 0) + 1); } });
      comptes.forEach(function (c) {
        if (c.num.charAt(0) === "6") { charges += c.solde; }
        if (c.num.charAt(0) === "7") { produits -= c.solde; }
        if (/^47[1-5]/.test(c.num) && Math.round(c.solde) !== 0) { attente.push({ num: c.num, nom: c.nom, solde: Math.round(c.solde) / 100 }); }
      });
      var gestion = Array.from(comptes.keys()).some(function (n) { return /^[67]/.test(n); });
      return {
        journaux: Array.from(journaux.values()).map(function (j) { return { code: j.code, nom: j.nom, lignes: j.lignes, ecritures: j.ecritures, debit: Math.round(j.debit) / 100, credit: Math.round(j.credit) / 100 }; }).sort(function (x, y) { return y.debit - x.debit; }),
        mois: remplirMois(mois, debut, fin), charges: Math.round(charges) / 100, produits: Math.round(produits) / 100, gestion: gestion,
        attente: attente.sort(function (x, y) { return Math.abs(y.solde) - Math.abs(x.solde); })
      };
    }
    return { ajouter: ajouter, finir: finir, get erreur() { return erreur; } };
  }

  /* Tous les mois de l'exercice, même sans écriture ; sans exercice connu, du premier au dernier mois daté. Vide au-delà de 24 mois. */
  function remplirMois(comptes, debut, fin) {
    var cles = Array.from(comptes.keys()).sort();
    if (!cles.length) { return []; }
    var a = fin ? debut.slice(0, 6) : cles[0], b = fin ? fin.slice(0, 6) : cles[cles.length - 1], sortie = [];
    while (a <= b && sortie.length < 25) {
      sortie.push({ mois: a, n: comptes.get(a) || 0 });
      a = a.slice(4) === "12" ? String(+a.slice(0, 4) + 1) + "01" : String(+a + 1);
    }
    return sortie.length > 24 ? [] : sortie;
  }

  function analyserTexte(texte, options) {
    var c = creer(options);
    c.ajouter(texte);
    return c.finir();
  }

  /* ---- Lecture par blocs : chaque bloc rend la main au navigateur, la page reste utilisable. ---- */
  async function lireFichier(fichier, options, avancer, annule) {
    var tete = new Uint8Array(await fichier.slice(0, 4096).arrayBuffer());
    var signe = String.fromCharCode.apply(null, tete.slice(0, 4));
    if (/^PK/.test(signe)) { return { erreur: "C’est une archive ZIP ou un classeur Excel. Ouvrez l’archive, puis choisissez le fichier texte qu’elle contient." }; }
    if (/^%PDF/.test(signe)) { return { erreur: "C’est un document PDF. Un FEC est un fichier texte, exporté par votre logiciel comptable." }; }
    var utf16 = signe.slice(0, 2) === "\u00ff\u00fe" ? "utf-16le" : signe.slice(0, 2) === "\u00fe\u00ff" ? "utf-16be" : "";
    if (!utf16 && tete.indexOf(0) >= 0) { return { erreur: "Ce fichier n’est pas un fichier texte. Un FEC s’exporte en texte depuis votre logiciel comptable." }; }
    /* UTF-8 d'abord, sans tolérance ; au premier octet impossible, tout est relu dans le codage Windows. */
    var essais = utf16 ? [[utf16, "UTF-16"]] : [["utf-8", "UTF-8"], ["windows-1252", "ANSI (Windows-1252 ou ISO 8859-15)"]];
    for (var e = 0; e < essais.length; e += 1) {
      var decodeur = new TextDecoder(essais[e][0], { fatal: essais[e][0] === "utf-8" }), controle = creer(options), place = 0, refuse = false;
      while (place < fichier.size && !controle.erreur) {
        var octets = await fichier.slice(place, place + BLOC).arrayBuffer(), texte;
        if (annule()) { return null; }
        place += octets.byteLength;
        try { texte = decodeur.decode(octets, { stream: place < fichier.size }); } catch (_e) { refuse = true; break; }
        controle.ajouter(texte);
        avancer(Math.min(1, place / fichier.size));
      }
      if (refuse) { continue; }
      var r = controle.finir();
      r.encodage = essais[e][1];
      if (!r.erreur && utf16) { r.trouves.push(utf16Signale()); r.trouves.sort(parRang); }
      return r;
    }
  }
  function rang(id) { return CONTROLES.findIndex(function (c) { return c.id === id; }); }
  function parRang(a, b) { return rang(a.id) - rang(b.id); }
  function utf16Signale() {
    var c = CONTROLES[rang("accents")];
    return { id: c.id, niveau: c.niveau, titre: c.titre, texte: c.texte, source: "", n: 1, cas: [{ ligne: 0, detail: "le fichier est codé en UTF-16, un codage rare pour un FEC" }] };
  }

  /* ---- L'exemple : une petite entreprise fictive, avec cinq erreurs glissées exprès. ---- */
  var NOM_EXEMPLE = "123456782FEC20261231.txt";
  function exemple() {
    var JOURNAUX = { AN: "À-nouveaux", VE: "Ventes", AC: "Achats", BQ: "Banque", OD: "Opérations diverses" };
    var COMPTES = { 101000: "Capital", 110000: "Report à nouveau", 281830: "Amortissement du matériel de bureau", 401000: "Fournisseurs", 411000: "Clients", 445660: "TVA déductible",
      445710: "TVA collectée", 471000: "Compte d’attente", 512000: "Banque", 606400: "Fournitures administratives", 613200: "Loyers", 622600: "Honoraires", 681100: "Dotations aux amortissements", 706000: "Prestations de services" };
    var lignes = [CHAMPS.join("\t")];
    [["AN", 1, "20260101", "AN-2026", "À-nouveaux", [[512000, 18000, 0], [411000, 6000, 0], [101000, 0, 10000], [110000, 0, 10000], [401000, 0, 4000]]],
      ["VE", 2, "20260115", "F-2026-001", "Mission de janvier", [[411000, 4800, 0], [706000, 0, 4000], [445710, 0, 800]]],
      ["AC", 3, "20260120", "L-0126", "Loyer du premier trimestre", [[613200, 3000, 0], [445660, 600, 0], [401000, 0, 3600]]],
      ["BQ", 4, "20260216", "REL-02", "Règlement client", [[512000, 6000, 0], [411000, 0, 6000]]],
      ["VE", 5, "20260227", "F-2026-002", "Mission de février", [[411000, 6000, 0], [706000, 0, 5000], [445710, 0, 1000]]],
      ["AC", 6, "20260310", "H-311", "Honoraires", [[622600, 1500, 0], [445660, 300, 0], [401000, 0, 1800]]],
      ["VE", 7, "20260415", "F-2026-003", "Mission d’avril", [[411000, 3600, 0], [706000, 0, 3000], [445710, 0, 600]], "15/04/2026"],
      ["BQ", 9, "20260505", "REL-05", "Règlement fournisseur", [[401000, 3600, 0], [512000, 0, 3600]]],
      ["AC", 10, "20260612", "", "Fournitures de bureau", [[606400, 250, 0], [445660, 50, 0], [401000, 0, 300]]],
      ["VE", 11, "20260710", "F-2026-004", "Mission de juillet", [[411000, 7200, 0], [706000, 0, 6000], [445710, 0, 1020]]],
      ["BQ", 12, "20260918", "REL-09", "Virement non identifié", [[512000, 350, 0], [471000, 0, 350]]],
      ["VE", 13, "20261016", "F-2026-005", "Mission d’octobre", [[411000, 4200, 0], [706000, 0, 3500], [445710, 0, 700]]],
      ["AC", 14, "20261120", "H-318", "Honoraires", [[622600, 1500, 0], [445660, 300, 0], [401000, 0, 1800]]],
      ["OD", 15, "20261231", "OD-12", "Amortissements de l’exercice", [[681100, 900, 0], [281830, 0, 900]]],
      ["VE", 16, "20270104", "F-2027-001", "Mission de janvier 2027", [[411000, 2400, 0], [706000, 0, 2000], [445710, 0, 400]]]
    ].forEach(function (e) {
      e[5].forEach(function (l) {
        var tiers = l[0] === 411000 ? ["C001", "Client Exemple"] : l[0] === 401000 ? ["F001", "Fournisseur Exemple"] : ["", ""];
        lignes.push([e[0], JOURNAUX[e[0]], e[1], e[2], l[0], COMPTES[l[0]], tiers[0], tiers[1], e[3], e[6] || e[2], e[4], l[1].toFixed(2).replace(".", ","), l[2].toFixed(2).replace(".", ","), "", "", e[2], "", ""].join("\t"));
      });
    });
    return lignes.join("\r\n") + "\r\n";
  }

  /* ---- Présentation ---- */
  function verdict(r) {
    var corriger = r.trouves.filter(function (g) { return g.niveau === "corriger"; }).length, regarder = r.trouves.length - corriger, n = r.faits.length + NBSP + "contrôles";
    if (corriger) { return pluriel(corriger, "type d’anomalie", "types d’anomalies") + " à corriger" + (regarder ? ", " + pluriel(regarder, "point", "points") + " à regarder" : ""); }
    if (regarder) { return "Rien à corriger sur " + n + ", " + pluriel(regarder, "point", "points") + " à regarder"; }
    return "Aucune anomalie détectée sur " + n;
  }

  /* Une cellule qui commence par « = », « + », « - » ou « @ » serait lue comme une formule par un tableur. */
  function cellule(s) { s = String(s).replace(/[\t\r\n]+/g, " "); return /^[=+\-@]/.test(s) ? "'" + s : s; }
  function enListe(r) {
    var sortie = [["Niveau", "Contrôle", "Ligne", "Détail"]];
    r.trouves.forEach(function (g) {
      g.cas.forEach(function (c) { sortie.push([g.niveau === "corriger" ? "À corriger" : "À regarder", g.titre, c.ligne || "", c.detail]); });
      if (g.n > g.cas.length) { sortie.push(["", g.titre, "", "et " + (g.n - g.cas.length) + " autres"]); }
    });
    return sortie.map(function (l) { return l.map(cellule).join("\t"); }).join("\n");
  }

  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function nomMois(m, long) { return long ? EA.dateTexte(m.slice(0, 4) + "-" + m.slice(4) + "-02").replace(/^2\s/, "") : MOIS[+m.slice(4) - 1] + (NBSP + m.slice(2, 4)); }

  function figures(r) {
    var c = r.cloture, liste = [], noms = function (j) { return j.nom ? j.nom + (j.code ? " (" + j.code + ")" : "") : j.code || "Sans journal"; };
    if (c.journaux.length > 1 && r.montants) {
      var tete = c.journaux.slice(0, 6), suite = c.journaux.slice(6);
      var lignes = tete.map(function (j, i) { return { nom: court(noms(j)), valeur: Math.max(0, j.debit), cle: i === 0 }; });
      if (suite.length) { lignes.push({ nom: suite.length > 1 ? "Les " + suite.length + " autres journaux" : court(noms(suite[0])), valeur: Math.max(0, suite.reduce(function (s, j) { return s + j.debit; }, 0)) }); }
      liste.push({ type: "barres", titre: "Les journaux qui pèsent le plus, en débit", lignes: lignes });
    }
    var creux = c.mois.filter(function (m) { return !m.n; });
    if (c.mois.length > 1 && creux.length < c.mois.length) {
      liste.push({ type: "colonnes", titre: "Nombre d’écritures par mois", noms: ["Écritures"], colonnes: c.mois.map(function (m) { return { nom: nomMois(m.mois), parts: [m.n] }; }),
        format: function (x) { return EA.nombre(x, 0); },
        note: creux.length ? (creux.length > 1 ? "Mois sans écriture" : "Un mois sans écriture") + NBSP + ": " + creux.map(function (m) { return nomMois(m.mois, true); }).join(", ") + ". Est-ce normal" + FINE + "?" : "" });
    }
    return liste;
  }

  function boutonCopier(texte, libelle) {
    var etat = EA.el("span", { "class": "aide", role: "status" }), b = EA.el("button", { type: "button", "class": "secondaire" }, libelle);
    b.addEventListener("click", function () {
      var echec = function () { etat.textContent = "La copie est bloquée par le navigateur" + FINE + ": sélectionnez le texte à la main."; };
      if (!navigator.clipboard) { echec(); return; }
      navigator.clipboard.writeText(texte).then(function () { etat.textContent = "Liste copiée. Collez-la dans un tableur ou un message."; }, echec);
    });
    return EA.el("p", { "data-hors-impression": "" }, b, etat);
  }

  function rendreGroupe(g, r) {
    var el = EA.el, reste = g.n - Math.min(g.n, MONTRES), detail = "";
    if (g.id === "vides") { detail = "Lignes concernées" + NBSP + ": " + Object.keys(r.champsVides).map(function (c) { return EA.nombre(r.champsVides[c], 0) + " pour " + c; }).join(", ") + "."; }
    if (g.id === "exercice") { detail = "Exercice retenu" + NBSP + ": du " + dateLisible(r.exercice.debut) + " au " + dateLisible(r.exercice.fin) + "."; }
    return el("details", { "class": "origines", open: g.niveau === "corriger" },
      el("summary", null, g.titre + " (" + EA.nombre(g.n, 0) + ")"),
      el("p", null, g.texte), detail ? el("p", null, detail) : null,
      el("ul", null, g.cas.slice(0, MONTRES).map(function (c) { return el("li", null, c.ligne ? el("strong", null, "Ligne " + EA.nombre(c.ligne, 0)) : null, c.ligne ? NBSP + ": " + c.detail : c.detail); })),
      reste ? el("p", null, "Et " + pluriel(reste, "autre cas", "autres cas") + ".") : null,
      g.source ? el("p", { "class": "aide" }, "Texte" + NBSP + ": " + g.source + ".") : null);
  }

  /* Résultat saisi par le lecteur, face à celui du fichier. Vide sans saisie. */
  function comparerResultat(r, attendu) {
    if (typeof attendu !== "number" || !isFinite(attendu)) { return ""; }
    if (!r.montants || !r.cloture.gestion) { return "Comparaison impossible" + FINE + ": le résultat ne peut pas être calculé avec ce fichier."; }
    var ecart = Math.round((r.cloture.produits - r.cloture.charges - attendu) * 100) / 100, saisi = "Vous avez saisi " + (attendu < 0 ? "une perte" : attendu > 0 ? "un bénéfice" : "un résultat") + " de " + EA.euros(Math.abs(attendu)) + NBSP + ": ";
    return saisi + (ecart ? "l’écart avec le fichier est de " + EA.euros(Math.abs(ecart)) + ". Cherchez-le avant de remettre le fichier." : "le fichier donne le même résultat.");
  }

  function rendreCloture(r, attendu) {
    var el = EA.el, c = r.cloture, resultat = c.produits - c.charges, noeuds = [el("h3", null, "Utile pour votre clôture")];
    if (window.EA_FIGURES && window.EA_FIGURES.dessiner) { noeuds.push(window.EA_FIGURES.dessiner(figures(r))); }
    if (r.montants && c.gestion) {
      noeuds.push(el("p", null, resultat < 0 ? "Perte" : "Bénéfice", " qui ressort du fichier" + NBSP + ": ", el("strong", null, EA.euros(Math.abs(resultat))), ". C’est le total des comptes de produits (classe 7), " + EA.euros(c.produits) + ", moins celui des comptes de charges (classe 6), " + EA.euros(c.charges) + ". Il doit rejoindre votre compte de résultat."));
    }
    var compare = comparerResultat(r, attendu);
    if (compare) { noeuds.push(el("p", null, el("strong", null, compare))); }
    if (r.montants && c.attente.length) {
      noeuds.push(el("p", null, "Comptes d’attente (471 à 475) qui ne sont pas à zéro" + NBSP + ": " + c.attente.slice(0, 5).map(function (a) { return court(a.num) + ", " + EA.euros(Math.abs(a.solde)) + (a.solde > 0 ? " au débit" : " au crédit"); }).join(FINE + "; ") + (c.attente.length > 5 ? FINE + "; et " + (c.attente.length - 5) + " autres" : "") + ". Cherchez à quoi ils correspondent avant d’arrêter les comptes."));
    }
    var montres = c.journaux.slice(0, 40);
    noeuds.push(el("details", { "class": "origines" }, el("summary", null, "Le détail par journal"),
      el("div", { "class": "table-defilante", tabindex: "0", role: "region", "aria-label": "Tableau à défilement horizontal" }, el("table", null,
        el("caption", null, c.journaux.length > montres.length ? "Les 40 journaux les plus importants" : "Écritures et montants par journal"),
        el("thead", null, el("tr", null, ["Journal", "Écritures", "Débit", "Crédit"].map(function (t, i) { return el("th", { scope: "col", "class": i ? "nombre" : null }, t); }))),
        el("tbody", null, montres.map(function (j) {
          return el("tr", null, el("th", { scope: "row" }, court(j.code || "Sans code") + (j.nom ? ", " + court(j.nom) : "")), el("td", { "class": "nombre" }, EA.nombre(j.ecritures, 0)), el("td", { "class": "nombre" }, EA.euros(j.debit)), el("td", { "class": "nombre" }, EA.euros(j.credit)));
        }))))));
    return noeuds;
  }

  function rendre(r, attendu) {
    var el = EA.el;
    if (r.erreur) { return [el("p", { "class": "alerte", role: "alert" }, r.erreur)]; }
    var corriger = r.trouves.filter(function (g) { return g.niveau === "corriger"; }), regarder = r.trouves.filter(function (g) { return g.niveau === "regarder"; });
    var chiffre = function (valeur, nom) { return el("li", null, el("strong", null, valeur), " ", nom); };
    var total = function (x) { return Math.abs(x) < 1e9 ? EA.euros(x) : EA.eurosEntiers(x); };
    var taille = r.taille > 1048576 ? EA.nombre(r.taille / 1048576, 1) + NBSP + "Mo" : r.taille ? EA.nombre(Math.max(1, r.taille / 1024), 0) + NBSP + "Ko" : "";
    return [
      el("p", { "class": "grand" }, verdict(r)),
      el("p", null, corriger.length ? "En l’état, l’administration peut refuser le format de ce fichier. Corrigez dans votre logiciel comptable, puis refaites l’export. Ne modifiez pas le fichier à la main" + FINE + ": il doit rester l’image fidèle de votre comptabilité."
        : "Ce résultat ne vaut pas accord de l’administration. Il ne dit rien non plus de la justesse des comptes."),
      el("ul", { "class": "chiffres chiffres-fichier" }, chiffre(EA.nombre(r.ecritures, 0), "écritures"), chiffre(EA.nombre(r.lignes, 0), "lignes"),
        r.montants ? [chiffre(total(r.debit), "total débit"), chiffre(total(r.credit), "total crédit")] : null),
      el("p", { "class": "aide" }, "Fichier lu" + NBSP + ": " + [court(r.nom), taille, r.encodage, "séparateur" + NBSP + ": " + r.separateur].filter(Boolean).join(", ") + "."),
      r.exercice ? null : el("p", { "class": "alerte" }, "Dates de l’exercice non contrôlées" + FINE + ": le nom du fichier ne donne pas la clôture. Indiquez les dates dans «\u202fPréciser ma situation\u202f»."),
      r.ecartees ? el("p", { "class": "alerte" }, pluriel(r.ecartees, "ligne décalée n’est pas comptée", "lignes décalées ne sont pas comptées") + " dans les totaux et les autres contrôles.") : null,
      r.illisibles ? el("p", { "class": "alerte" }, pluriel(r.illisibles, "ligne a un montant illisible", "lignes ont un montant illisible") + FINE + ": les totaux sont incomplets.") : null,
      corriger.length ? [el("h3", null, "À corriger"), el("p", { "class": "aide" }, "Un texte officiel fixe ces règles."), corriger.map(function (g) { return rendreGroupe(g, r); })] : null,
      regarder.length ? [el("h3", null, "À regarder"), el("p", { "class": "aide" }, "Ce sont des indices. Ils ont parfois une bonne explication."), regarder.map(function (g) { return rendreGroupe(g, r); })] : null,
      r.trouves.length ? boutonCopier(enListe(r), "Copier la liste des anomalies") : null,
      rendreCloture(r, attendu),
      el("details", { "class": "origines" }, el("summary", null, "Les " + r.faits.length + NBSP + "contrôles faits"), el("ul", null, r.faits.map(function (f) { return el("li", null, f); })),
        r.nonFaits.length ? [el("p", null, "Contrôles non faits" + NBSP + ":"), el("ul", null, r.nonFaits.map(function (f) { return el("li", null, f.titre + FINE + ": " + f.motif); }))] : null),
      el("p", null, "Avant de remettre le fichier, passez-le aussi dans ", el("a", { href: "https://www.economie.gouv.fr/dgfip/outil-test-des-fichiers-des-ecritures-comptables-fec" }, "Test Compta Demat"), ", l’outil officiel et gratuit de l’administration.")
    ];
  }

  function brancher() {
    var f = document.getElementById("formulaire"), depot = document.getElementById("depot"), champ = depot && depot.querySelector("input");
    if (!f || !champ || !EA) { return; }
    var zone = document.getElementById("resultat-contenu"), res = document.getElementById("resultat"), etat = document.getElementById("etat-lecture"), barre = document.getElementById("avancement");
    var attente = document.querySelector(".atelier-attente"); // absent si la page est ouverte sans construction du site
    /* L’atelier montre « attente » avec un résultat seulement : l’accueil d’avant le premier fichier est donc un bloc à part. */
    var accueil = attente ? EA.el("div", { "class": "atelier-attente" }, EA.el("p", null, EA.el("strong", null, "Le résultat s’affichera ici.")),
      EA.el("p", { "class": "note" }, "Vous verrez ce qui est à corriger, à quelle ligne, et la répartition des écritures par journal et par mois. L’exemple montre le résultat en une seconde.")) : null;
    if (attente) { EA.remplacer(attente); attente.after(accueil); }
    var relancer = f.querySelector('button[type="submit"]');
    var choisi = null, tour = 0;
    function iso(id) { return document.getElementById(id).value.replace(/-/g, ""); }
    function montrer(noeuds, viser) { EA.remplacer(zone, noeuds); if (accueil) { accueil.hidden = true; } res.hidden = false; if (viser) { res.focus(); } }

    function lancer(viser) {
      var moi = tour += 1, debut = iso("exercice-debut"), fin = iso("exercice-fin");
      if (debut && !fin && lireNom(choisi.name).cloture) { fin = lireNom(choisi.name).cloture; }
      if (debut && fin && debut > fin) { montrer(EA.el("p", { "class": "alerte", role: "alert" }, "Le début de l’exercice est après sa fin" + FINE + ": corrigez les dates."), viser); return; }
      etat.textContent = "Lecture de " + court(choisi.name) + "…";
      barre.hidden = false; barre.value = 0;
      lireFichier(choisi, { nom: choisi.name, debut: debut && fin ? debut : "", fin: fin }, function (x) { if (moi === tour) { barre.value = x; } }, function () { return moi !== tour; })
        .catch(function () { return { erreur: "Le navigateur n’a pas pu lire ce fichier. S’il s’agit d’un dossier, ou d’un fichier déplacé depuis, choisissez-le à nouveau." }; })
        .then(function (r) {
          if (!r || moi !== tour) { return; }
          r.taille = choisi.size;
          barre.hidden = true;
          etat.textContent = r.erreur ? "Fichier non contrôlé" + NBSP + ": " + court(choisi.name) : "Fichier contrôlé" + NBSP + ": " + court(choisi.name);
          montrer(rendre(r, parseFloat(document.getElementById("resultat-attendu").value)), viser);
        });
    }
    function prendre(fichiers, exemple_) {
      if (!fichiers || !fichiers.length) { return; }
      choisi = fichiers[0];
      relancer.hidden = false;
      if (attente) { EA.remplacer(attente, exemple_ ? EA.el("p", null, "Ce résultat est celui d’un fichier d’exemple" + FINE + ": choisissez le vôtre.") : ""); }
      lancer(true);
    }
    /* Le champ est vidé aussitôt : le nom du fichier n'entre ni dans un lien copié, ni dans la fiche imprimée. */
    champ.addEventListener("change", function (e) { e.stopPropagation(); var liste = Array.from(champ.files); champ.value = ""; prendre(liste); });
    champ.addEventListener("input", function (e) { e.stopPropagation(); });
    document.getElementById("exemple").addEventListener("click", function () { prendre([new File([exemple()], NOM_EXEMPLE, { type: "text/plain" })], true); });

    /* Un fichier lâché à côté de la zone ne doit pas remplacer la page. */
    ["dragover", "drop"].forEach(function (t) { document.addEventListener(t, function (e) { if (e.dataTransfer && Array.from(e.dataTransfer.types).indexOf("Files") >= 0) { e.preventDefault(); } }); });
    ["dragenter", "dragover"].forEach(function (t) { depot.addEventListener(t, function () { depot.classList.add("est-survole"); }); });
    depot.addEventListener("dragleave", function (e) { if (!depot.contains(e.relatedTarget)) { depot.classList.remove("est-survole"); } });
    depot.addEventListener("drop", function (e) { depot.classList.remove("est-survole"); prendre(e.dataTransfer.files); });

    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (choisi) { lancer(e.isTrusted); }
      else if (e.isTrusted) { montrer(EA.el("p", { "class": "alerte", role: "alert" }, "Choisissez d’abord un fichier, ou essayez avec l’exemple."), true); }
    });
  }

  if (typeof document !== "undefined" && document.addEventListener) { document.addEventListener("DOMContentLoaded", brancher); }
  window.EA_FEC = { CHAMPS: CHAMPS, CONTROLES: CONTROLES, creer: creer, analyserTexte: analyserTexte, lireFichier: lireFichier, lireMontant: lireMontant, lireNom: lireNom, dateValide: dateValide,
    debutParDefaut: debutParDefaut, exemple: exemple, NOM_EXEMPLE: NOM_EXEMPLE, comparerResultat: comparerResultat, verdict: verdict, enListe: enListe, figures: figures };
})();
