(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";

  var STATUTS = {
    non_cadre: { libelle: "Salarié non-cadre", sal: 0.22, pat: 0.42 },
    cadre: { libelle: "Salarié cadre", sal: 0.25, pat: 0.45 },
    smic: { libelle: "Proche Smic (réduction générale)", sal: 0.22, pat: 0.10 },
    public: { libelle: "Fonction publique", sal: 0.15, pat: 0.30 }
  };

  function c(cle, defaut) {
    try { return EA.c(cle).valeur; } catch (_e) { return defaut; }
  }

  function irBrutParPart(quotient) {
    var t1 = c("ir_tranche_1_max", 11600);
    var t2 = c("ir_tranche_2_max", 29579);
    var t3 = c("ir_tranche_3_max", 84577);
    var t4 = c("ir_tranche_4_max", 181917);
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
    var gainMax = demiPartsSupp * c("ir_plafond_demi_part", 1807);
    var impotBrut = Math.max(impotParts, impotBase - gainMax);
    var forfait = couple ? c("ir_decote_couple", 1483) : c("ir_decote_seul", 897);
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
    var st = STATUTS[p.statut] || STATUTS.cadre;
    var parts = Number(p.parts) || 1;
    var avMensuel = Math.max(0, Number(p.avantages) || 0);
    var avAnnuel = avMensuel * 12;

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
      statutLibelle: st.libelle,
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
      var h = "";
      h += "<p>Net en poche après impôt (estimé)" + NNBSP + ": <strong class=\"grand\">" + EA.euros(r.netApresIrMensuel) + " / mois</strong></p>";
      h += "<p>Coût complet employeur" + NNBSP + ": <strong>" + EA.euros(r.coutCompletMensuel) + " / mois</strong> (" + EA.euros(r.coutCompletAn) + " / an). ";
      h += "Pour <strong>1" + NBSP + "€</strong> net en poche après impôt, le coût employeur ressort à <strong>" + r.ratioCoutSurNetPoche.toFixed(2).replace(".", ",") + NBSP + "€</strong>.</p>";
      h += "<table><caption>Synthèse mensuelle et annuelle (" + r.statutLibelle + ")</caption>";
      h += "<thead><tr><th scope=\"col\">Poste</th><th scope=\"col\" class=\"nombre\">Mensuel</th><th scope=\"col\" class=\"nombre\">Annuel</th></tr></thead><tbody>";
      h += "<tr><th scope=\"row\">Salaire brut</th><td class=\"nombre\">" + EA.euros(r.brutMensuel) + "</td><td class=\"nombre\">" + EA.euros(r.brutAnnuel) + "</td></tr>";
      h += "<tr><th scope=\"row\">Cotisations salariales (~" + r.tauxSalPct.toFixed(0) + NBSP + "%)</th><td class=\"nombre\">−" + EA.euros(r.cotSalAn / 12) + "</td><td class=\"nombre\">−" + EA.euros(r.cotSalAn) + "</td></tr>";
      h += "<tr><th scope=\"row\">Salaire net avant impôt</th><td class=\"nombre\"><strong>" + EA.euros(r.netAvantIrMensuel) + "</strong></td><td class=\"nombre\"><strong>" + EA.euros(r.netAvantIrAn) + "</strong></td></tr>";
      h += "<tr><th scope=\"row\">Net imposable (avec CSG/CRDS non déductible 2,9" + NBSP + "%)</th><td class=\"nombre\">" + EA.euros(r.netImposableAn / 12) + "</td><td class=\"nombre\">" + EA.euros(r.netImposableAn) + "</td></tr>";
      h += "<tr><th scope=\"row\">Impôt sur le revenu / PAS estimé (" + EA.pct(r.tauxPas) + ")</th><td class=\"nombre\">−" + EA.euros(r.impotMensuel) + "</td><td class=\"nombre\">−" + EA.euros(r.impotAn) + "</td></tr>";
      h += "<tr><th scope=\"row\">Net en poche après impôt</th><td class=\"nombre\"><strong>" + EA.euros(r.netApresIrMensuel) + "</strong></td><td class=\"nombre\"><strong>" + EA.euros(r.netApresIrAn) + "</strong></td></tr>";
      h += "<tr><th scope=\"row\">Cotisations patronales (~" + r.tauxPatPct.toFixed(0) + NBSP + "%)</th><td class=\"nombre\">+" + EA.euros(r.cotPatAn / 12) + "</td><td class=\"nombre\">+" + EA.euros(r.cotPatAn) + "</td></tr>";
      h += "<tr><th scope=\"row\">Coûts complémentaires employeur (mutuelle, titres, transport)</th><td class=\"nombre\">+" + EA.euros(r.avantagesAn / 12) + "</td><td class=\"nombre\">+" + EA.euros(r.avantagesAn) + "</td></tr>";
      h += "<tr><th scope=\"row\">Coût total employeur</th><td class=\"nombre\"><strong>" + EA.euros(r.coutCompletMensuel) + "</strong></td><td class=\"nombre\"><strong>" + EA.euros(r.coutCompletAn) + "</strong></td></tr>";
      h += "</tbody></table>";
      zone.innerHTML = h;
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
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
        avantages: Number(document.getElementById("avantages").value.replace(",", ".")) || 0
      }));
    });
  });

  window.EA_SALAIRE = { calculer: calculer };
})();
