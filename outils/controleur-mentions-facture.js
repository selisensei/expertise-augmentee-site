/* Contrôleur des mentions obligatoires de facture 2026-2027. Pure DOM, 0 cookie. */
(function () {
  "use strict";

  var CONTROLES = [
    { id: "m_identite", label: "Identité vendeur/client, SIREN/RCS et n° TVA", base: "CGI art. 242 nonies A" },
    { id: "m_numero", label: "Date et numérotation chronologique continue", base: "CGI art. 242 nonies A" },
    { id: "m_detail", label: "Détail HT, taux de TVA et total TTC", base: "CGI art. 242 nonies A" },
    { id: "m_penalites", label: "Échéance, pénalités de retard et indemnité 40 €", base: "C. com. art. L.441-9" },
    { id: "m_siren_client", label: "Numéro SIREN du client (réforme 2026–2027)", base: "Décret n° 2022-1299" },
    { id: "m_livraison", label: "Adresse de livraison des biens (réforme 2026–2027)", base: "Décret n° 2022-1299" },
    { id: "m_categorie", label: "Catégorie des opérations (biens/services/mixte)", base: "Décret n° 2022-1299" },
    { id: "m_debits", label: "Option paiement TVA d’après les débits vérifiée", base: "Décret n° 2022-1299" }
  ];

  function evaluerConformite(casesCochees, montantFacture, nbFactures, amendeParMention) {
    var mt = Math.max(0, Number(montantFacture) || 0);
    var nb = Math.max(1, Number(nbFactures) || 1);
    var amende = Number(amendeParMention || 15);
    var coches = 0;
    var manquantes = [];
    CONTROLES.forEach(function (c) {
      if (casesCochees && casesCochees[c.id]) {
        coches += 1;
      } else {
        manquantes.push(c);
      }
    });
    var score = Math.round((coches / CONTROLES.length) * 100);
    var risqueParFacture = Math.min(manquantes.length * amende, mt * 0.25);
    var risqueAnnuel = Math.round(risqueParFacture * nb * 100) / 100;
    return {
      score: score,
      nbConformes: coches,
      nbTotal: CONTROLES.length,
      manquantes: manquantes,
      risqueParFacture: Math.round(risqueParFacture * 100) / 100,
      risqueAnnuel: risqueAnnuel
    };
  }

  var api = { CONTROLES: CONTROLES, evaluerConformite: evaluerConformite };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_MENTIONS_FACTURE = api; }
  if (typeof document === "undefined") { return; }

  var form = document.getElementById("formulaire");
  var zone = document.getElementById("resultat");
  var contenu = document.getElementById("resultat-contenu");
  if (!form || !zone || !contenu) { return; }

  function eur(n) {
    return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\u202f€";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var mt = document.getElementById("montant_facture").value;
    var nb = document.getElementById("nb_factures").value;
    var etat = {};
    CONTROLES.forEach(function (c) {
      var el = document.getElementById(c.id);
      etat[c.id] = Boolean(el && el.checked);
    });
    var amende = (window.EA_DONNEES && window.EA_DONNEES.constantes && window.EA_DONNEES.constantes.facture_amende_mention_manquante)
      ? window.EA_DONNEES.constantes.facture_amende_mention_manquante.valeur
      : 15;
    var r = evaluerConformite(etat, mt, nb, amende);

    contenu.replaceChildren();
    var top = document.createElement("p");
    top.className = "chiffre-fort";
    top.textContent = "Score de conformité : " + r.score + " / 100 (" + r.nbConformes + " / " + r.nbTotal + " points vérifiés)";

    var table = document.createElement("table");
    var cap = document.createElement("caption");
    cap.textContent = "Audit des mentions obligatoires";
    var thead = document.createElement("thead");
    var trh = document.createElement("tr");
    ["Point de contrôle", "Texte de référence", "Statut"].forEach(function (h) {
      var th = document.createElement("th");
      th.textContent = h;
      trh.appendChild(th);
    });
    thead.appendChild(trh);

    var tbody = document.createElement("tbody");
    CONTROLES.forEach(function (c) {
      var tr = document.createElement("tr");
      var td1 = document.createElement("td");
      td1.textContent = c.label;
      var td2 = document.createElement("td");
      td2.textContent = c.base;
      var td3 = document.createElement("td");
      td3.textContent = etat[c.id] ? "Conforme" : "À compléter";
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    });
    table.append(cap, thead, tbody);
    contenu.append(top, table);

    var synthese = document.createElement("p");
    synthese.className = "carte";
    if (r.manquantes.length === 0) {
      synthese.textContent = "Modèle complet : l’ensemble des mentions classiques et des 4 nouvelles mentions du décret 2022-1299 sont cochées.";
    } else {
      synthese.textContent = r.manquantes.length + " point(s) à compléter — exposition fiscale théorique CGI art. 1737 II : " + eur(r.risqueParFacture) + " par facture, soit jusqu’à " + eur(r.risqueAnnuel) + " sur " + nb + " factures/an.";
    }
    contenu.appendChild(synthese);
    zone.hidden = false;
  });
})();
