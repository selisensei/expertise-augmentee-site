(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";

  function c(cle, defaut) {
    try { return EA.c(cle).valeur; } catch (_e) { return defaut; }
  }

  function detailTranches(quotient) {
    var t1 = c("ir_tranche_1_max", 11855);
    var t2 = c("ir_tranche_2_max", 30230);
    var t3 = c("ir_tranche_3_max", 86438);
    var t4 = c("ir_tranche_4_max", 185919);
    var bornes = [
      { min: 0, max: t1, taux: 0 },
      { min: t1, max: t2, taux: 11 },
      { min: t2, max: t3, taux: 30 },
      { min: t3, max: t4, taux: 41 },
      { min: t4, max: Infinity, taux: 45 }
    ];
    var lignes = [], total = 0, tmi = 0;
    bornes.forEach(function (b) {
      var base = Math.max(0, Math.min(quotient, b.max) - b.min);
      var impot = base * b.taux / 100;
      if (quotient > b.min) { tmi = b.taux; }
      total += impot;
      lignes.push({ min: b.min, max: b.max, taux: b.taux, base: base, impot: impot });
    });
    return { lignes: lignes, total: total, tmi: tmi };
  }

  function calculCore(revenu, frais, couple, parts, revenu2, fraisReels) {
    var abMin = c("ir_abattement_10_min", 509);
    var abMax = c("ir_abattement_10_max", 14555);
    // La déduction de 10 % est plafonnée par personne (CGI art. 83, 3°), pas par foyer. Pour un couple, la part du
    // second déclarant est saisie à part ; laissée à 0, tout le revenu est compté pour un seul déclarant, ce qui
    // ne surestime jamais l'abattement.
    var second = couple ? Math.min(revenu, Math.max(0, Number(revenu2) || 0)) : 0;
    var declarants = second > 0 ? 2 : 1;
    function abattementPersonne(x) { return x > 0 ? Math.min(x, Math.max(abMin, Math.min(abMax, x * 0.10))) : 0; }
    var reels = frais === "abattement10" && fraisReels > 0;   // montant du foyer entier, à la place des 10 %
    var abattement = reels ? Math.min(revenu, fraisReels) : frais === "abattement10" ? abattementPersonne(revenu - second) + abattementPersonne(second) : 0;
    var rni = Math.max(0, revenu - abattement);
    var baseParts = couple ? 2 : 1;
    var partsEff = Math.max(baseParts, parts);
    var q = rni / partsEff;
    var trParts = detailTranches(q);
    var trBase = detailTranches(rni / baseParts);
    var impotSansPlafond = trParts.total * partsEff;
    var impotBase = trBase.total * baseParts;
    var demiPartsSupp = Math.max(0, (partsEff - baseParts) * 2);
    var plafondGain = demiPartsSupp * c("ir_plafond_demi_part", 1847);
    var plafonne = (impotBase - impotSansPlafond) > plafondGain + 1e-6;
    var impotBrut = plafonne ? (impotBase - plafondGain) : impotSansPlafond;

    var forfait = couple ? c("ir_decote_couple", 1513) : c("ir_decote_seul", 915);
    var tauxDec = c("ir_decote_taux", 45.25) / 100;
    var decote = Math.max(0, forfait - impotBrut * tauxDec);
    var impotNet = Math.max(0, Math.round(impotBrut - decote));
    var tauxMoyen = rni > 0 ? (impotNet / rni) * 100 : 0;
    return {
      abattement: abattement,
      declarants: declarants,
      reels: reels,
      rni: rni,
      quotient: q,
      parts: partsEff,
      tmi: plafonne ? trBase.tmi : trParts.tmi,
      tranches: trParts.lignes,
      impotBrut: impotBrut,
      plafonne: plafonne,
      decote: Math.min(impotBrut, decote),
      impotNet: impotNet,
      mensualite: impotNet / 12,
      tauxMoyen: tauxMoyen,
      revenu: revenu,
      parts0: baseParts,
      impotSansPlafond: impotSansPlafond,
      impotBase: impotBase,
      plafondGain: plafondGain,
      decoteForfait: forfait
    };
  }

  function calculer(p) {
    if (!Number.isFinite(p.revenu) || p.revenu < 0) {
      return { erreur: "Indiquez un revenu imposable positif ou nul." };
    }
    var couple = p.situation === "couple";
    var parts = Number(p.parts);
    if (!Number.isFinite(parts) || parts < 1) {
      return { erreur: "Indiquez un nombre de parts valide (au moins 1)." };
    }
    var fraisReels = Number(p.fraisReels) || 0, preleve = Number(p.preleve) || 0;
    if (fraisReels < 0 || preleve < 0) { return { erreur: "Indiquez des frais et un impôt prélevé positifs ou nuls." }; }
    var res = calculCore(p.revenu, p.frais || "abattement10", couple, parts, p.revenu2, fraisReels);
    res.saisie = p;
    res.preleve = preleve;
    res.solde = res.impotNet - preleve;
    if (res.reels) { res.impotForfait = calculCore(p.revenu, "abattement10", couple, parts, p.revenu2).impotNet; }
    var supp = Math.max(0, Number(p.supplement) || 0);
    if (supp > 0) {
      var apres = calculCore(p.revenu + supp, p.frais || "abattement10", couple, parts, p.revenu2, fraisReels);
      res.supplement = {
        montant: supp,
        impotEnPlus: apres.impotNet - res.impotNet,
        resteEnPoche: supp - (apres.impotNet - res.impotNet),
        tauxEffectifSupp: ((apres.impotNet - res.impotNet) / supp) * 100
      };
    }
    return res;
  }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }
  function nbParts(n) { return EA.nombre(n, n % 1 ? (n * 2 % 1 ? 2 : 1) : 0) + (n >= 2 ? " parts" : " part"); }

  /* Même foyer, autre revenu : c’est toujours le moteur qui répond. */
  function avec(r, revenu) {
    var s = r.saisie;
    return calculer({ revenu: revenu, frais: s.frais, situation: s.situation, parts: s.parts, revenu2: s.revenu2, supplement: 0, fraisReels: s.fraisReels });
  }

  /* Échelle commune au curseur et à la courbe : elle ne bouge pas pendant que l’on fait glisser. */
  function echelle(revenu) { return [120000, 320000, 520000, 1100000].filter(function (m) { return revenu <= m; })[0] || Math.ceil(revenu); }

  /* Premier revenu, à l’euro près, où la dernière tranche atteinte change. Sans changement avant max : null. */
  function trancheSuivante(r, max) {
    var lo = r.revenu, hi = max;
    if (!(avec(r, max).tmi > r.tmi)) { return null; }
    while (hi - lo > 1) {
      var m = Math.floor((lo + hi) / 2);
      if (avec(r, m).tmi > r.tmi) { hi = m; } else { lo = m; }
    }
    return { revenu: hi, taux: avec(r, hi).tmi };
  }

  function reponse(r) {
    return r.impotNet > 0 ? entiers(r.impotNet) + " d’impôt pour " + entiers(r.revenu) + " de revenu, déclaré en 2027"
      : "Aucun impôt pour " + entiers(r.revenu) + " de revenu, déclaré en 2027";
  }

  /* Impôt et revenu restant selon le revenu du foyer. */
  function courbe(r) {
    var max = echelle(r.revenu), impot = [], reste = [];
    if (max > 520000) { return null; }
    for (var i = 0; i <= 60; i += 1) {
      var x = max * i / 60, n = avec(r, x).impotNet;
      impot.push([x, n]);
      reste.push([x, x - n]);
    }
    /* Le point exact du dossier : la légende lit alors le montant du moteur, sans interpolation. */
    [impot, reste].forEach(function (s, k) {
      s.push([r.revenu, k ? r.revenu - r.impotNet : r.impotNet]);
      s.sort(function (a, b) { return a[0] - b[0]; });
    });
    var suite = trancheSuivante(r, max);
    return {
      titre: "Impôt et revenu restant",
      axe: "Montants par an, selon le revenu du foyer",
      resume: "Courbes selon le revenu. Pour " + entiers(r.revenu) + "\u202f: " + entiers(r.impotNet) + " d’impôt, " + entiers(r.revenu - r.impotNet) + " restants.",
      x: r.revenu,
      series: [{ nom: "Impôt", points: impot }, { nom: "Reste", points: reste }],
      bascule: suite ? { x: suite.revenu, texte: "La tranche suivante, à " + suite.taux + "\u00a0%, commence vers " + entiers(suite.revenu) + " de revenu pour ce foyer." } : null,
      champ: "revenu",
      versChamp: function (x) { return Math.round(x / 500) * 500; }
    };
  }

  /* Le revenu imposable du foyer, tranche par tranche. Avantage des parts plafonné : l’impôt part du calcul sans les parts en plus. */
  function figure(r) {
    if (!(r.rni > 0)) { return null; }
    var parts = r.plafonne ? r.parts0 : r.parts, lignes = r.plafonne ? detailTranches(r.rni / r.parts0).lignes : r.tranches;
    return {
      type: "barres",
      titre: "Votre revenu imposable, tranche par tranche",
      lignes: lignes.filter(function (t) { return t.base > 0; }).map(function (t) {
        return { nom: "À " + t.taux + NBSP + "%" + NNBSP + ": " + (t.taux ? entiers(t.impot * parts) + " d’impôt" : "pas d’impôt"), valeur: t.base * parts, cle: t.taux === r.tmi };
      }),
      note: r.plafonne ? "Tranches calculées avec " + nbParts(parts) + ". L’avantage des parts en plus, limité à " + entiers(r.plafondGain) + ", est ensuite retiré" + (r.decote > 0 ? ", puis une décote de " + entiers(r.decote) : "") + "."
        : r.decote > 0 ? "Une décote de " + entiers(r.decote) + " réduit ensuite cet impôt."
        : r.tmi > 11 ? "Le taux de " + r.tmi + NBSP + "% ne touche que la dernière partie du revenu." : null
    };
  }

  function origines(r) {
    var lignes = [], abMin = c("ir_abattement_10_min", 509), abMax = c("ir_abattement_10_max", 14555), s = r.saisie;
    if (r.reels) {
      lignes.push({ libelle: "Frais réels", calcul: EA.euros(r.abattement) + " retirés à la place de l’abattement de 10\u00a0%", hypothese: "Montant saisi par vous" });
    } else if (r.abattement > 0) {
      var dix = Math.abs(r.abattement - r.revenu * 0.10) < 0.005;
      lignes.push({ libelle: "Abattement de 10\u00a0%", calcul: dix ? EA.euros(r.revenu) + " × 10\u00a0% = " + EA.euros(r.abattement)
        : "10\u00a0% par déclarant, entre " + EA.euros(abMin) + " et " + EA.euros(abMax) + " chacun\u202f: " + EA.euros(r.abattement),
      cle: !dix && r.abattement < r.revenu * 0.10 ? "ir_abattement_10_max" : "ir_abattement_10_min" });
    }
    lignes.push({ libelle: "Revenu imposable", calcul: EA.euros(r.revenu) + " − " + EA.euros(r.abattement) + " = " + EA.euros(r.rni),
      hypothese: s.frais === "aucun" ? "Aucun abattement, selon votre saisie" : undefined });
    lignes.push({ libelle: "Quotient familial", calcul: EA.euros(r.rni) + " ÷ " + nbParts(r.parts) + " = " + EA.euros(r.quotient), hypothese: r.parts === Number(s.parts) ? "Nombre de parts saisi par vous" : "Un couple compte au moins 2 parts" });
    lignes.push({ libelle: "Impôt selon le barème", calcul: "Barème des revenus de 2026 sur " + EA.euros(r.quotient) + ", multiplié par " + nbParts(r.parts) + " = " + EA.euros(r.impotSansPlafond), cle: "ir_tranche_2_max" });
    if (r.plafonne) {
      lignes.push({ libelle: "Plafonnement du quotient familial", calcul: "Impôt avec " + nbParts(r.parts0) + ", " + EA.euros(r.impotBase) + " − " + EA.euros(r.plafondGain) + " = " + EA.euros(r.impotBrut), cle: "ir_plafond_demi_part" });
    }
    if (r.decote > 0) {
      lignes.push({ libelle: "Décote", calcul: r.decote < r.impotBrut
        ? EA.euros(r.decoteForfait) + " − " + EA.euros(r.impotBrut) + " × " + EA.pct(c("ir_decote_taux", 45.25)) + " = " + EA.euros(r.decote)
        : "Limitée au montant de l’impôt\u202f: " + EA.euros(r.decote), cle: s.situation === "couple" ? "ir_decote_couple" : "ir_decote_seul" });
    }
    lignes.push({ libelle: "Impôt à payer", calcul: EA.euros(r.impotBrut) + " − " + EA.euros(r.decote) + " = " + entiers(r.impotNet), hypothese: "Arrondi à l’euro" });
    if (r.preleve > 0) {
      lignes.push({ libelle: r.solde < 0 ? "Trop prélevé" : "Reste à payer", calcul: entiers(r.impotNet) + " − " + entiers(r.preleve) + " = " + entiers(r.solde), hypothese: "Impôt déjà prélevé saisi par vous" });
    }
    return lignes;
  }

  function phraseSolde(r) {
    return "Avec " + entiers(r.preleve) + " déjà prélevés à la source, " + (r.solde > 0 ? "il resterait " + entiers(r.solde) + " à payer" : r.solde < 0 ? "le trop prélevé serait de " + entiers(-r.solde) : "il ne resterait rien à payer") + ".";
  }
  function phraseReels(r) {
    var d = r.impotForfait - r.impotNet;
    return "Avec l’abattement de 10\u00a0% au lieu des frais réels, l’impôt serait de " + entiers(r.impotForfait) +
      (d > 0 ? "\u202f: les frais réels sont plus intéressants." : d < 0 ? "\u202f: l’abattement est plus intéressant." : ", soit le même montant.");
  }

  /* Explication à remettre au client : montants du moteur, arrondis à l’euro. */
  function lectureClient(r) {
    var plus = r.supplement ? r.supplement.montant : 1000;
    var hausse = r.supplement ? r.supplement.impotEnPlus : avec(r, r.revenu + plus).impotNet - r.impotNet;
    var phrases = [];
    if (r.impotNet > 0) {
      phrases.push("Cela représente " + entiers(r.mensualite) + " par mois. Il vous reste " + entiers(r.revenu - r.impotNet) + " sur " + entiers(r.revenu) + " de revenu.");
      phrases.push("Votre dernière tranche est à " + r.tmi + "\u00a0%. Ce taux ne touche que la partie la plus haute de votre revenu. En moyenne, vous payez " + EA.pct(r.tauxMoyen) + " de votre revenu imposable.");
    } else {
      phrases.push("Avec " + entiers(r.revenu) + " de revenu et " + nbParts(r.parts) + ", le calcul ne laisse aucun impôt à payer.");
    }
    phrases.push(hausse > 0 ? "Avec " + entiers(plus) + " de revenu en plus, vous paieriez " + entiers(hausse) + " d’impôt de plus et vous garderiez " + entiers(plus - hausse) + "."
      : "Avec " + entiers(plus) + " de revenu en plus, votre impôt ne changerait pas.");
    if (r.preleve > 0) { phrases[0] += " " + phraseSolde(r); }
    if (r.plafonne) { phrases.push("L’avantage lié à vos parts supplémentaires est limité à " + entiers(r.plafondGain) + ". Cette limite est atteinte."); }
    var verifier = ["Le nombre de parts du foyer\u202f: ici, " + nbParts(r.parts) + "."];
    if (r.reels) { verifier.push("Vos justificatifs de frais. " + phraseReels(r)); }
    else if (r.abattement > 0) { verifier.push("Vos frais professionnels réels\u202f: s’ils dépassent " + entiers(r.abattement) + ", les déclarer peut être plus intéressant."); }
    if (!r.reels && (r.abattement === c("ir_abattement_10_max", 14555) || r.abattement === c("ir_abattement_10_min", 509))) { verifier.push("L’abattement de 10\u00a0% : " + entiers(r.abattement) + " est le dernier montant publié (revenus de 2025). Il reste à confirmer pour ceux de 2026."); }
    verifier.push("Les réductions et crédits d’impôt, qui ne sont pas comptés ici.");
    verifier.push(r.preleve > 0 ? "Le montant déjà prélevé à la source, indiqué sur vos bulletins de paie." : "Les sommes déjà prélevées à la source, qui ne sont pas déduites ici.");
    return {
      titre: r.impotNet > 0 ? "Votre impôt serait d’environ " + entiers(r.impotNet) + " pour l’année." : "Vous n’auriez pas d’impôt sur le revenu à payer.",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Estimation indicative avec le barème des revenus de 2026, déclarés en 2027. Elle ne remplace pas l’étude de votre dossier."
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
    if (r.erreur) {
      zone.textContent = "";
      var p = document.createElement("p");
      p.className = "alerte";
      p.setAttribute("role", "alert");
      p.textContent = r.erreur;
      zone.appendChild(p);
    } else {
      var noeuds = [
        EA.el("p", { "class": "grand" }, reponse(r)),
        EA.el("p", null,
          "Soit ",
          EA.el("strong", null, entiers(r.mensualite) + " par mois"),
          " · Tranche marginale (TMI)" + NNBSP + ": ",
          EA.el("strong", null, r.tmi + NBSP + "%"),
          " · Taux moyen" + NNBSP + ": ",
          EA.el("strong", null, EA.pct(r.tauxMoyen)),
          " du revenu net imposable."
        )
      ];
      var detail = [];
      if (r.parts !== Number(r.saisie.parts)) {
        noeuds.push(EA.el("p", { "class": "aide" }, "Un couple compte au moins 2 parts" + NNBSP + ": le calcul en retient " + EA.nombre(r.parts, r.parts % 1 ? 1 : 0) + "."));
      }
      if (r.preleve > 0) { noeuds.push(EA.el("p", null, phraseSolde(r))); }
      if (r.reels) { noeuds.push(EA.el("p", null, phraseReels(r))); }
      if (!r.supplement) {
        /* Le coût réel d’un revenu en plus n’est pas toujours la dernière tranche : la décote et l’abattement jouent aussi. */
        var hausse = avec(r, r.revenu + 1000).impotNet - r.impotNet;
        noeuds.push(EA.el("p", null, hausse > 0 ? "Pour 1\u202f000" + NBSP + "€ de revenu en plus" + NNBSP + ": " + entiers(hausse) + " d’impôt en plus, soit " + EA.nombre(hausse / 10, hausse % 10 ? 1 : 0) + NBSP + "%."
          : "Pour 1\u202f000" + NBSP + "€ de revenu en plus, l’impôt ne changerait pas."));
      }
      if (r.abattement > 0) {
        detail.push(EA.el("p", null,
          (r.reels ? "Revenu net imposable après frais réels (" : "Revenu net imposable après abattement de 10" + NBSP + "% (") + EA.euros(r.abattement) + (r.declarants === 2 && !r.reels ? ", plafonné pour chacun des deux déclarants" : "") + ")" + NNBSP + ": ",
          EA.el("strong", null, EA.euros(r.rni)),
          " (quotient familial" + NNBSP + ": " + EA.euros(r.quotient) + " par part)."
        ));
      }
      if (r.plafonne) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Plafonnement du quotient familial appliqué (" + EA.euros(c("ir_plafond_demi_part", 1847)) + " par demi-part supplémentaire)."));
      }
      if (r.decote > 0) {
        detail.push(EA.el("p", null, "Décote appliquée" + NNBSP + ": ", EA.el("strong", null, "−" + EA.euros(r.decote)), "."));
      }
      detail.push(EA.el("table", null,
        EA.el("caption", null, "Détail par tranche, pour " + nbParts(r.parts)),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Tranche"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Revenu du foyer"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Impôt")
        )),
        EA.el("tbody", null, r.tranches.map(function (t) {
          var borne = t.taux + (t.max === Infinity ? "\u00a0% au-delà de " + EA.eurosEntiers(t.min) : "\u00a0% jusqu’à " + EA.eurosEntiers(t.max)) + (r.parts > 1 ? " par part" : "");
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, borne),
            EA.el("td", { "class": "nombre" }, EA.euros(t.base * r.parts)),
            EA.el("td", { "class": "nombre" }, EA.euros(t.impot * r.parts))
          );
        }))
      ));
      if (r.supplement) {
        noeuds.push(EA.el("p", null,
          EA.el("strong", null, "Avec un revenu en plus de " + EA.euros(r.supplement.montant)),
          NNBSP + ": " + EA.euros(r.supplement.impotEnPlus) + " d’impôt en plus (" + EA.pct(r.supplement.tauxEffectifSupp) + "), soit ",
          EA.el("strong", null, EA.euros(r.supplement.resteEnPoche)),
          " conservés après IR."
        ));
      }
      noeuds.push(plier(detail));
      EA.remplacer(zone, noeuds);
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), montant: { nom: "Impôt de l’année", valeur: r.impotNet }, courbe: courbe(r), origines: origines(r), client: lectureClient(r) });
    }
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    function lireSecond() {   // champ absent (page plus ancienne en cache) : un seul déclarant, comme laissé à 0
      var champ = document.getElementById("revenu2");
      return champ ? Number(String(champ.value).replace(",", ".")) || 0 : 0;
    }
    function facultatif(id) {
      var champ = document.getElementById(id);
      return champ ? Number(String(champ.value).replace(",", ".")) || 0 : 0;
    }
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    /* Une question sans objet disparaît : revenus de la seconde personne pour une personne seule, frais réels s’ils sont déjà déduits. */
    var situation = document.getElementById("situation"), frais = document.getElementById("frais");
    function montrer() {
      [["revenu2", situation.value === "couple"], ["frais_reels", frais.value === "abattement10"]].forEach(function (q) {
        var champ = document.getElementById(q[0]), bloc = champ && champ.closest ? champ.closest(".champ") : null;
        if (bloc) { bloc.hidden = !q[1]; }
      });
    }
    if (situation.addEventListener) {
      situation.addEventListener("change", function (e) {
        /* Geste du lecteur seulement : un lien partagé garde ses parts. */
        var parts = document.getElementById("parts"), couple = situation.value === "couple";
        if (e.isTrusted && Number(parts.value) === (couple ? 1 : 2)) { parts.value = couple ? "2" : "1"; }
        montrer();
      });
      frais.addEventListener("change", montrer);
      montrer();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        revenu: Number(document.getElementById("revenu").value.replace(",", ".")),
        frais: document.getElementById("frais").value,
        situation: document.getElementById("situation").value,
        parts: Number(document.getElementById("parts").value.replace(",", ".")),
        supplement: Number(document.getElementById("supplement").value.replace(",", ".")) || 0,
        revenu2: lireSecond(),
        fraisReels: facultatif("frais_reels"),
        preleve: facultatif("preleve")
      }));
    });
  });

  window.EA_IR = { calculer: calculer, reponse: reponse, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient };
  window.EA_CURSEURS = {
    revenu: function (lire) { return [0, echelle(Number(lire("revenu"))), 500]; },
    supplement: function (lire) { var x = Number(lire("supplement")); return [0, x <= 30000 ? 30000 : Math.ceil(x), 500]; }
  };
})();
