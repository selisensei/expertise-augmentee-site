(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  function val(cle, defaut) {
    try {
      return EA.c(cle).valeur;
    } catch (_e) {
      return defaut;
    }
  }

  function centimes(x) {
    return Math.round(x * 100 + 1e-9) / 100;
  }

  function el(tag, attrs, enfants) {
    var noeud = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "className") {
          noeud.className = attrs[k];
        } else if (k === "textContent") {
          noeud.textContent = attrs[k];
        } else {
          noeud.setAttribute(k, attrs[k]);
        }
      });
    }
    if (enfants) {
      enfants.forEach(function (enfant) {
        if (enfant == null) { return; }
        if (typeof enfant === "string") {
          noeud.appendChild(document.createTextNode(enfant));
        } else {
          noeud.appendChild(enfant);
        }
      });
    }
    return noeud;
  }

  function datePointMortTexte(jours) {
    if (!Number.isFinite(jours) || jours <= 0) {
      return "Dès le 1er janvier";
    }
    if (jours > 365) {
      return "Non atteint sur l’exercice (> 365 jours)";
    }
    var n = Math.max(1, Math.min(365, Math.ceil(jours)));
    /* Année type non bissextile (365 jours) démarrant au 1er janvier */
    var d = new Date(Date.UTC(2026, 0, n));
    var j = d.getUTCDate();
    return (j === 1 ? "1er" : String(j)) + NBSP + MOIS[d.getUTCMonth()];
  }

  function calculer(p) {
    if (!Number.isFinite(p.ca) || p.ca <= 0) {
      return { erreur: "Indiquez un chiffre d’affaires HT annuel strictement positif." };
    }
    if (!Number.isFinite(p.chargesVariables) || p.chargesVariables < 0) {
      return { erreur: "Indiquez des charges variables positives ou nulles." };
    }
    var modeCv = p.modeCv || "euros";
    if (modeCv === "pct" && p.chargesVariables >= 100) {
      return { erreur: "Les charges variables doivent rester inférieures à 100 % du chiffre d’affaires pour dégager une marge." };
    }
    if (!Number.isFinite(p.chargesFixes) || p.chargesFixes < 0) {
      return { erreur: "Indiquez des charges fixes annuelles positives ou nulles." };
    }
    if (!Number.isFinite(p.delaiClients) || p.delaiClients < 0 || p.delaiClients > 365) {
      return { erreur: "Indiquez un délai clients valide (0 à 365 jours)." };
    }
    if (!Number.isFinite(p.delaiFournisseurs) || p.delaiFournisseurs < 0 || p.delaiFournisseurs > 365) {
      return { erreur: "Indiquez un délai fournisseurs valide (0 à 365 jours)." };
    }
    if (!Number.isFinite(p.joursStock) || p.joursStock < 0 || p.joursStock > 365) {
      return { erreur: "Indiquez une rotation de stock valide (0 à 365 jours)." };
    }
    if (!Number.isFinite(p.tauxTva) || p.tauxTva < 0 || p.tauxTva > 30) {
      return { erreur: "Indiquez un taux de TVA moyen valide." };
    }

    /* Facultatifs : retard des clients à tester (15 jours par défaut) et résultat visé (0 par défaut). */
    var retardTeste = p.retardTeste === undefined || p.retardTeste === null ? 15 : p.retardTeste;
    if (!Number.isInteger(retardTeste) || retardTeste < 1 || retardTeste > 365) { return { erreur: "Indiquez un retard de 1 à 365 jours entiers." }; }
    var resultatVise = p.resultatVise == null ? 0 : p.resultatVise;
    if (!(resultatVise >= 0 && Number.isFinite(resultatVise))) { return { erreur: "Indiquez un résultat visé positif ou nul." }; }

    var cvEuros = modeCv === "pct" ? centimes(p.ca * p.chargesVariables / 100) : centimes(p.chargesVariables);
    var mcv = centimes(p.ca - cvEuros);
    if (mcv <= 0) {
      return { erreur: "La marge sur coûts variables est nulle ou négative : le seuil de rentabilité ne peut pas être atteint." };
    }

    var tauxMcv = Math.round((mcv / p.ca) * 10000) / 100;
    var seuilRentabilite = centimes(p.chargesFixes / (mcv / p.ca));
    /* La première journée qui couvre les charges se calcule avant l’arrondi d’affichage.
       En centimes, une égalité exacte ne déborde pas sur le lendemain. */
    var pointExact = Math.round(p.chargesFixes * 100) * 365 / Math.round(mcv * 100);
    var pointMortJours = Math.round(pointExact * 10) / 10;
    var margeSecurite = centimes(p.ca - seuilRentabilite);
    var datePointMort = datePointMortTexte(pointExact);
    var indiceSecurite = Math.round((margeSecurite / p.ca) * 10000) / 100;
    var resultatExploitation = centimes(mcv - p.chargesFixes);

    var coeffTva = 1 + p.tauxTva / 100;
    var creancesClients = centimes(p.ca * coeffTva * p.delaiClients / 365);
    var baseStock = cvEuros > 0 ? cvEuros : p.ca;
    var stocks = centimes(baseStock * p.joursStock / 365);
    var dettesFournisseurs = centimes(cvEuros * coeffTva * p.delaiFournisseurs / 365);
    var bfr = centimes(creancesClients + stocks - dettesFournisseurs);
    var bfrJoursCa = Math.round(((bfr / p.ca) * 365) * 10) / 10;

    var retardStressJours = retardTeste;
    var creancesStress = centimes(p.ca * coeffTva * (p.delaiClients + retardStressJours) / 365);
    var impactCashStress = centimes(creancesStress - creancesClients);
    var bfrStress = centimes(bfr + impactCashStress);
    var bfrStressJoursCa = Math.round(((bfrStress / p.ca) * 365) * 10) / 10;

    var delaiMaxLegal = val("delai_max_jours", 60);
    var alerteDelaiLegal = p.delaiClients > delaiMaxLegal || p.delaiFournisseurs > delaiMaxLegal;

    return {
      modeCv: modeCv,
      ca: centimes(p.ca),
      chargesVariables: cvEuros,
      chargesFixes: centimes(p.chargesFixes),
      mcv: mcv,
      tauxMcv: tauxMcv,
      seuilRentabilite: seuilRentabilite,
      resultatVise: resultatVise,
      caVise: centimes((p.chargesFixes + resultatVise) / (mcv / p.ca)),
      pointMortJours: pointMortJours,
      datePointMort: datePointMort,
      margeSecurite: margeSecurite,
      indiceSecurite: indiceSecurite,
      resultatExploitation: resultatExploitation,
      tauxTva: p.tauxTva,
      delaiClients: p.delaiClients,
      delaiFournisseurs: p.delaiFournisseurs,
      joursStock: p.joursStock,
      creancesClients: creancesClients,
      creancesStress: creancesStress,
      stocks: stocks,
      dettesFournisseurs: dettesFournisseurs,
      bfr: bfr,
      bfrJoursCa: bfrJoursCa,
      stress: {
        retardJours: retardStressJours,
        delaiClientsStress: p.delaiClients + retardStressJours,
        creancesStress: creancesStress,
        impactCash: impactCashStress,
        bfrStress: bfrStress,
        bfrStressJoursCa: bfrStressJoursCa
      },
      delaiMaxLegal: delaiMaxLegal,
      alerteDelaiLegal: alerteDelaiLegal
    };
  }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }
  function jours(n) { return EA.nombre(n, n % 1 ? 1 : 0) + NBSP + "jour" + (n > 1 ? "s" : ""); }

  /* Marge et charges fixes quand le chiffre d’affaires varie, à taux de charges variables constant. */
  function courbe(r) {
    if (r.seuilRentabilite <= 0) { return null; }
    var part = r.chargesVariables / r.ca * 100, max = Math.max(r.ca * 1.25, r.seuilRentabilite * 1.25), xs = [r.ca];
    for (var i = 1; i <= 40; i += 1) { xs.push(max * i / 40); }
    xs.sort(function (a, b) { return a - b; });
    var marge = [[0, 0]], fixes = [[0, r.chargesFixes]];
    xs.forEach(function (x) {
      var s = calculer({ ca: x, modeCv: "pct", chargesVariables: part, chargesFixes: r.chargesFixes,
        delaiClients: r.delaiClients, delaiFournisseurs: r.delaiFournisseurs, joursStock: r.joursStock, tauxTva: r.tauxTva });
      if (s.erreur) { return; }
      marge.push([x, s.mcv]);
      fixes.push([x, s.chargesFixes]);
    });
    return {
      titre: "À partir de quand les charges fixes sont couvertes",
      axe: "Par an, selon le chiffre d’affaires HT, charges variables à " + EA.pct(part),
      resume: "Marge et charges fixes selon le chiffre d’affaires. À " + entiers(r.ca) + NNBSP + ": marge de " + entiers(r.mcv) + ", charges fixes de " + entiers(r.chargesFixes) + ".",
      x: r.ca,
      series: [{ nom: "Marge", points: marge }, { nom: "Charges fixes", points: fixes }],
      bascule: { x: r.seuilRentabilite, texte: "Les deux lignes se croisent à " + entiers(r.seuilRentabilite) + " de chiffre d’affaires" + NNBSP + ": c’est le seuil de rentabilité." },
      /* Charges saisies en euros : elles ne suivraient pas le chiffre d’affaires choisi sur la courbe. */
      champ: r.modeCv === "pct" ? "ca" : null,
      versChamp: function (x) { return Math.max(1000, Math.round(x / 1000) * 1000); }
    };
  }

  /* Deux questions, deux figures : à partir de quel chiffre d’affaires on gagne, et combien d’argent les délais bloquent. */
  function figures(r) {
    var seuil = r.seuilRentabilite > 0 ? {
      type: "jauge",
      titre: "Votre chiffre d’affaires face au seuil de rentabilité",
      nom: "Prévu sur l’année",
      valeur: r.ca,
      seuils: [{ x: r.seuilRentabilite, nom: "Seuil de rentabilité" }],
      format: entiers,
      note: r.pointMortJours > 0 && r.margeSecurite >= 0 ? "Avec des ventes régulières, vous gagnez de l’argent à partir du " + r.datePointMort + "."
        : "Sous ce seuil, l’activité perd de l’argent."
    } : null;
    var bfr = Math.max(r.creancesClients, r.stocks, r.dettesFournisseurs) > 0 ? {
      type: "barres",
      titre: "L’argent bloqué par les délais de paiement",
      lignes: [
        { nom: "Vos clients vous doivent", valeur: r.creancesClients },
        { nom: "Votre stock", valeur: r.stocks },
        { nom: "Vous devez à vos fournisseurs", valeur: r.dettesFournisseurs, cle: true }
      ].filter(function (l) { return l.valeur > 0; }),
      note: Math.round(r.bfr) === 0 ? "Les montants s’équilibrent" + NNBSP + ": rien à avancer."
        : r.bfr > 0 ? "Il reste " + entiers(r.bfr) + " à avancer" + NNBSP + ": c’est le besoin en fonds de roulement. Il monte à " + entiers(r.stress.bfrStress) + " si vos clients paient " + jours(r.stress.retardJours) + " plus tard."
        : "Vos fournisseurs financent " + entiers(-r.bfr) + " de votre trésorerie."
    } : null;
    return [seuil, bfr].filter(Boolean);
  }

  function origines(r) {
    var ttc = " × " + EA.nombre(1 + r.tauxTva / 100, r.tauxTva % 1 ? 3 : 2);
    var vise = r.resultatVise > 0 ? [{ libelle: "Chiffre d’affaires pour le résultat visé", calcul: "(" + EA.euros(r.chargesFixes) + " + " + EA.euros(r.resultatVise) + ") ÷ (" + EA.euros(r.mcv) + " ÷ " + EA.euros(r.ca) + ") = " + EA.euros(r.caVise), hypothese: "Hypothèse" + NNBSP + ": résultat visé que vous avez saisi" }] : [];
    var tva = { "20": "tva_taux_normal", "10": "tva_taux_intermediaire", "5.5": "tva_taux_reduit" }[String(r.tauxTva)];
    var base = r.chargesVariables > 0 ? r.chargesVariables : r.ca;
    return [
      { libelle: "Marge sur coûts variables", calcul: EA.euros(r.ca) + " − " + EA.euros(r.chargesVariables) + " = " + EA.euros(r.mcv) + ", soit " + EA.pct(r.tauxMcv) + " du chiffre d’affaires", hypothese: "Montants saisis" + NNBSP + ": chiffre d’affaires et charges variables" },
      { libelle: "Seuil de rentabilité", calcul: EA.euros(r.chargesFixes) + " ÷ (" + EA.euros(r.mcv) + " ÷ " + EA.euros(r.ca) + ") = " + EA.euros(r.seuilRentabilite) },
      { libelle: "Point mort", calcul: EA.euros(r.seuilRentabilite) + " ÷ " + EA.euros(r.ca) + " × 365 = " + EA.nombre(r.pointMortJours, 1) + NBSP + "jours", hypothese: "Hypothèse" + NNBSP + ": activité régulière sur une année de 365 jours" },
      { libelle: "Créances clients", calcul: EA.euros(r.ca) + ttc + " × " + jours(r.delaiClients) + " ÷ 365 = " + EA.euros(r.creancesClients), cle: tva, hypothese: "Sans TVA, selon votre choix" },
      { libelle: "Stock", calcul: EA.euros(base) + " × " + jours(r.joursStock) + " ÷ 365 = " + EA.euros(r.stocks), hypothese: "Durée saisie, appliquée " + (r.chargesVariables > 0 ? "aux charges variables" : "au chiffre d’affaires, faute de charges variables") },
      { libelle: "Dettes fournisseurs", calcul: EA.euros(r.chargesVariables) + ttc + " × " + jours(r.delaiFournisseurs) + " ÷ 365 = " + EA.euros(r.dettesFournisseurs), cle: tva, hypothese: "Sans TVA, selon votre choix" },
      { libelle: "Besoin en fonds de roulement", calcul: EA.euros(r.creancesClients) + " + " + EA.euros(r.stocks) + " − " + EA.euros(r.dettesFournisseurs) + " = " + EA.euros(r.bfr) },
      { libelle: "Effet d’un retard des clients", calcul: EA.euros(r.creancesStress) + " − " + EA.euros(r.creancesClients) + " = " + EA.euros(r.stress.impactCash), hypothese: "Hypothèse" + NNBSP + ": tous les clients paient " + jours(r.stress.retardJours) + " plus tard" }
    ].concat(vise);
  }

  /* Explication à remettre au client : phrases fixes, montants du calcul arrondis à l’euro. */
  function lectureClient(r) {
    var manque = r.margeSecurite < 0, pour100 = EA.nombre(r.tauxMcv, r.tauxMcv % 1 ? 2 : 0) + NBSP + "€";
    var sansFixes = r.chargesFixes === 0;
    var phrases = ["Sur 100" + NBSP + "€ de ventes hors taxes, il vous reste " + pour100 + " après les dépenses qui suivent les ventes, comme les achats. " + (sansFixes ? "Vous n’indiquez aucune charge fixe à payer avec cette marge." : "Cette marge doit payer vos charges fixes" + NNBSP + ": " + entiers(r.chargesFixes) + " par an.")];
    if (!sansFixes) { phrases.push(manque
      ? "Vous prévoyez " + entiers(r.ca) + " de ventes. Il en faudrait " + entiers(r.seuilRentabilite) + NNBSP + ": avec ces chiffres, l’année se termine sur une perte d’environ " + entiers(-r.resultatExploitation) + "."
      : "Vous prévoyez " + entiers(r.ca) + " de ventes, soit " + entiers(r.margeSecurite) + " de plus que ce minimum." +
        (r.pointMortJours > 0 && r.margeSecurite >= 0 ? " Avec des ventes régulières, vos charges de l’année sont couvertes vers le " + r.datePointMort + "." : "")); }
    phrases.push(Math.round(r.bfr) === 0 ? "Vos encaissements et vos règlements s’équilibrent" + NNBSP + ": aucune avance à prévoir."
      : r.bfr > 0
      ? "Vos clients paient en " + jours(r.delaiClients) + " et vous réglez vos fournisseurs en " + jours(r.delaiFournisseurs) + ". " + (r.stocks > 0 ? "Avec votre stock, ce" : "Ce") + " décalage vous oblige à avancer environ " + entiers(r.bfr) + "."
      : "Vous encaissez vos clients avant de régler vos fournisseurs. Ce décalage laisse environ " + entiers(-r.bfr) + " à votre disposition, de façon provisoire.");
    phrases.push("Si tous vos clients payaient " + jours(r.stress.retardJours) + " plus tard, il faudrait trouver environ " + entiers(r.stress.impactCash) + " de plus.");
    var verifier = ["Le partage entre charges fixes et charges qui suivent les ventes" + NNBSP + ": il change directement le résultat.",
      "Les périodes creuses" + NNBSP + ": le calcul suppose la même activité toute l’année."];
    if (r.alerteDelaiLegal) { verifier.push("Les délais de paiement" + NNBSP + ": la moyenne dépasse " + r.delaiMaxLegal + NBSP + "jours, le maximum à compter de la facture dans le cas général. Vérifiez le contrat et les règles de votre secteur."); }
    verifier.push("Les remboursements d’emprunt, vos prélèvements personnels et l’impôt, à ajouter s’ils ne sont pas dans les charges indiquées.");
    return {
      titre: manque ? "Il vous manque " + entiers(-r.margeSecurite) + " de ventes pour couvrir vos charges." : sansFixes ? "Sans charge fixe, chaque vente vous rapporte." : "Vos charges sont couvertes à partir de " + entiers(r.seuilRentabilite) + " de ventes par an.",
      paragraphes: phrases, verifier: verifier,
      reserve: "Estimation indicative d’après les chiffres donnés. Elle ne remplace pas l’étude de votre dossier."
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

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu");
    var res = document.getElementById("resultat");
    zone.replaceChildren();

    if (r.erreur) {
      zone.appendChild(el("p", { className: "alerte", role: "alert", textContent: r.erreur }));
      res.hidden = false;
      res.focus();
      return;
    }

    zone.appendChild(el("p", {
      className: "grand",
      textContent: r.margeSecurite < 0
        ? "Il manque " + entiers(-r.margeSecurite) + " de chiffre d’affaires pour l’équilibre"
        : r.seuilRentabilite === 0 ? "Aucune charge fixe à couvrir" + NNBSP + ": équilibre dès la première vente" : "Équilibre atteint à " + entiers(r.seuilRentabilite) + " de chiffre d’affaires HT"
    }));

    var resume = (r.seuilRentabilite === 0 ? "" : r.margeSecurite < 0 ? "Avec ces chiffres, l’équilibre n’est pas atteint dans l’année. "
      : "Avec des ventes régulières, vous l’atteignez vers le " + r.datePointMort + ". ") +
      (Math.round(r.bfr) === 0 ? "Vos délais de paiement s’équilibrent" + NNBSP + ": rien à avancer."
        : r.bfr > 0 ? "Vos délais de paiement vous obligent à avancer " + entiers(r.bfr) + " (besoin en fonds de roulement, BFR)."
        : "Vos délais de paiement laissent " + entiers(-r.bfr) + " à votre disposition, de façon provisoire.");
    if (r.resultatVise > 0) { resume += " Pour dégager " + entiers(r.resultatVise) + " de résultat, il faut " + entiers(r.caVise) + " de chiffre d’affaires" + (r.caVise > r.ca ? ", soit " + entiers(r.caVise - r.ca) + " de plus que prévu." : "" + NNBSP + ": votre prévision suffit."); }
    zone.appendChild(el("p", { textContent: resume }));

    zone.appendChild(el("ul", { className: "chiffres" }, [
      el("li", null, [
        el("strong", { textContent: EA.euros(r.seuilRentabilite) }),
        "Seuil de rentabilité annuel HT (" + r.datePointMort + ")"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.margeSecurite) }),
        (r.margeSecurite >= 0 ? "Marge de sécurité (" : "Déficit avant équilibre (") + EA.pct(r.indiceSecurite) + ")"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.bfr) }),
        "Besoin en fonds de roulement (" + EA.nombre(r.bfrJoursCa, 1) + " jours de chiffre d’affaires)"
      ]),
      el("li", null, [
        el("strong", { textContent: "+" + EA.euros(r.stress.impactCash) }),
        "Trésorerie à trouver si vos clients paient " + jours(r.stress.retardJours) + " plus tard"
      ])
    ]));

    if (r.margeSecurite < 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Vous prévoyez " + EA.euros(r.ca) + " de ventes hors taxes, et il en faut " + EA.euros(r.seuilRentabilite) + " pour couvrir vos charges fixes. Il manque " +
          EA.euros(Math.abs(r.margeSecurite)) + ". Le résultat d’exploitation serait d’environ " + EA.euros(r.resultatExploitation) + "."
      }));
    }

    if (r.alerteDelaiLegal) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Un délai moyen dépasse " + r.delaiMaxLegal + NBSP + "jours. Cette moyenne ne suffit pas à établir un manquement. " +
          "Vérifiez pour chaque facture si le délai convenu dépasse le maximum fixé par l’article L.441-10 du Code de commerce. " +
          "Sous conditions, le contrat peut prévoir " + val("delai_fdm_jours", 45) + NBSP + "jours fin de mois. Certains secteurs ont des règles particulières."
      }));
      zone.appendChild(el("p", {
        textContent: "En cas de manquement, l’article L.441-16 prévoit une sanction. " +
          "La DGCCRF peut prononcer une amende, jusqu’à 2 millions d’euros pour une personne morale."
      }));
    }

    var stress = el("p", {
      className: "carte",
      textContent: "Si vos clients paient " + jours(r.stress.retardJours) + " plus tard, soit " + jours(r.stress.delaiClientsStress) + " en tout, les créances clients passent de " + EA.euros(r.creancesClients) + " à " +
        EA.euros(r.stress.creancesStress) + ", ce qui mobilise " + EA.euros(r.stress.impactCash) +
        " de trésorerie en plus et porte le besoin en fonds de roulement à " + EA.euros(r.stress.bfrStress) + " (" +
        EA.nombre(r.stress.bfrStressJoursCa, 1) + " jours de chiffre d’affaires)."
    });

    function ligne(lib, valeur, detail, gras) {
      return el("tr", null, [
        el("th", { scope: "row" }, [gras ? el("strong", { textContent: lib }) : lib]),
        el("td", { className: "nombre" }, [gras ? el("strong", { textContent: valeur }) : valeur]),
        el("td", { textContent: detail })
      ]);
    }

    var tbody = el("tbody", null, [
      ligne("Chiffre d’affaires annuel HT", EA.euros(r.ca), "Base 12 mois / 365 jours", false),
      ligne("Charges variables annuelles HT", EA.euros(r.chargesVariables), EA.pct(100 - r.tauxMcv) + " du chiffre d’affaires", false),
      ligne("Marge sur coûts variables", EA.euros(r.mcv), EA.pct(r.tauxMcv) + " du chiffre d’affaires", false),
      ligne("Charges fixes annuelles HT", EA.euros(r.chargesFixes), "Coûts de structure à couvrir", false),
      ligne("Résultat prévisionnel", EA.euros(r.resultatExploitation), "Marge moins charges fixes", false),
      ligne("Seuil de rentabilité", EA.euros(r.seuilRentabilite), "Charges fixes ÷ taux de marge", true),
      ligne("Point mort (jour où l’équilibre est atteint)", r.margeSecurite < 0 ? "Au-delà d’un an" : EA.nombre(r.pointMortJours, 1) + " jours", r.datePointMort, false),
      ligne("Marge de sécurité", EA.euros(r.margeSecurite), EA.pct(r.indiceSecurite) + " du chiffre d’affaires", false),
      ligne("Créances clients (TTC, TVA " + EA.pct(r.tauxTva) + ")", EA.euros(r.creancesClients), "Payées en " + jours(r.delaiClients), false),
      ligne("Stock moyen (HT)", EA.euros(r.stocks), jours(r.joursStock) + (r.chargesVariables > 0 ? " de charges variables" : " de chiffre d’affaires"), false),
      ligne("Dettes fournisseurs (TTC, TVA " + EA.pct(r.tauxTva) + ")", "−" + EA.euros(r.dettesFournisseurs), "Réglées en " + jours(r.delaiFournisseurs), false),
      ligne("Besoin en fonds de roulement (BFR)", EA.euros(r.bfr), EA.nombre(r.bfrJoursCa, 1) + " jours de chiffre d’affaires", true),
      ligne("Le même besoin, avec " + jours(r.stress.retardJours) + " de retard des clients", EA.euros(r.stress.bfrStress), EA.euros(r.stress.impactCash) + " de plus", true)
    ]);

    var table = el("table", null, [
      el("caption", { textContent: "Du chiffre d’affaires au besoin de trésorerie" }),
      el("thead", null, [
        el("tr", null, [
          el("th", { scope: "col", textContent: "Indicateur" }),
          el("th", { scope: "col", className: "nombre", textContent: "Valeur" }),
          el("th", { scope: "col", textContent: "Détail" })
        ])
      ]),
      tbody
    ]);
    [].concat(plier([table, stress])).forEach(function (n) { zone.appendChild(n); });

    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), courbe: courbe(r), origines: origines(r), client: lectureClient(r),
        montant: { nom: "Seuil de rentabilité", valeur: Math.round(r.seuilRentabilite), format: EA.eurosEntiers } });
    }

    res.hidden = false;
    res.focus();
  }

  /* Réglage facultatif : champ vide ou absent, null. */
  function facultatif(id) {
    var n = document.getElementById(id), x = n && n.value !== undefined ? String(n.value).replace(",", ".").trim() : "";
    return x === "" ? null : Number(x);
  }

  function lireParametres() {
    return {
      ca: Number(String(document.getElementById("ca").value).replace(",", ".")),
      modeCv: document.getElementById("mode_cv").value,
      chargesVariables: Number(String(document.getElementById("charges_variables").value).replace(",", ".")),
      chargesFixes: Number(String(document.getElementById("charges_fixes").value).replace(",", ".")),
      delaiClients: Number(String(document.getElementById("delai_clients").value).replace(",", ".")),
      delaiFournisseurs: Number(String(document.getElementById("delai_fournisseurs").value).replace(",", ".")),
      joursStock: Number(String(document.getElementById("jours_stock").value).replace(",", ".")),
      tauxTva: Number(String(document.getElementById("taux_tva").value).replace(",", ".")),
      retardTeste: facultatif("retard_teste"),
      resultatVise: facultatif("resultat_vise")
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    var modeSel = document.getElementById("mode_cv");
    var lblCv = document.getElementById("label_cv");
    function majLabel() {
      if (!modeSel || !lblCv) { return; }
      lblCv.textContent = modeSel.value === "pct"
        ? "Charges variables (% du chiffre d’affaires)"
        : "Charges variables annuelles HT (€)";
    }
    if (modeSel) {
      modeSel.addEventListener("change", majLabel);
      /* Changement fait à la main : la valeur est convertie. Une simulation restaurée garde la sienne. */
      modeSel.addEventListener("change", function (e) {
        var champ = document.getElementById("charges_variables");
        var ca = Number(document.getElementById("ca").value);
        if (!e.isTrusted || !(ca > 0) || champ.value === "") { return; }
        champ.value = String(modeSel.value === "pct" ? Math.round(Number(champ.value) / ca * 10000) / 100 : Math.round(Number(champ.value) * ca) / 100);
      });
      majLabel();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer(lireParametres()));
    });
  });

  var api = { calculer: calculer, lireParametres: lireParametres, figures: figures, courbe: courbe, origines: origines, lectureClient: lectureClient };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_SR_BFR = api;
  window.EA_EXEMPLES = [
    { label: "Cabinet · 300 k€", valeurs: { ca: "300000", mode_cv: "pct", charges_variables: "5", charges_fixes: "220000", delai_clients: "45", delai_fournisseurs: "30", jours_stock: "0", taux_tva: "20" } },
    { label: "Commerce · 500 k€", valeurs: { ca: "500000", mode_cv: "pct", charges_variables: "60", charges_fixes: "170000", delai_clients: "0", delai_fournisseurs: "30", jours_stock: "45", taux_tva: "20" } },
    { label: "Industrie · 2 M€", valeurs: { ca: "2000000", mode_cv: "pct", charges_variables: "55", charges_fixes: "820000", delai_clients: "60", delai_fournisseurs: "45", jours_stock: "60", taux_tva: "20" } }
  ];
  window.EA_CURSEURS = {
    ca: function (lire) { return [0, Math.max(1000000, Math.ceil(Number(lire("ca")) / 500000) * 500000 || 0), 5000]; },
    charges_fixes: function (lire) { return [0, Math.max(500000, Math.ceil(Number(lire("charges_fixes")) / 250000) * 250000 || 0), 1000]; },
    delai_clients: function () { return [0, 120, 1]; }
  };
})();
