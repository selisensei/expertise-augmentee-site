/* Comparateur Micro-entreprise vs EURL (TNS) vs SASU (Assimilé salarié). Pure DOM, 0 cookie. */
(function () {
  "use strict";

  var donnees = typeof module !== "undefined" && module.exports
    ? require("../donnees.json") : window.EA_DONNEES;
  var constantes = donnees.constantes;

  function valeur(cle) {
    var v = constantes[cle].valeur;
    if (!Number.isFinite(v)) { throw new Error("Barème indisponible : " + cle); }
    return v;
  }

  function situationAcre(iso, activite) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) { return null; }
    var debut = new Date(iso + "T00:00:00Z");
    if (!Number.isFinite(debut.getTime()) || debut.toISOString().slice(0, 10) !== iso) { return null; }
    var fin = new Date(Date.UTC(debut.getUTCFullYear(), (Math.floor(debut.getUTCMonth() / 3) + 4) * 3, 0));
    var cle = "acre_taux_exoneration_micro";
    var bascule = constantes[cle].valable_du;
    var annee = constantes["micro_cotisations_" + activite].valable_du.slice(0, 4);
    if (!bascule || iso.slice(0, 4) > annee || String(fin.getUTCFullYear()) < annee) { return null; }
    var reduction = valeur(iso < bascule ? cle + "_anterieur" : cle);
    // Calcul en dixièmes de point pour éviter un arrondi supérieur parasite en virgule flottante.
    var dixiemes = Math.round(valeur("micro_cotisations_" + activite) * 10);
    var taux = Math.ceil(dixiemes * (100 - reduction) / 100) / 10;
    return { fin: fin.toISOString().slice(0, 10), reduction: reduction, taux: taux };
  }

  function irBareme2026(revenuImposable, parts) {
    var r = Math.max(0, Number(revenuImposable) || 0);
    var p = Math.max(1, Number(parts) || 1);
    var q = r / p;
    var tranches = [
      [valeur("ir_tranche_1_max"), 0],
      [valeur("ir_tranche_2_max"), 0.11],
      [valeur("ir_tranche_3_max"), 0.30],
      [valeur("ir_tranche_4_max"), 0.41],
      [Infinity, 0.45]
    ];
    var impPart = 0;
    var prec = 0;
    tranches.forEach(function (t) {
      if (q > prec) {
        impPart += (Math.min(q, t[0]) - prec) * t[1];
      }
      prec = t[0];
    });
    /* La décote réduit les petits impôts : sans elle, le statut annoncé gagnant à l'accueil était faux sous 30 000 €. */
    var brut = impPart * p;
    var decote = Math.max(0, valeur(p < 2 ? "ir_decote_seul" : "ir_decote_couple") - brut * valeur("ir_decote_taux") / 100);
    return Math.round(Math.max(0, brut - decote));
  }

  /* Revenu imposable du dirigeant : déduction de 10 % pour frais, bornée par un minimum et un plafond. */
  function apresFrais(net) {
    return net - Math.min(net, Math.max(valeur("ir_abattement_10_min"), Math.min(valeur("ir_abattement_10_max"), net * 0.1)));
  }

  function comparerStatuts(caHt, charges, activite, parts, acre) {
    var ca = Number(caHt);
    var ch = Math.max(0, Number(charges) || 0);
    var p = Number(parts || 1);
    if (!Number.isFinite(ca) || ca <= 0) { return null; }
    if (["ventes", "services", "bnc"].indexOf(activite) < 0 || !Number.isFinite(ch) || !Number.isFinite(p) || p <= 0) { return null; }
    var mp = {
      plafond: valeur(activite === "ventes" ? "micro_plafond_ventes" : "micro_plafond_services"),
      cotis: valeur("micro_cotisations_" + activite) / 100,
      abattement: valeur("micro_abattement_" + activite) / 100
    };
    var beneficeAvantRemu = Math.max(0, ca - ch);

    // 1. Micro-entreprise
    var aide = acre ? situationAcre(acre.date, activite) : null;
    var assiette = acre ? acre.montant : 0;
    var erreur = "";
    if (acre && !aide) {
      erreur = "Indiquez une création ou reprise dont la période d’ACRE couvre une partie de l’année simulée.";
    } else if (!Number.isFinite(assiette) || assiette < 0 || assiette > ca) {
      erreur = "Indiquez la part encaissée pendant l’ACRE, entre zéro et votre chiffre d’affaires annuel.";
    }
    var cotisMicro = erreur ? null : Math.round((ca - assiette) * mp.cotis + (aide ? assiette * aide.taux / 100 : 0));
    var imposableMicro = Math.round(ca * (1 - mp.abattement));
    var irMicro = irBareme2026(imposableMicro, p);
    var netMicro = Math.round(ca - ch - cotisMicro - irMicro);

    // 2. EURL à l'IS (TNS : ~45 % sur net, abattement 10 % IR)
    var tauxTns = valeur("statut_tns_cotisations_taux_indicatif") / 100;
    var netAvantIrEurl = Math.round(beneficeAvantRemu / (1 + tauxTns));
    var cotisEurl = beneficeAvantRemu - netAvantIrEurl;
    var irEurl = irBareme2026(apresFrais(netAvantIrEurl), p);
    var netEurl = netAvantIrEurl - irEurl;

    // 3. SASU à l'IS (Assimilé salarié : ~82 % sur net avant impôt, abattement 10 % IR)
    var tauxSasu = valeur("statut_sasu_cotisations_sur_net_indicatif") / 100;
    var netAvantIrSasu = Math.round(beneficeAvantRemu / (1 + tauxSasu));
    var cotisSasu = beneficeAvantRemu - netAvantIrSasu;
    var irSasu = irBareme2026(apresFrais(netAvantIrSasu), p);
    var netSasu = netAvantIrSasu - irSasu;

    return {
      erreur: erreur,
      saisie: { ca: ca, charges: ch, activite: activite, parts: p, acre: acre || null },
      acre: aide,
      beneficeAvantRemu: beneficeAvantRemu,
      micro: {
        eligible: ca <= mp.plafond,
        plafond: mp.plafond,
        tauxCotisations: valeur("micro_cotisations_" + activite),
        abattement: valeur("micro_abattement_" + activite),
        imposable: imposableMicro,
        cotisations: cotisMicro,
        ir: irMicro,
        netDisponible: erreur ? null : netMicro
      },
      eurl: {
        netAvantIr: netAvantIrEurl,
        cotisations: cotisEurl,
        ir: irEurl,
        netDisponible: netEurl
      },
      sasu: {
        netAvantIr: netAvantIrSasu,
        cotisations: cotisSasu,
        ir: irSasu,
        netDisponible: netSasu
      }
    };
  }

  var NBSP = "\u00a0", NNBSP = "\u202f";
  var NOMS = { micro: "micro-entreprise", eurl: "EURL", sasu: "SASU" };
  var AVEC_ARTICLE = { micro: "la micro-entreprise", eurl: "l’EURL", sasu: "la SASU" };

  function eur(n) { return window.EA.eurosEntiers(Math.round(n)); }

  /* Statuts comparables, du net le plus élevé au plus faible. La micro n’y figure que sous son plafond. */
  function classer(r) {
    return (r.micro.eligible ? ["micro"] : []).concat(["eurl", "sasu"]).map(function (k) { return { cle: k, net: r[k].netDisponible }; })
      .sort(function (a, b) { return b.net - a.net; });
  }

  function reponse(r) {
    var premier = classer(r)[0];
    return premier.net > 0 ? "Net estimé le plus élevé" + NNBSP + ": " + NOMS[premier.cle] + ", " + eur(premier.net) + " par an"
      : "Aucun revenu à comparer" + NNBSP + ": les charges absorbent tout";
  }

  /* Micro-entreprise et EURL quand les charges varient. La SASU, plus cotisée à enveloppe égale, reste sous l’EURL. */
  function courbe(r) {
    var s = r.saisie;
    if (!r.micro.eligible || r.beneficeAvantRemu <= 0) { return null; }
    function a(x) { return comparerStatuts(s.ca, x, s.activite, s.parts, s.acre); }
    var xs = [s.charges], micro = [], eurl = [], croisements = [];
    for (var i = 0; i <= 40; i += 1) { xs.push(s.ca * i / 40); }
    xs.sort(function (m, n) { return m - n; });
    xs.forEach(function (x, k) {
      var t = a(x);
      micro.push([x, t.micro.netDisponible]);
      eurl.push([x, t.eurl.netDisponible]);
      if (k && (micro[k - 1][1] > eurl[k - 1][1]) !== (micro[k][1] > eurl[k][1])) { croisements.push([xs[k - 1], x]); }
    });
    var bascule = null;
    if (croisements.length === 1 && micro[0][1] > eurl[0][1]) {
      var bas = croisements[0][0], haut = croisements[0][1];
      for (var j = 0; j < 30; j += 1) {
        var mid = (bas + haut) / 2, tm = a(mid);
        if (tm.micro.netDisponible > tm.eurl.netDisponible) { bas = mid; } else { haut = mid; }
      }
      bascule = { x: haut, texte: "L’EURL passe devant la micro-entreprise à partir d’environ " + eur(Math.round(haut / 100) * 100) + " de charges." };
    }
    return {
      titre: "Micro-entreprise ou EURL selon vos charges",
      axe: "Net par an après impôt. La SASU reste sous l’EURL dans ce calcul.",
      resume: "Net annuel selon les charges. Avec " + eur(s.charges) + " de charges" + NNBSP + ": " + eur(r.micro.netDisponible) + " en micro-entreprise, " + eur(r.eurl.netDisponible) + " en EURL.",
      x: s.charges,
      series: [{ nom: "Micro-entreprise", points: micro }, { nom: "EURL", points: eurl }],
      bascule: bascule,
      champ: "charges",
      versChamp: function (x) { return Math.round(x / 100) * 100; }
    };
  }

  /* Les statuts du plus au moins rémunérateur. */
  function figure(r) {
    var rang = classer(r);
    if (!(rang[0].net > 0)) { return null; }
    return {
      type: "barres",
      titre: "Ce qui vous reste par an selon le statut",
      lignes: rang.map(function (x) { return { nom: { micro: "Micro-entreprise", eurl: "EURL", sasu: "SASU" }[x.cle], valeur: x.net, cle: x.net === rang[0].net }; }),
      note: "Après charges, cotisations et impôt sur le revenu, estimés."
    };
  }

  function origines(r) {
    var EA = window.EA, s = r.saisie, foyer = EA.nombre(s.parts, s.parts % 1 ? 1 : 0) + (s.parts >= 2 ? " parts" : " part");
    var suite = ", " + foyer + ", décote comprise, sans plafonnement = ";
    function indicatif(cle) { return "Hypothèse" + NNBSP + ": " + valeur(cle) + NBSP + "% du revenu net, un ordre de grandeur et non un taux officiel"; }
    function abattu(net) {
      var dix = net * 0.1, max = valeur("ir_abattement_10_max"), min = valeur("ir_abattement_10_min");
      return dix > max ? " moins " + eur(max) + " (plafond de l’abattement de 10" + NBSP + "%)" : dix < min ? " moins " + eur(Math.min(net, min)) + " (minimum de l’abattement)" : " moins 10" + NBSP + "%";
    }
    var assiette = r.acre ? s.acre.montant : 0;
    var lignes = [
      { libelle: "Cotisations en micro-entreprise", calcul: r.acre
        ? eur(s.ca - assiette) + " × " + EA.pct(r.micro.tauxCotisations) + " + " + eur(assiette) + " × " + EA.pct(r.acre.taux) + " (ACRE) = " + eur(r.micro.cotisations)
        : eur(s.ca) + " × " + EA.pct(r.micro.tauxCotisations) + " = " + eur(r.micro.cotisations), cle: "micro_cotisations_" + s.activite },
      { libelle: "Revenu imposable en micro-entreprise", calcul: eur(s.ca) + " moins " + EA.pct(r.micro.abattement) + " = " + eur(r.micro.imposable), cle: "micro_abattement_" + s.activite },
      { libelle: "Impôt en micro-entreprise", calcul: "Barème 2026 sur " + eur(r.micro.imposable) + suite + eur(r.micro.ir), cle: "ir_tranche_2_max" },
      { libelle: "Net en micro-entreprise", calcul: eur(s.ca) + " − " + eur(s.charges) + " − " + eur(r.micro.cotisations) + " − " + eur(r.micro.ir) + " = " + eur(r.micro.netDisponible) },
      { libelle: "Rémunération en EURL", calcul: eur(r.beneficeAvantRemu) + " ÷ " + EA.nombre(1 + valeur("statut_tns_cotisations_taux_indicatif") / 100, 2) + " = " + eur(r.eurl.netAvantIr) + ", après " + eur(r.eurl.cotisations) + " de cotisations", hypothese: indicatif("statut_tns_cotisations_taux_indicatif") },
      { libelle: "Impôt en EURL", calcul: "Barème 2026 sur " + eur(r.eurl.netAvantIr) + abattu(r.eurl.netAvantIr) + suite + eur(r.eurl.ir), cle: "ir_tranche_2_max" },
      { libelle: "Rémunération en SASU", calcul: eur(r.beneficeAvantRemu) + " ÷ " + EA.nombre(1 + valeur("statut_sasu_cotisations_sur_net_indicatif") / 100, 2) + " = " + eur(r.sasu.netAvantIr) + ", après " + eur(r.sasu.cotisations) + " de cotisations", hypothese: indicatif("statut_sasu_cotisations_sur_net_indicatif") },
      { libelle: "Impôt en SASU", calcul: "Barème 2026 sur " + eur(r.sasu.netAvantIr) + abattu(r.sasu.netAvantIr) + suite + eur(r.sasu.ir), cle: "ir_tranche_2_max" }
    ];
    /* Au-dessus du plafond, la micro-entreprise n’est pas ouverte : ses quatre lignes disparaissent. */
    return r.micro.eligible ? lignes : [{ libelle: "Micro-entreprise", calcul: "Non applicable" + NNBSP + ": " + eur(s.ca) + " dépasse le plafond de " + eur(r.micro.plafond), cle: s.activite === "ventes" ? "micro_plafond_ventes" : "micro_plafond_services" }].concat(lignes.slice(4));
  }

  /* Explication à remettre au client : phrases fixes, montants du calcul arrondis à l’euro. */
  function lectureClient(r) {
    var s = r.saisie, rang = classer(r), premier = rang[0], c = courbe(r);
    var phrases = ["Vous facturez " + eur(s.ca) + " par an et vous dépensez " + eur(s.charges) + " pour votre activité. Le calcul suppose que vous vous versez tout le reste."];
    if (premier.net > 0) {
      phrases.push("Après cotisations et impôt, il resterait environ " + rang.map(function (x) { return eur(x.net) + " avec " + AVEC_ARTICLE[x.cle]; }).join(", ").replace(/, ([^,]*)$/, " et $1") + ".");
    } else {
      phrases.push("Vos dépenses absorbent vos recettes" + NNBSP + ": aucun des statuts ne vous laisse de revenu.");
    }
    if (!r.micro.eligible) {
      phrases.push("La micro-entreprise n’est pas comparée" + NNBSP + ": vos recettes dépassent son plafond, " + eur(r.micro.plafond) + " par an.");
    } else if (c && c.bascule) {
      phrases.push("Vos dépenses font la différence" + NNBSP + ": à partir d’environ " + eur(Math.round(c.bascule.x / 100) * 100) + " par an, l’EURL vous laisserait plus que la micro-entreprise.");
    }
    phrases.push("La protection sociale n’est pas la même" + NNBSP + ": en SASU, vous relevez du régime général des salariés" + NNBSP + "; en micro-entreprise et en EURL, de celui des indépendants.");
    return {
      titre: premier.net > 0 ? "Dans cette estimation, " + AVEC_ARTICLE[premier.cle] + " vous laisse le revenu le plus élevé." : "Avec ces chiffres, aucun statut ne vous laisse de revenu.",
      paragraphes: phrases,
      verifier: [
        "Votre impôt exact" + NNBSP + ": la réduction des petits impôts (la décote) est comptée, mais pas la limite de l’avantage lié aux enfants. Un faible écart entre deux statuts peut s’inverser.",
        "Vos cotisations réelles en EURL et en SASU, estimées ici avec des taux moyens.",
        "Les frais propres à chaque statut, comme la création et la comptabilité, s’ils ne sont pas dans vos dépenses.",
        "Votre retraite, votre prévoyance et vos droits au chômage, qui comptent autant que le revenu immédiat."
      ],
      reserve: "Estimation indicative d’après les règles de 2026. Elle ne remplace pas l’étude de votre dossier."
    };
  }

  var api = { comparerStatuts: comparerStatuts, irBareme2026: irBareme2026, reponse: reponse, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_STATUTS = api; }
  if (typeof document === "undefined") { return; }

  var form = document.getElementById("formulaire");
  var zone = document.getElementById("resultat");
  var contenu = document.getElementById("resultat-contenu");
  if (!form || !zone || !contenu) { return; }

  window.EA_CURSEURS = {
    ca_ht: function (lire) { return [1000, Math.max(220000, Math.ceil(Number(lire("ca_ht")) / 100000) * 100000 || 0), 500]; },
    charges: function (lire) { return [0, Math.max(1000, Math.ceil(Number(lire("ca_ht")) / 100) * 100 || 0), 100]; }
  };

  /* Un statut par ligne et trois colonnes au plus : tout se lit sur un téléphone sans défiler. */
  function tableau(titre, colonnes, lignes) {
    var EA = window.EA;
    return EA.el("table", null,
      EA.el("caption", null, titre),
      EA.el("thead", null, EA.el("tr", null, colonnes.map(function (t, i) { return EA.el("th", { scope: "col", "class": i ? "nombre" : null }, t); }))),
      EA.el("tbody", null, lignes.map(function (l) {
        return EA.el("tr", null, l.map(function (t, i) { return i ? EA.el("td", { "class": "nombre" }, t) : EA.el("th", { scope: "row" }, t); }));
      })));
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

  var caseAcre = document.getElementById("acre");
  var dateAcre = document.getElementById("date-acre");
  var montantAcre = document.getElementById("ca-acre");
  var activite = document.getElementById("activite");

  function resumeAcre(a) {
    return "Fin de l’ACRE le " + a.fin.split("-").reverse().join("/") +
      ". Exonération de " + a.reduction + " %. Taux de cotisations réduit à " +
      a.taux.toLocaleString("fr-FR") + " %.";
  }

  function montrerAcre() {
    var actif = caseAcre.checked;
    document.getElementById("periode-acre").hidden = !actif;
    dateAcre.disabled = montantAcre.disabled = !actif;
    var aide = actif && situationAcre(dateAcre.value, activite.value);
    document.getElementById("fin-acre").textContent = aide ? resumeAcre(aide) :
      "La date détermine le taux et la fin de l’exonération.";
  }
  montrerAcre();
  /* Dans l’atelier, le résultat reste à l’écran jusqu’au calcul suivant (atelier-simulateur.js). */
  form.addEventListener("input", function () { if (!form.closest(".atelier-simulateur")) { zone.hidden = true; } montrerAcre(); });
  form.addEventListener("change", montrerAcre);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ca = document.getElementById("ca_ht").value;
    var ch = document.getElementById("charges").value;
    var act = document.getElementById("activite").value;
    var parts = document.getElementById("parts").value;
    var acre = caseAcre.checked ? { date: dateAcre.value, montant: montantAcre.valueAsNumber } : null;

    var r = comparerStatuts(ca, ch, act, parts, acre);
    contenu.replaceChildren();
    if (!r || r.erreur || !form.checkValidity()) {
      var err = document.createElement("p");
      err.className = "alerte";
      err.setAttribute("role", "alert");
      err.textContent = (r && r.erreur) || "Vérifiez les montants. Le chiffre d’affaires doit être positif et les charges positives ou nulles.";
      contenu.appendChild(err);
      zone.hidden = false;
      return;
    }

    var pTop = document.createElement("p");
    pTop.className = "grand";
    pTop.textContent = reponse(r);

    var noms = { micro: "Micro-entreprise", eurl: "EURL", sasu: "SASU" };
    var statuts = r.micro.eligible ? ["micro", "eurl", "sasu"] : ["eurl", "sasu"];
    var nets = tableau("Ce qui reste après impôt, estimé", ["Statut", "Par an", "Par mois"], statuts.map(function (k) {
      return [noms[k], eur(r[k].netDisponible), eur(r[k].netDisponible / 12)];
    }));
    var preleve = tableau("Ce qui est prélevé, estimé", ["Statut", "Cotisations", "Impôt sur le revenu"], statuts.map(function (k) {
      return [noms[k], eur(r[k].cotisations), eur(r[k].ir)];
    }));
    var regimes = document.createElement("p");
    regimes.className = "aide";
    regimes.textContent = "Avant rémunération, " + eur(r.beneficeAvantRemu) + " à répartir. Régime social" + NNBSP + ": micro-social en micro-entreprise, indépendant (TNS) en EURL, assimilé salarié en SASU. " +
      "Impôt calculé avec la décote, sans le plafonnement du quotient familial" + NNBSP + ": un faible écart entre deux statuts peut s’inverser.";
    contenu.append(pTop, regimes);
    if (r.acre) {
      var periode = document.createElement("p");
      periode.textContent = resumeAcre(r.acre) + " Montant éligible retenu en micro-entreprise : " + eur(acre.montant) + ".";
      contenu.appendChild(periode);
    }

    if (!r.micro.eligible) {
      var note = document.createElement("p");
      note.className = "carte";
      note.textContent = "Le chiffre d’affaires dépasse le plafond de la micro-entreprise (" + eur(r.micro.plafond) + ")" + NNBSP + ": la comparaison porte sur l’EURL et la SASU.";
      contenu.appendChild(note);
    }
    contenu.append.apply(contenu, [].concat(plier([nets, preleve])));
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(contenu, { figure: figure(r), courbe: courbe(r), origines: r.micro.eligible ? origines(r) : origines(r).slice(4), client: lectureClient(r) });
    }
    zone.hidden = false;
  });
})();
