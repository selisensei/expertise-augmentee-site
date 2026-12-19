(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";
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

  function estFerie(t, alsace, cache) {
    var a = new Date(t).getUTCFullYear();
    if (!cache[a]) { cache[a] = {}; feries(a, alsace).forEach(function (f) { cache[a][f[0]] = f[1]; }); }
    return cache[a][t] || null;
  }

  /* Jour travaillé : ouvrés = du lundi au vendredi ; ouvrables = du lundi au samedi ; jamais un jour férié. */
  function ouvert(t, type) { var j = new Date(t).getUTCDay(); return !(j === 0 || (type === "ouvres" && j === 6)); }
  function travaille(t, type, alsace, cache) { return ouvert(t, type) && !estFerie(t, alsace, cache); }

  /* Calcul pur, exposé pour les tests.
     Mode « compter » : p = { mode: "compter", debut, fin, type, alsace } : jours du début à la fin, les deux inclus.
     Mode « ajouter » : p = { mode: "ajouter", debut, n, type, alsace } : date du n-ième jour travaillé après le début. */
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
        var nomA = estFerie(t, p.alsace, cache);
        if (nomA && ouvert(t, p.type)) { feriesVus.push([iso(t), nomA]); }
        if (travaille(t, p.type, p.alsace, cache)) { compte += 1; }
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
      var nom = estFerie(t, p.alsace, cache);
      if (nom && ouvert(t, p.type)) { feriesVus.push([iso(t), nom]); }
      if (travaille(t, p.type, p.alsace, cache)) { total += 1; }
    }
    return { jours: total, calendaires: calendaires, feries: feriesVus };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [], libelle = p.type === "ouvres" ? "ouvré" : "ouvrable";
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (p.mode === "ajouter") {
      noeuds.push(EA.el("p", null, "Le " + p.n, EA.el("sup", null, "e"), " jour " + libelle + " après le " + EA.dateTexte(p.debut) + " tombe le" + NBSP + ":"));
      noeuds.push(EA.el("p", { "class": "grand" }, EA.dateTexte(r.date)));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, r.jours + " jour" + (r.jours > 1 ? "s " : " ") + libelle + (r.jours > 1 ? "s" : "")));
      noeuds.push(EA.el("p", null, "du " + EA.dateTexte(p.debut) + " au " + EA.dateTexte(p.fin) + " inclus, sur " + r.calendaires + " jours calendaires."));
    }
    if (!r.erreur && r.feries.length) {
      noeuds.push(EA.el("p", null, "Jours fériés écartés" + NBSP + ":"));
      noeuds.push(EA.el("ul", null, r.feries.map(function (f) {
        return EA.el("li", null, EA.dateTexte(f[0]) + ", " + f[1]);
      })));
    }
    EA.remplacer(zone, noeuds);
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
      var p = { mode: f.mode.value, debut: f.debut.value, fin: f.fin.value, n: parseInt(f.n.value, 10), type: f.type.value, alsace: f.alsace.checked };
      rendre(calculer(p), p);
    });
  });
  window.EA_JOURS = { calculer: calculer, feries: function (a, alsace) { return feries(a, alsace).map(function (f) { return [iso(f[0]), f[1]]; }); } };
})();
