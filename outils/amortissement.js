(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";

  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  /* Jusqu’à ce nombre d’exercices, le plan reste ouvert : c’est lui que la page promet. */
  var LIGNES_OUVERTES = 10;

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

  /* Calcul pur, exposé pour les tests : p = { valeur, duree (années entières), debut (date), mode ("lineaire" ou "degressif"),
     cloture (mois de clôture, 12 par défaut), residuelle (valeur de revente prévue, linéaire seulement, 0 par défaut) }.
     Exercices de 12 mois, clos le dernier jour du mois choisi. `annee` est l’année de clôture de l’exercice.
     Linéaire : prorata en jours à partir de la mise en service, mois comptés pour 30 jours et année pour 360 jours.
     Dégressif : prorata en mois à partir du premier jour du mois d’acquisition ; taux = taux linéaire × coefficient ;
     passage au linéaire quand l’annuité linéaire sur la durée restante dépasse l’annuité dégressive. */
  function calculer(p) {
    var d = parts(p.debut);
    if (!(p.valeur > 0)) { return { erreur: "Indiquez une valeur d’origine positive." }; }
    if (!d) { return { erreur: "Indiquez la date de mise en service ou d’acquisition." }; }
    if (!(p.duree >= 1) || p.duree !== Math.floor(p.duree) || p.duree > 50) { return { erreur: "Indiquez une durée entière, de 1 à 50 ans." }; }
    var cloture = p.cloture || 12, residuelle = p.mode === "lineaire" ? p.residuelle || 0 : 0;
    if (!(cloture >= 1 && cloture <= 12)) { return { erreur: "Choisissez le mois de clôture." }; }
    if (!(residuelle >= 0 && residuelle < p.valeur)) { return { erreur: "La valeur de revente prévue doit rester sous la valeur d’origine." }; }
    var avantCloture = (cloture - d.m + 12) % 12;   // mois entiers entre la date et la première clôture
    var lignes = [], vnc = centimes(p.valeur - residuelle), annee = d.a + (d.m > cloture ? 1 : 0), dot, i;
    if (p.mode === "degressif") {
      if (p.duree < 3) { return { erreur: "L’amortissement dégressif suppose une durée d’au moins 3 ans." }; }
      var coef = coefficient(p.duree), taux = coef / p.duree, prorata = (avantCloture + 1) / 12;
      for (i = 1; i <= p.duree; i += 1) {
        var restantes = p.duree - i + 1, degressive = vnc * taux * (i === 1 ? prorata : 1);
        var lineaire = vnc / restantes, bascule = i > 1 && lineaire >= degressive;
        dot = restantes === 1 ? vnc : centimes(bascule ? lineaire : degressive);
        vnc = centimes(vnc - dot);
        lignes.push({ annee: annee + i - 1, dotation: dot, vnc: vnc, lineaire: bascule || restantes === 1 });
      }
      return { mode: "degressif", coefficient: coef, taux: centimes(taux * 10000) / 100, lignes: lignes, mois: avantCloture + 1, cloture: cloture, residuelle: 0, saisie: p };
    }
    if (p.mode !== "lineaire") { return { erreur: "Choisissez le mode d’amortissement." }; }
    var jours = avantCloture * 30 + (30 - Math.min(d.j, 30) + 1);
    var annuite = (p.valeur - residuelle) / p.duree;
    for (i = 0; vnc > 0; i += 1) {
      dot = i === 0 ? centimes(annuite * jours / 360) : centimes(annuite);
      /* Première année entière : le plan finit au bout de `duree` exercices, sans un dernier centime reporté. */
      if (dot >= vnc || i === p.duree || (jours === 360 && i === p.duree - 1)) { dot = vnc; }
      vnc = centimes(vnc - dot);
      lignes.push({ annee: annee + i, dotation: dot, vnc: centimes(vnc + residuelle) });
    }
    return { mode: "lineaire", taux: centimes(10000 / p.duree) / 100, prorataJours: jours, lignes: lignes, cloture: cloture, residuelle: residuelle, saisie: p };
  }

  function ans(n) { return n + (n > 1 ? " ans" : " an"); }

  /* Clôture au 31 décembre : « 2026 ». Sinon l’exercice est à cheval sur deux années : « 2025-2026 ». */
  function exercice(r, l) { return r.cloture === 12 ? String(l.annee) : (l.annee - 1) + "-" + l.annee; }

  /* Même bien dans l’autre mode, s’il est possible : sert à comparer la première dotation. */
  function autreMode(r) {
    if (r.residuelle > 0) { return null; }   // la valeur de revente ne joue qu’en linéaire : les deux plans ne se comparent plus
    var p = r.saisie, autre = calculer({ valeur: p.valeur, duree: p.duree, debut: p.debut, cloture: p.cloture, mode: r.mode === "lineaire" ? "degressif" : "lineaire" });
    return autre.erreur ? null : autre;
  }

  function reponse(r) {
    var l = r.lignes, n = l.length, premiere = EA.euros(l[0].dotation), debut = exercice(r, l[0]), fin = exercice(r, l[n - 1]), solde = EA.euros(l[n - 1].dotation);
    if (n === 1) { return premiere + " amortis en " + debut + ", en une seule fois"; }
    if (r.mode === "degressif") { return premiere + " amortis en " + debut + ", plan dégressif jusqu’en " + fin; }
    if (n === 2) { return premiere + " amortis en " + debut + ", puis " + solde + " en " + fin; }
    if (l[0].dotation === l[1].dotation) { return premiere + " amortis par an, de " + debut + " à " + fin; }
    var suite = premiere + " en " + debut + ", puis " + EA.euros(l[1].dotation) + (n === 3 ? " en " + exercice(r, l[1]) : " par an"), complete = suite + " et " + solde + " en " + fin;
    return complete.length > 70 ? suite + ", solde en " + fin : complete;   // sur téléphone, la réponse doit rester courte
  }

  /* Un achat en cours d’exercice ajoute un exercice au plan : on dit pourquoi. */
  function phraseExercices(r) {
    var n = r.lignes.length;
    return n > r.saisie.duree ? ans(r.saisie.duree) + " à partir du " + EA.dateTexte(r.saisie.debut) + " " + (r.saisie.duree > 1 ? "couvrent " : "couvre ") + n + " exercices\u202f: la dernière année complète la première." : "";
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
      colonnes: r.lignes.map(function (l) { return { nom: exercice(r, l), parts: [l.dotation, l.vnc] }; }),
      note: passage ? "À partir de " + exercice(r, passage) + ", le montant amorti est le même chaque année." : null
    };
  }

  function origines(r) {
    var p = r.saisie, l = r.lignes, derniere = l[l.length - 1], base = centimes(p.valeur - r.residuelle), valeur = EA.euros(base);
    var avant = r.residuelle > 0 ? [{ libelle: "Montant à amortir", calcul: EA.euros(p.valeur) + " − " + EA.euros(r.residuelle) + " = " + valeur, hypothese: "Valeur de revente prévue, saisie par vous" }] : [];
    if (r.cloture !== 12) { avant.push({ libelle: "Exercice", calcul: "Clos fin " + MOIS[r.cloture - 1] + ", 12 mois", hypothese: "Mois de clôture choisi par vous" }); }
    var duree = "Durée d’utilisation saisie\u202f: " + ans(p.duree);
    if (r.mode === "lineaire") {
      return avant.concat([
        { libelle: "Dotation d’une année entière", calcul: valeur + " ÷ " + ans(p.duree) + " = " + EA.euros(centimes((p.valeur - r.residuelle) / p.duree)), hypothese: duree },
        { libelle: "Dotation de " + exercice(r, l[0]), calcul: valeur + " ÷ " + ans(p.duree) + " × " + r.prorataJours + " ÷ 360 = " + EA.euros(l[0].dotation),
          hypothese: "Mois de 30 jours et année de 360 jours, à partir du " + EA.dateTexte(p.debut) },
        { libelle: "Dotation de " + exercice(r, derniere), calcul: EA.euros(derniere.dotation), hypothese: "La dernière dotation solde le plan" }
      ]);
    }
    var lignes = avant.concat([
      { libelle: "Taux dégressif", calcul: "Coefficient " + EA.nombre(r.coefficient, 2) + " ÷ " + ans(p.duree) + " = " + EA.pct(r.taux), cle: cleCoefficient(p.duree) },
      { libelle: "Dotation de " + exercice(r, l[0]), calcul: valeur + " × " + EA.nombre(r.coefficient, 2) + " ÷ " + p.duree + " × " + r.mois + " ÷ 12 = " + EA.euros(l[0].dotation),
        hypothese: "Mois comptés à partir du premier jour du mois d’acquisition" }
    ]);
    for (var i = 1; i < l.length; i += 1) {
      if (l[i].lineaire) {
        lignes.push({ libelle: "Passage au linéaire en " + exercice(r, l[i]), calcul: EA.euros(l[i - 1].vnc) + " ÷ " + ans(l.length - i) + " = " + EA.euros(l[i].dotation),
          hypothese: "Appliqué dès que ce montant atteint l’annuité dégressive" });
        break;
      }
    }
    return lignes;
  }

  function comparaison(r, autre) {
    return (r.mode === "lineaire" ? "Si le bien a droit au mode dégressif, " : "En mode linéaire, avec des parts égales, ") +
      "la part de " + exercice(r, r.lignes[0]) + " serait de " + EA.euros(autre.lignes[0].dotation) + " au lieu de " + EA.euros(r.lignes[0].dotation) + ".";
  }

  /* Explication à remettre au client : montants exacts du plan. */
  function lectureClient(r) {
    var p = r.saisie, l = r.lignes, autre = autreMode(r), phrases = [], debut = exercice(r, l[0]), fin = exercice(r, l[l.length - 1]);
    var lineaire = r.mode === "lineaire";
    phrases.push("Le coût du bien, " + EA.euros(p.valeur) + ", " + (r.residuelle > 0 ? "moins " + EA.euros(r.residuelle) + " de revente prévue, " : "") + "est réparti sur " + ans(p.duree) + " d’utilisation" + (l.length > 1 ? ", de " + debut + " à " + fin : "") + ".");
    if (lineaire && l.length > 1 && l[0].dotation !== l[1].dotation) {
      phrases.push("En " + debut + ", la part est de " + EA.euros(l[0].dotation) + ", car le bien n’est utilisé qu’à partir du " + EA.dateTexte(p.debut) +
        (l.length > 2 ? ". Ensuite, elle est de " + EA.euros(l[1].dotation) + " par an, et la dernière année solde le plan." : ". Le solde, " + EA.euros(l[1].dotation) + ", passe en " + fin + "."));
    } else if (lineaire) {
      phrases.push(l.length > 1 ? "La part est de " + EA.euros(l[0].dotation) + " par an" + (l[l.length - 1].dotation === l[0].dotation ? "." : ", et la dernière année solde le plan.") : "Tout le coût est compté en " + debut + ".");
    } else {
      phrases.push("En " + debut + ", la part est de " + EA.euros(l[0].dotation) + ". Elle est de " + EA.euros(l[1].dotation) + " en " + exercice(r, l[1]) + ". Les années suivantes, elle ne remonte pas.");
    }
    var plusLong = calculer({ valeur: p.valeur, duree: p.duree + 1, debut: p.debut, mode: p.mode, cloture: p.cloture, residuelle: p.residuelle });
    if (!plusLong.erreur) { phrases.push("Sur " + ans(p.duree + 1) + " au lieu de " + ans(p.duree) + ", la part de " + debut + " serait de " + EA.euros(plusLong.lignes[0].dotation) + "."); }
    if (autre) { phrases.push(comparaison(r, autre)); }
    var verifier = ["La durée d’utilisation retenue\u202f: " + ans(p.duree) + "."];
    if (autre) { verifier.push("Le droit au mode dégressif\u202f: tous les biens n’y ont pas droit."); }
    verifier.push(r.cloture === 12 ? "La date de clôture\u202f: le plan suppose un exercice du 1er janvier au 31 décembre." : "La date de clôture\u202f: le plan suppose des exercices de 12 mois clos fin " + MOIS[r.cloture - 1] + ".");
    verifier.push(r.residuelle > 0 ? "La valeur de revente prévue et son traitement fiscal. Les pièces à remplacer séparément ne sont pas comptées ici." : "La valeur de revente prévue et les pièces à remplacer séparément, qui ne sont pas comptées ici.");
    return { titre: "En " + debut + ", " + EA.euros(l[0].dotation) + " sont amortis sur " + EA.euros(p.valeur) + ".", paragraphes: phrases, verifier: verifier,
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
          ", première année au prorata de " + r.prorataJours + " jours sur 360. " + phraseExercices(r)
        ));
      }
      /* Même comparaison si le module de lecture n’a pas pu se charger. */
      if (!window.EA_LECTURE || !window.EA_LECTURE.presenter) {
        var autre = autreMode(r);
        if (autre) { noeuds.push(EA.el("p", null, comparaison(r, autre))); }
      }
      var plan = EA.el("table", null,
        EA.el("caption", null, "Plan d’amortissement de " + EA.euros(p.valeur) + ", valeur nette comptable en fin d’exercice"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Exercice"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Dotation"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Valeur nette")
        )),
        EA.el("tbody", null, r.lignes.map(function (l) {
          var th = l.lineaire
            ? EA.el("th", { scope: "row" }, exercice(r, l), " ", EA.el("span", { "class": "aide" }, "linéaire"))
            : EA.el("th", { scope: "row" }, exercice(r, l));
          return EA.el("tr", null,
            th,
            EA.el("td", { "class": "nombre" }, EA.euros(l.dotation)),
            EA.el("td", { "class": "nombre" }, EA.euros(l.vnc))
          );
        }))
      );
      noeuds.push(r.lignes.length > LIGNES_OUVERTES ? plier(plan) : plan);
    }
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), montant: { nom: "Dotation du premier exercice", valeur: r.lignes[0].dotation, format: EA.euros }, origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* La date à saisir dépend de la méthode, et la valeur de revente ne sert qu’en linéaire. */
    var form = document.getElementById("formulaire");
    function suivreMode() {
      var degressif = form.mode.value === "degressif", libelle = form.debut.labels && form.debut.labels[0];
      if (libelle) { libelle.textContent = degressif ? "Date d’achat" : "Date de mise en service"; }
      if (form.residuelle && form.residuelle.closest) { form.residuelle.closest(".champ").hidden = degressif; }
    }
    form.addEventListener("change", suivreMode);
    if (form.mode) { suivreMode(); }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { valeur: parseFloat(f.valeur.value), duree: parseInt(f.duree.value, 10), debut: f.debut.value, mode: f.mode.value,
        cloture: f.cloture ? parseInt(f.cloture.value, 10) || 12 : 12, residuelle: f.residuelle ? parseFloat(f.residuelle.value) || 0 : 0 };
      rendre(calculer(p), p);
    });
  });
  window.EA_EXEMPLES = [
    { label: "Matériel · 15 k€ / 5 ans", valeurs: { valeur: "15000", duree: "5" } },
    { label: "Dégressif · 60 k€ / 7 ans", valeurs: { mode: "degressif", valeur: "60000", duree: "7" } },
    { label: "Clôture en juin · 24 k€", valeurs: { valeur: "24000", duree: "4", cloture: "6" } }
  ];
  window.EA_AMORTISSEMENT = { calculer: calculer, reponse: reponse, figure: figure, origines: origines, lectureClient: lectureClient };
  window.EA_CURSEURS = {
    duree: function (lire) {
      var mode = document.querySelector("input[name=mode]:checked"), x = Number(lire("duree"));
      return [mode && mode.value === "degressif" ? 3 : 1, x <= 20 ? 20 : 50, 1];
    }
  };
})();
