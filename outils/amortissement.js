(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function parts(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? { a: +m[1], m: +m[2], j: +m[3] } : null;
  }
  function coefficient(duree) {
    if (duree <= 4) { return EA.c("amort_coef_3_4").valeur; }
    if (duree <= 6) { return EA.c("amort_coef_5_6").valeur; }
    return EA.c("amort_coef_plus_6").valeur;
  }

  /* Calcul pur, exposé pour les tests : p = { valeur, duree (années entières), debut (date), mode ("lineaire" ou "degressif") }.
     Exercices de 12 mois clos le 31 décembre.
     Linéaire : prorata en jours à partir de la mise en service, mois comptés pour 30 jours et année pour 360 jours.
     Dégressif : prorata en mois à partir du premier jour du mois d’acquisition ; taux = taux linéaire × coefficient ;
     passage au linéaire quand l’annuité linéaire sur la durée restante dépasse l’annuité dégressive. */
  function calculer(p) {
    var d = parts(p.debut);
    if (!(p.valeur > 0)) { return { erreur: "Indiquez une valeur d’origine positive." }; }
    if (!d) { return { erreur: "Indiquez la date de mise en service ou d’acquisition." }; }
    if (!(p.duree >= 1) || p.duree !== Math.floor(p.duree) || p.duree > 50) { return { erreur: "Indiquez une durée entière, de 1 à 50 ans." }; }
    var lignes = [], vnc = centimes(p.valeur), annee = d.a, dot, i;
    if (p.mode === "degressif") {
      if (p.duree < 3) { return { erreur: "L’amortissement dégressif suppose une durée d’au moins 3 ans." }; }
      var coef = coefficient(p.duree), taux = coef / p.duree, prorata = (13 - d.m) / 12;
      for (i = 1; i <= p.duree; i += 1) {
        var restantes = p.duree - i + 1, degressive = vnc * taux * (i === 1 ? prorata : 1);
        var lineaire = vnc / restantes, bascule = i > 1 && lineaire >= degressive;
        dot = restantes === 1 ? vnc : centimes(bascule ? lineaire : degressive);
        vnc = centimes(vnc - dot);
        lignes.push({ annee: annee + i - 1, dotation: dot, vnc: vnc, lineaire: bascule || restantes === 1 });
      }
      return { mode: "degressif", coefficient: coef, taux: centimes(taux * 10000) / 100, lignes: lignes };
    }
    if (p.mode !== "lineaire") { return { erreur: "Choisissez le mode d’amortissement." }; }
    var jours = (12 - d.m) * 30 + (30 - Math.min(d.j, 30) + 1);
    var annuite = p.valeur / p.duree;
    for (i = 0; vnc > 0; i += 1) {
      dot = i === 0 ? centimes(annuite * jours / 360) : centimes(annuite);
      if (dot >= vnc || i === p.duree) { dot = vnc; }
      vnc = centimes(vnc - dot);
      lignes.push({ annee: annee + i, dotation: dot, vnc: vnc });
    }
    return { mode: "lineaire", taux: centimes(10000 / p.duree) / 100, prorataJours: jours, lignes: lignes };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      if (r.mode === "degressif") {
        noeuds.push(EA.el("p", null,
          "Taux dégressif" + NBSP + ": ",
          EA.el("strong", null, EA.pct(r.taux)),
          " (taux linéaire de " + EA.pct(100 / p.duree) + " × coefficient " + EA.nombre(r.coefficient, 2) + ")."
        ));
      } else {
        noeuds.push(EA.el("p", null,
          "Taux linéaire" + NBSP + ": ",
          EA.el("strong", null, EA.pct(r.taux)),
          ", première année au prorata de " + r.prorataJours + " jours sur 360."
        ));
      }
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Plan d’amortissement de " + EA.euros(p.valeur)),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Exercice"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Dotation"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Valeur nette comptable en fin d’exercice")
        )),
        EA.el("tbody", null, r.lignes.map(function (l) {
          var th = l.lineaire
            ? EA.el("th", { scope: "row" }, String(l.annee), " ", EA.el("span", { "class": "aide" }, "linéaire"))
            : EA.el("th", { scope: "row" }, String(l.annee));
          return EA.el("tr", null,
            th,
            EA.el("td", { "class": "nombre" }, EA.euros(l.dotation)),
            EA.el("td", { "class": "nombre" }, EA.euros(l.vnc))
          );
        }))
      ));
    }
    EA.remplacer(zone, noeuds);
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { valeur: parseFloat(f.valeur.value), duree: parseInt(f.duree.value, 10), debut: f.debut.value, mode: f.mode.value };
      rendre(calculer(p), p);
    });
  });
  window.EA_AMORTISSEMENT = { calculer: calculer };
})();
