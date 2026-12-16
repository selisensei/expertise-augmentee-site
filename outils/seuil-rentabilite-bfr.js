(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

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

  function datePointMortTexte(jours) {
    if (!Number.isFinite(jours) || jours <= 0) {
      return "Dès le 1er janvier";
    }
    if (jours > 365) {
      return "Non atteint sur l’exercice (> 365 jours)";
    }
    var n = Math.max(1, Math.min(365, Math.ceil(jours)));
    /* Année type non bissextile (365 jours) démarrant au 1er janvier */
    var d = new Date(Date.UTC(2026, 0, n));
    var j = d.getUTCDate();
    return (j === 1 ? "1er" : String(j)) + NBSP + MOIS[d.getUTCMonth()];
  }

  function calculer(p) {
    if (!Number.isFinite(p.ca) || p.ca <= 0) {
      return { erreur: "Indiquez un chiffre d’affaires HT annuel strictement positif." };
    }
    if (!Number.isFinite(p.chargesVariables) || p.chargesVariables < 0) {
      return { erreur: "Indiquez des charges variables positives ou nulles." };
    }
    var modeCv = p.modeCv || "euros";
    if (modeCv === "pct" && p.chargesVariables >= 100) {
      return { erreur: "Les charges variables doivent rester inférieures à 100 % du chiffre d’affaires pour dégager une marge." };
    }
    if (!Number.isFinite(p.chargesFixes) || p.chargesFixes < 0) {
      return { erreur: "Indiquez des charges fixes annuelles positives ou nulles." };
    }
    if (!Number.isFinite(p.delaiClients) || p.delaiClients < 0 || p.delaiClients > 365) {
      return { erreur: "Indiquez un délai clients valide (0 à 365 jours)." };
    }
    if (!Number.isFinite(p.delaiFournisseurs) || p.delaiFournisseurs < 0 || p.delaiFournisseurs > 365) {
      return { erreur: "Indiquez un délai fournisseurs valide (0 à 365 jours)." };
    }
    if (!Number.isFinite(p.joursStock) || p.joursStock < 0 || p.joursStock > 365) {
      return { erreur: "Indiquez une rotation de stock valide (0 à 365 jours)." };
    }
    if (!Number.isFinite(p.tauxTva) || p.tauxTva < 0 || p.tauxTva > 30) {
      return { erreur: "Indiquez un taux de TVA moyen valide." };
    }

    var cvEuros = modeCv === "pct" ? centimes(p.ca * p.chargesVariables / 100) : centimes(p.chargesVariables);
    var mcv = centimes(p.ca - cvEuros);
    if (mcv <= 0) {
      return { erreur: "La marge sur coûts variables est nulle ou négative : le seuil de rentabilité ne peut pas être atteint." };
    }

    var tauxMcv = Math.round((mcv / p.ca) * 10000) / 100;
    var seuilRentabilite = centimes(p.chargesFixes / (mcv / p.ca));
    var pointMortJours = Math.round(((seuilRentabilite / p.ca) * 365) * 10) / 10;
    var datePointMort = datePointMortTexte(pointMortJours);
    var margeSecurite = centimes(p.ca - seuilRentabilite);
    var indiceSecurite = Math.round((margeSecurite / p.ca) * 10000) / 100;
    var resultatExploitation = centimes(mcv - p.chargesFixes);

    var coeffTva = 1 + p.tauxTva / 100;
    var creancesClients = centimes(p.ca * coeffTva * p.delaiClients / 365);
    var baseStock = cvEuros > 0 ? cvEuros : p.ca;
    var stocks = centimes(baseStock * p.joursStock / 365);
    var dettesFournisseurs = centimes(cvEuros * coeffTva * p.delaiFournisseurs / 365);
    var bfr = centimes(creancesClients + stocks - dettesFournisseurs);
    var bfrJoursCa = Math.round(((bfr / p.ca) * 365) * 10) / 10;

    var retardStressJours = 15;
    var creancesStress = centimes(p.ca * coeffTva * (p.delaiClients + retardStressJours) / 365);
    var impactCashStress = centimes(creancesStress - creancesClients);
    var bfrStress = centimes(bfr + impactCashStress);
    var bfrStressJoursCa = Math.round(((bfrStress / p.ca) * 365) * 10) / 10;

    var delaiMaxLegal = val("delai_max_jours", 60);
    var alerteDelaiLegal = p.delaiClients > delaiMaxLegal || p.delaiFournisseurs > delaiMaxLegal;

    return {
      ca: centimes(p.ca),
      chargesVariables: cvEuros,
      chargesFixes: centimes(p.chargesFixes),
      mcv: mcv,
      tauxMcv: tauxMcv,
      seuilRentabilite: seuilRentabilite,
      pointMortJours: pointMortJours,
      datePointMort: datePointMort,
      margeSecurite: margeSecurite,
      indiceSecurite: indiceSecurite,
      resultatExploitation: resultatExploitation,
      tauxTva: p.tauxTva,
      delaiClients: p.delaiClients,
      delaiFournisseurs: p.delaiFournisseurs,
      joursStock: p.joursStock,
      creancesClients: creancesClients,
      stocks: stocks,
      dettesFournisseurs: dettesFournisseurs,
      bfr: bfr,
      bfrJoursCa: bfrJoursCa,
      stress: {
        retardJours: retardStressJours,
        delaiClientsStress: p.delaiClients + retardStressJours,
        creancesStress: creancesStress,
        impactCash: impactCashStress,
        bfrStress: bfrStress,
        bfrStressJoursCa: bfrStressJoursCa
      },
      delaiMaxLegal: delaiMaxLegal,
      alerteDelaiLegal: alerteDelaiLegal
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

    zone.appendChild(el("p", {
      className: "grand",
      textContent: "Seuil de rentabilité" + NNBSP + ": " + EA.euros(r.seuilRentabilite) + " HT"
    }));

    var resume = "Point mort atteint en " + EA.nombre(r.pointMortJours, 1) + " jours calendaires (" + r.datePointMort +
      ") · Taux de marge sur coûts variables" + NNBSP + ": " + EA.pct(r.tauxMcv) +
      " · BFR estimé" + NNBSP + ": " + EA.euros(r.bfr) + " (" + EA.nombre(r.bfrJoursCa, 1) + " jours de CA HT).";
    zone.appendChild(el("p", { textContent: resume }));

    zone.appendChild(el("ul", { className: "chiffres" }, [
      el("li", null, [
        el("strong", { textContent: EA.euros(r.seuilRentabilite) }),
        "Seuil de rentabilité annuel HT (" + r.datePointMort + ")"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.margeSecurite) }),
        (r.margeSecurite >= 0 ? "Marge de sécurité (" : "Déficit avant équilibre (") + EA.pct(r.indiceSecurite) + ")"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.bfr) }),
        "BFR (" + EA.nombre(r.bfrJoursCa, 1) + " jours de CA HT)"
      ]),
      el("li", null, [
        el("strong", { textContent: "+" + EA.euros(r.stress.impactCash) }),
        "Impact trésorerie si +15 jours de retard client"
      ])
    ]));

    if (r.margeSecurite < 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Alerte rentabilité" + NNBSP + ": le chiffre d’affaires prévisionnel (" + EA.euros(r.ca) +
          ") est inférieur au seuil de rentabilité (" + EA.euros(r.seuilRentabilite) + "). Il manque " +
          EA.euros(Math.abs(r.margeSecurite)) + " HT de chiffre d’affaires pour couvrir les charges fixes (résultat d’exploitation estimé" +
          NNBSP + ": " + EA.euros(r.resultatExploitation) + ")."
      }));
    }

    if (r.alerteDelaiLegal) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Alerte délai légal de paiement (art. L.441-10 C. com.)" + NNBSP + ": un délai supérieur à " +
          r.delaiMaxLegal + " jours date de facture expose l’entreprise aux sanctions administratives de la DGCCRF (jusqu’à 2 millions d’euros pour une personne morale)."
      }));
    }

    zone.appendChild(el("p", {
      className: "carte",
      textContent: "Scénario de stress trésorerie (+15 jours de retard client, DSO porté à " + r.stress.delaiClientsStress +
        " jours)" + NNBSP + ": les créances clients passent de " + EA.euros(r.creancesClients) + " à " +
        EA.euros(r.stress.creancesStress) + ", ce qui mobilise " + EA.euros(r.stress.impactCash) +
        " de cash supplémentaire et porte le BFR à " + EA.euros(r.stress.bfrStress) + " (" +
        EA.nombre(r.stress.bfrStressJoursCa, 1) + " jours de CA HT)."
    }));

    function ligne(lib, valeur, detail, gras) {
      return el("tr", null, [
        el("th", { scope: "row" }, [gras ? el("strong", { textContent: lib }) : lib]),
        el("td", { className: "nombre" }, [gras ? el("strong", { textContent: valeur }) : valeur]),
        el("td", { textContent: detail })
      ]);
    }

    var tbody = el("tbody", null, [
      ligne("Chiffre d’affaires annuel HT", EA.euros(r.ca), "Base 12 mois / 365 jours", false),
      ligne("Charges variables annuelles HT", EA.euros(r.chargesVariables), EA.pct(100 - r.tauxMcv) + " du CA HT", false),
      ligne("Marge sur coûts variables (MCV)", EA.euros(r.mcv), "Taux de MCV : " + EA.pct(r.tauxMcv), false),
      ligne("Charges fixes annuelles HT", EA.euros(r.chargesFixes), "Coûts de structure à couvrir", false),
      ligne("Résultat d’exploitation prévisionnel", EA.euros(r.resultatExploitation), "MCV − Charges fixes", false),
      ligne("Seuil de rentabilité (CA HT d’équilibre)", EA.euros(r.seuilRentabilite), "Charges fixes ÷ Taux de MCV", true),
      ligne("Point mort (en jours calendaires)", EA.nombre(r.pointMortJours, 1) + " jours", "Date estimée : " + r.datePointMort, false),
      ligne("Marge de sécurité", EA.euros(r.margeSecurite), "Indice de sécurité : " + EA.pct(r.indiceSecurite), false),
      ligne("Créances clients (TTC, TVA " + EA.pct(r.tauxTva) + ")", EA.euros(r.creancesClients), "DSO : " + r.delaiClients + " jours", false),
      ligne("Stock moyen (HT)", EA.euros(r.stocks), "Rotation : " + r.joursStock + " jours", false),
      ligne("Dettes fournisseurs (TTC, TVA " + EA.pct(r.tauxTva) + ")", "−" + EA.euros(r.dettesFournisseurs), "DPO : " + r.delaiFournisseurs + " jours", false),
      ligne("Besoin en fonds de roulement (BFR)", EA.euros(r.bfr), EA.nombre(r.bfrJoursCa, 1) + " jours de CA HT", true),
      ligne("BFR sous stress (+15 jours retard client)", EA.euros(r.stress.bfrStress), "Besoin de cash supplémentaire : +" + EA.euros(r.stress.impactCash) + " (" + EA.nombre(r.stress.bfrStressJoursCa, 1) + " j de CA)", true)
    ]);

    var table = el("table", null, [
      el("caption", { textContent: "Tableau financier : seuil de rentabilité, point mort, BFR et stress trésorerie" }),
      el("thead", null, [
        el("tr", null, [
          el("th", { scope: "col", textContent: "Indicateur financier" }),
          el("th", { scope: "col", className: "nombre", textContent: "Montant / Valeur" }),
          el("th", { scope: "col", textContent: "Détail / Ratio" })
        ])
      ]),
      tbody
    ]);
    zone.appendChild(table);

    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    var modeSel = document.getElementById("mode_cv");
    var lblCv = document.getElementById("label_cv");
    function majLabel() {
      if (!modeSel || !lblCv) { return; }
      lblCv.textContent = modeSel.value === "pct"
        ? "Charges variables (% du CA HT)"
        : "Charges variables annuelles HT (€)";
    }
    if (modeSel) {
      modeSel.addEventListener("change", majLabel);
      majLabel();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        ca: Number(String(document.getElementById("ca").value).replace(",", ".")),
        modeCv: document.getElementById("mode_cv").value,
        chargesVariables: Number(String(document.getElementById("charges_variables").value).replace(",", ".")),
        chargesFixes: Number(String(document.getElementById("charges_fixes").value).replace(",", ".")),
        delaiClients: Number(String(document.getElementById("delai_clients").value).replace(",", ".")),
        delaiFournisseurs: Number(String(document.getElementById("delai_fournisseurs").value).replace(",", ".")),
        joursStock: Number(String(document.getElementById("jours_stock").value).replace(",", ".")),
        tauxTva: Number(String(document.getElementById("taux_tva").value).replace(",", "."))
      }));
    });
  });

  var api = { calculer: calculer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_SR_BFR = api;
})();
