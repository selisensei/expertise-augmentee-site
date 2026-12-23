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
      nouveauMensuelTtc: nouveauMensuelTtc,
      indiceBase: ib,
      indiceNouveau: inouv,
      tauxTva: tva,
      plafondPinelPct: pinel,
      seuilL14539Pct: seuil25
    };
  }

  var NBSP = "\u00a0", NNBSP = "\u202f";
  function signe(n) { return (n > 0 ? "+" : (n < 0 ? "−" : "")) + window.EA.pct(Math.abs(n)); }

  function reponse(r, indice) {
    if (r.ecartAnnuel === 0) { return "Loyer inchangé" + NNBSP + ": " + window.EA.euros(r.nouveauAnnuel) + " HT par an"; }
    return "Loyer révisé" + NNBSP + ": " + window.EA.euros(r.nouveauAnnuel) + " HT par an (" + signe(r.variationPct) + ", " + indice + ")";
  }

  function origines(r, indice) {
    var EA = window.EA, ib = EA.nombre(r.indiceBase, 2), inouv = EA.nombre(r.indiceNouveau, 2);
    var lignes = [
      { libelle: "Nouveau loyer annuel HT", calcul: EA.euros(r.loyerActuel) + " × " + inouv + " ÷ " + ib + " = " + EA.euros(r.nouveauAnnuel), hypothese: "Indices " + indice + " saisis, à vérifier sur insee.fr" },
      { libelle: "Variation du loyer", calcul: inouv + " ÷ " + ib + " − 1 = " + signe(r.variationPct) },
      { libelle: "Nouveau loyer mensuel HT", calcul: EA.euros(r.nouveauAnnuel) + " ÷ 12 = " + EA.euros(r.nouveauMensuelHt) }
    ];
    if (r.tauxTva) { lignes.push({ libelle: "Nouveau loyer annuel TTC", calcul: EA.euros(r.nouveauAnnuel) + " + " + EA.nombre(r.tauxTva, 0) + NBSP + "% de TVA = " + EA.euros(r.nouveauAnnuelTtc), cle: "tva_taux_normal" }); }
    lignes.push({ libelle: "Repère si le loyer est déplafonné", calcul: EA.euros(r.loyerActuel) + " + " + EA.nombre(r.plafondPinelPct, 0) + NBSP + "% = " + EA.euros(r.plafondAnnuelPinel) + " au plus la première année", cle: "loyer_commercial_plafond_pinel_pct" });
    lignes.push({ libelle: "Seuil de révision judiciaire", calcul: "Variation de " + signe(r.variationPct) + ", pour un seuil de " + EA.nombre(r.seuilL14539Pct, 0) + NBSP + "% en plus ou en moins", cle: "loyer_commercial_seuil_variation_l145_39" });
    return lignes;
  }

  /* Explication à remettre au client, locataire ou propriétaire : phrases fixes, montants du calcul. */
  function lectureClient(r, indice) {
    var EA = window.EA, hausse = r.ecartAnnuel > 0, seuil = EA.nombre(r.seuilL14539Pct, 0) + NBSP + "%";
    var phrases = ["Le bail suit un indice publié par l’Insee, l’" + indice + ". Il est passé de " + EA.nombre(r.indiceBase, 2) + " à " + EA.nombre(r.indiceNouveau, 2) + ", soit " + signe(r.variationPct) + ". Le loyer " + (r.ecartAnnuel === 0 ? "ne bouge donc pas." : "varie d’autant.")];
    if (r.ecartAnnuel === 0) {
      phrases.push("Il reste de " + EA.euros(r.nouveauAnnuel) + " hors taxes par an, soit " + EA.euros(r.nouveauMensuelHt) + " par mois.");
    } else {
      phrases.push("Cela fait " + EA.euros(Math.abs(r.ecartAnnuel)) + " de " + (hausse ? "plus" : "moins") + " par an. Le loyer mensuel devient " + EA.euros(r.nouveauMensuelHt) + " hors taxes" + (r.tauxTva ? ", soit " + EA.euros(r.nouveauMensuelTtc) + " avec la TVA." : "."));
    }
    phrases.push(r.depasseL14539
      ? "La variation dépasse " + seuil + ". Si le bail prévoit cette indexation automatique, le locataire comme le propriétaire peut demander au juge de revoir le loyer."
      : "Au-delà de " + seuil + " de variation, le locataire comme le propriétaire pourrait demander au juge de revoir le loyer, si le bail prévoit cette indexation automatique.");
    if (r.depassePinel) {
      phrases.push("Une autre limite existe en cas de déplafonnement du loyer" + NNBSP + ": la hausse ne peut pas dépasser " + EA.nombre(r.plafondPinelPct, 0) + NBSP + "% par an, soit " + EA.euros(r.plafondAnnuelPinel) + " au plus la première année.");
    }
    return {
      titre: r.ecartAnnuel === 0 ? "Le loyer ne change pas." : "Le loyer passerait de " + EA.euros(r.loyerActuel) + " à " + EA.euros(r.nouveauAnnuel) + " par an, hors taxes.",
      paragraphes: phrases,
      verifier: [
        "Les deux indices sur insee.fr" + NNBSP + ": même indice et même trimestre que dans le bail.",
        "La date et les conditions de révision écrites dans le bail.",
        "Le loyer de départ pour le seuil de " + seuil + NNBSP + ": c’est le dernier loyer fixé, qui peut être plus ancien que le loyer actuel."
      ],
      reserve: "Calcul indicatif d’après les indices saisis. Il ne remplace pas la lecture du bail."
    };
  }

  /* Avant et après, puis la variation face aux deux limites. Le plafond annuel ne vaut que pour une hausse. */
  function figures(r) {
    if (!r || r.ecartAnnuel === 0) { return null; }
    var EA = window.EA, hausse = r.ecartAnnuel > 0, lignes = [{ nom: "Loyer actuel", valeur: r.loyerActuel }, { nom: "Loyer révisé", valeur: r.nouveauAnnuel, cle: true }];
    if (r.depassePinel) { lignes.push({ nom: "Limite la première année, si déplafonné", valeur: r.plafondAnnuelPinel }); }
    var seuils = [{ x: r.seuilL14539Pct, nom: "Le juge peut être saisi, si le bail indexe le loyer" }];
    if (hausse) { seuils.unshift({ x: r.plafondPinelPct, nom: "Hausse annuelle maximale, si déplafonné" }); }
    return [
      { type: "barres", titre: "Le loyer annuel, avant et après", format: EA.euros, lignes: lignes,
        note: "Soit " + EA.euros(Math.abs(r.ecartMensuel)) + " de " + (hausse ? "plus" : "moins") + " par mois, hors taxes." },
      { type: "jauge", titre: "La variation face aux limites", nom: hausse ? "Hausse du loyer" : "Baisse du loyer", valeur: Math.abs(r.variationPct), seuils: seuils, format: EA.pct }
    ];
  }

  var api = { calculerRevision: calculerRevision, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") {
    window.EA_LOYER = api;
    /* De 30 % sous l’indice de départ à 30 % au-dessus : le seuil de 25 % se franchit des deux côtés. */
    window.EA_CURSEURS = {
      indice_nouveau: function (lire) {
        var base = Number(lire("indice_base")) || 100;
        return [Math.max(1, Math.round(base * 70) / 100), Math.round(base * 130) / 100, 0.01];
      }
    };
  }
  if (typeof document === "undefined") { return; }

  var form = document.getElementById("formulaire");
  var zone = document.getElementById("resultat");
  var contenu = document.getElementById("resultat-contenu");
  if (!form || !zone || !contenu) { return; }

  function eur(n) {
    return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + NBSP + "€";
  }
  function pct(n) {
    return signe(n);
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
    resume.className = "grand";
    resume.textContent = reponse(r, typeIdx);

    var table = document.createElement("table");
    var cap = document.createElement("caption");
    cap.textContent = "Détail de la révision (" + typeIdx + ")";
    var tbody = document.createElement("tbody");
    tbody.append(
      ligne("Loyer actuel annuel HT", eur(r.loyerActuel)),
      ligne("Nouveau loyer annuel HT", eur(r.nouveauAnnuel) + " (" + pct(r.variationPct) + ")"),
      ligne("Écart annuel HT", (r.ecartAnnuel >= 0 ? "+" : "") + eur(r.ecartAnnuel)),
      ligne("Nouveau loyer mensuel HT", eur(r.nouveauMensuelHt) + " (" + (r.ecartMensuel >= 0 ? "+" : "") + eur(r.ecartMensuel) + "/mois)"),
      ligne("Nouveau loyer annuel TTC (TVA " + tva + NBSP + "%)", eur(r.nouveauAnnuelTtc)),
      ligne("Nouveau loyer mensuel TTC", eur(r.nouveauMensuelTtc)),
      ligne("Repère lissage Pinel (+" + pinel + NBSP + "% par an au plus, en cas de déplafonnement)", eur(r.plafondAnnuelPinel))
    );
    table.append(cap, tbody);
    contenu.append(resume, table);

    if (r.depassePinel || r.depasseL14539) {
      var alerte = document.createElement("p");
      alerte.className = "carte";
      var msgs = [];
      if (r.depassePinel) {
        msgs.push("Variation supérieure au lissage annuel Pinel de " + pinel + NBSP + "% (art. L.145-34 C. com. en cas de déplafonnement).");
      }
      if (r.depasseL14539) {
        msgs.push("Variation supérieure au seuil de " + seuil25 + NBSP + "% ouvrant droit à révision judiciaire en cas de clause d’échelle mobile (art. L.145-39 C. com.).");
      }
      alerte.textContent = msgs.join(" ");
      contenu.appendChild(alerte);
    }
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(contenu, { figure: figures(r), origines: origines(r, typeIdx), client: lectureClient(r, typeIdx) });
    }
    zone.hidden = false;
  });
})();
