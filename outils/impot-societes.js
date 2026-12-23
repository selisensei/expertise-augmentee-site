(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function v(cle) { return EA.c(cle).valeur; }

  /* Calcul pur, exposé pour les tests : p = { benefice, mois (durée de l’exercice), ca (chiffre d’affaires HT ramené à 12 mois),
     capital (true si le capital est entièrement libéré et détenu pour 75 % au moins par des personnes physiques) }. */
  function calculer(p) {
    if (!(p.benefice >= 0)) { return { erreur: "Indiquez le bénéfice imposable (0 ou plus)." }; }
    if (!(p.mois >= 1 && p.mois <= 24) || p.mois !== Math.floor(p.mois)) { return { erreur: "Indiquez une durée d’exercice entière, de 1 à 24 mois." }; }
    if (!(p.ca >= 0)) { return { erreur: "Indiquez le chiffre d’affaires hors taxes." }; }
    var reduit = !!p.capital && p.ca <= v("is_ca_max_reduit");
    var plafond = centimes(v("is_plafond_reduit") * p.mois / 12);
    var base15 = reduit ? Math.min(p.benefice, plafond) : 0, base25 = p.benefice - base15;
    var is15 = centimes(base15 * v("is_taux_reduit") / 100), is25 = centimes(base25 * v("is_taux_normal") / 100);
    var is = centimes(is15 + is25);
    var r = { reduit: reduit, plafond: plafond, base15: base15, base25: base25, is15: is15, is25: is25, is: is, saisie: p };
    if (p.capital && p.ca <= v("is_csb_ca_exoneration")) { r.csb = 0; r.csbMotif = "exoneree"; }
    else if (p.mois !== 12) { r.csb = null; r.csbMotif = "duree"; }
    else { r.csb = centimes(Math.max(is - v("is_csb_abattement"), 0) * v("is_csb_taux") / 100); r.csbMotif = "calculee"; }
    r.tauxMoyen = p.benefice > 0 ? centimes(is / p.benefice * 10000) / 100 : 0;
    return r;
  }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }
  function taux(t) { return EA.nombre(t, t % 1 ? 1 : 0) + "\u00a0%"; }

  /* Échelle commune au curseur et à la courbe : elle ne bouge pas pendant que l’on fait glisser. */
  function echelle(benefice) { return [320000, 520000, 1100000, 5000000].filter(function (m) { return benefice <= m; })[0] || Math.ceil(benefice); }

  function reponse(r) {
    return r.saisie.benefice > 0 ? entiers(r.is) + " d’impôt sur les sociétés pour " + entiers(r.saisie.benefice) + " de bénéfice"
      : "Aucun impôt sur les sociétés sans bénéfice imposable";
  }

  /* Impôt et bénéfice restant selon le bénéfice, calculés par le moteur. Au-delà de 520 000 €, presque tout est au taux normal : la courbe n’apprend plus rien. */
  function courbe(r) {
    var max = echelle(r.saisie.benefice), impot = [], reste = [], xs = [], i;
    if (max > 520000) { return null; }
    for (i = 0; i <= 40; i += 1) { xs.push(max * i / 40); }
    if (r.reduit && r.plafond < max) { xs.push(r.plafond); xs.sort(function (a, b) { return a - b; }); }
    xs.forEach(function (x) {
      var is = calculer({ benefice: x, mois: r.saisie.mois, ca: r.saisie.ca, capital: r.saisie.capital }).is;
      impot.push([x, is]);
      reste.push([x, centimes(x - is)]);
    });
    return {
      titre: "Impôt et bénéfice restant",
      axe: "Montants selon le bénéfice, hors contribution sociale",
      resume: "Courbes selon le bénéfice. Pour " + entiers(r.saisie.benefice) + "\u202f: " + entiers(r.is) + " d’impôt, " + entiers(r.saisie.benefice - r.is) + " restants.",
      x: r.saisie.benefice,
      series: [{ nom: "Impôt", points: impot }, { nom: "Reste", points: reste }],
      bascule: r.reduit && r.plafond < max ? {
        x: r.plafond,
        texte: "Au-delà de " + entiers(r.plafond) + " de bénéfice, l’impôt passe de " + taux(v("is_taux_reduit")) + " à " + taux(v("is_taux_normal")) + " sur chaque euro de plus."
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
    var lignes = [];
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
    return lignes;
  }

  /* Explication à remettre au client : montants du moteur, arrondis à l’euro. */
  function lectureClient(r) {
    var p = r.saisie, phrases = [], verifier = [];
    function impotSi(benefice, capital) { return calculer({ benefice: benefice, mois: p.mois, ca: p.ca, capital: capital }).is; }
    if (p.benefice > 0) { phrases.push("Après cet impôt, il reste " + entiers(p.benefice - r.is) + " de bénéfice dans votre société."); }
    if (r.reduit) {
      phrases.push(!(p.benefice > 0)
        ? "Un bénéfice serait imposé à " + taux(v("is_taux_reduit")) + " jusqu’à " + entiers(r.plafond) + ", puis à " + taux(v("is_taux_normal")) + " au-delà."
        : r.base25 > 0
        ? "Les premiers " + entiers(r.base15) + " de bénéfice sont imposés à " + taux(v("is_taux_reduit")) + ". Le reste, " + entiers(r.base25) + ", est imposé à " + taux(v("is_taux_normal")) + "."
        : "Tout votre bénéfice est imposé à " + taux(v("is_taux_reduit")) + ". Au-delà de " + entiers(r.plafond) + ", le taux passe à " + taux(v("is_taux_normal")) + " sur la partie qui dépasse.");
      verifier.push("Le capital de la société\u202f: il doit être entièrement versé et détenu pour 75\u00a0% au moins par des personnes physiques." + (p.benefice > 0 ? " Sinon, l’impôt serait de " + entiers(impotSi(p.benefice, false)) + "." : ""));
    } else {
      phrases.push((p.benefice > 0 ? "Tout votre bénéfice est imposé à " : "Un bénéfice serait imposé à ") + taux(v("is_taux_normal")) + "\u202f: le taux réduit de " + taux(v("is_taux_reduit")) + " n’est pas appliqué.");
      if (!p.capital && p.ca <= v("is_ca_max_reduit") && p.benefice > 0) {
        phrases.push("Si le capital est entièrement versé et détenu pour 75\u00a0% au moins par des personnes physiques, l’impôt descend à " + entiers(impotSi(p.benefice, true)) + ".");
      } else if (p.ca > v("is_ca_max_reduit")) {
        phrases.push("Le taux réduit est réservé aux sociétés dont le chiffre d’affaires ne dépasse pas " + EA.eurosEntiers(v("is_ca_max_reduit")) + ".");
      }
    }
    if (r.csb > 0) { phrases.push("Une contribution sociale de " + entiers(r.csb) + " s’ajoute. Le total est de " + entiers(r.is + r.csb) + "."); }
    else { phrases.push("Pour 1\u202f000\u00a0€ de bénéfice en plus, l’impôt augmente de " + entiers(impotSi(p.benefice + 1000, p.capital) - r.is) + "."); }
    if (r.csbMotif === "duree") { verifier.push("La contribution sociale sur l’impôt\u202f: elle n’est pas calculée ici, car l’exercice ne dure pas 12 mois."); }
    verifier.push("Les crédits et réductions d’impôt, qui ne sont pas comptés ici.");
    verifier.push("La loi de finances pour 2027, qui peut changer les taux et les plafonds.");
    return {
      titre: p.benefice > 0 ? "Sur " + entiers(p.benefice) + " de bénéfice, votre société paie " + entiers(r.is) + " d’impôt." : "Sans bénéfice imposable, votre société ne paie pas d’impôt sur les sociétés.",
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
      noeuds.push(EA.el("p", null, "Montant exact\u202f: " + EA.euros(r.is) + ", soit un taux moyen de " + EA.pct(r.tauxMoyen) + "."));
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
        noeuds.push(EA.el("p", { "class": "alerte" }, "Taux réduit non appliqué" + NBSP + ": il suppose un chiffre d’affaires d’au plus " + EA.eurosEntiers(v("is_ca_max_reduit")) + " et un capital entièrement libéré, détenu pour 75" + NBSP + "% au moins par des personnes physiques."));
      }
      if (r.csbMotif === "exoneree") {
        noeuds.push(EA.el("p", null,
          "Contribution sociale sur l’IS" + NBSP + ": ",
          EA.el("strong", null, "non due"),
          " (chiffre d’affaires d’au plus " + EA.eurosEntiers(v("is_csb_ca_exoneration")) + " et capital détenu par des personnes physiques)."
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
      window.EA_LECTURE.presenter(zone, { figure: figure(r), courbe: courbe(r), origines: origines(r), client: lectureClient(r) });
    }
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { benefice: parseFloat(f.benefice.value), mois: parseInt(f.mois.value, 10), ca: parseFloat(f.ca.value), capital: f.capital.checked };
      rendre(calculer(p), p);
    });
  });
  window.EA_IS = { calculer: calculer, reponse: reponse, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient };
  window.EA_CURSEURS = { benefice: function (lire) { return [0, echelle(Number(lire("benefice"))), 500]; } };
})();
