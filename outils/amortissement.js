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
      return { mode: "degressif", coefficient: coef, taux: centimes(taux * 10000) / 100, lignes: lignes, mois: 13 - d.m, saisie: p };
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
    return { mode: "lineaire", taux: centimes(10000 / p.duree) / 100, prorataJours: jours, lignes: lignes, saisie: p };
  }

  function ans(n) { return n + (n > 1 ? " ans" : " an"); }

  /* Même bien dans l’autre mode, s’il est possible : sert à comparer la première dotation. */
  function autreMode(r) {
    var p = r.saisie, autre = calculer({ valeur: p.valeur, duree: p.duree, debut: p.debut, mode: r.mode === "lineaire" ? "degressif" : "lineaire" });
    return autre.erreur ? null : autre;
  }

  function reponse(r) {
    var l = r.lignes, premiere = EA.euros(l[0].dotation), fin = l[l.length - 1].annee;
    if (l.length === 1) { return premiere + " amortis en " + l[0].annee + ", en une seule fois"; }
    if (r.mode === "degressif") { return premiere + " amortis en " + l[0].annee + ", plan dégressif jusqu’en " + fin; }
    if (l.length === 2) { return premiere + " amortis en " + l[0].annee + ", puis " + EA.euros(l[1].dotation) + " en " + fin; }
    return l[0].dotation === l[1].dotation ? premiere + " amortis par an, de " + l[0].annee + " à " + fin
      : premiere + " amortis en " + l[0].annee + ", puis " + EA.euros(l[1].dotation) + " par an";
  }

  function cleCoefficient(duree) { return duree <= 4 ? "amort_coef_3_4" : (duree <= 6 ? "amort_coef_5_6" : "amort_coef_plus_6"); }

  /* Une colonne par exercice : la part amortie et ce qui reste. Un seul exercice, ou plus de 40, n’apprend rien. */
  function figure(r) {
    if (r.lignes.length < 2 || r.lignes.length > 40) { return null; }
    var passage = r.lignes.slice(0, -1).filter(function (l) { return l.lineaire; })[0];
    return {
      type: "colonnes",
      titre: "La valeur du bien, année par année",
      noms: ["Amorti dans l’année", "Valeur restante"],
      colonnes: r.lignes.map(function (l) { return { nom: String(l.annee), parts: [l.dotation, l.vnc] }; }),
      note: passage ? "À partir de " + passage.annee + ", le montant amorti est le même chaque année." : null
    };
  }

  function origines(r) {
    var p = r.saisie, l = r.lignes, valeur = EA.euros(p.valeur), derniere = l[l.length - 1];
    var duree = "Durée d’utilisation saisie\u202f: " + ans(p.duree);
    if (r.mode === "lineaire") {
      return [
        { libelle: "Dotation d’une année entière", calcul: valeur + " ÷ " + ans(p.duree) + " = " + EA.euros(centimes(p.valeur / p.duree)), hypothese: duree },
        { libelle: "Dotation de " + l[0].annee, calcul: valeur + " ÷ " + ans(p.duree) + " × " + r.prorataJours + " ÷ 360 = " + EA.euros(l[0].dotation),
          hypothese: "Mois de 30 jours et année de 360 jours, à partir du " + EA.dateTexte(p.debut) },
        { libelle: "Dotation de " + derniere.annee, calcul: EA.euros(derniere.dotation), hypothese: "La dernière dotation solde le plan" }
      ];
    }
    var lignes = [
      { libelle: "Taux dégressif", calcul: "Coefficient " + EA.nombre(r.coefficient, 2) + " ÷ " + ans(p.duree) + " = " + EA.pct(r.taux), cle: cleCoefficient(p.duree) },
      { libelle: "Dotation de " + l[0].annee, calcul: valeur + " × " + EA.nombre(r.coefficient, 2) + " ÷ " + p.duree + " × " + r.mois + " ÷ 12 = " + EA.euros(l[0].dotation),
        hypothese: "Mois comptés à partir du premier jour du mois d’acquisition" }
    ];
    for (var i = 1; i < l.length; i += 1) {
      if (l[i].lineaire) {
        lignes.push({ libelle: "Passage au linéaire en " + l[i].annee, calcul: EA.euros(l[i - 1].vnc) + " ÷ " + ans(l.length - i) + " = " + EA.euros(l[i].dotation),
          hypothese: "Appliqué dès que ce montant atteint l’annuité dégressive" });
        break;
      }
    }
    return lignes;
  }

  /* Explication à remettre au client : montants exacts du plan. */
  function lectureClient(r) {
    var p = r.saisie, l = r.lignes, autre = autreMode(r), phrases = [], fin = l[l.length - 1].annee;
    var lineaire = r.mode === "lineaire";
    phrases.push("Le coût du bien, " + EA.euros(p.valeur) + ", est réparti sur " + ans(p.duree) + " d’utilisation" + (l.length > 1 ? ", de " + l[0].annee + " à " + fin : "") + ".");
    if (lineaire && l.length > 1 && l[0].dotation !== l[1].dotation) {
      phrases.push("En " + l[0].annee + ", la part est de " + EA.euros(l[0].dotation) + ", car le bien n’est utilisé qu’à partir du " + EA.dateTexte(p.debut) +
        (l.length > 2 ? ". Ensuite, elle est de " + EA.euros(l[1].dotation) + " par an, et la dernière année solde le plan." : ". Le solde, " + EA.euros(l[1].dotation) + ", passe en " + fin + "."));
    } else if (lineaire) {
      phrases.push(l.length > 1 ? "La part est de " + EA.euros(l[0].dotation) + " par an" + (l[l.length - 1].dotation === l[0].dotation ? "." : ", et la dernière année solde le plan.") : "Tout le coût est compté en " + l[0].annee + ".");
    } else {
      phrases.push("En " + l[0].annee + ", la part est de " + EA.euros(l[0].dotation) + ". Elle est de " + EA.euros(l[1].dotation) + " en " + l[1].annee + ". Les années suivantes, elle ne remonte pas.");
    }
    var plusLong = calculer({ valeur: p.valeur, duree: p.duree + 1, debut: p.debut, mode: p.mode });
    if (!plusLong.erreur) { phrases.push("Sur " + ans(p.duree + 1) + " au lieu de " + ans(p.duree) + ", la part de " + l[0].annee + " serait de " + EA.euros(plusLong.lignes[0].dotation) + "."); }
    if (autre) {
      phrases.push((lineaire ? "Si le bien a droit au mode dégressif, " : "En mode linéaire, avec des parts égales, ") + "la part de " + l[0].annee + " serait de " + EA.euros(autre.lignes[0].dotation) + " au lieu de " + EA.euros(l[0].dotation) + ".");
    }
    var verifier = ["La durée d’utilisation retenue\u202f: " + ans(p.duree) + "."];
    if (autre) { verifier.push("Le droit au mode dégressif\u202f: tous les biens n’y ont pas droit."); }
    verifier.push("La date de clôture\u202f: le plan suppose un exercice du 1er janvier au 31 décembre.");
    verifier.push("La valeur de revente prévue et les pièces à remplacer séparément, qui ne sont pas comptées ici.");
    return { titre: "En " + l[0].annee + ", " + EA.euros(l[0].dotation) + " sont amortis sur " + EA.euros(p.valeur) + ".", paragraphes: phrases, verifier: verifier,
      reserve: "Plan indicatif. La durée et le mode relèvent de l’analyse de votre dossier." };
  }

  /* La figure a déjà répondu : le détail se déplie, et le reste au recalcul. La vue client a déjà son volet. */
  var detailOuvert = false;
  function plier(noeuds) {
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return noeuds; }
    var volet = window.EA.el("details", { "class": "origines" }, window.EA.el("summary", null, "Le détail du calcul"), noeuds);
    volet.open = detailOuvert;
    volet.addEventListener("toggle", function () { if (volet.isConnected) { detailOuvert = volet.open; } });
    return volet;
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, reponse(r)));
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
      noeuds.push(plier(EA.el("table", null,
        EA.el("caption", null, "Plan d’amortissement de " + EA.euros(p.valeur) + ", valeur nette comptable en fin d’exercice"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Exercice"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Dotation"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Valeur nette")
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
      )));
    }
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), origines: origines(r), client: lectureClient(r) });
    }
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
  window.EA_AMORTISSEMENT = { calculer: calculer, reponse: reponse, figure: figure, origines: origines, lectureClient: lectureClient };
  window.EA_CURSEURS = {
    duree: function (lire) {
      var mode = document.querySelector("input[name=mode]:checked"), x = Number(lire("duree"));
      return [mode && mode.value === "degressif" ? 3 : 1, x <= 20 ? 20 : 50, 1];
    }
  };
})();
