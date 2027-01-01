(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";


  var baremeAbsent = new Error("Un barème nécessaire au calcul est indisponible. Rechargez la page avant de comparer.");
  var tranchesDecalees = new Error("Les tranches d’impôt et le simulateur ne sont pas à jour ensemble. Rechargez la page.");
  function val(cle, temoin) {
    var entree;
    try { entree = EA.c(cle); } catch (_e) { throw baremeAbsent; }
    if (!entree || !Number.isFinite(entree.valeur)) { throw baremeAbsent; }
    /* La bascule annuelle met aussi à jour les quatre anciens repères des tranches (lois_2027.py).
       Une divergence entre scripts bloque le calcul. Le repère ne remplace jamais la donnée vérifiée. */
    if (temoin !== undefined && temoin !== entree.valeur) { throw tranchesDecalees; }
    return entree.valeur;
  }

  /* Cotisations au réel : ordre de grandeur, en part du revenu net (site/donnees.json). */
  function tauxTns() { return val("statut_tns_cotisations_taux_indicatif") / 100; }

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

  function irSurQuotient(q) {
    var t1 = val("ir_tranche_1_max", 11855);
    var t2 = val("ir_tranche_2_max", 30230);
    var t3 = val("ir_tranche_3_max", 86438);
    var t4 = val("ir_tranche_4_max", 185919);
    var tranches = [
      [0, t1, 0],
      [t1, t2, 0.11],
      [t2, t3, 0.30],
      [t3, t4, 0.41],
      [t4, Infinity, 0.45]
    ];
    var total = 0;
    tranches.forEach(function (b) {
      var base = Math.max(0, Math.min(q, b[1]) - b[0]);
      total += base * b[2];
    });
    return total;
  }

  function calculIR2026(rni, couple, parts) {
    var revenu = Math.max(0, rni);
    var baseParts = couple ? 2 : 1;
    var partsEff = Math.max(baseParts, parts);
    var impotSansPlafond = irSurQuotient(revenu / partsEff) * partsEff;
    var impotBase = irSurQuotient(revenu / baseParts) * baseParts;
    var demiPartsSupp = Math.max(0, (partsEff - baseParts) * 2);
    var plafondGain = demiPartsSupp * val("ir_plafond_demi_part");
    var impotBrut = (impotBase - impotSansPlafond) > plafondGain + 1e-6
      ? (impotBase - plafondGain)
      : impotSansPlafond;
    var forfait = couple ? val("ir_decote_couple") : val("ir_decote_seul");
    var tauxDec = val("ir_decote_taux") / 100;
    var decote = Math.max(0, forfait - impotBrut * tauxDec);
    return Math.max(0, Math.round(impotBrut - decote));
  }

  function parametresActivite(activite) {
    if (activite === "bic_ventes") {
      return {
        libelle: "Ventes de marchandises ou hôtellerie (BIC)",
        plafondMicro: val("micro_plafond_ventes"),
        abattementTaux: val("micro_abattement_ventes"),
        vlTaux: val("micro_vl_ventes"),
        cotisMicroTaux: val("micro_cotisations_ventes"),
        seuilTva: val("tva_seuil_ventes"),
        seuilTvaMajore: val("tva_seuil_majore_ventes")
      };
    }
    if (activite === "bic_services") {
      return {
        libelle: "Prestations de services commerciales / artisanales (BIC)",
        plafondMicro: val("micro_plafond_services"),
        abattementTaux: val("micro_abattement_services"),
        vlTaux: val("micro_vl_services"),
        cotisMicroTaux: val("micro_cotisations_services"),
        seuilTva: val("tva_seuil_services"),
        seuilTvaMajore: val("tva_seuil_majore_services")
      };
    }
    return {
      libelle: "Professions libérales / prestations intellectuelles (BNC)",
      plafondMicro: val("micro_plafond_services"),
      abattementTaux: val("micro_abattement_bnc"),
      vlTaux: val("micro_vl_bnc"),
      cotisMicroTaux: val("micro_cotisations_bnc"),
      seuilTva: val("tva_seuil_services"),
      seuilTvaMajore: val("tva_seuil_majore_services")
    };
  }

  /* `reel` porte les réglages facultatifs du régime réel : frais de comptabilité en euros et taux de cotisations. */
  function evaluerScenarios(ca, chargesEuros, cfg, vl, couple, parts, reel) {
    var compta = reel ? reel.compta : 0, taux = reel ? reel.taux : tauxTns();
    var abMin = val("micro_abattement_min");
    var abattementMicro = ca > 0
      ? Math.min(ca, Math.max(abMin, centimes(ca * cfg.abattementTaux / 100)))
      : 0;
    var baseIrMicro = Math.max(0, centimes(ca - abattementMicro));
    var cotisMicro = centimes(ca * cfg.cotisMicroTaux / 100);
    var irMicro = vl ? centimes(ca * cfg.vlTaux / 100) : calculIR2026(baseIrMicro, couple, parts);
    var netMicro = centimes(ca - chargesEuros - cotisMicro - irMicro);

    var beneficeAvantCotis = Math.max(0, centimes(ca - chargesEuros - compta));
    var baseIrReel = centimes(beneficeAvantCotis / (1 + taux));
    var cotisReel = centimes(beneficeAvantCotis - baseIrReel);
    var irReel = calculIR2026(baseIrReel, couple, parts);
    /* Charges supérieures aux recettes : la perte reste à la charge de l’exploitant, sans cotisation ni impôt ici. */
    var netReel = ca < chargesEuros + compta ? centimes(ca - chargesEuros - compta) : centimes(baseIrReel - irReel);

    return {
      micro: {
        abattement: abattementMicro,
        baseIr: baseIrMicro,
        cotisations: cotisMicro,
        ir: irMicro,
        totalPrelevements: centimes(cotisMicro + irMicro),
        netAnnuel: netMicro,
        netMensuel: centimes(netMicro / 12)
      },
      reel: {
        beneficeAvantCotis: beneficeAvantCotis,
        baseIr: baseIrReel,
        cotisations: cotisReel,
        ir: irReel,
        totalPrelevements: centimes(cotisReel + irReel),
        netAnnuel: netReel,
        netMensuel: centimes(netReel / 12)
      }
    };
  }

  function trouverPointBasculePct(ca, cfg, vl, couple, parts, reel) {
    if (ca <= 0) { return null; }
    function ecart(pct) {
      var res = evaluerScenarios(ca, ca * pct / 100, cfg, vl, couple, parts, reel);
      return res.reel.netAnnuel - res.micro.netAnnuel;
    }
    var e0 = ecart(0);
    var e100 = ecart(100);
    if (e0 >= 0) { return 0; }
    if (e100 < 0) { return null; }
    var lo = 0, hi = 100;
    for (var i = 0; i < 40; i += 1) {
      var mid = (lo + hi) / 2;
      if (ecart(mid) >= 0) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return Math.round(((lo + hi) / 2) * 100) / 100;
  }

  function calculer(p) {
    if (p.activite !== undefined && ["bic_ventes", "bic_services", "bnc"].indexOf(p.activite) < 0) {
      return { erreur: "Vérifiez votre activité. Ce calcul ne couvre pas les chambres d’hôtes et les locations meublées." };
    }
    try { return comparer(p); } catch (e) {
      if (e !== baremeAbsent && e !== tranchesDecalees) { throw e; }
      return { erreur: e.message };
    }
  }

  function comparer(p) {
    if (!Number.isFinite(p.ca) || p.ca < 0) {
      return { erreur: "Indiquez un chiffre d’affaires HT annuel positif ou nul." };
    }
    if (!Number.isFinite(p.charges) || p.charges < 0) {
      return { erreur: "Indiquez un montant ou un pourcentage de charges positif ou nul." };
    }
    var modeCharges = p.modeCharges || "euros";
    if (modeCharges === "pct" && p.charges > 100) {
      return { erreur: "Un pourcentage de charges ne peut pas dépasser 100 % du chiffre d’affaires." };
    }
    var parts = Number(p.parts);
    if (!Number.isFinite(parts) || parts < 1) {
      return { erreur: "Indiquez un nombre de parts fiscales valide (au moins 1)." };
    }

    var compta = Number(p.fraisCompta) || 0;
    var defautReel = tauxTns();
    var tauxReel = p.tauxCotisations === undefined || p.tauxCotisations === null ? defautReel : Number(p.tauxCotisations) / 100;
    if (compta < 0 || !(tauxReel >= 0 && tauxReel <= 2)) {
      return { erreur: "Vérifiez les frais de comptabilité et le taux de cotisations au réel." };
    }
    var reel = { compta: compta, taux: tauxReel };

    var activite = p.activite || "bnc";
    var cfg = parametresActivite(activite);
    var chargesEuros = modeCharges === "pct" ? centimes(p.ca * p.charges / 100) : centimes(p.charges);
    var tauxChargesPct = p.ca > 0 ? Math.round((chargesEuros / p.ca) * 10000) / 100 : 0;
    var couple = p.situation === "couple";
    var vl = Boolean(p.versementLiberatoire);

    var sc = evaluerScenarios(p.ca, chargesEuros, cfg, vl, couple, parts, reel);
    var ecartNet = centimes(sc.reel.netAnnuel - sc.micro.netAnnuel);
    var avantage = ecartNet > 0.01 ? "reel" : (ecartNet < -0.01 ? "micro" : "egalite");
    var pointBasculeNetPct = trouverPointBasculePct(p.ca, cfg, vl, couple, parts, reel);
    var pointBasculeNetEuros = pointBasculeNetPct !== null ? centimes(p.ca * pointBasculeNetPct / 100) : null;

    var depassePlafondMicro = p.ca > cfg.plafondMicro;
    var statutTva = "franchise";
    if (p.ca > cfg.seuilTvaMajore) {
      statutTva = "depasse_majore";
    } else if (p.ca > cfg.seuilTva) {
      statutTva = "depasse_normal";
    }

    return {
      activite: activite,
      libelleActivite: cfg.libelle,
      ca: centimes(p.ca),
      chargesEuros: chargesEuros,
      tauxChargesPct: tauxChargesPct,
      versementLiberatoire: vl,
      plafondMicro: cfg.plafondMicro,
      abattementTaux: cfg.abattementTaux,
      vlTaux: cfg.vlTaux,
      cotisMicroTaux: cfg.cotisMicroTaux,
      seuilTva: cfg.seuilTva,
      seuilTvaMajore: cfg.seuilTvaMajore,
      depassePlafondMicro: depassePlafondMicro,
      statutTva: statutTva,
      micro: sc.micro,
      reel: sc.reel,
      ecartNet: ecartNet,
      avantage: avantage,
      pointBasculeFiscalPct: cfg.abattementTaux,
      pointBasculeNetPct: pointBasculeNetPct,
      pointBasculeNetEuros: pointBasculeNetEuros,
      modeCharges: modeCharges,
      reglages: reel,
      couple: couple,
      parts: parts
    };
  }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }

  /* Revenu net des deux régimes quand les charges vont de 0 à 100 % du chiffre d’affaires. */
  function courbe(r) {
    if (r.ca <= 0) { return null; }
    var cfg = parametresActivite(r.activite);
    var micro = [], reel = [];
    var pas = [r.chargesEuros], fin = Math.max(r.ca, r.chargesEuros);
    for (var i = 0; i <= 40; i += 1) { pas.push(fin * i / 40); }
    /* La valeur saisie est un point de la courbe : la légende donne le montant exact du tableau. */
    pas.sort(function (a, b) { return a - b; }).forEach(function (ch) {
      var sc = evaluerScenarios(r.ca, ch, cfg, r.versementLiberatoire, r.couple, r.parts, r.reglages);
      micro.push([ch, sc.micro.netAnnuel]);
      reel.push([ch, sc.reel.netAnnuel]);
    });
    return {
      titre: "Ce qui reste selon vos charges",
      axe: "Revenu net par an, selon les charges annuelles",
      resume: "Courbes du revenu net selon les charges. Avec " + entiers(r.chargesEuros) + " de charges" + NNBSP + ": " +
        entiers(r.micro.netAnnuel) + " en micro, " + entiers(r.reel.netAnnuel) + " au réel.",
      x: r.chargesEuros,
      series: [{ nom: "Micro", points: micro }, { nom: "Réel", points: reel }],
      bascule: r.pointBasculeNetPct ? {
        x: r.pointBasculeNetEuros,
        texte: "Le réel devient plus intéressant au-delà de " + entiers(r.pointBasculeNetEuros) + " de charges (" + EA.pct(r.pointBasculeNetPct) + " du chiffre d’affaires)."
      } : null,
      champ: "charges",
      versChamp: function (x) { return r.modeCharges === "pct" ? Math.round(x / r.ca * 100) : Math.round(x / 100) * 100; }
    };
  }

  /* Les deux régimes côte à côte. Rien à comparer si aucun ne laisse de revenu. */
  function figure(r) {
    if (!(Math.max(r.micro.netAnnuel, r.reel.netAnnuel) > 0)) { return null; }
    return {
      type: "barres",
      titre: "Ce qui vous reste par an",
      lignes: [
        { nom: "Micro-entreprise" + (r.depassePlafondMicro ? " (plafond dépassé)" : ""), valeur: r.micro.netAnnuel, cle: r.avantage !== "reel" && !r.depassePlafondMicro },
        { nom: "Régime réel", valeur: r.reel.netAnnuel, cle: r.avantage !== "micro" || r.depassePlafondMicro }
      ],
      note: "Après charges, cotisations et impôt sur le revenu." + (r.reglages.compta > 0 ? " Le réel compte aussi " + entiers(r.reglages.compta) + " de comptabilité." : "")
    };
  }

  function taux(x) { x = centimes(x); return EA.nombre(x, x % 1 ? (centimes(x * 10) % 1 ? 2 : 1) : 0) + NBSP + "%"; }
  function tauxModifie(r) { return Math.abs(r.reglages.taux - tauxTns()) > 1e-9; }

  function origines(r) {
    var compta = r.reglages.compta, retire = compta > 0 ? " − " + EA.euros(compta) : "";
    var suffixe = r.activite === "bic_ventes" ? "ventes" : (r.activite === "bic_services" ? "services" : "bnc");
    var foyer = EA.nombre(r.parts, r.parts % 1 ? 1 : 0) + (r.parts >= 2 ? " parts" : " part");
    var ca = EA.euros(r.ca), charges = EA.euros(r.chargesEuros);
    return (compta > 0 ? [{ libelle: "Bénéfice au réel", calcul: ca + " − " + charges + retire + " = " + EA.euros(r.ca - r.chargesEuros - compta), hypothese: "Frais de comptabilité saisis par vous, comptés au réel seulement" }] : []).concat([
      { libelle: "Abattement en micro", calcul: r.micro.abattement === centimes(r.ca * r.abattementTaux / 100)
        ? ca + " × " + EA.pct(r.abattementTaux) + " = " + EA.euros(r.micro.abattement)
        : "Montant minimum appliqué, sans dépasser le chiffre d’affaires" + NNBSP + ": " + EA.euros(r.micro.abattement),
      cle: r.micro.abattement === centimes(r.ca * r.abattementTaux / 100) ? "micro_abattement_" + suffixe : "micro_abattement_min" },
      { libelle: "Cotisations en micro", calcul: ca + " × " + EA.pct(r.cotisMicroTaux) + " = " + EA.euros(r.micro.cotisations), cle: "micro_cotisations_" + suffixe },
      r.versementLiberatoire
        ? { libelle: "Impôt en micro, versement libératoire", calcul: ca + " × " + EA.pct(r.vlTaux) + " = " + EA.euros(r.micro.ir), cle: "micro_vl_" + suffixe }
        : { libelle: "Impôt en micro", calcul: "Barème des revenus de 2026 sur " + EA.euros(r.micro.baseIr) + ", " + foyer + ", décote comprise = " + EA.euros(r.micro.ir), cle: "ir_tranche_2_max" },
      { libelle: "Revenu net en micro", calcul: ca + " − " + charges + " − " + EA.euros(r.micro.cotisations) + " − " + EA.euros(r.micro.ir) + " = " + EA.euros(r.micro.netAnnuel) },
      { libelle: "Cotisations au réel", calcul: "Bénéfice de " + EA.euros(r.reel.beneficeAvantCotis) + ", dont " + EA.euros(r.reel.cotisations) + " de cotisations",
        hypothese: "Hypothèse" + NNBSP + ": " + taux(r.reglages.taux * 100) + " du revenu net, " + (tauxModifie(r) ? "taux saisi par vous" : "un ordre de grandeur et non un taux officiel") },
      { libelle: "Impôt au réel", calcul: "Barème des revenus de 2026 sur " + EA.euros(r.reel.baseIr) + ", " + foyer + ", décote comprise = " + EA.euros(r.reel.ir), cle: "ir_tranche_2_max" },
      { libelle: "Revenu net au réel", calcul: (r.ca < r.chargesEuros + compta ? ca + " − " + charges + retire : EA.euros(r.reel.baseIr) + " − " + EA.euros(r.reel.ir)) + " = " + EA.euros(r.reel.netAnnuel) }
    ]);
  }

  /* Explication à remettre au client : phrases fixes, montants du calcul arrondis à l’euro. */
  function lectureClient(r) {
    var ecart = Math.abs(r.ecartNet);
    var gagnant = r.avantage === "reel" ? "le régime réel" : "la micro-entreprise";
    var phrases = ["Vous encaissez " + entiers(r.ca) + " par an et vous dépensez " + entiers(r.chargesEuros) + " pour votre activité."];
    if (r.avantage === "egalite") {
      phrases.push("Avec ces montants, les deux régimes vous laissent la même somme" + NNBSP + ": environ " + entiers(r.micro.netAnnuel) + " par an.");
    } else {
      phrases.push("Avec " + gagnant + ", il vous resterait environ " + entiers(ecart) + " de plus par an, soit " + entiers(ecart / 12) + " par mois.");
    }
    phrases.push("En micro, l’impôt ne dépend pas de vos dépenses" + NNBSP + ": " + (r.versementLiberatoire
      ? "avec le versement libératoire, vous payez " + taux(r.vlTaux) + " de vos recettes"
      : "une part fixe de vos recettes, " + EA.nombre(r.abattementTaux, 0) + NBSP + "%, est retirée avant le calcul") + ". Au réel, ce sont vos vraies dépenses qui comptent.");
    if (r.pointBasculeNetEuros) {
      phrases.push("La réponse change autour de " + entiers(r.pointBasculeNetEuros) + " de dépenses par an" + NNBSP + ": en dessous, la micro vous laisse davantage" + NNBSP + "; au-dessus, c’est le réel.");
    }
    var verifier = [r.reglages.compta > 0 ? "Les frais de comptabilité au réel, comptés ici pour " + entiers(r.reglages.compta) + " par an."
      : "Les frais de comptabilité, qui ne sont pas comptés ici" + NNBSP + ": au réel, ils s’ajoutent à vos dépenses."];
    if (r.depassePlafondMicro) { verifier.push("Le plafond de la micro-entreprise, " + EA.eurosEntiers(r.plafondMicro) + ", est dépassé" + NNBSP + ": la micro n’est plus ouverte après deux années de dépassement."); }
    if (r.statutTva === "depasse_majore") { verifier.push("La TVA" + NNBSP + ": au-delà de " + EA.eurosEntiers(r.seuilTvaMajore) + " dans l’année, elle est due dès le jour du dépassement. Si vos recettes de l’an dernier dépassaient déjà " + EA.eurosEntiers(r.seuilTva) + ", elle est due depuis le 1er janvier."); }
    if (r.statutTva === "depasse_normal") { verifier.push("La TVA" + NNBSP + ": au-delà de " + EA.eurosEntiers(r.seuilTva) + ", elle sera à facturer à partir du 1er janvier suivant."); }
    verifier.push("Les autres revenus du foyer, qui peuvent changer l’impôt.");
    return {
      titre: r.depassePlafondMicro ? "Vos recettes dépassent le plafond de la micro-entreprise" + NNBSP + ": préparez le passage au régime réel."
        : r.avantage === "egalite" ? "Les deux régimes se valent." : "Dans votre situation, " + gagnant + " vous laisse davantage.",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Estimation indicative d’après les règles de 2026. Elle ne remplace pas l’étude de votre dossier."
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

  /* Au-dessus du plafond, la micro n’est plus un choix durable : la réponse donne ce que laisse le réel. */
  function reponse(r) {
    if (r.depassePlafondMicro) {
      return "Plafond de la micro dépassé" + NNBSP + (r.reel.netAnnuel > 0 ? ": au réel, il vous reste " + entiers(r.reel.netAnnuel) + " par an" : ": au réel, il ne vous reste rien");
    }
    if (r.avantage === "egalite") { return "Équivalence entre micro-entreprise et régime réel"; }
    return (r.avantage === "reel" ? "Le régime réel" : "La micro-entreprise") + " laisse " + entiers(Math.abs(r.ecartNet)) + " de plus par an";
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

    zone.appendChild(el("p", { className: "grand", textContent: reponse(r) }));
    if (r.depassePlafondMicro) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Votre chiffre d’affaires, " + EA.euros(r.ca) + ", dépasse le plafond de la micro-entreprise, " + EA.eurosEntiers(r.plafondMicro) +
          ". Après deux années civiles de suite au-dessus, le régime réel devient obligatoire."
      }));
    }

    zone.appendChild(el("ul", { className: "chiffres" }, [
      el("li", null, [
        el("strong", { textContent: entiers(r.micro.netAnnuel) }),
        "par an en micro, soit " + entiers(r.micro.netMensuel) + " par mois"
      ]),
      el("li", null, [
        el("strong", { textContent: entiers(r.reel.netAnnuel) }),
        "par an au réel, soit " + entiers(r.reel.netMensuel) + " par mois"
      ])
    ]));

    if (r.statutTva === "depasse_majore") {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Vous dépassez " + EA.eurosEntiers(r.seuilTvaMajore) + ", le seuil majoré de la franchise de TVA. Vous facturez donc la TVA dès le jour du dépassement. Au régime réel, vous pouvez en contrepartie récupérer celle de vos charges."
      }));
    } else if (r.statutTva === "depasse_normal") {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Vous dépassez " + EA.eurosEntiers(r.seuilTva) + ", le seuil de la franchise de TVA, sans dépasser le seuil majoré de " +
          EA.eurosEntiers(r.seuilTvaMajore) + ". Vous facturerez la TVA à partir du 1er janvier suivant."
      }));
    }

    /* Trois colonnes et des libellés courts : le tableau se lit sur un téléphone sans défiler. */
    function ligne(lib, vMicro, vReel, gras) {
      function cellule(x) { return el("td", { className: "nombre" }, [gras ? el("strong", { textContent: EA.euros(x) }) : EA.euros(x)]); }
      return el("tr", null, [el("th", { scope: "row" }, [gras ? el("strong", { textContent: lib }) : lib]), cellule(vMicro), cellule(vReel)]);
    }

    var tbody = el("tbody", null, [
      ligne("Chiffre d’affaires", r.ca, r.ca),
      ligne("Charges", r.chargesEuros, r.chargesEuros),
      r.reglages.compta > 0 ? ligne("Comptabilité", 0, r.reglages.compta) : null,
      ligne("Déduction pour l’impôt", r.micro.abattement, centimes(r.chargesEuros + r.reglages.compta)),
      ligne("Cotisations estimées", r.micro.cotisations, r.reel.cotisations),
      ligne("Base imposable", r.micro.baseIr, r.reel.baseIr),
      ligne("Impôt sur le revenu", r.micro.ir, r.reel.ir),
      ligne("Cotisations et impôt", r.micro.totalPrelevements, r.reel.totalPrelevements),
      ligne("Reste par an", r.micro.netAnnuel, r.reel.netAnnuel, true),
      ligne("Reste par mois", r.micro.netMensuel, r.reel.netMensuel)
    ]);

    var table = el("table", null, [
      el("caption", { textContent: "Détail du calcul, par an" }),
      el("thead", null, [
        el("tr", null, [
          el("th", { scope: "col", textContent: "Poste" }),
          el("th", { scope: "col", className: "nombre", textContent: "Micro" }),
          el("th", { scope: "col", className: "nombre", textContent: "Réel" })
        ])
      ]),
      tbody
    ]);

    var hypotheses = el("p", {
      className: "aide",
      textContent: "Calcul indicatif. Cotisations en micro" + NNBSP + ": " + EA.pct(r.cotisMicroTaux) +
        " du chiffre d’affaires. Au réel" + NNBSP + ": environ " + taux(r.reglages.taux * 100) + " du revenu net, soit " + EA.pct(r.reglages.taux / (1 + r.reglages.taux) * 100) + " du bénéfice avant cotisations. Impôt en micro" + NNBSP + ": " +
        (r.versementLiberatoire ? "versement libératoire de " + EA.pct(r.vlTaux) + "." : "barème des revenus de 2026.")
    });
    var exclus = el("p", {
      className: "aide",
      textContent: "Non comptés" + NNBSP + ": " + (r.reglages.compta > 0 ? "" : "les frais de comptabilité, ") + "la cotisation foncière des entreprises (CFE) et les autres revenus du foyer." +
        (r.versementLiberatoire ? " Le versement libératoire est réservé aux foyers sous une limite de revenu" + NNBSP + ": vérifiez-la, le simulateur ne la contrôle pas." : "")
    });
    [hypotheses, exclus].concat(plier([table])).forEach(function (n) { zone.appendChild(n); });

    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), montant: { nom: "Revenu net du meilleur régime", valeur: Math.round(r.depassePlafondMicro ? r.reel.netAnnuel : Math.max(r.micro.netAnnuel, r.reel.netAnnuel)) }, courbe: courbe(r), origines: origines(r), client: lectureClient(r) });
    }

    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    var modeSel = document.getElementById("mode_charges");
    var lblCharges = document.getElementById("label_charges");
    function majLabel() {
      if (!modeSel || !lblCharges) { return; }
      lblCharges.textContent = modeSel.value === "pct"
        ? "Charges professionnelles réelles annuelles (% du CA HT)"
        : "Charges professionnelles réelles annuelles HT (€)";
    }
    if (modeSel) {
      modeSel.addEventListener("change", majLabel);
      /* Changement fait à la main : la valeur est convertie. Une simulation restaurée garde la sienne. */
      modeSel.addEventListener("change", function (e) {
        var champ = document.getElementById("charges");
        var ca = Number(document.getElementById("ca").value);
        if (!e.isTrusted || !(ca > 0) || champ.value === "") { return; }
        champ.value = String(modeSel.value === "pct" ? Math.round(Number(champ.value) / ca * 1000) / 10 : Math.round(Number(champ.value) * ca / 100));
      });
      majLabel();
    }
    function facultatif(id, defaut) {
      var champ = document.getElementById(id);
      return champ && champ.value !== "" && champ.value !== undefined ? Number(String(champ.value).replace(",", ".")) : defaut;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        activite: document.getElementById("activite").value,
        ca: Number(String(document.getElementById("ca").value).replace(",", ".")),
        modeCharges: document.getElementById("mode_charges").value,
        charges: Number(String(document.getElementById("charges").value).replace(",", ".")),
        versementLiberatoire: document.getElementById("versement_liberatoire").checked,
        situation: document.getElementById("situation").value,
        parts: Number(String(document.getElementById("parts").value).replace(",", ".")),
        fraisCompta: facultatif("frais_compta", 0),
        tauxCotisations: facultatif("taux_reel", undefined)
      }));
    });
  });

  var api = { calculer: calculer, reponse: reponse, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_MICRO_REEL = api;
  window.EA_EXEMPLES = [
    { label: "Conseil · 55 k€", valeurs: { activite: "bnc", ca: "55000", charges: "12000" } },
    { label: "Artisan · 75 k€", valeurs: { activite: "bic_services", ca: "75000", charges: "24000" } },
    { label: "Commerce · 140 k€", valeurs: { activite: "bic_ventes", ca: "140000", charges: "95000" } }
  ];
  window.EA_CURSEURS = {
    ca: function () { return [0, 220000, 500]; },
    charges: function (lire) {
      return lire("mode_charges") === "pct" ? [0, 100, 1] : [0, Math.max(1000, Math.ceil(Number(lire("ca")) / 100) * 100 || 0), 100];
    }
  };
})();
