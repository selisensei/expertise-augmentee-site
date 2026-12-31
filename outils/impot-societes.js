(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function v(cle) { return EA.c(cle).valeur; }

  /* Calcul pur, exposé pour les tests : p = { benefice, mois (durée de l’exercice), ca (chiffre d’affaires HT ramené à 12 mois),
     capital (true si le capital est entièrement libéré et détenu à 75 % au moins par des personnes physiques, directement ou par une société éligible),
     deficit (déficits antérieurs encore reportables) et acomptes (déjà versés), tous deux facultatifs }.
     La loi limite les déficits déduits chaque année : un montant fixe, plus une part du bénéfice au-delà. Le surplus reste reportable. */
  function limiteDeficit(benefice) {
    var fixe = v("is_deficit_plafond");
    return benefice > fixe ? centimes(fixe + (benefice - fixe) * v("is_deficit_part_au_dela") / 100) : benefice;
  }
  /* L’inverse : le bénéfice qui laisse `imposable` après déduction de `deficit`. */
  function beneficePour(imposable, deficit) {
    var x = imposable + deficit, fixe = v("is_deficit_plafond");
    return limiteDeficit(x) >= deficit ? x : fixe + imposable / (1 - v("is_deficit_part_au_dela") / 100);
  }

  function calculer(p) {
    if (!(p.benefice >= 0)) { return { erreur: "Indiquez le bénéfice imposable (0 ou plus)." }; }
    if (!(p.mois >= 1 && p.mois <= 24) || p.mois !== Math.floor(p.mois)) { return { erreur: "Indiquez une durée d’exercice entière, de 1 à 24 mois." }; }
    if (!(p.ca >= 0)) { return { erreur: "Indiquez le chiffre d’affaires hors taxes." }; }
    var saisi = p.deficit || 0, acomptes = p.acomptes || 0;
    if (!(saisi >= 0) || !(acomptes >= 0)) { return { erreur: "Indiquez des déficits et des acomptes positifs ou nuls." }; }
    var limite = limiteDeficit(p.benefice), deficit = Math.min(saisi, limite), imposable = deficit ? centimes(p.benefice - deficit) : p.benefice;
    var reduit = !!p.capital && p.ca <= v("is_ca_max_reduit");
    var plafond = centimes(v("is_plafond_reduit") * p.mois / 12);
    var base15 = reduit ? Math.min(imposable, plafond) : 0, base25 = deficit ? centimes(imposable - base15) : imposable - base15;
    var is15 = centimes(base15 * v("is_taux_reduit") / 100), is25 = centimes(base25 * v("is_taux_normal") / 100);
    var is = centimes(is15 + is25);
    var r = { reduit: reduit, plafond: plafond, base15: base15, base25: base25, is15: is15, is25: is25, is: is, imposable: imposable, deficit: deficit, limiteDeficit: limite, deficitLimite: saisi > limite && limite < p.benefice, deficitReporte: centimes(saisi - deficit), acomptes: acomptes, saisie: p };
    if (p.capital && p.ca <= v("is_csb_ca_exoneration")) { r.csb = 0; r.csbMotif = "exoneree"; }
    else if (p.mois !== 12) { r.csb = null; r.csbMotif = "duree"; }
    else { r.csb = centimes(Math.max(is - v("is_csb_abattement"), 0) * v("is_csb_taux") / 100); r.csbMotif = "calculee"; }
    r.tauxMoyen = imposable > 0 ? centimes(is / imposable * 10000) / 100 : 0;
    r.total = centimes(is + (r.csb || 0));
    r.solde = centimes(r.total - acomptes);
    return r;
  }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }
  function taux(t) { return EA.nombre(t, t % 1 ? 1 : 0) + "\u00a0%"; }

  /* Échelle commune au curseur et à la courbe : elle ne bouge pas pendant que l’on fait glisser. */
  function echelle(benefice) { return [320000, 520000, 1100000, 5000000].filter(function (m) { return benefice <= m; })[0] || Math.ceil(benefice); }

  function reponse(r) {
    var b = r.saisie.benefice;
    if (!(b > 0)) { return "Aucun impôt sur les sociétés sans bénéfice imposable"; }
    if (!(r.imposable > 0)) { return "Aucun impôt\u202f: les déficits antérieurs effacent le bénéfice"; }
    if (r.csb > 0) { return entiers(r.total) + " à payer\u202f: " + entiers(r.is) + " d’impôt et " + entiers(r.csb) + " de contribution"; }
    if (r.csbMotif === "duree") { return entiers(r.is) + " d’impôt pour " + entiers(b) + " de bénéfice, hors contribution sociale"; }
    if (r.deficitLimite) { return entiers(r.is) + " d’impôt\u202f: les déficits n’effacent que " + entiers(r.deficit) + " du bénéfice"; }
    return entiers(r.is) + " d’impôt sur les sociétés pour " + entiers(b) + " de bénéfice";
  }

  /* Impôt et bénéfice restant selon le bénéfice, calculés par le moteur. Au-delà de 520 000 €, presque tout est au taux normal : la courbe n’apprend plus rien,
     sauf si des déficits d’un poids comparable déplacent le début de l’impôt. */
  function courbe(r) {
    var max = echelle(r.saisie.benefice), impot = [], reste = [], xs = [], i, deficit = r.saisie.deficit || 0, fixe = v("is_deficit_plafond");
    if (max > 520000 && deficit < max / 10) { return null; }
    for (i = 0; i <= 40; i += 1) { xs.push(max * i / 40); }
    var coude = beneficePour(r.plafond, deficit), coudes = r.reduit ? [coude] : [];
    /* Avec des déficits : le début de l’impôt, puis le bénéfice qui les absorbe en entier. */
    if (deficit > 0) { coudes.push(beneficePour(0, deficit)); }
    if (deficit > fixe) { coudes.push(fixe + (deficit - fixe) / (v("is_deficit_part_au_dela") / 100)); }
    xs = xs.concat(coudes.filter(function (x) { return x < max; })).sort(function (a, b) { return a - b; });
    xs.forEach(function (x) {
      var is = calculer({ benefice: x, mois: r.saisie.mois, ca: r.saisie.ca, capital: r.saisie.capital, deficit: r.saisie.deficit }).is;
      impot.push([x, is]);
      reste.push([x, centimes(x - is)]);
    });
    return {
      titre: "Impôt et bénéfice restant",
      axe: "Montants selon le bénéfice, hors contribution sociale",
      resume: "Courbes selon le bénéfice. Pour " + entiers(r.saisie.benefice) + "\u202f: " + entiers(r.is) + " d’impôt, " + entiers(r.saisie.benefice - r.is) + " restants.",
      x: r.saisie.benefice,
      series: [{ nom: "Impôt", points: impot }, { nom: "Reste", points: reste }],
      bascule: r.reduit && coude < max ? {
        x: coude,
        texte: limiteDeficit(coude) < deficit
          ? "À partir de " + entiers(coude) + " de bénéfice, la part à " + taux(v("is_taux_reduit")) + " est complète\u202f: le reste du bénéfice imposable est à " + taux(v("is_taux_normal")) + "."
          : "Au-delà de " + entiers(coude) + " de bénéfice, l’impôt passe de " + taux(v("is_taux_reduit")) + " à " + taux(v("is_taux_normal")) + " sur chaque euro de plus."
      } : null,
      champ: "benefice",
      versChamp: function (x) { return Math.round(x / 500) * 500; }
    };
  }

  /* Où va le bénéfice : ce qui reste, puis chaque impôt. */
  function figure(r) {
    var b = r.saisie.benefice;
    if (!(b > 0)) { return null; }
    return {
      type: "repartition",
      titre: "Où va le bénéfice",
      parts: [
        { nom: "Reste dans la société", valeur: b - r.is - (r.csb || 0) },
        { nom: "Impôt à " + taux(v("is_taux_normal")), valeur: r.is25 },
        { nom: "Impôt à " + taux(v("is_taux_reduit")), valeur: r.is15 },
        { nom: "Contribution sociale", valeur: r.csb || 0 }
      ],
      note: r.csbMotif === "duree" ? "La contribution sociale n’est pas comptée\u202f: l’exercice ne dure pas 12 mois." : null
    };
  }

  function origines(r) {
    var lignes = [], fixe = v("is_deficit_plafond");
    if (r.deficit > 0) {
      lignes.push(r.saisie.benefice > fixe
        ? { libelle: "Limite légale de déduction des déficits", calcul: EA.euros(fixe) + " + (" + EA.euros(r.saisie.benefice) + " − " + EA.euros(fixe) + ") × " + taux(v("is_deficit_part_au_dela")) + " = " + EA.euros(r.limiteDeficit) + (r.saisie.mois === 12 ? "" : ", limite entière même si l’exercice ne dure pas 12 mois"), cle: "is_deficit_plafond" }
        : { libelle: "Limite légale de déduction des déficits", calcul: "Bénéfice qui ne dépasse pas " + EA.euros(fixe) + "\u202f: les déficits peuvent l’effacer en entier", cle: "is_deficit_plafond" });
      lignes.push({ libelle: "Bénéfice après déficits antérieurs", calcul: EA.euros(r.saisie.benefice) + " − " + EA.euros(r.deficit) + " = " + EA.euros(r.imposable),
        hypothese: "Déficits saisis par vous, dans la limite légale" });
      if (r.deficitReporte > 0) {
        lignes.push({ libelle: "Déficits encore reportables", calcul: EA.euros(r.saisie.deficit) + " − " + EA.euros(r.deficit) + " = " + EA.euros(r.deficitReporte), hypothese: "Déficits saisis par vous" });
      }
    }
    if (r.reduit) {
      lignes.push({ libelle: "Plafond du taux réduit", calcul: r.saisie.mois === 12 ? EA.euros(r.plafond) + " pour 12 mois"
        : EA.euros(v("is_plafond_reduit")) + " × " + r.saisie.mois + " ÷ 12 = " + EA.euros(r.plafond), cle: "is_plafond_reduit" });
      lignes.push({ libelle: "Part au taux réduit", calcul: EA.euros(r.base15) + " × " + taux(v("is_taux_reduit")) + " = " + EA.euros(r.is15), cle: "is_taux_reduit" });
    }
    lignes.push({ libelle: "Part au taux normal", calcul: EA.euros(r.base25) + " × " + taux(v("is_taux_normal")) + " = " + EA.euros(r.is25), cle: "is_taux_normal" });
    lignes.push({ libelle: "Impôt sur les sociétés", calcul: EA.euros(r.is15) + " + " + EA.euros(r.is25) + " = " + EA.euros(r.is) });
    if (r.csbMotif === "calculee") {
      lignes.push({ libelle: "Contribution sociale", calcul: r.csb > 0
        ? "(" + EA.euros(r.is) + " − " + EA.euros(v("is_csb_abattement")) + ") × " + taux(v("is_csb_taux")) + " = " + EA.euros(r.csb)
        : "Impôt inférieur ou égal à " + EA.euros(v("is_csb_abattement")) + "\u202f: " + EA.euros(0), cle: "is_csb_abattement" });
    } else if (r.csbMotif === "exoneree") {
      lignes.push({ libelle: "Contribution sociale", calcul: "Non due\u202f: chiffre d’affaires de " + EA.eurosEntiers(r.saisie.ca) + ", qui ne dépasse pas " + EA.eurosEntiers(v("is_csb_ca_exoneration")), cle: "is_csb_ca_exoneration" });
    }
    if (r.acomptes > 0) {
      lignes.push({ libelle: r.solde < 0 ? "Trop versé" : "Reste à payer", calcul: EA.euros(r.total) + " − " + EA.euros(r.acomptes) + " = " + EA.euros(r.solde), hypothese: "Acomptes saisis par vous" });
    }
    return lignes;
  }

  /* Ce que deviennent les déficits qui ne servent pas cette année ; vide si tout est déduit. */
  function phraseReport(r) {
    if (!(r.deficitReporte > 0)) { return ""; }
    return (r.deficitLimite ? "Pour ce bénéfice, la loi limite la déduction à " + entiers(r.deficit) + ". " : "") +
      "Il reste " + entiers(r.deficitReporte) + " de déficits à reporter sur les années suivantes.";
  }

  function phraseSolde(r) {
    return "Après " + entiers(r.acomptes) + " d’acomptes déjà versés, " + (r.solde < 0 ? "le trop versé est de " + entiers(-r.solde) : "il reste " + entiers(r.solde) + " à payer") + ".";
  }

  /* Explication à remettre au client : montants du moteur, arrondis à l’euro. */
  function lectureClient(r) {
    var p = r.saisie, phrases = [], verifier = [];
    function impotSi(benefice, capital) { return calculer({ benefice: benefice, mois: p.mois, ca: p.ca, capital: capital, deficit: p.deficit }).is; }
    if (p.benefice > 0) { phrases.push((r.csb > 0 ? "Après cet impôt et la contribution sociale, il reste " : "Après cet impôt, il reste ") + entiers(p.benefice - r.total) + " de bénéfice dans votre société." + (r.deficit > 0 ? " Le calcul retire d’abord " + entiers(r.deficit) + " de déficits des années passées." : "")); }
    if (r.deficitReporte > 0) { phrases.push(phraseReport(r)); }
    if (r.reduit) {
      phrases.push(!(r.imposable > 0)
        ? "Un bénéfice serait imposé à " + taux(v("is_taux_reduit")) + " jusqu’à " + entiers(r.plafond) + ", puis à " + taux(v("is_taux_normal")) + " au-delà."
        : r.base25 > 0
        ? "Les premiers " + entiers(r.base15) + " de bénéfice sont imposés à " + taux(v("is_taux_reduit")) + ". Le reste, " + entiers(r.base25) + ", est imposé à " + taux(v("is_taux_normal")) + "."
        : "Tout votre bénéfice" + (r.deficit > 0 ? " restant" : "") + " est imposé à " + taux(v("is_taux_reduit")) + ". Au-delà de " + entiers(r.plafond) + ", le taux passe à " + taux(v("is_taux_normal")) + " sur la partie qui dépasse.");
      verifier.push("Le capital de la société\u202f: il doit être entièrement versé et détenu à 75\u00a0% au moins par des personnes physiques, directement ou par une société éligible." + (r.imposable > 0 ? " Sinon, l’impôt serait de " + entiers(impotSi(p.benefice, false)) + "." : ""));
    } else {
      phrases.push((r.imposable > 0 ? "Tout votre bénéfice" + (r.deficit > 0 ? " restant" : "") + " est imposé à " : "Un bénéfice serait imposé à ") + taux(v("is_taux_normal")) + "\u202f: le taux réduit de " + taux(v("is_taux_reduit")) + " n’est pas appliqué.");
      if (!p.capital && p.ca <= v("is_ca_max_reduit") && r.imposable > 0) {
        phrases.push("Si le capital est entièrement versé et détenu à 75\u00a0% au moins par des personnes physiques, directement ou par une société éligible, l’impôt descend à " + entiers(impotSi(p.benefice, true)) + ".");
      } else if (p.ca > v("is_ca_max_reduit")) {
        phrases.push("Le taux réduit est réservé aux sociétés dont le chiffre d’affaires ne dépasse pas " + EA.eurosEntiers(v("is_ca_max_reduit")) + ".");
      }
    }
    if (r.csb > 0) { phrases.push("Une contribution sociale de " + entiers(r.csb) + " s’ajoute. Le total est de " + entiers(r.is + r.csb) + "."); }
    else { phrases.push("Pour 1\u202f000\u00a0€ de bénéfice en plus, l’impôt augmente de " + entiers(impotSi(p.benefice + 1000, p.capital) - r.is) + "."); }
    if (r.acomptes > 0) { phrases[phrases.length - 1] += " " + phraseSolde(r); }
    if (r.csbMotif === "duree") { verifier.push("La contribution sociale sur l’impôt\u202f: elle n’est pas calculée ici, car l’exercice ne dure pas 12 mois."); }
    verifier.push("Les crédits et réductions d’impôt, qui ne sont pas comptés ici." + (r.deficit > 0 ? " Le montant des déficits encore reportables est aussi à contrôler." : ""));
    verifier.push("Votre droit au taux réduit de 15\u00a0%. La loi de finances pour 2027 n’a changé ni ce taux, ni son plafond de 42\u202f500\u00a0€.");
    return {
      titre: p.benefice > 0 && !(r.imposable > 0) ? "Vos déficits des années passées effacent le bénéfice\u202f: pas d’impôt sur les sociétés cette année."
        : p.benefice > 0 ? "Sur " + entiers(p.benefice) + " de bénéfice, votre société paie " + entiers(r.is) + " d’impôt." : "Sans bénéfice imposable, votre société ne paie pas d’impôt sur les sociétés.",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Estimation indicative d’après les taux vérifiés le " + EA.dateTexte(EA.c("is_taux_normal").verifie_le) + ". Elle ne remplace pas l’étude de votre dossier."
    };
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
      noeuds.push(EA.el("p", null, (r.is % 1 ? "Montant exact\u202f: " + EA.euros(r.is) + ", soit un taux moyen de " : "Taux moyen\u202f: ") + EA.pct(r.tauxMoyen) + (r.deficit > 0 ? " du bénéfice imposable, " + EA.euros(r.imposable) + " après " + EA.euros(r.deficit) + " de déficits antérieurs" : "") + "."));
      if (r.deficitReporte > 0) { noeuds.push(EA.el("p", null, phraseReport(r))); }
      if (r.acomptes > 0) { noeuds.push(EA.el("p", null, phraseSolde(r))); }
      var lignes = [];
      if (r.reduit) {
        lignes.push(EA.el("tr", null,
          EA.el("th", { scope: "row" }, EA.euros(r.base15) + " à " + EA.pct(v("is_taux_reduit")) + " (plafond de " + EA.euros(r.plafond) + " pour " + p.mois + " mois)"),
          EA.el("td", { "class": "nombre" }, EA.euros(r.is15))
        ));
      }
      lignes.push(EA.el("tr", null,
        EA.el("th", { scope: "row" }, EA.euros(r.base25) + " à " + EA.pct(v("is_taux_normal"))),
        EA.el("td", { "class": "nombre" }, EA.euros(r.is25))
      ));
      var tableau = EA.el("table", null, EA.el("caption", null, "Détail"), EA.el("tbody", null, lignes));
      if (!r.reduit) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Taux réduit non appliqué" + NBSP + ": il suppose un chiffre d’affaires d’au plus " + EA.eurosEntiers(v("is_ca_max_reduit")) + " et un capital entièrement versé, détenu à 75" + NBSP + "% au moins par des personnes physiques, directement ou par une société éligible. " +
          [r.saisie.ca > v("is_ca_max_reduit") ? "Votre chiffre d’affaires dépasse ce plafond." : "", r.saisie.capital ? "" : "Vous avez indiqué que le capital ne remplit pas cette condition."].filter(Boolean).join(" ")));
      }
      if (r.csbMotif === "exoneree") {
        noeuds.push(EA.el("p", null,
          "Contribution sociale sur l’IS" + NBSP + ": ",
          EA.el("strong", null, "non due"),
          " (chiffre d’affaires d’au plus " + EA.eurosEntiers(v("is_csb_ca_exoneration")) + " et capital détenu à 75" + NBSP + "% au moins par des personnes physiques, directement ou par une société éligible)."
        ));
      } else if (r.csbMotif === "duree") {
        noeuds.push(EA.el("p", null, "Contribution sociale sur l’IS" + NBSP + ": non calculée pour un exercice qui ne dure pas 12 mois."));
      } else {
        noeuds.push(EA.el("p", null,
          "Contribution sociale sur l’IS" + NBSP + ": ",
          EA.el("strong", null, EA.euros(r.csb)),
          " (" + EA.pct(v("is_csb_taux")) + " de l’IS au-delà de " + EA.eurosEntiers(v("is_csb_abattement")) + ")."
        ));
      }
      noeuds.push(plier(tableau));
    }
    EA.remplacer(zone, noeuds);
    var res = document.getElementById("resultat");
    res.hidden = false;
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), montant: { nom: "Impôt de l’exercice", valeur: Math.round(r.total) }, courbe: courbe(r), origines: origines(r), client: lectureClient(r) });
    }
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { benefice: parseFloat(f.benefice.value), mois: parseInt(f.mois.value, 10), ca: parseFloat(f.ca.value), capital: f.capital.checked,
        deficit: f.deficit ? parseFloat(f.deficit.value) || 0 : 0, acomptes: f.acomptes ? parseFloat(f.acomptes.value) || 0 : 0 };
      rendre(calculer(p), p);
    });
  });
  window.EA_IS = { calculer: calculer, reponse: reponse, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient };
  window.EA_CURSEURS = { benefice: function (lire) { return [0, echelle(Number(lire("benefice"))), 500]; } };
})();
