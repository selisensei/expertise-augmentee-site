/* Calculateur de révision de loyer commercial (ILC / ILAT). Pure DOM, 0 cookie. */
(function () {
  "use strict";

  /* loyerFixe (facultatif) : dernier loyer fixé par accord ou par le juge, base du seuil de 25 %. À défaut, le loyer actuel. */
  function calculerRevision(loyerAnnuel, indiceBase, indiceNouveau, tauxTva, plafondPinelPct, seuilL14539Pct, loyerFixe) {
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
    /* Les limites se comparent au rapport exact : arrondie, une hausse de 10,004 % passait pour 10 %. */
    var fixe = Number(loyerFixe) > 0 ? Number(loyerFixe) : 0, hausse = inouv / ib - 1, ecartFixe = fixe ? l * inouv / ib / fixe - 1 : hausse;
    var depassePinel = hausse > pinel / 100 + 1e-9;
    var depasseL14539 = Math.abs(ecartFixe) > seuil25 / 100 + 1e-9;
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
      loyerFixe: fixe,
      variationSeuilPct: Math.round(ecartFixe * 10000) / 100,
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
    if (r.sansDeplafonnement) { lignes.push({ libelle: "Limite de " + EA.nombre(r.plafondPinelPct, 0) + NBSP + "% par an", calcul: "Non affichée", hypothese: "Vous avez indiqué que le loyer n’est pas déplafonné" }); }
    else { lignes.push({ libelle: "Repère pour certains loyers déplafonnés", calcul: EA.euros(r.loyerActuel) + " + " + EA.nombre(r.plafondPinelPct, 0) + NBSP + "% = " + EA.euros(r.plafondAnnuelPinel) + " au plus la première année", cle: "loyer_commercial_plafond_pinel_pct" }); }
    if (r.loyerFixe) { lignes.push({ libelle: "Écart avec le dernier loyer fixé", calcul: EA.euros(r.nouveauAnnuel) + " ÷ " + EA.euros(r.loyerFixe) + " − 1 = " + signe(r.variationSeuilPct), hypothese: "Dernier loyer fixé par accord ou par le juge, saisi" }); }
    lignes.push({ libelle: "Seuil de révision judiciaire", calcul: "Variation de " + signe(r.variationSeuilPct) + ", pour un seuil de " + EA.nombre(r.seuilL14539Pct, 0) + NBSP + "% en plus ou en moins", cle: "loyer_commercial_seuil_variation_l145_39" });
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
      ? (r.loyerFixe ? "L’écart avec le dernier loyer fixé dépasse " : "La variation dépasse ") + seuil + ". Si le bail prévoit cette indexation automatique, le locataire comme le propriétaire peut demander au juge de revoir le loyer."
      : "Au-delà de " + seuil + " de variation, le locataire comme le propriétaire pourrait demander au juge de revoir le loyer, si le bail prévoit cette indexation automatique.");
    if (r.depassePinel) {
      phrases.push("Une autre limite existe dans certains cas de déplafonnement du loyer" + NNBSP + ": la hausse ne peut pas dépasser " + EA.nombre(r.plafondPinelPct, 0) + NBSP + "% par an, soit " + EA.euros(r.plafondAnnuelPinel) + " au plus la première année.");
    }
    return {
      titre: r.ecartAnnuel === 0 ? "Le loyer ne change pas." : "Le loyer passerait de " + EA.euros(r.loyerActuel) + " à " + EA.euros(r.nouveauAnnuel) + " par an, hors taxes.",
      paragraphes: phrases,
      verifier: [
        "Les deux indices sur insee.fr" + NNBSP + ": même indice et même trimestre que dans le bail.",
        "La date et les conditions de révision écrites dans le bail.",
        r.loyerFixe ? "Le dernier loyer fixé par accord ou par le juge" + NNBSP + ": il sert de base au seuil de " + seuil + "." : "Le loyer de départ pour le seuil de " + seuil + NNBSP + ": c’est le dernier loyer fixé, qui peut être plus ancien que le loyer actuel."
      ],
      reserve: "Calcul indicatif d’après les indices saisis. Il ne remplace pas la lecture du bail."
    };
  }

  /* Avant et après, puis la variation face aux deux limites. Le plafond annuel ne vaut que pour une hausse. */
  function figures(r) {
    if (!r || r.ecartAnnuel === 0) { return null; }
    var EA = window.EA, hausse = r.ecartAnnuel > 0, lignes = [{ nom: "Loyer actuel", valeur: r.loyerActuel }, { nom: "Loyer révisé", valeur: r.nouveauAnnuel, cle: true }];
    if (r.depassePinel) { lignes.push({ nom: "Limite la première année, pour certains loyers déplafonnés", valeur: r.plafondAnnuelPinel }); }
    var seuils = [{ x: r.seuilL14539Pct, nom: "Le juge peut être saisi, si le bail indexe le loyer" }];
    /* Avec un autre loyer de base, la limite annuelle ne se lit plus sur la même échelle. */
    if (hausse && !r.loyerFixe && !r.sansDeplafonnement) { seuils.unshift({ x: r.plafondPinelPct, nom: "Maximum par an pour certains loyers déplafonnés" }); }
    return [
      { type: "barres", titre: "Le loyer annuel, avant et après", format: EA.euros, lignes: lignes,
        note: "Soit " + EA.euros(Math.abs(r.ecartMensuel)) + " de " + (hausse ? "plus" : "moins") + " par mois, hors taxes." },
      { type: "jauge", titre: "La variation face aux limites", nom: r.loyerFixe ? "Écart avec le dernier loyer fixé" : hausse ? "Hausse du loyer" : "Baisse du loyer", valeur: Math.abs(r.variationSeuilPct), seuils: seuils, format: EA.pct }
    ];
  }

  var api = { calculerRevision: calculerRevision, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") {
    window.EA_LOYER = api;
    /* Indices fictifs et ronds : ils montrent un cas, ils ne remplacent pas ceux de l’Insee. */
    window.EA_EXEMPLES = [
      { label: "Boutique · 24 k€, +4 %", valeurs: { indice_type: "ILC", loyer: "24000", indice_base: "125", indice_nouveau: "130" } },
      { label: "Bureaux · 60 k€, baisse", valeurs: { indice_type: "ILAT", loyer: "60000", indice_base: "130", indice_nouveau: "127.40" } },
      { label: "Forte hausse · 36 k€, +27 %", valeurs: { indice_type: "ILC", loyer: "36000", indice_base: "100", indice_nouveau: "127" } }
    ];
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

  /* Les indices de départ sont ceux d’un exemple ILC : ils n’ont pas de sens pour un autre indice. */
  var typeIndice = document.getElementById("indice_type");
  if (typeIndice && typeIndice.addEventListener) {
    typeIndice.addEventListener("change", function (e) {
      /* Un lien partagé ou une variante reprise remet ses propres valeurs : rien à effacer. */
      if (e && e.isTrusted === false) { return; }
      var champs = [document.getElementById("indice_base"), document.getElementById("indice_nouveau")];
      if (typeIndice.value !== "ILC" && champs.every(function (c) { return c.value === c.defaultValue; })) { champs.forEach(function (c) { c.value = ""; }); }
    });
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

    var fixe = document.getElementById("loyer_fixe"), sans = document.getElementById("sans_deplafonnement");
    var r = calculerRevision(loyer, ib, inouv, tva, pinel, seuil25, fixe ? fixe.value : 0);
    contenu.replaceChildren();
    if (!r) {
      var err = document.createElement("p");
      err.setAttribute("role", "alert");
      err.textContent = "Renseignez un loyer et deux indices positifs.";
      contenu.appendChild(err);
      zone.hidden = false;
      return;
    }

    r.sansDeplafonnement = Boolean(sans && sans.checked);
    if (r.sansDeplafonnement) { r.depassePinel = false; }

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
      ligne("Nouveau loyer mensuel TTC", eur(r.nouveauMensuelTtc))
    );
    if (r.loyerFixe) { tbody.append(ligne("Écart avec le dernier loyer fixé", pct(r.variationSeuilPct))); }
    if (!r.sansDeplafonnement) { tbody.append(ligne("Loyer maximal la première année, dans certains cas de déplafonnement (+" + pinel + NBSP + "%)", eur(r.plafondAnnuelPinel))); }
    table.append(cap, tbody);
    contenu.append(resume, table);

    if (r.depassePinel || r.depasseL14539) {
      var alerte = document.createElement("p");
      alerte.className = "carte";
      var msgs = [];
      if (r.depassePinel) {
        msgs.push("La hausse dépasse " + pinel + NBSP + "%. Dans certains cas de déplafonnement, quand le loyer est fixé sans suivre l’indice, elle se limite à " + pinel + NBSP + "% par an (lissage Pinel, art. L.145-34 du Code de commerce).");
      }
      if (r.depasseL14539) {
        msgs.push((r.loyerFixe ? "L’écart avec le dernier loyer fixé dépasse " : "La variation dépasse ") + seuil25 + NBSP + "%. Si le bail contient une clause d’échelle mobile, c’est-à-dire une indexation automatique, le juge peut être saisi pour revoir le loyer (art. L.145-39 du Code de commerce).");
      }
      alerte.textContent = msgs.join(" ");
      contenu.appendChild(alerte);
    }
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(contenu, { figure: figures(r), origines: origines(r, typeIdx), client: lectureClient(r, typeIdx),
        montant: { nom: "Nouveau loyer annuel hors taxes", valeur: r.nouveauAnnuel, format: window.EA.euros } });
    }
    zone.hidden = false;
  });
})();
