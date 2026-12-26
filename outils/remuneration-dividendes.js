(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";
  /* Taux indicatifs moyens de cotisations sociales (ordres de grandeur pour comparaison). */
  var TAUX_PATRONAL_SASU = 0.42;
  var TAUX_SALARIAL_SASU = 0.22;
  var TAUX_TNS_EURL = 0.45;
  var ABATTEMENT_FRAIS_PRO = 0.10;

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function v(cle) { return EA.c(cle).valeur; }

  /* Cotisations sur les dividendes d’EURL, rapportées au net comme le taux moyen de 45 %. Le taux saisi est une part du coût total :
     t € de cotisations pour (100 − t) € nets, soit t ÷ (100 − t) du net. Le taux moyen y correspond : 45 ÷ 145 du coût, 45 % du net. */
  function tauxSurDividendes(p) {
    return p.tauxCotisations === null || p.tauxCotisations === undefined ? TAUX_TNS_EURL : p.tauxCotisations / (100 - p.tauxCotisations);
  }

  function simuler(p, partRem) {
    var coutRem = centimes(p.benefice * partRem / 100);
    var beneficeAvantIS = centimes(p.benefice - coutRem);
    var remBrute, cotisRem, remNetteAvantIR;
    if (p.tauxCotisations !== null && p.tauxCotisations !== undefined) {
      cotisRem = centimes(coutRem * p.tauxCotisations / 100);
      remNetteAvantIR = centimes(coutRem - cotisRem);
      remBrute = remNetteAvantIR;
    } else if (p.statut === "sasu") {
      remBrute = centimes(coutRem / (1 + TAUX_PATRONAL_SASU));
      var cotisPat = centimes(coutRem - remBrute);
      var cotisSal = centimes(remBrute * TAUX_SALARIAL_SASU);
      cotisRem = centimes(cotisPat + cotisSal);
      remNetteAvantIR = centimes(remBrute - cotisSal);
    } else {
      remNetteAvantIR = centimes(coutRem / (1 + TAUX_TNS_EURL));
      cotisRem = centimes(coutRem - remNetteAvantIR);
      remBrute = remNetteAvantIR;
    }

    // Déduction de 10 % bornée par personne, comme au simulateur d'impôt sur le revenu.
    var fraisPro = centimes(Math.min(remNetteAvantIR, Math.max(v("ir_abattement_10_min"), Math.min(v("ir_abattement_10_max"), remNetteAvantIR * ABATTEMENT_FRAIS_PRO))));
    var baseIrRem = centimes(remNetteAvantIR - fraisPro);
    var irRem = centimes(baseIrRem * p.tmi / 100);
    var remNetteApresIR = centimes(remNetteAvantIR - irRem);

    var plafond = v("is_plafond_reduit");
    var base15 = p.tauxReduitIS ? Math.min(beneficeAvantIS, plafond) : 0;
    var base25 = centimes(beneficeAvantIS - base15);
    var is15 = centimes(base15 * v("is_taux_reduit") / 100);
    var is25 = centimes(base25 * v("is_taux_normal") / 100);
    var isTotal = centimes(is15 + is25);
    var dividendesBruts = centimes(beneficeAvantIS - isTotal);

    var seuilTns = p.statut === "eurl" ? centimes((p.capital || 0) * v("dividendes_tns_seuil_capital") / 100) : Infinity;
    var divPS = p.statut === "eurl" ? Math.min(dividendesBruts, seuilTns) : dividendesBruts;
    var divTNS = p.statut === "eurl" ? centimes(Math.max(dividendesBruts - seuilTns, 0)) : 0;

    var psDiv = centimes(divPS * v("pfu_taux_ps") / 100);
    var cotisTnsDiv = centimes(divTNS * tauxSurDividendes(p));
    var irDiv, baseIrDiv = 0;
    if (p.optionFiscale === "pfu") {
      irDiv = centimes(dividendesBruts * v("pfu_taux_ir") / 100);
    } else {
      var abat = v("dividendes_abattement_bareme") / 100;
      var csgDed = v("dividendes_csg_deductible") / 100;
      var baseIrDivPS = Math.max(0, centimes(divPS * (1 - abat) - divPS * csgDed));
      var baseIrDivTNS = centimes(divTNS * (1 - abat));
      baseIrDiv = centimes(baseIrDivPS + baseIrDivTNS);
      irDiv = centimes(baseIrDiv * p.tmi / 100);
    }
    var prelevementsDiv = centimes(psDiv + cotisTnsDiv + irDiv);
    var divNetApresIR = centimes(dividendesBruts - prelevementsDiv);
    var netDisponible = centimes(remNetteApresIR + divNetApresIR);
    var totalPrelevements = centimes(p.benefice - netDisponible);
    var tauxGlobal = p.benefice > 0 ? centimes(totalPrelevements / p.benefice * 100) : 0;

    return {
      partRemuneration: partRem,
      coutRemuneration: coutRem,
      remBrute: remBrute,
      cotisRem: cotisRem,
      remNetteAvantIR: remNetteAvantIR,
      fraisPro: fraisPro,
      irRem: irRem,
      remNetteApresIR: remNetteApresIR,
      beneficeAvantIS: beneficeAvantIS,
      base15: base15,
      base25: base25,
      is15: is15,
      is25: is25,
      is: isTotal,
      dividendesBruts: dividendesBruts,
      divPS: divPS,
      divTNS: divTNS,
      psDiv: psDiv,
      cotisTnsDiv: cotisTnsDiv,
      baseIrDiv: baseIrDiv,
      irDiv: irDiv,
      prelevementsDiv: prelevementsDiv,
      divNetApresIR: divNetApresIR,
      netDisponible: netDisponible,
      totalPrelevements: totalPrelevements,
      tauxPrelevementGlobal: tauxGlobal
    };
  }

  /* Calcul pur, exposé pour les tests :
     p = { benefice, statut: "sasu"|"eurl", partRemuneration (0..100), optionFiscale: "pfu"|"bareme",
           tmi (0..45), tauxReduitIS (bool), capital (euros, utilisé en EURL) }.
     Facultatif : tauxCotisations (0 à 90, en % du coût total de la rémunération) ; sinon, le taux moyen du statut.
     En EURL, il vaut aussi pour les dividendes soumis à cotisations, ramené au net. */
  function calculer(p) {
    if (!(p.benefice >= 0)) { return { erreur: "Indiquez un bénéfice disponible positif ou nul." }; }
    if (p.statut !== "sasu" && p.statut !== "eurl") { return { erreur: "Choisissez le statut SASU ou EURL." }; }
    if (!(p.partRemuneration >= 0 && p.partRemuneration <= 100)) { return { erreur: "Indiquez une part en rémunération comprise entre 0 et 100 %." }; }
    if (p.optionFiscale !== "pfu" && p.optionFiscale !== "bareme") { return { erreur: "Choisissez le PFU ou le barème progressif." }; }
    if (!(p.tmi >= 0 && p.tmi <= 45)) { return { erreur: "Indiquez une tranche marginale d’impôt valide." }; }
    var capital = p.statut === "eurl" ? (p.capital || 0) : 0;
    if (!(capital >= 0)) { return { erreur: "Indiquez un capital social positif ou nul." }; }

    var taux = p.tauxCotisations === undefined || p.tauxCotisations === null ? null : p.tauxCotisations;
    if (taux !== null && !(taux >= 0 && taux <= 90)) { return { erreur: "Indiquez un taux de cotisations entre 0 et 90 %." }; }

    var param = {
      benefice: p.benefice,
      statut: p.statut,
      optionFiscale: p.optionFiscale,
      tmi: p.tmi,
      tauxReduitIS: p.tauxReduitIS !== false,
      capital: capital,
      tauxCotisations: taux
    };
    var toutDividendes = simuler(param, 0);
    /* Un taux du coût total trop élevé prendrait plus que les dividendes : c’est presque toujours un taux calculé sur le net.
       La courbe montre les deux options fiscales : aucune ne doit descendre sous zéro. */
    if (["pfu", "bareme"].some(function (o) { return simuler(Object.assign({}, param, { optionFiscale: o }), 0).divNetApresIR < 0; })) {
      return { erreur: "Vérifiez le taux de cotisations\u202f: avec " + part(taux) + " du coût total, cotisations et impôt pourraient dépasser les dividendes. Ce taux se calcule sur le coût total, et non sur la rémunération nette." };
    }
    return {
      parametres: param,
      choix: simuler(param, p.partRemuneration),
      toutRemuneration: simuler(param, 100),
      toutDividendes: toutDividendes
    };
  }

  /* Au barème, un seul taux ne peut pas couvrir des dividendes plus larges que la tranche choisie (pour une part). */
  function depasseTranche(r) {
    var p = r.parametres, bornes = [0, 1, 2, 3, 4].map(function (n) { return n ? v("ir_tranche_" + n + "_max") : 0; });
    var i = [0, 11, 30, 41].indexOf(p.tmi);
    return p.optionFiscale === "bareme" && i >= 0 && r.choix.baseIrDiv > bornes[i + 1] - bornes[i];
  }
  /* À quoi le calcul applique la tranche choisie : les dividendes n’y sont soumis qu’au barème. */
  function assiette(p) { return "toute la rémunération" + (p.optionFiscale === "bareme" ? " et à tous les dividendes" : ""); }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }
  function part(x) { x = centimes(x); return EA.nombre(x, x % 1 ? (centimes(x * 10) % 1 ? 2 : 1) : 0) + NBSP + "%"; }

  /* Net du dirigeant quand la rémunération passe de 0 à 100 % de l’enveloppe, pour les deux options fiscales. */
  function courbe(r) {
    var p = r.parametres, choisie = r.choix.partRemuneration;
    if (p.benefice <= 0) { return null; }
    var pfu = [], bareme = [], xs = [choisie], meilleur = r.toutDividendes, k;
    for (var i = 0; i <= 40; i += 1) { xs.push(i * 2.5); }
    xs.sort(function (a, b) { return a - b; });
    xs.forEach(function (x) {
      pfu.push([x, simuler(Object.assign({}, p, { optionFiscale: "pfu" }), x).netDisponible]);
      bareme.push([x, simuler(Object.assign({}, p, { optionFiscale: "bareme" }), x).netDisponible]);
    });
    for (k = 1; k <= 100; k += 1) {
      var s = simuler(p, k);
      if (s.netDisponible > meilleur.netDisponible) { meilleur = s; }
    }
    /* Un gain de quelques euros ne vient que des arrondis et du minimum de l’abattement : il ne se conseille pas. */
    var gain = meilleur.netDisponible - Math.max(r.toutDividendes.netDisponible, r.toutRemuneration.netDisponible);
    return {
      titre: "Ce qui reste selon la part de rémunération",
      axe: "Net par an, selon la part de l’enveloppe versée en rémunération",
      resume: "Net disponible selon la part de rémunération. Avec " + part(choisie) + " de rémunération" + NNBSP + ": " + entiers(r.choix.netDisponible) + ".",
      x: choisie,
      formatX: part,
      series: [{ nom: "Dividendes au PFU", points: pfu }, { nom: "Dividendes au barème", points: bareme }],
      /* Un maximum aux extrémités se lit sur la courbe : aucune ligne à tracer. */
      bascule: meilleur.partRemuneration > 0 && meilleur.partRemuneration < 100 && gain >= p.benefice * 0.005 ? {
        x: meilleur.partRemuneration,
        texte: "Avec l’option choisie, le net le plus élevé est à " + part(meilleur.partRemuneration) + " de rémunération, soit " + entiers(meilleur.netDisponible) + "."
      } : null,
      champ: "partRemuneration",
      versChamp: function (x) { return Math.round(x); }
    };
  }

  /* La répartition choisie face aux deux extrêmes ; elle n’est pas répétée si elle est l’un d’eux. */
  function figure(r) {
    var c = r.choix, choisie = c.partRemuneration;
    if (!(r.parametres.benefice > 0)) { return null; }
    function extreme(nom, x, s) { return { nom: nom + (choisie === x ? " (votre choix)" : ""), valeur: s.netDisponible, cle: choisie === x }; }
    return {
      type: "barres",
      titre: "Ce qui vous reste selon la répartition",
      lignes: [extreme("Tout en dividendes", 0, r.toutDividendes)]
        .concat(choisie > 0 && choisie < 100 ? [{ nom: "Votre choix" + NNBSP + ": " + part(choisie) + " de rémunération", valeur: c.netDisponible, cle: true }] : [])
        .concat([extreme("Tout en rémunération", 100, r.toutRemuneration)]),
      note: r.parametres.statut === "sasu" ? "Les dividendes ne valident aucun trimestre de retraite." : null
    };
  }

  function origines(r) {
    var p = r.parametres, c = r.choix, l = [];
    var indicatif = "Hypothèse" + NNBSP + ": taux moyen, un ordre de grandeur et non un taux officiel";
    l.push({ libelle: "Coût de la rémunération", calcul: EA.euros(p.benefice) + " × " + part(c.partRemuneration) + " = " + EA.euros(c.coutRemuneration), hypothese: "Enveloppe et répartition saisies" });
    if (c.coutRemuneration > 0) {
      l.push(p.tauxCotisations !== null
        ? { libelle: "Rémunération nette avant impôt", calcul: EA.euros(c.coutRemuneration) + " − " + part(p.tauxCotisations) + " de cotisations = " + EA.euros(c.remNetteAvantIR), hypothese: "Hypothèse" + NNBSP + ": taux que vous avez saisi" }
        : p.statut === "sasu"
        ? { libelle: "Rémunération nette avant impôt", calcul: EA.euros(c.coutRemuneration) + " ÷ " + EA.nombre(1 + TAUX_PATRONAL_SASU, 2) + " = " + EA.euros(c.remBrute) + " brut, moins " + part(Math.round(TAUX_SALARIAL_SASU * 100)) + " = " + EA.euros(c.remNetteAvantIR), hypothese: indicatif }
        : { libelle: "Rémunération nette avant impôt", calcul: EA.euros(c.coutRemuneration) + " ÷ " + EA.nombre(1 + TAUX_TNS_EURL, 2) + " = " + EA.euros(c.remNetteAvantIR), hypothese: indicatif });
      l.push({ libelle: "Impôt sur la rémunération", calcul: EA.euros(c.remNetteAvantIR) + " − " + EA.euros(c.fraisPro) + " de frais (" + (c.fraisPro === v("ir_abattement_10_max") ? "plafond de l’abattement de 10" + NBSP + "%" : c.fraisPro === Math.min(c.remNetteAvantIR, v("ir_abattement_10_min")) ? "minimum de l’abattement de 10" + NBSP + "%" : part(Math.round(ABATTEMENT_FRAIS_PRO * 100))) + "), × " + part(p.tmi) + " = " + EA.euros(c.irRem), hypothese: "Hypothèse" + NNBSP + ": tranche choisie appliquée à toute la rémunération" });
    }
    if (c.base15 > 0) { l.push({ libelle: "Impôt sur les sociétés au taux réduit", calcul: EA.euros(c.base15) + " × " + EA.pct(v("is_taux_reduit")) + " = " + EA.euros(c.is15), cle: "is_plafond_reduit" }); }
    if (c.base25 > 0) { l.push({ libelle: "Impôt sur les sociétés au taux normal", calcul: EA.euros(c.base25) + " × " + EA.pct(v("is_taux_normal")) + " = " + EA.euros(c.is25), cle: "is_taux_normal" }); }
    if (c.dividendesBruts > 0) {
      l.push({ libelle: "Dividendes versés", calcul: EA.euros(c.beneficeAvantIS) + " − " + EA.euros(c.is) + " = " + EA.euros(c.dividendesBruts) });
      if (c.divPS > 0) { l.push({ libelle: "Prélèvements sociaux sur les dividendes", calcul: EA.euros(c.divPS) + " × " + EA.pct(v("pfu_taux_ps")) + " = " + EA.euros(c.psDiv), cle: "pfu_taux_ps" }); }
      if (c.divTNS > 0) {
        l.push({ libelle: "Dividendes au-delà du seuil de " + part(v("dividendes_tns_seuil_capital")), calcul: EA.euros(c.dividendesBruts) + " − " + EA.euros(c.divPS) + " = " + EA.euros(c.divTNS), cle: "dividendes_tns_seuil_capital" });
        l.push({ libelle: "Cotisations sur cette part", /* La division reste écrite : le taux arrondi (43,06 %) ne redonnerait pas le montant au centime. */
          calcul: EA.euros(c.divTNS) + " × " + (p.tauxCotisations === null ? part(TAUX_TNS_EURL * 100) : "(" + part(p.tauxCotisations) + " ÷ " + part(100 - p.tauxCotisations) + ")") + " = " + EA.euros(c.cotisTnsDiv),
          hypothese: p.tauxCotisations === null ? indicatif : "Hypothèse" + NNBSP + ": taux que vous avez saisi, ramené au net, soit " + part(tauxSurDividendes(p) * 100) });
      }
      l.push(p.optionFiscale === "pfu"
        ? { libelle: "Impôt sur les dividendes au PFU", calcul: EA.euros(c.dividendesBruts) + " × " + EA.pct(v("pfu_taux_ir")) + " = " + EA.euros(c.irDiv), cle: "pfu_taux_ir" }
        : { libelle: "Impôt sur les dividendes au barème", calcul: "Après abattement de " + part(v("dividendes_abattement_bareme")) + " et CSG déductible, × " + part(p.tmi) + " = " + EA.euros(c.irDiv) + ". Hypothèse" + NNBSP + ": tranche choisie appliquée à tous les dividendes", cle: "dividendes_abattement_bareme" });
    }
    l.push({ libelle: "Net disponible", calcul: EA.euros(c.remNetteApresIR) + " de rémunération + " + EA.euros(c.divNetApresIR) + " de dividendes = " + EA.euros(c.netDisponible) });
    return l;
  }

  /* Explication à remettre au client, le dirigeant : phrases fixes, montants du calcul arrondis à l’euro. */
  function lectureClient(r) {
    var p = r.parametres, c = r.choix, sasu = p.statut === "sasu";
    var phrases = ["Votre société peut consacrer " + entiers(p.benefice) + " à votre rémunération et à vos dividendes. " +
      (c.partRemuneration === 100 ? "Ici, tout part en rémunération." : (c.partRemuneration === 0 ? "Ici, tout part en dividendes, une fois l’impôt de la société payé."
        : "Ici, " + part(c.partRemuneration) + " partent en rémunération. Le reste est versé en dividendes, une fois l’impôt de la société payé.")),
    "Cotisations et impôts en prennent environ " + entiers(c.totalPrelevements) + ". Il vous reste environ " + entiers(c.netDisponible) + "."];
    phrases.push("Avec la même somme, tout en rémunération vous laisserait environ " + entiers(r.toutRemuneration.netDisponible) + ", et tout en dividendes environ " + entiers(r.toutDividendes.netDisponible) + ".");
    phrases.push(sasu ? "Le montant net ne dit pas tout" + NNBSP + ": vos dividendes ne vous donnent ni trimestre de retraite ni indemnités en cas d’arrêt de travail."
      : (c.divTNS > 0 ? "Une partie de vos dividendes, " + entiers(c.divTNS) + ", supporte des cotisations sociales, car elle dépasse " + part(v("dividendes_tns_seuil_capital")) + " de votre capital et des sommes laissées en compte courant."
        : "Vos dividendes supporteraient des cotisations sociales s’ils dépassaient " + part(v("dividendes_tns_seuil_capital")) + " de votre capital et des sommes laissées en compte courant."));
    var verifier = ["Votre impôt réel" + NNBSP + ": le calcul applique " + part(p.tmi) + " à " + assiette(p) + ", alors que l’impôt augmente par paliers et dépend de votre foyer.",
      p.tauxCotisations === null ? "Vos cotisations réelles, estimées ici avec un taux moyen." : "Vos cotisations réelles, calculées ici avec le taux saisi de " + part(p.tauxCotisations) + " du coût total" +
        (r.toutDividendes.divTNS > 0 ? ". Pour les dividendes soumis à cotisations, il équivaut à " + part(tauxSurDividendes(p) * 100) + " de leur montant." : ".")];
    verifier.push(sasu && c.partRemuneration === 0 ? "Votre protection sociale sans rémunération, et la cotisation maladie qui peut alors vous être demandée." : "Votre protection sociale" + NNBSP + ": retraite, arrêt de travail, prévoyance.");
    if (c.base15 > 0) { verifier.push("Le droit de votre société au taux réduit d’impôt de " + part(v("is_taux_reduit")) + ", retenu dans ce calcul."); }
    return {
      titre: "Avec cette répartition, il vous resterait environ " + entiers(c.netDisponible) + ".",
      paragraphes: phrases, verifier: verifier,
      reserve: "Estimation indicative" + (p.tauxCotisations === null ? ", avec des taux de cotisations moyens" : "") + ". Elle ne remplace pas l’étude de votre dossier."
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
      var c = r.choix, sRem = r.toutRemuneration, sDiv = r.toutDividendes;
      var libStatut = p.statut === "sasu" ? "président de SASU ou de SAS" : "gérant majoritaire, travailleur non salarié (TNS)";
      var libOpt = p.optionFiscale === "pfu" ? "PFU à " + EA.pct(v("pfu_taux_global")) : "barème progressif";
      var tableau = function (titre, colonnes, scenarios) {
        var ligne = function (libelle, champ, format, gras) {
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, gras ? EA.el("strong", null, libelle) : libelle),
            scenarios.map(function (s) {
              var t = format(s[champ]);
              return EA.el("td", { "class": "nombre" }, gras ? EA.el("strong", null, t) : t);
            })
          );
        };
        return EA.el("table", null,
          EA.el("caption", null, titre),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Poste"),
            colonnes.map(function (t) { return EA.el("th", { scope: "col", "class": "nombre" }, t); })
          )),
          EA.el("tbody", null, [
            ligne("Cotisations sur la rémunération (indicatif)", "cotisRem", EA.euros),
            ligne("Rémunération nette avant impôt", "remNetteAvantIR", EA.euros),
            ligne("Impôt sur la rémunération, estimé", "irRem", EA.euros),
            ligne("Impôt sur les sociétés", "is", EA.euros),
            ligne("Dividendes bruts", "dividendesBruts", EA.euros),
            ligne("Prélèvements sur dividendes", "prelevementsDiv", EA.euros),
            ligne("Net disponible", "netDisponible", EA.euros, true),
            ligne("Taux de prélèvement global", "tauxPrelevementGlobal", EA.pct)
          ])
        );
      };
      noeuds.push(EA.el("p", { "class": "grand" }, "Il vous reste environ " + entiers(c.netDisponible) + " sur " + entiers(p.benefice)));
      noeuds.push(EA.el("p", null,
        [[sDiv, 0, "tout en dividendes"], [sRem, 100, "tout en rémunération"]].filter(function (x) { return c.partRemuneration !== x[1]; }).map(function (x) {
          var d = Math.round(c.netDisponible - x[0].netDisponible);
          return d === 0 ? "autant que " + x[2] : entiers(Math.abs(d)) + (d > 0 ? " de plus que " : " de moins que ") + x[2];
        }).join(" et ").replace(/^/, "C’est ") + ". Cotisations et impôts prennent ",
        EA.el("strong", null, EA.pct(c.tauxPrelevementGlobal)),
        " de la somme."
      ));

      /* Deux tableaux de deux et trois colonnes : tout se lit sur un téléphone sans défiler. */
      var tableaux = plier([
        tableau("Votre répartition" + NNBSP + ": " + part(c.partRemuneration) + " de rémunération", ["Montant"], [c]),
        tableau("Les deux extrêmes", ["Tout en rémunération", "Tout en dividendes"], [sRem, sDiv])
      ]);

      if (p.statut === "eurl" && c.divTNS > 0) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "En EURL, " + EA.euros(c.divTNS) + " de dividendes dépassent 10" + NBSP + "% de votre capital et compte courant" + NNBSP + ": cette fraction supporte les cotisations sociales TNS (estimées à " + EA.euros(c.cotisTnsDiv) + ", " + (p.tauxCotisations === null ? "au taux moyen de " + part(TAUX_TNS_EURL * 100) : "soit " + part(tauxSurDividendes(p) * 100) + " de cette somme d’après votre taux") + ") au lieu des " + EA.pct(v("pfu_taux_ps")) + " de prélèvements sociaux."));
      }
      if (depasseTranche(r)) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Pour une part fiscale, vos dividendes ne tiennent pas tous dans la tranche à " + part(p.tmi) + NNBSP + ": un seul taux donne un résultat faux. Votre impôt réel peut être plus élevé ou plus bas. Calculez-le avec le barème complet avant de choisir."));
      }
      if (p.statut === "sasu" && c.partRemuneration === 0) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "En SASU sans rémunération, les dividendes ne valident aucun trimestre de retraite et peuvent exposer à la cotisation subsidiaire maladie (PUMA)."));
      }
      noeuds.push(EA.el("p", { "class": "aide" }, "Calcul pour un " + libStatut + ", dividendes au " + libOpt + ". Estimation indicative" + NNBSP + ": votre tranche de " + p.tmi + NBSP + "% est appliquée à " + assiette(p) + ", sans tenir compte des paliers du barème, du quotient familial ni des autres revenus du foyer."), tableaux);
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), courbe: courbe(r), origines: origines(r), client: lectureClient(r),
        montant: { nom: "Net disponible", valeur: Math.round(r.choix.netDisponible), format: EA.eurosEntiers } });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    if (!f) { return; }   // moteur chargé seul par l’accueil
    function basculeCapital() {
      var eurl = f.statut.value === "eurl";
      document.getElementById("champ-capital").hidden = !eurl;
      f.capital.required = eurl;   // vidé, il donnerait un seuil de 10 % nul
    }
    Array.prototype.forEach.call(f.statut, function (el) { el.addEventListener("change", basculeCapital); });
    basculeCapital();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var p = {
        benefice: parseFloat(f.benefice.value),
        statut: f.statut.value,
        partRemuneration: parseFloat(f.partRemuneration.value),
        optionFiscale: f.optionFiscale.value,
        tmi: parseFloat(f.tmi.value),
        tauxReduitIS: f.tauxReduitIS.checked,
        capital: parseFloat(f.capital.value) || 0,
        tauxCotisations: f.tauxCotisations && f.tauxCotisations.value !== "" ? parseFloat(f.tauxCotisations.value) : null
      };
      rendre(calculer(p), p);
    });
  });

  window.EA_REM_DIV = { calculer: calculer, depasseTranche: depasseTranche, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient };
  window.EA_EXEMPLES = [
    { label: "SASU · 60 k€", valeurs: { benefice: "60000", statut: "sasu", partRemuneration: "60", tmi: "11" } },
    { label: "EURL · 100 k€", valeurs: { benefice: "100000", statut: "eurl", partRemuneration: "70", tmi: "30", capital: "10000" } },
    { label: "SAS · 250 k€", valeurs: { benefice: "250000", statut: "sasu", partRemuneration: "40", tmi: "41" } }
  ];
  window.EA_CURSEURS = {
    benefice: function (lire) { return [0, Math.max(300000, Math.ceil(Number(lire("benefice")) / 100000) * 100000 || 0), 1000]; },
    partRemuneration: function () { return [0, 100, 1]; }
  };
})();
