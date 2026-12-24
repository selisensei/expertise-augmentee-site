(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";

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

  function irSurQuotient(q) {
    var t1 = val("ir_tranche_1_max", 11600);
    var t2 = val("ir_tranche_2_max", 29579);
    var t3 = val("ir_tranche_3_max", 84577);
    var t4 = val("ir_tranche_4_max", 181917);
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
    var plafondGain = demiPartsSupp * val("ir_plafond_demi_part", 1807);
    var impotBrut = (impotBase - impotSansPlafond) > plafondGain + 1e-6
      ? (impotBase - plafondGain)
      : impotSansPlafond;
    var forfait = couple ? val("ir_decote_couple", 1483) : val("ir_decote_seul", 897);
    var tauxDec = val("ir_decote_taux", 45.25) / 100;
    var decote = Math.max(0, forfait - impotBrut * tauxDec);
    return Math.max(0, Math.round(impotBrut - decote));
  }

  function tauxAbattementDuree(avant2018, duree, pmeMoins10Ans) {
    if (!avant2018) { return 0; }
    var a2 = val("cession_abattement_2_ans", 50);
    var a8 = val("cession_abattement_8_ans", 65);
    var aPme8 = val("cession_abattement_pme_8_ans", 85);
    if (pmeMoins10Ans) {
      if (duree >= 8) { return aPme8; }
      if (duree >= 4) { return a8; }
      if (duree >= 1) { return a2; }
      return 0;
    }
    if (duree >= 8) { return a8; }
    if (duree >= 2) { return a2; }
    return 0;
  }

  function calculer(p) {
    if (!Number.isFinite(p.prixCession) || p.prixCession < 0) {
      return { erreur: "Indiquez un prix de cession positif ou nul." };
    }
    if (!Number.isFinite(p.prixAcquisition) || p.prixAcquisition < 0) {
      return { erreur: "Indiquez un prix d’acquisition positif ou nul." };
    }
    if (!Number.isFinite(p.frais) || p.frais < 0) {
      return { erreur: "Indiquez des frais déductibles positifs ou nuls." };
    }
    if (!Number.isFinite(p.dureeDetention) || p.dureeDetention < 0) {
      return { erreur: "Indiquez une durée de détention valide (en années)." };
    }
    if (!Number.isFinite(p.autresRevenus) || p.autresRevenus < 0) {
      return { erreur: "Indiquez un revenu imposable hors cession positif ou nul." };
    }
    var parts = Number(p.parts);
    if (!Number.isFinite(parts) || parts < 1) {
      return { erreur: "Indiquez un nombre de parts fiscales valide (au moins 1)." };
    }

    var pvBrute = centimes(p.prixCession - p.prixAcquisition - p.frais);
    var tauxPfuGlobal = val("pfu_taux_global", 31.4);
    var tauxPfuIr = val("pfu_taux_ir", 12.8);
    var tauxPs = val("pfu_taux_ps", 18.6);
    var tauxCsgDed = val("dividendes_csg_deductible", 6.8);
    var plafondRetraite = val("cession_abattement_retraite", 500000);
    var avant2018 = Boolean(p.avant2018);
    var pmeMoins10Ans = Boolean(p.pmeMoins10Ans);
    var departRetraite = Boolean(p.departRetraite);
    var couple = p.situation === "couple";
    /* Saisie reprise telle quelle : la courbe et les explications relancent le calcul avec les mêmes données. */
    var saisie = { prixCession: p.prixCession, prixAcquisition: p.prixAcquisition, frais: p.frais, avant2018: avant2018, dureeDetention: p.dureeDetention,
      pmeMoins10Ans: pmeMoins10Ans, departRetraite: departRetraite, autresRevenus: p.autresRevenus, situation: p.situation, parts: parts };

    if (pvBrute <= 0) {
      return {
        saisie: saisie,
        estMoinsValue: true,
        pvBrute: pvBrute,
        moinsValue: Math.abs(pvBrute),
        tauxPfuGlobal: tauxPfuGlobal,
        tauxPfuIr: tauxPfuIr,
        tauxPs: tauxPs,
        pfu: { abattement: 0, baseIr: 0, ir: 0, ps: 0, totalImpot: 0, netApresImpot: pvBrute, tauxEffectif: 0 },
        bareme: { abattement: 0, typeAbattement: "Aucun", csgDeductible: 0, baseIr: 0, ir: 0, ps: 0, totalImpot: 0, netApresImpot: pvBrute, tauxEffectif: 0 },
        optionOptimale: "egalite",
        economie: 0,
        alerteCehr: false
      };
    }

    var ps = centimes(pvBrute * tauxPs / 100);

    /* Option 1 : PFU (12,8 % IR + 18,6 % PS = 31,4 %), avec abattement fixe 500 000 € si départ retraite */
    var abattementPfu = departRetraite ? Math.min(pvBrute, plafondRetraite) : 0;
    var baseIrPfu = Math.max(0, centimes(pvBrute - abattementPfu));
    var irPfu = centimes(baseIrPfu * tauxPfuIr / 100);
    var totalPfu = centimes(irPfu + ps);
    var netPfu = centimes(pvBrute - totalPfu);
    var tauxEffPfu = Math.round((totalPfu / pvBrute) * 10000) / 100;

    /* Option 2 : Barème progressif IR 2026 + abattement (non-cumul retraite 500k vs durée pré-2018) + CSG déductible 6,8 % */
    var tauxProp = tauxAbattementDuree(avant2018, p.dureeDetention, pmeMoins10Ans);
    var abatPropEuros = centimes(pvBrute * tauxProp / 100);
    var abatRetraiteEuros = departRetraite ? Math.min(pvBrute, plafondRetraite) : 0;

    /* CSG déductible (art. 154 quinquies II CGI) : 6,8 % de la plus-value brute avec l'abattement de droit commun ;
       avec l'abattement renforcé PME ou l'abattement fixe de départ à la retraite, 6,8 % de la seule fraction imposée.
       Elle se déduit du revenu global (l'année de son paiement) : l'outil l'impute sur le revenu de la même année.
       Les deux abattements ne se cumulent pas : l'outil retient celui qui donne l'impôt le plus faible, CSG déductible
       comprise (un abattement plus petit peut l'emporter grâce à une CSG déductible plus large). */
    var conflitNonCumul = departRetraite && abatPropEuros > 0;
    var irHorsCession = calculIR2026(p.autresRevenus, couple, parts);
    var candidats = [{ abattement: 0, type: "Aucun abattement IR", fractionImposee: false }];
    if (abatPropEuros > 0) {
      candidats.push({ abattement: abatPropEuros, fractionImposee: pmeMoins10Ans,
        type: (pmeMoins10Ans ? "Abattement renforcé PME (" : "Abattement durée de détention (") + tauxProp + NBSP + "%)" });
    }
    if (abatRetraiteEuros > 0) {
      candidats.push({ abattement: abatRetraiteEuros, fractionImposee: true, type: "Abattement fixe départ retraite (art. 150-0 D ter CGI)" });
    }
    var retenu = null;
    candidats.forEach(function (c) {
      c.pvApres = Math.max(0, centimes(pvBrute - c.abattement));
      c.csg = centimes((c.fractionImposee ? c.pvApres : pvBrute) * tauxCsgDed / 100);
      c.ir = calculIR2026(Math.max(0, p.autresRevenus + c.pvApres - c.csg), couple, parts);
      if (retenu === null || c.ir < retenu.ir || (c.ir === retenu.ir && c.abattement > retenu.abattement)) { retenu = c; }
    });
    var abattementBareme = retenu.abattement;
    var typeAbattement = retenu.type;
    var pvApresAbattement = retenu.pvApres;
    var csgDeductible = retenu.csg;
    var baseIrBareme = pvApresAbattement;
    var irAvecCession = retenu.ir;
    var irBareme = Math.max(0, centimes(irAvecCession - irHorsCession));
    var totalBareme = centimes(irBareme + ps);
    var netBareme = centimes(pvBrute - totalBareme);
    var tauxEffBareme = Math.round((totalBareme / pvBrute) * 10000) / 100;

    var optionOptimale = totalBareme < totalPfu ? "bareme" : (totalPfu < totalBareme ? "pfu" : "egalite");
    var economie = centimes(Math.abs(totalPfu - totalBareme));

    var seuilCehr = couple ? 500000 : 250000;
    var alerteCehr = (p.autresRevenus + pvBrute) > seuilCehr;

    return {
      saisie: saisie,
      estMoinsValue: false,
      pvBrute: pvBrute,
      tauxPfuGlobal: tauxPfuGlobal,
      tauxPfuIr: tauxPfuIr,
      tauxPs: tauxPs,
      tauxCsgDed: tauxCsgDed,
      plafondRetraite: plafondRetraite,
      conflitNonCumul: conflitNonCumul,
      pfu: {
        abattement: abattementPfu,
        baseIr: baseIrPfu,
        ir: irPfu,
        ps: ps,
        totalImpot: totalPfu,
        netApresImpot: netPfu,
        tauxEffectif: tauxEffPfu
      },
      bareme: {
        abattement: abattementBareme,
        typeAbattement: typeAbattement,
        tauxAbattement: abattementBareme > 0 && retenu.type.indexOf("retraite") < 0 ? tauxProp : 0,
        csgDeductible: csgDeductible,
        irAvecCession: irAvecCession,
        irHorsCession: irHorsCession,
        baseIr: baseIrBareme,
        ir: irBareme,
        ps: ps,
        totalImpot: totalBareme,
        netApresImpot: netBareme,
        tauxEffectif: tauxEffBareme
      },
      optionOptimale: optionOptimale,
      economie: economie,
      seuilCehr: seuilCehr,
      alerteCehr: alerteCehr
    };
  }

  /* Achat avant 2018 et vente cette année : la durée ne peut pas être plus courte que l’écart entre les deux. */
  function dureeIncoherente(s, annee) { return s.avant2018 && s.dureeDetention < annee - 2018; }
  /* Parts vraiment utilisées par le calcul : un couple en a au moins deux. */
  function partsRetenues(s) { return Math.max(s.situation === "couple" ? 2 : 1, s.parts); }
  function meilleure(r) { return r.optionOptimale === "bareme" ? r.bareme : r.pfu; }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }

  /* Impôt total des deux options quand les autres revenus du foyer varient : eux seuls déplacent le barème. */
  function courbe(r) {
    if (r.estMoinsValue) { return null; }
    var x0 = r.saisie.autresRevenus, max = Math.max(250000, Math.ceil(x0 * 1.25 / 50000) * 50000), xs = [x0];
    function a(x) { return calculer(Object.assign({}, r.saisie, { autresRevenus: x })); }
    for (var i = 0; i <= 40; i += 1) { xs.push(max * i / 40); }
    xs.sort(function (m, n) { return m - n; });
    var pfu = [], bareme = [], croisements = [];
    xs.forEach(function (x, k) {
      var s = a(x);
      pfu.push([x, s.pfu.totalImpot]);
      bareme.push([x, s.bareme.totalImpot]);
      if (k && (bareme[k - 1][1] < pfu[k - 1][1]) !== (bareme[k][1] < pfu[k][1])) { croisements.push([xs[k - 1], x]); }
    });
    var bascule = null;
    /* Un seul croisement, du barème vers le PFU : sinon, aucune phrase simple ne serait juste. */
    if (croisements.length === 1 && bareme[0][1] < pfu[0][1]) {
      var bas = croisements[0][0], haut = croisements[0][1];
      for (var j = 0; j < 30; j += 1) {
        var mid = (bas + haut) / 2, sm = a(mid);
        if (sm.bareme.totalImpot < sm.pfu.totalImpot) { bas = mid; } else { haut = mid; }
      }
      bascule = { x: haut, texte: "Le PFU devient moins cher à partir d’environ " + entiers(Math.round(haut / 100) * 100) + " d’autres revenus imposables." };
    }
    return {
      titre: "Ce que coûte la vente selon vos autres revenus",
      axe: "Impôt et prélèvements sociaux, selon le revenu imposable hors cession",
      resume: "Coût fiscal selon les autres revenus. Avec " + entiers(x0) + NNBSP + ": " + entiers(r.pfu.totalImpot) + " au PFU, " + entiers(r.bareme.totalImpot) + " au barème.",
      x: x0,
      series: [{ nom: "PFU", points: pfu }, { nom: "Barème", points: bareme }],
      bascule: bascule,
      champ: "autres_revenus",
      versChamp: function (x) { return Math.round(x / 1000) * 1000; }
    };
  }

  /* Où va le gain avec l’option la moins chère. Une perte n’a rien à répartir. */
  function figure(r) {
    if (r.estMoinsValue) { return null; }
    var bareme = r.optionOptimale === "bareme", o = bareme ? r.bareme : r.pfu;
    return {
      type: "repartition",
      titre: Math.round(r.economie) === 0 ? "Où va votre gain, au PFU comme au barème" : "Où va votre gain avec " + (bareme ? "le barème" : "le PFU") + ", l’option la moins chère",
      parts: [{ nom: "Vous gardez", valeur: o.netApresImpot }, { nom: "Prélèvements sociaux", valeur: o.ps }, { nom: "Impôt sur le revenu", valeur: o.ir }],
      note: r.alerteCehr ? "Sans les deux contributions sur les hauts revenus, qui peuvent s’ajouter." : null
    };
  }

  function origines(r) {
    var s = r.saisie, n = partsRetenues(s), foyer = EA.nombre(n, n % 1 ? 1 : 0) + (n >= 2 ? " parts" : " part");
    var lignes = [{ libelle: r.estMoinsValue ? "Résultat de la vente" : "Plus-value", calcul: EA.euros(s.prixCession) + " − " + EA.euros(s.prixAcquisition) + " − " + EA.euros(s.frais) + " = " + EA.euros(r.pvBrute), hypothese: "Prix et frais saisis" }];
    if (r.estMoinsValue) { return lignes; }
    lignes.push({ libelle: "Prélèvements sociaux, dans les deux options", calcul: EA.euros(r.pvBrute) + " × " + EA.pct(r.tauxPs) + " = " + EA.euros(r.pfu.ps), cle: "pfu_taux_ps" });
    if (r.pfu.abattement > 0) {
      lignes.push({ libelle: "Abattement de départ à la retraite au PFU", calcul: EA.euros(r.pfu.abattement) + ", dans la limite de " + EA.eurosEntiers(r.plafondRetraite), cle: "cession_abattement_retraite" });
    }
    lignes.push({ libelle: "Impôt au PFU", calcul: EA.euros(r.pfu.baseIr) + " × " + EA.pct(r.tauxPfuIr) + " = " + EA.euros(r.pfu.ir), cle: "pfu_taux_ir" });
    if (r.bareme.abattement > 0) {
      var t = r.bareme.tauxAbattement;
      lignes.push({ libelle: "Abattement au barème", calcul: t ? EA.euros(r.pvBrute) + " × " + EA.pct(t) + " = " + EA.euros(r.bareme.abattement) : EA.euros(r.bareme.abattement) + ", départ à la retraite",
        cle: !t ? "cession_abattement_retraite" : (t === val("cession_abattement_pme_8_ans", 85) ? "cession_abattement_pme_8_ans" : (t === val("cession_abattement_8_ans", 65) ? "cession_abattement_8_ans" : "cession_abattement_2_ans")) });
    }
    lignes.push({ libelle: "CSG déductible au barème", calcul: EA.euros(r.bareme.csgDeductible) + " au taux de " + EA.pct(r.tauxCsgDed), cle: "dividendes_csg_deductible" });
    lignes.push({ libelle: "Impôt au barème dû à la vente", calcul: EA.euros(r.bareme.irAvecCession) + " avec la vente − " + EA.euros(r.bareme.irHorsCession) + " sans elle = " + EA.euros(r.bareme.ir) + " (" + foyer + ", décote comprise)", cle: "ir_tranche_2_max" });
    lignes.push({ libelle: "Total au PFU", calcul: EA.euros(r.pfu.ir) + " + " + EA.euros(r.pfu.ps) + " = " + EA.euros(r.pfu.totalImpot) });
    lignes.push({ libelle: "Total au barème", calcul: EA.euros(r.bareme.ir) + " + " + EA.euros(r.bareme.ps) + " = " + EA.euros(r.bareme.totalImpot) });
    return lignes;
  }

  /* Explication à remettre au client, le vendeur : phrases fixes, montants du calcul arrondis à l’euro. */
  function lectureClient(r) {
    var s = r.saisie, reserve = "Estimation indicative d’après les règles de 2026. Elle ne remplace pas l’étude de votre dossier.";
    if (r.estMoinsValue) {
      return {
        titre: r.moinsValue ? "Cette vente vous fait perdre " + entiers(r.moinsValue) + ", sans impôt à payer." : "Cette vente ne produit ni gain ni perte.",
        paragraphes: ["Vous vendez vos titres " + entiers(s.prixCession) + ". Ils vous ont coûté " + entiers(s.prixAcquisition) + ", plus " + entiers(s.frais) + " de frais.",
          r.moinsValue ? "La perte n’est pas perdue pour l’impôt" + NNBSP + ": elle peut réduire vos gains de même nature de l’année, puis ceux des 10 années suivantes." : "Sans gain, il n’y a ni impôt ni prélèvements sociaux à payer."],
        verifier: ["Le prix d’achat et les frais, avec leurs justificatifs."].concat(r.moinsValue ? ["La déclaration de cette perte, pour pouvoir l’utiliser plus tard."] : []),
        reserve: reserve
      };
    }
    var egal = Math.round(r.economie) === 0, bareme = r.optionOptimale === "bareme", choix = bareme ? r.bareme : r.pfu;
    var phrases = ["Vous vendez vos titres " + entiers(s.prixCession) + ". Après le prix d’achat et les frais, votre gain est de " + entiers(r.pvBrute) + "."];
    phrases.push("Vous avez le choix entre deux calculs. L’impôt forfaitaire coûterait environ " + entiers(r.pfu.totalImpot) + ", prélèvements sociaux compris. Le barème, celui qui s’applique à vos autres revenus, coûterait environ " + entiers(r.bareme.totalImpot) + ".");
    phrases.push(egal ? "Les deux vous laissent la même somme, environ " + entiers(choix.netApresImpot) + " de gain après impôt."
      : (bareme ? "Le barème" : "L’impôt forfaitaire") + " vous laisse donc environ " + entiers(choix.netApresImpot) + " de gain après impôt, soit " + entiers(r.economie) + " de plus.");
    var c = courbe(r);
    if (c.bascule) { phrases.push("La réponse dépend de vos autres revenus" + NNBSP + ": au-delà d’environ " + entiers(Math.round(c.bascule.x / 100) * 100) + " imposables dans l’année, l’impôt forfaitaire deviendrait moins cher."); }
    var verifier = ["Vos dividendes, intérêts et autres ventes de titres de l’année" + NNBSP + ": choisir le barème s’applique à tous à la fois."];
    if (s.departRetraite) { verifier.push("Les conditions de l’abattement de départ à la retraite, à réunir toutes."); }
    if (r.bareme.tauxAbattement) { verifier.push("La date d’achat des titres" + NNBSP + ": la réduction pour durée de détention est réservée à ceux acquis avant 2018."); }
    if (r.alerteCehr) { verifier.push("Les deux contributions sur les hauts revenus, qui peuvent s’ajouter au-delà de " + EA.eurosEntiers(r.seuilCehr) + " de revenus et ne sont pas comptées ici."); }
    if (verifier.length < 4) { verifier.push("Le prix d’achat et les frais, avec leurs justificatifs."); }
    return {
      titre: egal ? "Les deux façons d’imposer votre gain se valent." : (bareme ? "Le barème de l’impôt" : "L’impôt forfaitaire") + " vous coûte moins cher pour cette vente.",
      paragraphes: phrases, verifier: verifier, reserve: reserve
    };
  }

  function presenter(zone, r) {
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), courbe: courbe(r), origines: origines(r), client: lectureClient(r),
        montant: { nom: "Impôt et prélèvements à payer", valeur: Math.round(meilleure(r).totalImpot), format: EA.eurosEntiers } });
    }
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

    if (r.estMoinsValue) {
      zone.appendChild(el("p", {
        className: "grand",
        textContent: r.moinsValue ? "Moins-value de " + EA.euros(r.moinsValue) + NNBSP + ": aucun impôt à payer" : "Ni gain ni perte" + NNBSP + ": aucun impôt à payer"
      }));
      zone.appendChild(el("p", {
        textContent: "Aucune imposition n’est due sur cette opération. En application de l’article 150-0 D, 11 du CGI, la moins-value mobilière est imputable sur les plus-values de même nature de l’année et reportable pendant 10 ans."
      }));
      zone.appendChild(el("table", null, [
        el("caption", { textContent: "Récapitulatif de la cession (moins-value)" }),
        el("thead", null, [
          el("tr", null, [
            el("th", { scope: "col", textContent: "Poste" }),
            el("th", { scope: "col", className: "nombre", textContent: "Montant" })
          ])
        ]),
        el("tbody", null, [
          el("tr", null, [
            el("th", { scope: "row", textContent: "Résultat net de cession" }),
            el("td", { className: "nombre", textContent: EA.euros(r.pvBrute) })
          ]),
          el("tr", null, [
            el("th", { scope: "row", textContent: "Impôt et prélèvements sociaux dus" }),
            el("td", { className: "nombre", textContent: EA.euros(0) })
          ])
        ])
      ]));
      presenter(zone, r);
      res.hidden = false;
      res.focus();
      return;
    }

    var titre;
    if (Math.round(r.economie) === 0) {
      titre = "Le PFU et le barème coûtent la même somme";
    } else if (r.optionOptimale === "bareme") {
      titre = "Le barème coûte " + entiers(r.economie) + " de moins que le PFU";
    } else {
      titre = "Le PFU coûte " + entiers(r.economie) + " de moins que le barème";
    }
    zone.appendChild(el("p", { className: "grand", textContent: titre }));
    var m = meilleure(r);
    zone.appendChild(el("p", { textContent: "Vous payez environ " + entiers(m.totalImpot) + " et vous gardez " + entiers(m.netApresImpot) + " sur " + entiers(r.pvBrute) +
      " de gain" + (r.alerteCehr ? ", sans les deux contributions sur les hauts revenus, qui peuvent s’ajouter." : ".") }));
    if (dureeIncoherente(r.saisie, new Date().getFullYear())) {
      zone.appendChild(el("p", { className: "alerte", textContent: "Durée à corriger" + NNBSP + ": des titres achetés avant 2018 et vendus cette année sont détenus depuis au moins " +
        (new Date().getFullYear() - 2018) + " ans. L’abattement au barème est calculé ici avec la durée saisie." }));
    }
    if (partsRetenues(r.saisie) !== r.saisie.parts) {
      zone.appendChild(el("p", { className: "alerte", textContent: "Un couple imposé ensemble a au moins 2 parts" + NNBSP + ": le calcul en retient 2." }));
    }

    var base = el("p", {
      textContent: "Plus-value brute imposable" + NNBSP + ": " + EA.euros(r.pvBrute) +
        " · Abattement retenu au barème" + NNBSP + ": " + r.bareme.typeAbattement +
        " (" + EA.euros(r.bareme.abattement) + ")."
    });

    zone.appendChild(el("ul", { className: "chiffres" }, [
      el("li", null, [
        el("strong", { textContent: EA.euros(r.pfu.totalImpot) }),
        "Fiscalité totale au PFU (" + EA.pct(r.pfu.tauxEffectif) + " effectif)"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.bareme.totalImpot) }),
        "Fiscalité totale au barème 2026 (" + EA.pct(r.bareme.tauxEffectif) + " effectif)"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.economie) }),
        "Économie avec l’option la moins chère"
      ])
    ]));

    if (r.conflitNonCumul) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Règle de non-cumul (art. 150-0 D ter CGI)" + NNBSP + ": l’abattement fixe départ à la retraite (" +
          EA.eurosEntiers(r.plafondRetraite) + ") ne se cumule pas avec l’abattement proportionnel pour durée de détention. Le simulateur retient automatiquement l’abattement le plus favorable au barème (" +
          r.bareme.typeAbattement + ")."
      }));
    }

    if (r.alerteCehr) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Revenus élevés (art. 223 sexies CGI)" + NNBSP + ": vos revenus de l’année, vente comprise, dépassent " +
          EA.eurosEntiers(r.seuilCehr) + ". La contribution exceptionnelle sur les hauts revenus (3" + NBSP + "% puis 4" + NBSP +
          "%) peut s’appliquer en supplément, avec mécanisme de lissage éventuel (revenu exceptionnel). Une seconde contribution existe, la contribution différentielle. Elle vise les foyers domiciliés en France dont le revenu fiscal de référence dépasse " +
          EA.eurosEntiers(250000) + " pour une personne seule ou " + EA.eurosEntiers(500000) + " pour un couple imposé ensemble. Elle complète l’impôt quand il reste sous un minimum proche de 20" + NBSP +
          "% de ce revenu. Cet outil ne la calcule pas. Si vous pensez la devoir pour vos revenus de 2026, un acompte était à payer entre le 1er et le 15" + NBSP + "décembre 2026."
      }));
    }

    function diff(a, b) {
      var d = centimes(b - a);
      return (d > 0 ? "+" : "") + EA.euros(d);
    }

    function ligne(lib, vPfu, vBar, vDiff, gras) {
      function cell(t) {
        return el("td", { className: "nombre" }, [gras ? el("strong", { textContent: t }) : t]);
      }
      return el("tr", null, [
        el("th", { scope: "row" }, [gras ? el("strong", { textContent: lib }) : lib]),
        cell(vPfu),
        cell(vBar),
        cell(vDiff)
      ]);
    }

    var tbody = el("tbody", null, [
      ligne("Plus-value brute de cession", EA.euros(r.pvBrute), EA.euros(r.pvBrute), EA.euros(0), false),
      ligne("Abattement appliqué sur la base IR", EA.euros(r.pfu.abattement), EA.euros(r.bareme.abattement), diff(r.pfu.abattement, r.bareme.abattement), false),
      ligne("CSG déductible imputée (" + EA.pct(r.tauxCsgDed) + ", barème seul)", EA.euros(0), EA.euros(r.bareme.csgDeductible), diff(0, r.bareme.csgDeductible), false),
      ligne("Base imposable à l’impôt sur le revenu", EA.euros(r.pfu.baseIr), EA.euros(r.bareme.baseIr), diff(r.pfu.baseIr, r.bareme.baseIr), false),
      ligne("Impôt sur le revenu (" + EA.pct(r.tauxPfuIr) + " vs barème 2026)", EA.euros(r.pfu.ir), EA.euros(r.bareme.ir), diff(r.pfu.ir, r.bareme.ir), false),
      ligne("Prélèvements sociaux (" + EA.pct(r.tauxPs) + " sur PV brute)", EA.euros(r.pfu.ps), EA.euros(r.bareme.ps), EA.euros(0), false),
      ligne("Total fiscalité et prélèvements sociaux", EA.euros(r.pfu.totalImpot), EA.euros(r.bareme.totalImpot), diff(r.pfu.totalImpot, r.bareme.totalImpot), true),
      ligne("Plus-value nette conservée après impôt", EA.euros(r.pfu.netApresImpot), EA.euros(r.bareme.netApresImpot), diff(r.pfu.netApresImpot, r.bareme.netApresImpot), true),
      ligne("Taux effectif global d’imposition", EA.pct(r.pfu.tauxEffectif), EA.pct(r.bareme.tauxEffectif), (r.bareme.tauxEffectif - r.pfu.tauxEffectif > 0 ? "+" : "") + EA.pct(centimes(r.bareme.tauxEffectif - r.pfu.tauxEffectif)), false)
    ]);

    var table = el("table", null, [
      el("caption", { textContent: "Détail des deux options, barème 2026" }),
      el("thead", null, [
        el("tr", null, [
          el("th", { scope: "col", textContent: "Poste" }),
          el("th", { scope: "col", className: "nombre", textContent: "PFU" }),
          el("th", { scope: "col", className: "nombre", textContent: "Barème" }),
          el("th", { scope: "col", className: "nombre", textContent: "Écart" })
        ])
      ]),
      tbody
    ]);
    zone.appendChild(el("p", {
      className: "aide",
      textContent: "Choisir le barème vaut pour tous vos dividendes, intérêts et ventes de titres de l’année. La CSG déductible (6,8" +
        NBSP + "%) se déduit en réalité des revenus de l’année de son paiement, l’année suivante. Son effet est compté ici tout de suite, pour comparer les deux options."
    }));

    [].concat(plier([base, table])).forEach(function (n) { zone.appendChild(n); });
    presenter(zone, r);
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    /* Depuis 2018, la durée ne joue plus sur l’impôt : le champ disparaît. */
    var achat = document.getElementById("avant_2018"), champDuree = document.getElementById("champ-duree");
    function basculeDuree() {
      champDuree.hidden = achat.value !== "avant_2018";
      document.getElementById("duree_detention").required = !champDuree.hidden;
    }
    if (achat && champDuree) { achat.addEventListener("change", basculeDuree); basculeDuree(); }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        prixCession: Number(String(document.getElementById("prix_cession").value).replace(",", ".")),
        prixAcquisition: Number(String(document.getElementById("prix_acquisition").value).replace(",", ".")),
        frais: Number(String(document.getElementById("frais").value).replace(",", ".")) || 0,
        avant2018: document.getElementById("avant_2018").value === "avant_2018",
        dureeDetention: Number(String(document.getElementById("duree_detention").value).replace(",", ".")),
        pmeMoins10Ans: document.getElementById("pme_moins_10_ans").checked,
        departRetraite: document.getElementById("depart_retraite").checked,
        autresRevenus: Number(String(document.getElementById("autres_revenus").value).replace(",", ".")) || 0,
        situation: document.getElementById("situation").value,
        parts: Number(String(document.getElementById("parts").value).replace(",", "."))
      }));
    });
  });

  var api = { calculer: calculer, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient, dureeIncoherente: dureeIncoherente, partsRetenues: partsRetenues };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_CESSION_TITRES = api;
  window.EA_EXEMPLES = [
    { label: "Titres récents · seul", valeurs: { prix_cession: "80000", prix_acquisition: "30000", frais: "1000", avant_2018: "apres_2018", autres_revenus: "35000", situation: "seul", parts: "1" } },
    { label: "Avant 2018 · couple", valeurs: { prix_cession: "250000", prix_acquisition: "50000", frais: "5000", avant_2018: "avant_2018", duree_detention: "15", autres_revenus: "40000", situation: "couple", parts: "2" } },
    { label: "Départ à la retraite", valeurs: { prix_cession: "900000", prix_acquisition: "100000", frais: "10000", avant_2018: "avant_2018", duree_detention: "25", depart_retraite: "1", autres_revenus: "60000", situation: "couple", parts: "2" } }
  ];
  window.EA_CURSEURS = {
    prix_cession: function (lire) { return [0, Math.max(1000000, Math.ceil(Number(lire("prix_cession")) / 500000) * 500000 || 0), 5000]; },
    autres_revenus: function () { return [0, 250000, 1000]; }
  };
})();
