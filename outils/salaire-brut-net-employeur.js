(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0";

  var STATUTS = {
    non_cadre: { libelle: "Salarié non-cadre", sal: 0.22, pat: 0.42 },
    cadre: { libelle: "Salarié cadre", sal: 0.22, pat: 0.45 },
    smic: { libelle: "Proche Smic (réduction générale)", sal: 0.22, pat: 0.10 },
    public: { libelle: "Fonction publique", sal: 0.15, pat: 0.30 }
  };

  function c(cle, defaut) {
    try { return EA.c(cle).valeur; } catch (_e) { return defaut; }
  }

  /* Taux saisi en %, texte ou nombre ; vide : null, le taux moyen du statut s’applique. */
  function tauxSaisi(x) { return x === undefined || x === null || String(x).trim() === "" ? null : Number(String(x).replace(",", ".")); }

  function irBrutParPart(quotient) {
    var t1 = c("ir_tranche_1_max", 11855);
    var t2 = c("ir_tranche_2_max", 30230);
    var t3 = c("ir_tranche_3_max", 86438);
    var t4 = c("ir_tranche_4_max", 185919);
    var impot = 0;
    if (quotient > t1) { impot += (Math.min(quotient, t2) - t1) * 0.11; }
    if (quotient > t2) { impot += (Math.min(quotient, t3) - t2) * 0.30; }
    if (quotient > t3) { impot += (Math.min(quotient, t4) - t3) * 0.41; }
    if (quotient > t4) { impot += (quotient - t4) * 0.45; }
    return impot;
  }

  function estimerIR(netImposableAnnuel, parts) {
    var abMin = c("ir_abattement_10_min", 509);
    var abMax = c("ir_abattement_10_max", 14555);
    var abattement = Math.min(netImposableAnnuel, Math.max(abMin, Math.min(abMax, netImposableAnnuel * 0.10)));
    var rni = Math.max(0, netImposableAnnuel - abattement);
    var couple = parts >= 2;
    var baseParts = couple ? 2 : 1;
    var impotBase = irBrutParPart(rni / baseParts) * baseParts;
    var impotParts = irBrutParPart(rni / parts) * parts;
    var demiPartsSupp = Math.max(0, (parts - baseParts) * 2);
    var gainMax = demiPartsSupp * c("ir_plafond_demi_part", 1847);
    var impotBrut = Math.max(impotParts, impotBase - gainMax);
    var forfait = couple ? c("ir_decote_couple", 1513) : c("ir_decote_seul", 915);
    var tauxDec = c("ir_decote_taux", 45.25) / 100;
    var decote = Math.max(0, forfait - impotBrut * tauxDec);
    var impotNet = Math.max(0, Math.round(impotBrut - decote));
    var tauxPas = netImposableAnnuel > 0 ? (impotNet / netImposableAnnuel) * 100 : 0;
    return { rni: rni, abattement: abattement, impotNet: impotNet, tauxPas: tauxPas };
  }

  function calculer(p) {
    if (!Number.isFinite(p.montant) || p.montant <= 0) {
      return { erreur: "Indiquez un montant strictement positif." };
    }
    var profil = STATUTS[p.statut] || STATUTS.cadre, sal = tauxSaisi(p.tauxSalarial), pat = tauxSaisi(p.tauxPatronal);
    if (sal !== null && !(sal >= 0 && sal < 60)) { return { erreur: "Indiquez un taux de cotisations salariales entre 0 et 60 %." }; }
    if (pat !== null && !(pat >= 0 && pat <= 100)) { return { erreur: "Indiquez un taux de cotisations patronales entre 0 et 100 %." }; }
    var st = { libelle: profil.libelle, sal: sal === null ? profil.sal : sal / 100, pat: pat === null ? profil.pat : pat / 100 };
    var parts = Number(p.parts) || 1;
    var avMensuel = Math.max(0, Number(p.avantages) || 0);
    var avAnnuel = avMensuel * 12;

    if (p.sens === "cout_annuel" && p.montant <= avAnnuel) {
      return { erreur: "Le budget annuel doit dépasser les coûts complémentaires annuels pour financer un salaire." };
    }
    var brutAnnuel = 0;
    if (p.sens === "brut_annuel") {
      brutAnnuel = p.montant;
    } else if (p.sens === "brut_mensuel") {
      brutAnnuel = p.montant * 12;
    } else if (p.sens === "net_mensuel") {
      brutAnnuel = (p.montant * 12) / (1 - st.sal);
    } else if (p.sens === "cout_annuel") {
      brutAnnuel = Math.max(0, p.montant - avAnnuel) / (1 + st.pat);
    } else {
      brutAnnuel = p.montant;
    }

    var cotSalAn = brutAnnuel * st.sal;
    var netAvantIrAn = brutAnnuel - cotSalAn;
    var pass = c("pass_2027_annuel", 48900);
    var csgNonDed = c("csg_crds_non_deductible", 2.9) / 100;
    var assietteCsg = Math.min(brutAnnuel, 4 * pass) * 0.9825 + Math.max(0, brutAnnuel - 4 * pass);
    var netImposableAn = netAvantIrAn + assietteCsg * csgNonDed;

    var ir = estimerIR(netImposableAn, parts);
    var netApresIrAn = Math.max(0, netAvantIrAn - ir.impotNet);
    var cotPatAn = brutAnnuel * st.pat;
    var superBrutAn = brutAnnuel + cotPatAn;
    var coutCompletAn = superBrutAn + avAnnuel;
    var ratio = netApresIrAn > 0 ? coutCompletAn / netApresIrAn : 0;

    return {
      sens: p.sens,
      montant: p.montant,
      statut: STATUTS[p.statut] ? p.statut : "cadre",
      parts: parts,
      abattementIr: ir.abattement,
      rni: ir.rni,
      statutLibelle: st.libelle,
      tauxSalarial: sal,
      tauxPatronal: pat,
      tauxSalPct: st.sal * 100,
      tauxPatPct: st.pat * 100,
      brutAnnuel: brutAnnuel,
      brutMensuel: brutAnnuel / 12,
      cotSalAn: cotSalAn,
      netAvantIrAn: netAvantIrAn,
      netAvantIrMensuel: netAvantIrAn / 12,
      netImposableAn: netImposableAn,
      impotAn: ir.impotNet,
      impotMensuel: ir.impotNet / 12,
      tauxPas: ir.tauxPas,
      netApresIrAn: netApresIrAn,
      netApresIrMensuel: netApresIrAn / 12,
      cotPatAn: cotPatAn,
      superBrutAn: superBrutAn,
      avantagesAn: avAnnuel,
      coutCompletAn: coutCompletAn,
      coutCompletMensuel: coutCompletAn / 12,
      ratioCoutSurNetPoche: ratio
    };
  }

  function entiers(x) { return EA.eurosEntiers(Math.round(x)); }
  function partsTexte(n) { return EA.nombre(n, n % 1 ? 1 : 0) + (n >= 2 ? " parts" : " part"); }
  function recalculer(r, brutAnnuel) {
    return calculer({ sens: "brut_annuel", montant: brutAnnuel, statut: r.statut, parts: r.parts, avantages: r.avantagesAn / 12, tauxSalarial: r.tauxSalarial, tauxPatronal: r.tauxPatronal });
  }
  function tauxTexte(x) { return EA.nombre(x, Math.abs(x - Math.round(x)) < 1e-6 ? 0 : 2) + "\u00a0%"; }
  /* Profil à comparer, de part et d’autre du Smic officiel : le coût avec l’autre profil est calculé, pour que l’écart se voie.
     Aucune borne de sortie de la réduction n’est retenue ici. Sans objet si le taux patronal est saisi. */
  function autreProfil(r) {
    if (r.tauxPatronal !== null || r.statut === "public" || (r.statut === "smic") === (r.brutMensuel <= c("smic_mensuel_brut", 1897.35) + 0.005)) { return null; }
    var statut = r.statut === "smic" ? "non_cadre" : "smic";
    var x = calculer({ sens: "brut_annuel", montant: r.brutAnnuel, statut: statut, parts: r.parts, avantages: r.avantagesAn / 12, tauxSalarial: r.tauxSalarial });
    return r.statut === "smic"
      ? "Ce salaire dépasse le Smic\u202f: plus il s’en éloigne, moins le taux réduit convient. Avec le profil «\u00a0salarié non-cadre\u00a0», le coût serait d’environ " + entiers(x.coutCompletMensuel) + " par mois au lieu de " + entiers(r.coutCompletMensuel) + "."
      : "Ce salaire ne dépasse pas le Smic\u202f: une réduction de cotisations peut s’appliquer. Avec le profil «\u00a0salaire proche du Smic\u00a0», le coût serait d’environ " + entiers(x.coutCompletMensuel) + " par mois au lieu de " + entiers(r.coutCompletMensuel) + ".";
  }
  function phraseReponse(r) {
    /* Sous environ 3 Smic, la réduction de cotisations n'est pas comptée : c'est un maximum. */
    return entiers(r.coutCompletMensuel) + (coutPlafond(r) ? " au plus" : "") + " par mois pour vous, " + entiers(r.netApresIrMensuel) + " net pour le salarié";
  }

  /* Coût et net en poche par mois selon le brut annuel. Pas de courbe pour le profil proche du Smic : son taux patronal ne vaut qu’à ce niveau. */
  function courbe(r) {
    if (r.statut === "smic") { return null; }
    var max = Math.max(120000, Math.ceil(r.brutAnnuel * 1.2 / 10000) * 10000), bruts = [r.brutAnnuel], net = [], cout = [];
    for (var i = 0; i <= 40; i += 1) { bruts.push(max * i / 40); }
    bruts.sort(function (a, b) { return a - b; });
    bruts.forEach(function (b) {
      var x = recalculer(r, Math.max(b, 0.01));
      net.push([b, x.netApresIrMensuel]);
      cout.push([b, x.coutCompletMensuel]);
    });
    return {
      titre: "Ce que vous payez, ce que le salarié touche",
      axe: "Montant par mois, selon le salaire brut annuel",
      resume: "Courbes selon le salaire brut annuel. Pour " + entiers(r.brutAnnuel) + " brut par an\u202f: " + entiers(r.coutCompletMensuel) +
        " de coût employeur et " + entiers(r.netApresIrMensuel) + " net en poche par mois.",
      x: r.brutAnnuel,
      series: [{ nom: "Net en poche", points: net }, { nom: "Coût employeur", points: cout }],
      champ: "montant",
      versChamp: function (b) {
        if (r.sens === "brut_mensuel") { return Math.max(10, Math.round(b / 120) * 10); }
        if (r.sens === "net_mensuel") { return Math.max(10, Math.round(b * (1 - r.tauxSalPct / 100) / 120) * 10); }
        if (r.sens === "cout_annuel") { return Math.max(r.avantagesAn + 100, Math.round((b * (1 + r.tauxPatPct / 100) + r.avantagesAn) / 100) * 100); }
        return Math.max(100, Math.round(b / 100) * 100);
      }
    };
  }

  /* Où part le coût payé chaque mois par l’employeur. */
  function figure(r) {
    return {
      type: "repartition",
      titre: "Où va ce que vous payez chaque mois",
      parts: [
        { nom: "Net en poche", valeur: r.netApresIrMensuel },
        { nom: "Cotisations sociales", valeur: (r.cotSalAn + r.cotPatAn) / 12 },
        { nom: "Impôt du salarié", valeur: r.impotMensuel },
        { nom: "Autres coûts saisis", valeur: r.avantagesAn / 12 }
      ]
    };
  }

  /* La grandeur cherchée : le coût quand le net est fixé d’avance, sinon le net après impôt. */
  function montant(r) {
    return r.sens === "net_mensuel" ? { nom: "Coût pour l’employeur, par mois", valeur: Math.round(r.coutCompletMensuel), format: EA.eurosEntiers }
      : { nom: "Net en poche", valeur: Math.round(r.netApresIrMensuel), format: EA.eurosEntiers };
  }

  function origines(r) {
    var brut = EA.euros(r.brutAnnuel), sal = tauxTexte(r.tauxSalPct), pat = tauxTexte(r.tauxPatPct);
    var depart = {
      brut_mensuel: EA.euros(r.montant) + " × 12 = " + brut,
      net_mensuel: EA.euros(r.montant) + " × 12 ÷ (1 − " + sal + ") = " + brut,
      cout_annuel: "(" + EA.euros(r.montant) + " − " + EA.euros(r.avantagesAn) + ") ÷ (1 + " + pat + ") = " + brut
    }[r.sens] || brut + " par an";
    var taux = "Hypothèse\u202f: taux moyen du profil «\u00a0" + r.statutLibelle + "\u00a0», un ordre de grandeur et non un taux officiel", saisi = "Hypothèse\u202f: taux que vous avez saisi";
    return [
      { libelle: "Salaire brut annuel", calcul: depart, hypothese: "À partir du montant saisi" },
      { libelle: "Cotisations salariales", calcul: brut + " × " + sal + " = " + EA.euros(r.cotSalAn), hypothese: r.tauxSalarial === null ? taux : saisi },
      { libelle: "Salaire net avant impôt", calcul: brut + " − " + EA.euros(r.cotSalAn) + " = " + EA.euros(r.netAvantIrAn) },
      { libelle: "Net imposable", calcul: EA.euros(r.netAvantIrAn) + " + " + EA.euros(r.netImposableAn - r.netAvantIrAn) + " de CSG et CRDS non déductibles = " + EA.euros(r.netImposableAn), cle: "csg_crds_non_deductible" },
      { libelle: "Revenu après abattement pour frais", calcul: EA.euros(r.netImposableAn) + " − " + EA.euros(r.abattementIr) + " = " + EA.euros(r.rni), cle: "ir_abattement_10_max" },
      { libelle: "Impôt sur le revenu", calcul: "Barème des revenus de 2026 sur " + EA.euros(r.rni) + ", " + partsTexte(r.parts) + ", décote comprise = " + EA.euros(r.impotAn), cle: "ir_tranche_2_max" },
      { libelle: "Net en poche", calcul: EA.euros(r.netAvantIrAn) + " − " + EA.euros(r.impotAn) + " = " + EA.euros(r.netApresIrAn) },
      { libelle: "Cotisations patronales", calcul: brut + " × " + pat + " = " + EA.euros(r.cotPatAn), hypothese: r.tauxPatronal === null ? taux : saisi },
      { libelle: "Coût total employeur", calcul: brut + " + " + EA.euros(r.cotPatAn) + " + " + EA.euros(r.avantagesAn) + " de coûts complémentaires saisis = " + EA.euros(r.coutCompletAn) }
    ];
  }

  /* La réduction générale s’arrête à 3 Smic : le taux moyen des deux profils du privé ne la compte pas. */
  var RESERVE_REDUCTION = "Ce coût est une estimation haute pour les salaires inférieurs à environ 3\u00a0Smic. L’employeur a souvent droit à une réduction de cotisations, qui diminue quand le salaire augmente. Elle n’est pas comptée ici.";
  function coutHaut(r) { return (r.statut === "non_cadre" || r.statut === "cadre") && r.tauxPatronal === null && r.brutMensuel < 3 * c("smic_mensuel_brut", 1897.35); }

  /* Un budget fixé par le lecteur n’est pas un maximum : c’est son propre chiffre. */
  function coutPlafond(r) { return coutHaut(r) && r.sens !== "cout_annuel"; }

  function sousLeSmic(r) { return r.statut !== "public" && r.brutMensuel < c("smic_mensuel_brut", 1897.35) - 0.005; }

  /* Le client est ici l’employeur. */
  function lectureClient(r) {
    var smic = EA.euros(c("smic_mensuel_brut", 1897.35));
    var phrases = [
      "Ce montant réunit le salaire brut, " + entiers(r.brutMensuel) + (r.avantagesAn > 0 ? ", vos cotisations d’employeur, environ " + entiers(r.cotPatAn / 12) +
        ", et les autres frais que vous avez indiqués, " + entiers(r.avantagesAn / 12) + "." : ", et vos cotisations d’employeur, environ " + entiers(r.cotPatAn / 12) + "."),
      "De son côté, le salarié reçoit environ " + entiers(r.netAvantIrMensuel) + " avant impôt. " + (r.impotAn > 0
        ? "Il lui reste environ " + entiers(r.netApresIrMensuel) + " une fois l’impôt sur le revenu prélevé." : "D’après cette estimation, il ne paie pas d’impôt sur le revenu.")
    ];
    if (r.ratioCoutSurNetPoche > 0) {
      phrases.push("Pour 1\u00a0€ qui arrive sur son compte, vous dépensez environ " + EA.euros(r.ratioCoutSurNetPoche) + ".");
    }
    if (r.statut !== "smic") {
      var plus = recalculer(r, r.brutAnnuel + 1200);
      phrases.push("Une augmentation de 100\u00a0€ brut par mois vous coûterait environ " + entiers(plus.coutCompletMensuel - r.coutCompletMensuel) +
        " de plus. Le salarié en garderait environ " + entiers(plus.netApresIrMensuel - r.netApresIrMensuel) + " après impôt.");
    }
    var verifier = [];
    if (sousLeSmic(r)) { verifier.push("La durée du travail\u202f: ce salaire est inférieur au Smic mensuel à temps plein, " + smic + " brut."); }
    if (r.statut === "smic" && r.tauxPatronal === null) { verifier.push("Le niveau du salaire\u202f: le coût réduit retenu ici ne vaut que près du Smic, " + smic + " brut par mois à temps plein."); }
    if (coutHaut(r)) { verifier.push(RESERVE_REDUCTION); }
    verifier.push("Les cotisations réelles\u202f: elles dépendent de la convention collective, de la prévoyance et de la taille de votre entreprise.");
    verifier.push("L’impôt du salarié\u202f: il est estimé avec ce seul salaire et " + partsTexte(r.parts) + ". Les autres revenus du foyer peuvent le changer.");
    return {
      titre: "Ce salaire vous coûte " + (coutPlafond(r) ? "au plus " : "environ ") + entiers(r.coutCompletMensuel) + " par mois.",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Estimation indicative avec " + (r.tauxSalarial !== null && r.tauxPatronal !== null ? "les taux de cotisations saisis" : "des taux moyens") + " et le barème d’impôt des revenus de 2026. Un bulletin de paie réel peut donner un autre montant."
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
      var ligne = function (libelle, mensuel, annuel, gras) {
        return EA.el("tr", null,
          EA.el("th", { scope: "row" }, libelle),
          EA.el("td", { "class": "nombre" }, gras ? EA.el("strong", null, mensuel) : mensuel),
          EA.el("td", { "class": "nombre" }, gras ? EA.el("strong", null, annuel) : annuel)
        );
      };
      EA.remplacer(zone, [
        EA.el("p", { "class": "grand" }, phraseReponse(r)),
        sousLeSmic(r) ? EA.el("p", { "class": "alerte" }, "Brut mensuel de " + EA.euros(r.brutMensuel) + ", sous le Smic mensuel à temps plein (" + EA.euros(c("smic_mensuel_brut", 1897.35)) + ")\u202f: vérifiez la durée du travail.") : null,
        autreProfil(r) ? EA.el("p", { "class": r.statut === "smic" ? "aide" : "alerte" }, autreProfil(r)) : null,
        coutHaut(r) ? EA.el("p", { "class": "aide" }, RESERVE_REDUCTION) : null,
        r.statut === "smic" && r.tauxPatronal === null ? EA.el("p", { "class": "aide" }, "Profil proche du Smic\u202f: le taux patronal réduit ne vaut qu’autour de " + EA.euros(c("smic_mensuel_brut", 1897.35)) + " brut par mois à temps plein. Ici, le brut mensuel est de " + EA.euros(r.brutMensuel) + ".") : null,
        EA.el("p", null,
          "Sur l’année, le poste vous coûte " + (coutPlafond(r) ? "au plus " : "environ "),
          EA.el("strong", null, entiers(r.coutCompletAn)),
          r.ratioCoutSurNetPoche > 0 ? ". Pour 1" + NBSP + "€ net en poche après impôt, vous dépensez environ " + EA.euros(r.ratioCoutSurNetPoche) + "." : "."
        ),
        plier(EA.el("table", null,
          EA.el("caption", null, "Synthèse mensuelle et annuelle (" + r.statutLibelle + ")"),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Poste"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Mensuel"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Annuel")
          )),
          EA.el("tbody", null, [
            ligne("Salaire brut", EA.euros(r.brutMensuel), EA.euros(r.brutAnnuel), false),
            ligne("Cotisations salariales (" + (r.tauxSalarial === null ? "environ " : "") + tauxTexte(r.tauxSalPct) + ")", "−" + EA.euros(r.cotSalAn / 12), "−" + EA.euros(r.cotSalAn), false),
            ligne("Salaire net avant impôt", EA.euros(r.netAvantIrMensuel), EA.euros(r.netAvantIrAn), true),
            ligne("Net imposable (avec CSG et CRDS non déductibles, 2,9" + NBSP + "%)", EA.euros(r.netImposableAn / 12), EA.euros(r.netImposableAn), false),
            ligne("Impôt sur le revenu estimé (" + EA.pct(r.tauxPas) + ")", "−" + EA.euros(r.impotMensuel), "−" + EA.euros(r.impotAn), false),
            ligne("Net en poche après impôt", EA.euros(r.netApresIrMensuel), EA.euros(r.netApresIrAn), true),
            ligne("Cotisations patronales (" + (r.tauxPatronal === null ? "environ " : "") + tauxTexte(r.tauxPatPct) + ")", "+" + EA.euros(r.cotPatAn / 12), "+" + EA.euros(r.cotPatAn), false),
            ligne("Autres coûts employeur (mutuelle, titres, transport)", "+" + EA.euros(r.avantagesAn / 12), "+" + EA.euros(r.avantagesAn), false),
            ligne("Coût total employeur", EA.euros(r.coutCompletMensuel), EA.euros(r.coutCompletAn), true)
          ])
        ))
      ]);
      if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
        window.EA_LECTURE.presenter(zone, { figure: figure(r), courbe: courbe(r), origines: origines(r), client: lectureClient(r), montant: montant(r) });
      }
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    if (window.EA_PASSAGE) { window.EA_PASSAGE.proposer(r.erreur ? null : r.coutCompletAn); }
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        sens: document.getElementById("sens").value,
        montant: Number(document.getElementById("montant").value.replace(",", ".")),
        statut: document.getElementById("statut").value,
        parts: Number(document.getElementById("parts").value),
        avantages: Number(document.getElementById("avantages").value.replace(",", ".")) || 0,
        tauxSalarial: (document.getElementById("tauxSalarial") || {}).value,
        tauxPatronal: (document.getElementById("tauxPatronal") || {}).value
      }));
    });
  });

  window.EA_SALAIRE = { calculer: calculer, figure: figure, courbe: courbe, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, montant: montant, autreProfil: autreProfil };
  /* Page d’accueil : le même moteur sert sans formulaire, ces curseurs n’y sont pas posés. */
  window.EA_CURSEURS = {
    montant: function (lire) {
      var smic = lire("statut") === "smic", v = Number(lire("montant")) || 0;
      var b = {
        brut_annuel: smic ? [12000, 30000, 100] : [12000, 120000, 500],
        brut_mensuel: smic ? [1000, 2500, 10] : [1000, 10000, 50],
        net_mensuel: smic ? [800, 2000, 10] : [800, 8000, 50],
        cout_annuel: smic ? [14000, 35000, 100] : [18000, 180000, 500]
      }[lire("sens")] || [12000, 120000, 500];
      return [Math.min(b[0], Math.max(0, Math.floor(v / b[2]) * b[2])) || b[2], Math.max(b[1], Math.ceil(v / b[2]) * b[2]), b[2]];
    }
  };
})();
