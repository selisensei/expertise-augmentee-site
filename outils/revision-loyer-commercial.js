/* Calculateur de révision de loyer commercial (ILC / ILAT). Pure DOM, 0 cookie. */
(function () {
  "use strict";

  function calculerRevision(loyerAnnuel, indiceBase, indiceNouveau, tauxTva, plafondPinelPct, seuilL14539Pct) {
    var l = Number(loyerAnnuel);
    var ib = Number(indiceBase);
    var inouv = Number(indiceNouveau);
    var tva = Number(tauxTva || 0);
    var pinel = Number(plafondPinelPct || 10);
    var seuil25 = Number(seuilL14539Pct || 25);
    if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(ib) || ib <= 0 || !Number.isFinite(inouv) || inouv <= 0) {
      return null;
    }
    var nouveauAnnuel = Math.round((l * (inouv / ib)) * 100) / 100;
    var ecartAnnuel = Math.round((nouveauAnnuel - l) * 100) / 100;
    var variationPct = Math.round(((inouv / ib) - 1) * 10000) / 100;
    var plafondAnnuelPinel = Math.round((l * (1 + pinel / 100)) * 100) / 100;
    var depassePinel = variationPct > pinel;
    var depasseL14539 = Math.abs(variationPct) > seuil25;
    var nouveauMensuelHt = Math.round((nouveauAnnuel / 12) * 100) / 100;
    var nouveauAnnuelTtc = Math.round((nouveauAnnuel * (1 + tva / 100)) * 100) / 100;
    var nouveauMensuelTtc = Math.round((nouveauMensuelHt * (1 + tva / 100)) * 100) / 100;
    return {
      loyerActuel: l,
      nouveauAnnuel: nouveauAnnuel,
      ecartAnnuel: ecartAnnuel,
      ecartMensuel: Math.round((ecartAnnuel / 12) * 100) / 100,
      variationPct: variationPct,
      plafondAnnuelPinel: plafondAnnuelPinel,
      depassePinel: depassePinel,
      depasseL14539: depasseL14539,
      nouveauMensuelHt: nouveauMensuelHt,
      nouveauAnnuelTtc: nouveauAnnuelTtc,
      nouveauMensuelTtc: nouveauMensuelTtc
    };
  }

  var api = { calculerRevision: calculerRevision };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_LOYER = api; }
  if (typeof document === "undefined") { return; }

  var form = document.getElementById("formulaire");
  var zone = document.getElementById("resultat");
  var contenu = document.getElementById("resultat-contenu");
  if (!form || !zone || !contenu) { return; }

  function eur(n) {
    return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\u202f€";
  }
  function pct(n) {
    return (n > 0 ? "+" : "") + n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\u202f%";
  }
  function lireConst(cle, defaut) {
    var c = window.EA_DONNEES && window.EA_DONNEES.constantes && window.EA_DONNEES.constantes[cle];
    return c && typeof c.valeur === "number" ? c.valeur : defaut;
  }

  function ligne(lib, val) {
    var tr = document.createElement("tr");
    var th = document.createElement("th");
    th.scope = "row";
    th.textContent = lib;
    var td = document.createElement("td");
    td.textContent = val;
    tr.append(th, td);
    return tr;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var typeIdx = document.getElementById("indice_type").value || "ILC";
    var loyer = document.getElementById("loyer").value;
    var ib = document.getElementById("indice_base").value;
    var inouv = document.getElementById("indice_nouveau").value;
    var tva = document.getElementById("tva_bail").value;
    var pinel = lireConst("loyer_commercial_plafond_pinel_pct", 10);
    var seuil25 = lireConst("loyer_commercial_seuil_variation_l145_39", 25);

    var r = calculerRevision(loyer, ib, inouv, tva, pinel, seuil25);
    contenu.replaceChildren();
    if (!r) {
      var err = document.createElement("p");
      err.setAttribute("role", "alert");
      err.textContent = "Renseignez un loyer et deux indices positifs.";
      contenu.appendChild(err);
      zone.hidden = false;
      return;
    }

    var resume = document.createElement("p");
    resume.className = "chiffre-fort";
    resume.textContent = "Nouveau loyer annuel HT : " + eur(r.nouveauAnnuel) + " (" + pct(r.variationPct) + " selon " + typeIdx + ")";

    var table = document.createElement("table");
    var cap = document.createElement("caption");
    cap.textContent = "Détail de la révision (" + typeIdx + ")";
    var tbody = document.createElement("tbody");
    tbody.append(
      ligne("Loyer actuel annuel HT", eur(r.loyerActuel)),
      ligne("Nouveau loyer annuel HT", eur(r.nouveauAnnuel)),
      ligne("Écart annuel HT", (r.ecartAnnuel >= 0 ? "+" : "") + eur(r.ecartAnnuel)),
      ligne("Nouveau loyer mensuel HT", eur(r.nouveauMensuelHt) + " (" + (r.ecartMensuel >= 0 ? "+" : "") + eur(r.ecartMensuel) + "/mois)"),
      ligne("Nouveau loyer annuel TTC (TVA " + tva + " %)", eur(r.nouveauAnnuelTtc)),
      ligne("Nouveau loyer mensuel TTC", eur(r.nouveauMensuelTtc)),
      ligne("Repère lissage Pinel (+" + pinel + " % max/an si déplafonnement)", eur(r.plafondAnnuelPinel))
    );
    table.append(cap, tbody);
    contenu.append(resume, table);

    if (r.depassePinel || r.depasseL14539) {
      var alerte = document.createElement("p");
      alerte.className = "carte";
      var msgs = [];
      if (r.depassePinel) {
        msgs.push("Variation supérieure au lissage annuel Pinel de " + pinel + " % (art. L.145-34 C. com. en cas de déplafonnement).");
      }
      if (r.depasseL14539) {
        msgs.push("Variation supérieure au seuil de " + seuil25 + " % ouvrant droit à révision judiciaire en cas de clause d’échelle mobile (art. L.145-39 C. com.).");
      }
      alerte.textContent = msgs.join(" ");
      contenu.appendChild(alerte);
    }
    zone.hidden = false;
  });
})();
