(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";
  var NNBSP = "\u202f";
  var JOUR = 86400000;
  var MODES = {
    "60j": { nom: "60 jours après la facture", cle: "delai_max_jours" },
    "45fdm-a": { nom: "45 jours, puis fin du mois", cle: "delai_fdm_jours" },
    "45fdm-b": { nom: "Fin du mois, puis 45 jours", cle: "delai_fdm_jours" },
    periodique: { nom: "Facture périodique", cle: "delai_periodique_jours" },
    defaut: { nom: "Aucun délai convenu", cle: "delai_defaut_jours" },
    libre: { nom: "Délai convenu" }
  };
  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

  function utc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function finDeMois(t) { var d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0); }
  function jours(cle) { return EA.c(cle).valeur; }
  function jourSemaine(isoDate) { return JOURS[new Date(utc(isoDate)).getUTCDay()]; }
  function dateLongue(isoDate) { return jourSemaine(isoDate) + " " + EA.dateTexte(isoDate); }
  function joursTexte(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }
  /* Nombre de jours du délai retenu : la valeur officielle du mode, ou celle que le lecteur a saisie. */
  function nombreJours(p) { return p.mode === "libre" ? p.nbJours : jours(MODES[p.mode].cle); }

  function compter(depart, n, compte) {
    return compte === "fdm-a" ? finDeMois(depart + n * JOUR) : compte === "fdm-b" ? finDeMois(depart) + n * JOUR : depart + n * JOUR;
  }

  /* Calcul pur, exposé pour les tests : p = { mode, emission, reception }.
     Modes : "60j" (60 jours date d’émission), "45fdm-a" (émission + 45 jours, puis fin du mois),
     "45fdm-b" (fin du mois d’émission + 45 jours), "periodique" (facture récapitulative), "defaut" (aucun délai convenu),
     "libre" (délai saisi : p.nbJours, et p.compte = "net", "fdm-a" ou "fdm-b" comme ci-dessus). */
  function calculer(p) {
    var depart = p.mode === "defaut" ? utc(p.reception) : utc(p.emission), echeance;
    if (isNaN(depart)) {
      return { erreur: p.mode === "defaut" ? "Indiquez la date de réception des marchandises ou d’exécution de la prestation." : "Indiquez la date d’émission de la facture." };
    }
    if (p.mode === "60j") { echeance = depart + jours("delai_max_jours") * JOUR; }
    else if (p.mode === "45fdm-a") { echeance = finDeMois(depart + jours("delai_fdm_jours") * JOUR); }
    else if (p.mode === "45fdm-b") { echeance = finDeMois(depart) + jours("delai_fdm_jours") * JOUR; }
    else if (p.mode === "periodique") { echeance = depart + jours("delai_periodique_jours") * JOUR; }
    else if (p.mode === "defaut") { echeance = depart + jours("delai_defaut_jours") * JOUR; }
    else if (p.mode === "libre") {
      if (!(p.nbJours >= 0 && p.nbJours <= 365) || p.nbJours !== Math.floor(p.nbJours)) { return { erreur: "Indiquez le nombre de jours convenu, entre 0 et 365, sans virgule." }; }
      echeance = compter(depart, p.nbJours, p.compte);
      /* Le plafond se compte comme le délai convenu. En fin de mois, une date qui tient dans les 60 jours reste permise. */
      var net = !/^fdm-[ab]$/.test(p.compte), max60 = depart + jours("delai_max_jours") * JOUR;
      var maximum = net ? max60 : compter(depart, jours("delai_fdm_jours"), p.compte);
      return { echeance: iso(echeance), penalites: iso(echeance + JOUR), maximum: iso(maximum), depasse: echeance > maximum && echeance > max60 };
    }
    else { return { erreur: "Choisissez le délai qui s’applique." }; }
    return { echeance: iso(echeance), penalites: iso(echeance + JOUR) };
  }

  /* Délais que l’on peut convenir pour une même facture : sert à comparer, à date d’émission égale. */
  function comparer(p) {
    return ["60j", "45fdm-a", "45fdm-b"].map(function (m) {
      return { mode: m, nom: MODES[m].nom, echeance: calculer({ mode: m, emission: p.emission }).echeance };
    });
  }

  function origines(p, r) {
    var defaut = p.mode === "defaut", depart = EA.dateTexte(defaut ? p.reception : p.emission), n = joursTexte(nombreJours(p)), libre = p.mode === "libre";
    var calcul = p.mode === "45fdm-a" || libre && p.compte === "fdm-a" ? depart + " + " + n + ", puis fin du mois = " + EA.dateTexte(r.echeance)
      : p.mode === "45fdm-b" || libre && p.compte === "fdm-b" ? "Fin du mois du " + depart + ", + " + n + " = " + EA.dateTexte(r.echeance)
        : depart + " + " + n + " = " + EA.dateTexte(r.echeance);
    return [
      { libelle: "Point de départ", calcul: depart, hypothese: defaut ? "Date saisie" + NNBSP + ": réception des marchandises ou exécution de la prestation" : "Date saisie" + NNBSP + ": émission de la facture" },
      { libelle: "Date limite de paiement", calcul: calcul, cle: MODES[p.mode].cle, hypothese: "Délai saisi, à relire dans le contrat ou les conditions générales de vente" }
    ].concat(libre ? [{ libelle: "Délai maximal, compté de la même façon", calcul: "Au plus tard le " + EA.dateTexte(r.maximum), cle: /^fdm/.test(p.compte) ? "delai_fdm_jours" : "delai_max_jours" }] : [], [
      { libelle: "Premier jour de retard", calcul: "Lendemain de la date limite = " + EA.dateTexte(r.penalites) },
      { libelle: "Indemnité due en cas de retard", calcul: EA.euros(jours("indemnite_forfaitaire")) + " par facture, en plus des pénalités", cle: "indemnite_forfaitaire" }
    ]);
  }

  function phraseMaximum(p, r) {
    return "Ce délai dépasse le maximum permis entre professionnels. Compté de la même façon, le maximum de " + (/^fdm/.test(p.compte) ? jours("delai_fdm_jours") + NBSP + "jours fin de mois" : jours("delai_max_jours") + NBSP + "jours") +
      " mène au " + EA.dateTexte(r.maximum) + NNBSP + ": faites revoir la clause avant de vous y fier.";
  }

  /* Explication à remettre au client, qu’il envoie la facture ou qu’il la reçoive. */
  function lectureClient(p, r) {
    var n = joursTexte(nombreJours(p)), limite = EA.dateTexte(r.echeance);
    var regle = {
      "60j": "La facture date du " + EA.dateTexte(p.emission) + ". Le délai retenu est de " + n + " à partir de cette date" + NNBSP + ": c’est le maximum que des professionnels peuvent convenir.",
      "45fdm-a": "La facture date du " + EA.dateTexte(p.emission) + ". Le contrat prévoit " + n + " fin de mois" + NNBSP + ": on ajoute " + n + ", puis on va à la fin du mois.",
      "45fdm-b": "La facture date du " + EA.dateTexte(p.emission) + ". Le contrat prévoit " + n + " fin de mois" + NNBSP + ": on va à la fin du mois de la facture, puis on ajoute " + n + ".",
      periodique: "La facture date du " + EA.dateTexte(p.emission) + ". Elle regroupe plusieurs livraisons ou prestations" + NNBSP + ": elle se paie dans les " + n + " qui suivent sa date.",
      defaut: "Aucun délai n’a été convenu. La loi fixe alors " + n + " après la livraison ou la fin de la prestation, ici le " + EA.dateTexte(p.reception) + ".",
      libre: "La facture date du " + (p.emission ? EA.dateTexte(p.emission) : "") + ". Le contrat prévoit " + n + (p.compte === "fdm-a" ? ", puis la fin du mois." : p.compte === "fdm-b" ? " après la fin du mois de la facture." : " à partir de cette date.")
    }[p.mode];
    var phrases = [regle, "À partir du " + EA.dateTexte(r.penalites) + ", une facture impayée donne droit à des pénalités de retard et à une indemnité de " + EA.euros(jours("indemnite_forfaitaire")) + ", sans rappel préalable."];
    if (r.depasse) { phrases.splice(1, 0, phraseMaximum(p, r)); }
    if (p.mode === "45fdm-a" || p.mode === "45fdm-b") {
      var autre = comparer(p)[p.mode === "45fdm-a" ? 2 : 1];
      phrases.push(autre.echeance === r.echeance ? "Il existe deux façons de compter ce délai. Pour cette facture, elles donnent la même date."
        : "Il existe deux façons de compter ce délai. L’autre donnerait le " + EA.dateTexte(autre.echeance) + NNBSP + ": le contrat doit dire laquelle s’applique.");
    }
    return {
      titre: "Cette facture doit être payée au plus tard le " + limite + ".",
      paragraphes: phrases,
      verifier: [
        p.mode === "defaut" ? "L’absence de délai dans le contrat, la commande et les conditions générales de vente." : "Le délai écrit dans le contrat ou les conditions générales de vente. Sans délai convenu, c’est " + jours("delai_defaut_jours") + NBSP + "jours après la livraison ou la prestation.",
        "Votre secteur" + NNBSP + ": le transport ou les denrées périssables, par exemple, ont des délais propres qui ne sont pas comptés ici."
      ],
      reserve: "Date indicative, d’après les informations données. Elle ne remplace pas la lecture de votre contrat."
    };
  }

  /* Les délais possibles sur une même ligne de temps ; deux délais au même jour ne font qu’un repère. */
  function figures(p, r) {
    if (r.erreur) { return null; }
    var defaut = p.mode === "defaut", convenu = /^(60j|45fdm-[ab])$/.test(p.mode), dates = [];
    var liste = convenu ? comparer(p) : [{ mode: p.mode, nom: "Date limite de paiement", echeance: r.echeance }];
    if (r.depasse) { liste.push({ mode: "max", nom: "Délai maximal", echeance: r.maximum }); }
    liste.forEach(function (d) {
      var ici = d.mode === p.mode, nom = d.nom + (convenu && ici ? " (retenu)" : "");
      var meme = dates.filter(function (x) { return x.date === d.echeance; })[0];
      if (meme) { meme.nom += "\u202f; " + nom; meme.cle = meme.cle || ici; } else { dates.push({ date: d.echeance, nom: nom, cle: ici }); }
    });
    return { type: "frise", titre: convenu ? "La même facture selon le délai convenu" : "Le temps laissé pour payer",
      jalons: [{ date: defaut ? p.reception : p.emission, nom: defaut ? "Réception ou fin de la prestation" : "Date de la facture" }].concat(dates) };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, "À payer au plus tard le " + dateLongue(r.echeance)));
      if (r.depasse) { noeuds.push(EA.el("p", { "class": "alerte" }, phraseMaximum(p, r))); }
      if (/^(samedi|dimanche)$/.test(jourSemaine(r.echeance))) { noeuds.push(EA.el("p", null, "Cette date tombe un " + jourSemaine(r.echeance) + ". L’outil ne la reporte pas" + NNBSP + ": lisez votre contrat, et tenez compte du délai de votre banque pour le virement.")); }
      noeuds.push(EA.el("p", null,
        "Les pénalités de retard et l’indemnité forfaitaire de recouvrement sont dues à partir du " + EA.dateTexte(r.penalites) + " si la facture n’est pas réglée. Calculez-les avec le ",
        EA.el("a", { href: "penalites-retard.html" }, "simulateur de pénalités de retard"),
        "."
      ));
      if (/^(60j|45fdm-[ab])$/.test(p.mode)) {
        noeuds.push(EA.el("details", { "class": "origines detail-calcul" }, EA.el("summary", null, "Les trois délais en tableau"), EA.el("table", null,
          EA.el("caption", null, "La même facture selon le délai convenu"),
          EA.el("thead", null, EA.el("tr", null, EA.el("th", { scope: "col" }, "Délai"), EA.el("th", { scope: "col" }, "Date limite"))),
          EA.el("tbody", null, comparer(p).map(function (d) {
            var ici = d.mode === p.mode, date = EA.dateTexte(d.echeance);
            return EA.el("tr", null, EA.el("th", { scope: "row" }, d.nom), EA.el("td", null, ici ? EA.el("strong", null, date + " (retenu)") : date));
          }))
        )));
      }
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(p, r), origines: origines(p, r), client: lectureClient(p, r),
        montant: { nom: "Temps laissé pour payer", valeur: Math.round((utc(r.echeance) - utc(p.mode === "defaut" ? p.reception : p.emission)) / JOUR), format: joursTexte } });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    if (window.EA_PASSAGE) { window.EA_PASSAGE.proposer(r.erreur || r.depasse ? null : r.echeance); }
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    /* Seule la date qui sert au calcul reste affichée. */
    function montrer(id, oui) { var n = document.getElementById(id); if (n) { n.hidden = !oui; } }
    function bascule() {
      montrer("champ-reception", f.mode.value === "defaut");
      montrer("champ-emission", f.mode.value !== "defaut");
      montrer("bloc-libre", f.mode.value === "libre");
    }
    Array.prototype.forEach.call(f.mode, function (r) { r.addEventListener("change", bascule); });
    bascule();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      bascule();
      var p = { mode: f.mode.value, emission: f.emission.value, reception: f.reception.value,
        nbJours: f.nbjours && f.nbjours.value !== "" ? Number(f.nbjours.value) : NaN, compte: f.compte ? f.compte.value : "net" };
      rendre(calculer(p), p);
    });
  });
  window.EA_EXEMPLES = [
    { label: "45 jours fin de mois", valeurs: { mode: "45fdm-b", emission: "2027-01-12" } },
    { label: "30 jours convenus", valeurs: { mode: "libre", emission: "2027-01-12", nbjours: "30", compte: "net" } },
    { label: "Rien au contrat", valeurs: { mode: "defaut", reception: "2027-01-08" } }
  ];
  window.EA_DELAI = { calculer: calculer, comparer: comparer, origines: origines, lectureClient: lectureClient, figures: figures };
})();
