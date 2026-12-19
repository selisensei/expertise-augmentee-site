(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";

  function c(cle, defaut) {
    try { return EA.c(cle).valeur; } catch (_e) { return defaut; }
  }

  function detailTranches(quotient) {
    var t1 = c("ir_tranche_1_max", 11600);
    var t2 = c("ir_tranche_2_max", 29579);
    var t3 = c("ir_tranche_3_max", 84577);
    var t4 = c("ir_tranche_4_max", 181917);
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

  function calculCore(revenu, frais, couple, parts, revenu2) {
    var abMin = c("ir_abattement_10_min", 509);
    var abMax = c("ir_abattement_10_max", 14555);
    // La déduction de 10 % est plafonnée par personne (CGI art. 83, 3°), pas par foyer. Pour un couple, la part du
    // second déclarant est saisie à part ; laissée à 0, tout le revenu est compté pour un seul déclarant, ce qui
    // ne surestime jamais l'abattement.
    var second = couple ? Math.min(revenu, Math.max(0, Number(revenu2) || 0)) : 0;
    var declarants = second > 0 ? 2 : 1;
    function abattementPersonne(x) { return x > 0 ? Math.min(x, Math.max(abMin, Math.min(abMax, x * 0.10))) : 0; }
    var abattement = frais === "abattement10" ? abattementPersonne(revenu - second) + abattementPersonne(second) : 0;
    var rni = Math.max(0, revenu - abattement);
    var baseParts = couple ? 2 : 1;
    var partsEff = Math.max(baseParts, parts);
    var q = rni / partsEff;
    var trParts = detailTranches(q);
    var trBase = detailTranches(rni / baseParts);
    var impotSansPlafond = trParts.total * partsEff;
    var impotBase = trBase.total * baseParts;
    var demiPartsSupp = Math.max(0, (partsEff - baseParts) * 2);
    var plafondGain = demiPartsSupp * c("ir_plafond_demi_part", 1807);
    var plafonne = (impotBase - impotSansPlafond) > plafondGain + 1e-6;
    var impotBrut = plafonne ? (impotBase - plafondGain) : impotSansPlafond;

    var forfait = couple ? c("ir_decote_couple", 1483) : c("ir_decote_seul", 897);
    var tauxDec = c("ir_decote_taux", 45.25) / 100;
    var decote = Math.max(0, forfait - impotBrut * tauxDec);
    var impotNet = Math.max(0, Math.round(impotBrut - decote));
    var tauxMoyen = rni > 0 ? (impotNet / rni) * 100 : 0;
    return {
      abattement: abattement,
      declarants: declarants,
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
      tauxMoyen: tauxMoyen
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
    var res = calculCore(p.revenu, p.frais || "abattement10", couple, parts, p.revenu2);
    var supp = Math.max(0, Number(p.supplement) || 0);
    if (supp > 0) {
      var apres = calculCore(p.revenu + supp, p.frais || "abattement10", couple, parts, p.revenu2);
      res.supplement = {
        montant: supp,
        impotEnPlus: apres.impotNet - res.impotNet,
        resteEnPoche: supp - (apres.impotNet - res.impotNet),
        tauxEffectifSupp: ((apres.impotNet - res.impotNet) / supp) * 100
      };
    }
    return res;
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
        EA.el("p", null, "Impôt net à payer (barème 2026)" + NNBSP + ": ", EA.el("strong", { "class": "grand" }, EA.euros(r.impotNet))),
        EA.el("p", null,
          "Soit ",
          EA.el("strong", null, EA.euros(r.mensualite) + " / mois"),
          " · Tranche marginale (TMI)" + NNBSP + ": ",
          EA.el("strong", null, r.tmi + NBSP + "%"),
          " · Taux moyen" + NNBSP + ": ",
          EA.el("strong", null, EA.pct(r.tauxMoyen)),
          "."
        )
      ];
      if (r.abattement > 0) {
        noeuds.push(EA.el("p", null,
          "Revenu net imposable après abattement de 10" + NBSP + "% (" + EA.euros(r.abattement) + (r.declarants === 2 ? ", plafonné pour chacun des deux déclarants" : "") + ")" + NNBSP + ": ",
          EA.el("strong", null, EA.euros(r.rni)),
          " (quotient familial" + NNBSP + ": " + EA.euros(r.quotient) + " par part)."
        ));
      }
      if (r.plafonne) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Plafonnement du quotient familial appliqué (" + EA.euros(c("ir_plafond_demi_part", 1807)) + " par demi-part supplémentaire)."));
      }
      if (r.decote > 0) {
        noeuds.push(EA.el("p", null, "Décote appliquée" + NNBSP + ": ", EA.el("strong", null, "−" + EA.euros(r.decote)), "."));
      }
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Détail par tranche (pour 1 part, multiplié par " + r.parts + " part" + (r.parts > 1 ? "s" : "") + ")"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Tranche"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Taux"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Base (1 part)"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Impôt foyer")
        )),
        EA.el("tbody", null, r.tranches.map(function (t) {
          var borne = t.max === Infinity ? "Au-delà de " + EA.euros(t.min) : "De " + EA.euros(t.min) + " à " + EA.euros(t.max);
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, borne),
            EA.el("td", { "class": "nombre" }, t.taux + NBSP + "%"),
            EA.el("td", { "class": "nombre" }, EA.euros(t.base)),
            EA.el("td", { "class": "nombre" }, EA.euros(t.impot * r.parts))
          );
        }))
      ));
      if (r.supplement) {
        noeuds.push(EA.el("p", null,
          EA.el("strong", null, "Impact d’un revenu supplémentaire de " + EA.euros(r.supplement.montant)),
          NNBSP + ": " + EA.euros(r.supplement.impotEnPlus) + " d’impôt en plus (" + EA.pct(r.supplement.tauxEffectifSupp) + "), soit ",
          EA.el("strong", null, EA.euros(r.supplement.resteEnPoche)),
          " conservés après IR."
        ));
      }
      EA.remplacer(zone, noeuds);
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    function lireSecond() {   // champ absent (page plus ancienne en cache) : un seul déclarant, comme laissé à 0
      var champ = document.getElementById("revenu2");
      return champ ? Number(String(champ.value).replace(",", ".")) || 0 : 0;
    }
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        revenu: Number(document.getElementById("revenu").value.replace(",", ".")),
        frais: document.getElementById("frais").value,
        situation: document.getElementById("situation").value,
        parts: Number(document.getElementById("parts").value.replace(",", ".")),
        supplement: Number(document.getElementById("supplement").value.replace(",", ".")) || 0,
        revenu2: lireSecond()
      }));
    });
  });

  window.EA_IR = { calculer: calculer };
})();
