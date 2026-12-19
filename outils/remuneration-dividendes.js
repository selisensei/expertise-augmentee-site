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

  function simuler(p, partRem) {
    var coutRem = centimes(p.benefice * partRem / 100);
    var beneficeAvantIS = centimes(p.benefice - coutRem);
    var remBrute, cotisRem, remNetteAvantIR;
    if (p.statut === "sasu") {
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

    var baseIrRem = centimes(remNetteAvantIR * (1 - ABATTEMENT_FRAIS_PRO));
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
    var cotisTnsDiv = centimes(divTNS * TAUX_TNS_EURL);
    var irDiv;
    if (p.optionFiscale === "pfu") {
      irDiv = centimes(dividendesBruts * v("pfu_taux_ir") / 100);
    } else {
      var abat = v("dividendes_abattement_bareme") / 100;
      var csgDed = v("dividendes_csg_deductible") / 100;
      var baseIrDivPS = Math.max(0, centimes(divPS * (1 - abat) - divPS * csgDed));
      var baseIrDivTNS = centimes(divTNS * (1 - abat));
      irDiv = centimes((baseIrDivPS + baseIrDivTNS) * p.tmi / 100);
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
           tmi (0..45), tauxReduitIS (bool), capital (euros, utilisé en EURL) }. */
  function calculer(p) {
    if (!(p.benefice >= 0)) { return { erreur: "Indiquez un bénéfice disponible positif ou nul." }; }
    if (p.statut !== "sasu" && p.statut !== "eurl") { return { erreur: "Choisissez le statut SASU ou EURL." }; }
    if (!(p.partRemuneration >= 0 && p.partRemuneration <= 100)) { return { erreur: "Indiquez une part en rémunération comprise entre 0 et 100 %." }; }
    if (p.optionFiscale !== "pfu" && p.optionFiscale !== "bareme") { return { erreur: "Choisissez le PFU ou le barème progressif." }; }
    if (!(p.tmi >= 0 && p.tmi <= 45)) { return { erreur: "Indiquez une tranche marginale d’impôt valide." }; }
    var capital = p.statut === "eurl" ? (p.capital || 0) : 0;
    if (!(capital >= 0)) { return { erreur: "Indiquez un capital social positif ou nul." }; }

    var param = {
      benefice: p.benefice,
      statut: p.statut,
      optionFiscale: p.optionFiscale,
      tmi: p.tmi,
      tauxReduitIS: p.tauxReduitIS !== false,
      capital: capital
    };
    return {
      choix: simuler(param, p.partRemuneration),
      toutRemuneration: simuler(param, 100),
      toutDividendes: simuler(param, 0)
    };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), h = "";
    if (r.erreur) {
      h = "<p class=\"alerte\" role=\"alert\">" + r.erreur + "</p>";
    } else {
      var c = r.choix, sRem = r.toutRemuneration, sDiv = r.toutDividendes;
      var libStatut = p.statut === "sasu" ? "SASU (assimilé salarié)" : "EURL (gérant majoritaire TNS)";
      var libOpt = p.optionFiscale === "pfu" ? "PFU à " + EA.pct(v("pfu_taux_global")) : "barème progressif (TMI " + p.tmi + NBSP + "%)";
      h += "<p class=\"grand\">" + EA.euros(c.netDisponible) + "</p>";
      h += "<p>de net disponible estimé pour le dirigeant (" + libStatut + ", " + libOpt + "), soit un taux de prélèvement global de <strong>" + EA.pct(c.tauxPrelevementGlobal) + "</strong> sur " + EA.euros(p.benefice) + ".</p>";

      h += "<table><caption>Tableau comparatif des scénarios</caption><thead><tr><th scope=\"col\">Poste</th><th scope=\"col\" class=\"nombre\">100" + NBSP + "% rémunération</th><th scope=\"col\" class=\"nombre\">Votre répartition (" + EA.nombre(c.partRemuneration, 0) + NBSP + "% / " + EA.nombre(100 - c.partRemuneration, 0) + NBSP + "%)</th><th scope=\"col\" class=\"nombre\">100" + NBSP + "% dividendes</th></tr></thead><tbody>";
      h += "<tr><th scope=\"row\">Cotisations sociales rémunération (indicatif)</th><td class=\"nombre\">" + EA.euros(sRem.cotisRem) + "</td><td class=\"nombre\">" + EA.euros(c.cotisRem) + "</td><td class=\"nombre\">" + EA.euros(sDiv.cotisRem) + "</td></tr>";
      h += "<tr><th scope=\"row\">Rémunération nette avant IR</th><td class=\"nombre\">" + EA.euros(sRem.remNetteAvantIR) + "</td><td class=\"nombre\">" + EA.euros(c.remNetteAvantIR) + "</td><td class=\"nombre\">" + EA.euros(sDiv.remNetteAvantIR) + "</td></tr>";
      h += "<tr><th scope=\"row\">Impôt sur les sociétés (15" + NBSP + "% / 25" + NBSP + "%)</th><td class=\"nombre\">" + EA.euros(sRem.is) + "</td><td class=\"nombre\">" + EA.euros(c.is) + "</td><td class=\"nombre\">" + EA.euros(sDiv.is) + "</td></tr>";
      h += "<tr><th scope=\"row\">Dividendes bruts distribués</th><td class=\"nombre\">" + EA.euros(sRem.dividendesBruts) + "</td><td class=\"nombre\">" + EA.euros(c.dividendesBruts) + "</td><td class=\"nombre\">" + EA.euros(sDiv.dividendesBruts) + "</td></tr>";
      h += "<tr><th scope=\"row\">Prélèvements sur dividendes (PS, TNS, IR)</th><td class=\"nombre\">" + EA.euros(sRem.prelevementsDiv) + "</td><td class=\"nombre\">" + EA.euros(c.prelevementsDiv) + "</td><td class=\"nombre\">" + EA.euros(sDiv.prelevementsDiv) + "</td></tr>";
      h += "<tr><th scope=\"row\">Impôt sur le revenu estimé (rémunération)</th><td class=\"nombre\">" + EA.euros(sRem.irRem) + "</td><td class=\"nombre\">" + EA.euros(c.irRem) + "</td><td class=\"nombre\">" + EA.euros(sDiv.irRem) + "</td></tr>";
      h += "<tr><th scope=\"row\"><strong>Net disponible dirigeant</strong></th><td class=\"nombre\"><strong>" + EA.euros(sRem.netDisponible) + "</strong></td><td class=\"nombre\"><strong>" + EA.euros(c.netDisponible) + "</strong></td><td class=\"nombre\"><strong>" + EA.euros(sDiv.netDisponible) + "</strong></td></tr>";
      h += "<tr><th scope=\"row\">Taux de prélèvement global</th><td class=\"nombre\">" + EA.pct(sRem.tauxPrelevementGlobal) + "</td><td class=\"nombre\">" + EA.pct(c.tauxPrelevementGlobal) + "</td><td class=\"nombre\">" + EA.pct(sDiv.tauxPrelevementGlobal) + "</td></tr>";
      h += "</tbody></table>";

      if (p.statut === "eurl" && c.divTNS > 0) {
        h += "<p class=\"alerte\">En EURL, " + EA.euros(c.divTNS) + " de dividendes dépassent 10" + NBSP + "% de votre capital et compte courant" + NNBSP + ": cette fraction supporte les cotisations sociales TNS (estimées à " + EA.euros(c.cotisTnsDiv) + ") au lieu des " + EA.pct(v("pfu_taux_ps")) + " de prélèvements sociaux.</p>";
      }
      if (p.statut === "sasu" && c.partRemuneration === 0) {
        h += "<p class=\"alerte\">En SASU sans rémunération, les dividendes ne valident aucun trimestre de retraite et peuvent exposer à la cotisation subsidiaire maladie (PUMA).</p>";
      }
      h += "<p class=\"aide\">Estimation indicative à tranche marginale constante (" + p.tmi + NBSP + "%), hors quotient familial, progressivité du barème et autres revenus du foyer.</p>";
    }
    zone.innerHTML = h;
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    function basculeCapital() {
      document.getElementById("champ-capital").hidden = f.statut.value !== "eurl";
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
        capital: parseFloat(f.capital.value) || 0
      };
      rendre(calculer(p), p);
    });
  });

  window.EA_REM_DIV = { calculer: calculer };
})();
