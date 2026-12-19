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

    if (pvBrute <= 0) {
      return {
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
        csgDeductible: csgDeductible,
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
        textContent: "Moins-value de " + EA.euros(r.moinsValue) + " (0,00" + NBSP + "€ d’impôt)"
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
      res.hidden = false;
      res.focus();
      return;
    }

    var titre;
    if (r.optionOptimale === "bareme") {
      titre = "Option Barème progressif recommandée" + NNBSP + ": " + EA.euros(r.economie) + " d’économie";
    } else if (r.optionOptimale === "pfu") {
      titre = "Option PFU (" + EA.pct(r.tauxPfuGlobal) + ") recommandée" + NNBSP + ": " + EA.euros(r.economie) + " d’économie";
    } else {
      titre = "Équivalence exacte entre PFU et barème progressif";
    }
    zone.appendChild(el("p", { className: "grand", textContent: titre }));

    zone.appendChild(el("p", {
      textContent: "Plus-value brute imposable" + NNBSP + ": " + EA.euros(r.pvBrute) +
        " · Abattement retenu au barème" + NNBSP + ": " + r.bareme.typeAbattement +
        " (" + EA.euros(r.bareme.abattement) + ")."
    }));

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
        "Économie nette de l’option optimale"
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
        textContent: "Point d’attention CEHR (art. 223 sexies CGI)" + NNBSP + ": le revenu fiscal de référence cumulé dépasse " +
          EA.eurosEntiers(r.seuilCehr) + ". La contribution exceptionnelle sur les hauts revenus (3" + NBSP + "% puis 4" + NBSP +
          "%) peut s’appliquer en supplément, avec mécanisme de lissage éventuel (revenu exceptionnel)."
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
      el("caption", { textContent: "Comparaison fiscale de la cession de titres : PFU vs Barème progressif 2026" }),
      el("thead", null, [
        el("tr", null, [
          el("th", { scope: "col", textContent: "Poste" }),
          el("th", { scope: "col", className: "nombre", textContent: "PFU (" + EA.pct(r.tauxPfuGlobal) + ")" }),
          el("th", { scope: "col", className: "nombre", textContent: "Barème progressif 2026" }),
          el("th", { scope: "col", className: "nombre", textContent: "Écart (Barème − PFU)" })
        ])
      ]),
      tbody
    ]);
    zone.appendChild(table);

    zone.appendChild(el("p", {
      className: "aide",
      textContent: "Rappel" + NNBSP + ": l’option pour le barème progressif est globale et s’applique à l’ensemble des revenus de capitaux mobiliers et plus-values mobilières de l’année. La CSG déductible (6,8" +
        NBSP + "%) est déduite du revenu global de l’année de son paiement (N+1) ; son effet fiscal est ici intégré pour comparer les deux options à périmètre équivalent."
    }));

    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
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

  var api = { calculer: calculer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_CESSION_TITRES = api;
})();
