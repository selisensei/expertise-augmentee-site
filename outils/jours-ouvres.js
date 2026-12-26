(function () {
  "use strict";
  var EA = window.EA;
  var JOUR = 86400000;
  var MAX_JOURS = 3660;

  function utc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }

  /* Dimanche de Pâques (calendrier grégorien, algorithme de Meeus, Jones et Butcher). */
  function paques(a) {
    var b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4;
    var g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3);
    var i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4;
    var m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451);
    var mois = Math.floor((i + m - 7 * n + 114) / 31), jour = ((i + m - 7 * n + 114) % 31) + 1;
    return Date.UTC(a, mois - 1, jour);
  }

  /* Jours fériés légaux d’une année, avec leur nom ; alsace : Vendredi saint et 26 décembre en plus. */
  function feries(a, alsace) {
    var p = paques(a);
    var liste = [
      [Date.UTC(a, 0, 1), "Jour de l’An"], [p + JOUR, "Lundi de Pâques"], [Date.UTC(a, 4, 1), "Fête du Travail"],
      [Date.UTC(a, 4, 8), "Victoire 1945"], [p + 39 * JOUR, "Ascension"], [p + 50 * JOUR, "Lundi de Pentecôte"],
      [Date.UTC(a, 6, 14), "Fête nationale"], [Date.UTC(a, 7, 15), "Assomption"], [Date.UTC(a, 10, 1), "Toussaint"],
      [Date.UTC(a, 10, 11), "Armistice 1918"], [Date.UTC(a, 11, 25), "Noël"]
    ];
    if (alsace) { liste.push([p - 2 * JOUR, "Vendredi saint"], [Date.UTC(a, 11, 26), "Saint-Étienne"]); }
    return liste.sort(function (x, y) { return x[0] - y[0]; });
  }

  function estFerie(t, p, cache) {
    var a = new Date(t).getUTCFullYear();
    if (!cache[a]) { cache[a] = {}; feries(a, p.alsace).forEach(function (f) { if (!(p.pentecote && f[1] === "Lundi de Pentecôte")) { cache[a][f[0]] = f[1]; } }); }
    return cache[a][t] || null;
  }

  /* Jour travaillé : ouvrés = du lundi au vendredi, ou du mardi au samedi si l’entreprise ferme le lundi ;
     ouvrables = du lundi au samedi ; jamais un jour férié. */
  function fermeLundi(p, type) { return type === "ouvres" && p.repos === "lundi"; }
  function ouvert(t, p) { var j = new Date(t).getUTCDay(); return !(j === 0 || (p.type === "ouvres" && j === (fermeLundi(p, p.type) ? 1 : 6))); }
  function travaille(t, p, cache) { return ouvert(t, p) && !estFerie(t, p, cache); }

  /* Calcul pur, exposé pour les tests.
     Mode « compter » : p = { mode: "compter", debut, fin, type, alsace } : jours du début à la fin, les deux inclus.
     Mode « ajouter » : p = { mode: "ajouter", debut, n, type, alsace } : date du n-ième jour travaillé après le début.
     Facultatifs : pentecote (vrai : ce lundi est travaillé, donc compté), repos ("lundi" : jours ouvrés du mardi au samedi). */
  function calculer(p) {
    var debut = utc(p.debut), cache = {}, t, feriesVus = [];
    if (isNaN(debut)) { return { erreur: "Indiquez la date de départ." }; }
    if (p.type !== "ouvres" && p.type !== "ouvrables") { return { erreur: "Choisissez jours ouvrés ou jours ouvrables." }; }
    if (p.mode === "ajouter") {
      if (!(p.n >= 1) || p.n !== Math.floor(p.n) || p.n > 2000) { return { erreur: "Indiquez un nombre entier de jours, de 1 à 2000." }; }
      var compte = 0;
      t = debut;
      while (compte < p.n) {
        t += JOUR;
        var nomA = estFerie(t, p, cache);
        if (nomA && ouvert(t, p)) { feriesVus.push([iso(t), nomA]); }
        if (travaille(t, p, cache)) { compte += 1; }
      }
      return { date: iso(t), feries: feriesVus };
    }
    var fin = utc(p.fin);
    if (isNaN(fin)) { return { erreur: "Indiquez la date de fin." }; }
    if (fin < debut) { return { erreur: "La date de fin doit suivre la date de début." }; }
    if ((fin - debut) / JOUR > MAX_JOURS) { return { erreur: "Limitez la période à dix ans." }; }
    var total = 0, calendaires = 0;
    for (t = debut; t <= fin; t += JOUR) {
      calendaires += 1;
      var nom = estFerie(t, p, cache);
      if (nom && ouvert(t, p)) { feriesVus.push([iso(t), nom]); }
      if (travaille(t, p, cache)) { total += 1; }
    }
    return { jours: total, calendaires: calendaires, feries: feriesVus };
  }

  var SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  function jourDate(d) { return SEMAINE[new Date(utc(d)).getUTCDay()] + " " + EA.dateTexte(d); }
  function unite(type, n) { return (n > 1 ? "jours " : "jour ") + (type === "ouvres" ? "ouvré" : "ouvrable") + (n > 1 ? "s" : ""); }
  function semaine(type, p) { return type === "ouvres" ? (fermeLundi(p, type) ? "du mardi au samedi" : "du lundi au vendredi") : "du lundi au samedi"; }
  function nomRepos(p) { return p.type !== "ouvres" ? "Dimanches" : fermeLundi(p, p.type) ? "Dimanches et lundis" : "Samedis et dimanches"; }
  function rang(n) { return n === 1 ? "1er" : n + "e"; }
  function entier(n) { return EA.nombre(n, 0); }
  /* Même demande dans l’autre unité, calculée par le moteur. */
  function autreUnite(p) {
    var type = p.type === "ouvres" ? "ouvrables" : "ouvres";
    return { type: type, r: calculer({ mode: p.mode, debut: p.debut, fin: p.fin, n: p.n, type: type, alsace: p.alsace, pentecote: p.pentecote, repos: p.repos }) };
  }
  function phraseReponse(r, p) {
    return p.mode === "ajouter"
      ? "Le " + rang(p.n) + " " + unite(p.type, 1) + " tombe le " + jourDate(r.date)
      : entier(r.jours) + " " + unite(p.type, r.jours) + " du " + EA.dateTexte(p.debut) + " au " + EA.dateTexte(p.fin);
  }

  function origines(r, p) {
    var feries = { libelle: "Jours fériés écartés", calcul: r.feries.length ? entier(r.feries.length) + ", sur des jours normalement comptés" : "Aucun sur un jour normalement compté", cle: p.alsace ? "ferie_alsace_moselle" : "ferie_liste" };
    var choix = [];
    if (p.pentecote) { choix.push({ libelle: "Lundi de Pentecôte", calcul: fermeLundi(p, p.type) ? "Sans effet\u202f: l’entreprise ferme le lundi" : "Compté comme un jour travaillé", hypothese: "Hypothèse\u202f: choix saisi" }); }
    if (fermeLundi(p, p.type)) { choix.push({ libelle: "Jours de fermeture", calcul: "Dimanche et lundi", hypothese: "Hypothèse\u202f: choix saisi" }); }
    if (p.mode === "ajouter") {
      return [
        { libelle: "Départ du décompte", calcul: "Le lendemain du " + EA.dateTexte(p.debut), hypothese: "Le jour de départ n’est pas compté" },
        { libelle: "Jours comptés", calcul: entier(p.n) + ", " + semaine(p.type, p), hypothese: "Unité choisie\u202f: " + unite(p.type, 2) },
        feries,
        { libelle: "Date obtenue", calcul: jourDate(r.date) }
      ].concat(choix);
    }
    var repos = r.calendaires - r.jours - r.feries.length;
    return [
      { libelle: "Jours du calendrier", calcul: "Du " + EA.dateTexte(p.debut) + " au " + EA.dateTexte(p.fin) + "\u202f: " + entier(r.calendaires), hypothese: "Le premier et le dernier jour sont comptés" },
      { libelle: nomRepos(p), calcul: entier(repos) + (repos > 1 ? " retirés" : " retiré"), hypothese: "Unité choisie\u202f: " + unite(p.type, 2) + ", " + semaine(p.type, p) },
      feries,
      { libelle: "Résultat", calcul: entier(r.calendaires) + " − " + entier(repos) + " − " + entier(r.feries.length) + " = " + entier(r.jours) }
    ].concat(choix);
  }

  function lectureClient(r, p) {
    var autre = autreUnite(p), phrases = [], nomAutre = unite(autre.type, 2) + ", " + semaine(autre.type, p);
    var noms = r.feries.length > 3 ? "" : " (" + r.feries.map(function (f) { return EA.dateTexte(f[0]); }).join(", ") + ")";
    var feries = r.feries.length > 1 ? entier(r.feries.length) + " jours fériés" + noms : "un jour férié" + noms;
    var pentecote = r.feries.some(function (f) { return f[1] === "Lundi de Pentecôte"; });
    if (p.mode === "ajouter") {
      phrases.push("Le compte commence le lendemain du " + EA.dateTexte(p.debut) + ". Il retient les jours " + semaine(p.type, p) + ".");
      if (r.feries.length) { phrases.push("Il saute " + feries + "."); }
      if (!autre.r.erreur) { phrases.push(autre.r.date === r.date ? "En " + nomAutre + ", la date serait la même." : "En " + nomAutre + ", la date serait le " + jourDate(autre.r.date) + "."); }
    } else {
      var repos = r.calendaires - r.jours - r.feries.length, retraits = [];
      phrases.push(r.calendaires === 1 ? "Un seul jour est examiné, le " + jourDate(p.debut) + "."
        : "La période va du " + EA.dateTexte(p.debut) + " au " + EA.dateTexte(p.fin) + ", premier et dernier jours compris. Elle compte " + entier(r.calendaires) + " jours sur le calendrier.");
      if (repos) { retraits.push(entier(repos) + (p.type === "ouvres" ? (repos > 1 ? " jours de " : " jour de ") + (fermeLundi(p, p.type) ? "fermeture" : "week-end") : (repos > 1 ? " dimanches" : " dimanche"))); }
      if (r.feries.length) { retraits.push(feries); }
      if (retraits.length) { phrases.push("On retire " + retraits.join(" et ") + "."); }
      if (!autre.r.erreur) { phrases.push("En " + nomAutre + ", le résultat serait de " + entier(autre.r.jours) + (autre.r.jours > 1 ? " jours." : " jour.")); }
    }
    var verifier = ["L’unité à utiliser\u202f: le texte, le contrat ou la convention collective dit s’il faut compter en jours ouvrés, ouvrables ou du calendrier."];
    if (pentecote) { verifier.push("Le lundi de Pentecôte\u202f: il est retiré ici. Si votre entreprise travaille ce jour-là, indiquez-le dans «\u00a0Préciser ma situation\u00a0»."); }
    verifier.push("Un délai de procédure suit ses propres règles\u202f: s’il se termine un samedi, un dimanche ou un jour férié, il peut être reporté.");
    if (!p.alsace) { verifier.push("En Alsace-Moselle, il y a deux jours fériés de plus. Ils ne sont pas retirés ici."); }
    return {
      titre: p.mode === "ajouter" ? "Le " + rang(p.n) + " " + unite(p.type, 1) + " est le " + jourDate(r.date) + "."
        : "Il y a " + entier(r.jours) + " " + unite(p.type, r.jours) + " sur cette période.",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Décompte indicatif avec les jours fériés légaux. Seul compte le texte qui fixe votre délai."
    };
  }

  /* Compter : ce que contient la période. Ajouter : la date obtenue, à côté de celle de l’autre unité. */
  function figures(r, p) {
    if (r.erreur) { return null; }
    if (p.mode === "ajouter") {
      var autre = autreUnite(p), rangTexte = rang(p.n) + " ", ecart = Math.round((utc(r.date) - utc(p.debut)) / JOUR);
      var meme = autre.r.date === r.date, arrivee = { date: r.date, nom: rangTexte + unite(p.type, 1) + (meme ? ", et " + unite(autre.type, 1) : ""), cle: true };
      return { type: "frise", titre: "Du départ à la date obtenue",
        jalons: [{ date: p.debut, nom: "Départ, non compté" }, arrivee].concat(meme || autre.r.erreur ? [] : [{ date: autre.r.date, nom: "En comparaison, le " + rangTexte + unite(autre.type, 1) }]),
        note: entier(p.n) + " " + unite(p.type, p.n) + (p.n > 1 ? " couvrent " : " couvre ") + entier(ecart) + (ecart > 1 ? " jours" : " jour") + " sur le calendrier." };
    }
    if (r.calendaires < 2) { return null; }
    return { type: "repartition", titre: "Ce que contiennent ces " + entier(r.calendaires) + " jours",
      format: function (x) { return entier(x) + (x > 1 ? " jours" : " jour"); },
      parts: [{ nom: "Jours " + (p.type === "ouvres" ? "ouvrés" : "ouvrables"), valeur: r.jours }, { nom: nomRepos(p), valeur: r.calendaires - r.jours - r.feries.length },
        { nom: "Jours fériés", valeur: r.feries.length }] };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (p.mode === "ajouter") {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r, p)));
      noeuds.push(EA.el("p", null, "Décompte à partir du lendemain du " + EA.dateTexte(p.debut) + ", " + semaine(p.type, p) + "."));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r, p)));
      noeuds.push(EA.el("p", null, "Premier et dernier jours inclus, sur " + entier(r.calendaires) + (r.calendaires > 1 ? " jours calendaires." : " jour calendaire.")));
    }
    if (!r.erreur && r.feries.length) {
      noeuds.push(EA.el("p", null, "Jours fériés écartés\u202f:"));
      noeuds.push(EA.el("ul", null, r.feries.map(function (f) {
        return EA.el("li", null, EA.dateTexte(f[0]) + ", " + f[1]);
      })));
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r, p), origines: origines(r, p), client: lectureClient(r, p) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    function bascule() {
      var ajouter = f.mode.value === "ajouter";
      document.getElementById("champ-fin").hidden = ajouter;
      document.getElementById("champ-n").hidden = !ajouter;
    }
    Array.prototype.forEach.call(f.mode, function (r) { r.addEventListener("change", bascule); });
    bascule();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var p = { mode: f.mode.value, debut: f.debut.value, fin: f.fin.value, n: parseInt(f.n.value, 10), type: f.type.value, alsace: f.alsace.checked, pentecote: !!(f.pentecote && f.pentecote.checked), repos: f.repos ? f.repos.value : "samedi" };
      rendre(calculer(p), p);
    });
  });
  window.EA_EXEMPLES = [
    { label: "Jours ouvrés de mai 2027", valeurs: { mode: "compter", debut: "2027-05-01", fin: "2027-05-31", type: "ouvres" } },
    { label: "Dans 30 jours ouvrables", valeurs: { mode: "ajouter", n: "30", type: "ouvrables" } },
    { label: "Dans 10 jours ouvrés", valeurs: { mode: "ajouter", n: "10", type: "ouvres" } }
  ];
  window.EA_CURSEURS = {
    n: function (lire) { return [1, Math.min(2000, Math.max(60, Number(lire("n")) || 0)), 1]; }
  };
  window.EA_JOURS = { calculer: calculer, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures, feries: function (a, alsace) { return feries(a, alsace).map(function (f) { return [iso(f[0]), f[1]]; }); } };
})();
