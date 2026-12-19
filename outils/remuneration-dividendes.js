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
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      var c = r.choix, sRem = r.toutRemuneration, sDiv = r.toutDividendes;
      var libStatut = p.statut === "sasu" ? "SASU (assimilé salarié)" : "EURL (gérant majoritaire TNS)";
      var libOpt = p.optionFiscale === "pfu" ? "PFU à " + EA.pct(v("pfu_taux_global")) : "barème progressif (TMI " + p.tmi + NBSP + "%)";
      var ligne = function (libelle, a, b, d, gras) {
        return EA.el("tr", null,
          EA.el("th", { scope: "row" }, gras ? EA.el("strong", null, libelle) : libelle),
          EA.el("td", { "class": "nombre" }, gras ? EA.el("strong", null, a) : a),
          EA.el("td", { "class": "nombre" }, gras ? EA.el("strong", null, b) : b),
          EA.el("td", { "class": "nombre" }, gras ? EA.el("strong", null, d) : d)
        );
      };
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(c.netDisponible)));
      noeuds.push(EA.el("p", null,
        "de net disponible estimé pour le dirigeant (" + libStatut + ", " + libOpt + "), soit un taux de prélèvement global de ",
        EA.el("strong", null, EA.pct(c.tauxPrelevementGlobal)),
        " sur " + EA.euros(p.benefice) + "."
      ));

      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Tableau comparatif des scénarios"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Poste"),
          EA.el("th", { scope: "col", "class": "nombre" }, "100" + NBSP + "% rémunération"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Votre répartition (" + EA.nombre(c.partRemuneration, 0) + NBSP + "% / " + EA.nombre(100 - c.partRemuneration, 0) + NBSP + "%)"),
          EA.el("th", { scope: "col", "class": "nombre" }, "100" + NBSP + "% dividendes")
        )),
        EA.el("tbody", null, [
          ligne("Cotisations sociales rémunération (indicatif)", EA.euros(sRem.cotisRem), EA.euros(c.cotisRem), EA.euros(sDiv.cotisRem), false),
          ligne("Rémunération nette avant IR", EA.euros(sRem.remNetteAvantIR), EA.euros(c.remNetteAvantIR), EA.euros(sDiv.remNetteAvantIR), false),
          ligne("Impôt sur les sociétés (15" + NBSP + "% / 25" + NBSP + "%)", EA.euros(sRem.is), EA.euros(c.is), EA.euros(sDiv.is), false),
          ligne("Dividendes bruts distribués", EA.euros(sRem.dividendesBruts), EA.euros(c.dividendesBruts), EA.euros(sDiv.dividendesBruts), false),
          ligne("Prélèvements sur dividendes (PS, TNS, IR)", EA.euros(sRem.prelevementsDiv), EA.euros(c.prelevementsDiv), EA.euros(sDiv.prelevementsDiv), false),
          ligne("Impôt sur le revenu estimé (rémunération)", EA.euros(sRem.irRem), EA.euros(c.irRem), EA.euros(sDiv.irRem), false),
          ligne("Net disponible dirigeant", EA.euros(sRem.netDisponible), EA.euros(c.netDisponible), EA.euros(sDiv.netDisponible), true),
          ligne("Taux de prélèvement global", EA.pct(sRem.tauxPrelevementGlobal), EA.pct(c.tauxPrelevementGlobal), EA.pct(sDiv.tauxPrelevementGlobal), false)
        ])
      ));

      if (p.statut === "eurl" && c.divTNS > 0) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "En EURL, " + EA.euros(c.divTNS) + " de dividendes dépassent 10" + NBSP + "% de votre capital et compte courant" + NNBSP + ": cette fraction supporte les cotisations sociales TNS (estimées à " + EA.euros(c.cotisTnsDiv) + ") au lieu des " + EA.pct(v("pfu_taux_ps")) + " de prélèvements sociaux."));
      }
      if (p.statut === "sasu" && c.partRemuneration === 0) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "En SASU sans rémunération, les dividendes ne valident aucun trimestre de retraite et peuvent exposer à la cotisation subsidiaire maladie (PUMA)."));
      }
      noeuds.push(EA.el("p", { "class": "aide" }, "Estimation indicative à tranche marginale constante (" + p.tmi + NBSP + "%), hors quotient familial, progressivité du barème et autres revenus du foyer."));
    }
    EA.remplacer(zone, noeuds);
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
