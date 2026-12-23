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

  /* reformeExigee = false : les quatre nouvelles mentions ne s’imposent pas encore, elles sortent du calcul de l’amende. */
  function evaluerConformite(casesCochees, montantFacture, nbFactures, amendeParMention, reformeExigee) {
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
    var exigibles = manquantes.filter(function (c) { return reformeExigee !== false || NOUVELLES.indexOf(c.id) === -1; });
    var score = Math.round((coches / CONTROLES.length) * 100);
    var risqueParFacture = Math.min(exigibles.length * amende, mt * 0.25);
    var risqueAnnuel = Math.round(risqueParFacture * nb * 100) / 100;
    return {
      score: score,
      nbConformes: coches,
      nbTotal: CONTROLES.length,
      manquantes: manquantes,
      exigibles: exigibles,
      aPrevoir: manquantes.length - exigibles.length,
      risqueParFacture: Math.round(risqueParFacture * 100) / 100,
      risqueAnnuel: risqueAnnuel,
      montantFacture: mt,
      nbFactures: nb,
      amendeParMention: amende,
      plafonne: exigibles.length * amende > mt * 0.25
    };
  }

  var NBSP = "\u00a0", NNBSP = "\u202f";
  /* Les quatre points issus de la réforme de la facture électronique. */
  var NOUVELLES = ["m_siren_client", "m_livraison", "m_categorie", "m_debits"];
  /* Les mêmes points, dits au client. */
  var CLIENT = {
    m_identite: "les coordonnées et les numéros d’identification, les vôtres et ceux du client",
    m_numero: "la date et un numéro qui suit le précédent",
    m_detail: "le détail des prix, de la TVA et du total",
    m_penalites: "la date de paiement et les frais en cas de retard",
    m_siren_client: "le numéro SIREN du client",
    m_livraison: "l’adresse de livraison",
    m_categorie: "la nature de la vente (biens, services ou les deux)",
    m_debits: "l’option pour payer la TVA dès la facture"
  };

  function points(n) { return n + NBSP + "point" + (n > 1 ? "s" : ""); }
  function manque(r, id) { return r.manquantes.some(function (c) { return c.id === id; }); }

  function dateReforme() { return window.EA.dateTexte(window.EA.c("fe_emission_pme_micro").valeur); }

  function reponse(r) {
    if (r.aPrevoir && !r.exigibles.length) { return points(r.aPrevoir) + " à prévoir pour le " + dateReforme() + ", rien à corriger avant"; }
    if (!r.manquantes.length) { return "Les " + r.nbTotal + " points contrôlés sont présents sur votre modèle"; }
    return points(r.exigibles.length) + " à compléter sur " + r.nbTotal + NNBSP + ": jusqu’à " + window.EA.euros(r.risqueParFacture) + " d’amende par facture";
  }

  function origines(r) {
    var EA = window.EA, n = r.exigibles.length;
    var lignes = [
      { libelle: "Points à compléter", calcul: r.nbTotal + " points contrôlés − " + r.nbConformes + " présents = " + r.manquantes.length, hypothese: "D’après les cases cochées. Un point peut regrouper plusieurs mentions" + NNBSP + "; il compte ici pour une seule" },
      { libelle: "Nouvelles mentions de la réforme", calcul: NOUVELLES.length + " des " + r.nbTotal + " points contrôlés", cle: "facture_nouvelles_mentions_decret_2022" }
    ];
    if (r.aPrevoir) {
      lignes.push({ libelle: "Mentions pas encore exigées", calcul: r.aPrevoir + " à ajouter avant le " + dateReforme() + ", hors du calcul de l’amende", cle: "fe_emission_pme_micro" });
    }
    if (n) {
      lignes.push({
        libelle: "Amende maximale par facture",
        calcul: r.plafonne
          ? "Un quart de " + EA.euros(r.montantFacture) + " = " + EA.euros(r.risqueParFacture) + ", car " + n + " × " + EA.eurosEntiers(r.amendeParMention) + " dépasserait ce plafond"
          : n + " × " + EA.eurosEntiers(r.amendeParMention) + " = " + EA.euros(r.risqueParFacture) + ", sous le plafond d’un quart de la facture",
        cle: "facture_amende_mention_manquante"
      });
      lignes.push({
        libelle: "Exposition maximale sur un an",
        calcul: (r.plafonne ? "Un quart de " + EA.euros(r.montantFacture) : EA.euros(r.risqueParFacture)) + " × " + EA.nombre(r.nbFactures, 0) + (r.nbFactures > 1 ? " factures = " : " facture = ") + EA.euros(r.risqueAnnuel),
        hypothese: "Hypothèse haute" + NNBSP + ": toutes les factures de l’année ont le même défaut"
      });
    }
    return lignes;
  }

  /* Explication à remettre au client : phrases fixes, montants du contrôle. */
  function lectureClient(r) {
    var EA = window.EA, n = r.manquantes.length, e = r.exigibles.length, phrases = [], verifier = [];
    var nouvelles = r.manquantes.filter(function (c) { return NOUVELLES.indexOf(c.id) !== -1; }).length;
    if (!n) {
      phrases.push("Votre modèle de facture comporte les " + r.nbTotal + " points contrôlés, y compris les " + NOUVELLES.length + " nouveautés liées à la facture électronique.");
      phrases.push("Ce contrôle porte sur le modèle. Une facture envoyée avec un champ vide resterait incomplète.");
      verifier.push("Une facture réellement envoyée, pour confirmer que chaque champ est bien rempli.");
    } else {
      phrases.push("Votre modèle de facture comporte " + r.nbConformes + " des " + r.nbTotal + " points contrôlés. " + (n > 1 ? "Il manque" : "Il ne manque que") + NNBSP + ": " + r.manquantes.map(function (c) { return CLIENT[c.id]; }).join(NNBSP + "; ") + ".");
      if (r.aPrevoir) { phrases.push((e ? "Parmi ces points, " + (r.aPrevoir > 1 ? r.aPrevoir + " viennent" : "un vient") : (r.aPrevoir > 1 ? "Ces points viennent" : "Ce point vient")) + " de la réforme de la facture électronique. Pour une PME ou une micro-entreprise, " + (r.aPrevoir > 1 ? "ils deviennent obligatoires le " : "il devient obligatoire le ") + dateReforme() + ". " + (r.aPrevoir > 1 ? "Les" : "Le") + " prévoir dès maintenant évite des factures rejetées lors du passage au format électronique."); }
      if (e) { phrases.push("La loi prévoit une amende de " + EA.eurosEntiers(r.amendeParMention) + " par mention absente ou inexacte, sans dépasser le quart de la facture. Pour une facture de " + EA.euros(r.montantFacture) + ", cela ferait au plus " + EA.euros(r.risqueParFacture) + ".");
      if (r.nbFactures > 1) phrases.push("Si vos " + EA.nombre(r.nbFactures, 0) + " factures de l’année avaient toutes ce défaut, le maximum serait de " + EA.euros(r.risqueAnnuel) + ". C’est un plafond théorique, pas une prévision."); }
      if (nouvelles) {
        if (!r.aPrevoir) { phrases.push("Prévoir les nouvelles mentions dès maintenant évite des factures rejetées lors du passage au format électronique."); }
        verifier.push("La taille de votre entreprise\u202f: elle fixe la date à laquelle ces nouvelles mentions deviennent obligatoires.");
      }
      if (manque(r, "m_livraison")) { verifier.push("L’adresse de livraison" + NNBSP + ": elle n’est demandée que si elle diffère de l’adresse de facturation."); }
      if (manque(r, "m_debits")) { verifier.push("L’option de TVA" + NNBSP + ": la mention ne vous concerne que si vous avez choisi cette option."); }
      if (!verifier.length) { verifier.push("Les factures déjà envoyées avec ce modèle."); }
    }
    return {
      titre: n ? (e ? "Votre modèle de facture est à compléter." : "Votre modèle de facture est à mettre à jour avant le " + dateReforme() + ".") : "Votre modèle de facture contient tous les points contrôlés.",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Contrôle indicatif, établi d’après les cases cochées. Il ne remplace pas l’examen de vos factures."
    };
  }

  /* Les points du modèle, présents ou non. Les montants d’amende restent dans la réponse et dans la synthèse. */
  function figures(r) {
    return {
      type: "repartition", titre: "Ce que contient votre modèle", format: points,
      parts: [{ nom: "Présents", valeur: r.nbConformes }, { nom: "À compléter", valeur: r.exigibles.length }, { nom: "À prévoir", valeur: r.aPrevoir }],
      note: r.aPrevoir ? "Les points à prévoir deviennent obligatoires le " + dateReforme() + "." : null
    };
  }

  var api = { CONTROLES: CONTROLES, evaluerConformite: evaluerConformite, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_MENTIONS_FACTURE = api; }
  if (typeof document === "undefined") { return; }

  var form = document.getElementById("formulaire");
  var zone = document.getElementById("resultat");
  var contenu = document.getElementById("resultat-contenu");
  if (!form || !zone || !contenu) { return; }

  function eur(n) {
    return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + NBSP + "€";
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
    var taille = document.getElementById("taille_entreprise");
    var pme = !taille || taille.value !== "eti_ge", jour = new Date();
    var aujourdhui = jour.getFullYear() + "-" + String(jour.getMonth() + 1).padStart(2, "0") + "-" + String(jour.getDate()).padStart(2, "0");
    var r = evaluerConformite(etat, mt, nb, amende, !pme || aujourdhui >= window.EA.c("fe_emission_pme_micro").valeur);

    contenu.replaceChildren();
    var top = document.createElement("p");
    top.className = "grand";
    top.textContent = reponse(r);

    var table = document.createElement("table");
    var cap = document.createElement("caption");
    cap.textContent = "Audit des mentions obligatoires";
    var thead = document.createElement("thead");
    var trh = document.createElement("tr");
    ["Point", "Texte", "Statut"].forEach(function (h) {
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
      td3.setAttribute("style", "overflow-wrap:break-word");
      /* Ce qui manque ressort de la colonne : c’est ce que l’on cherche dans le tableau. */
      var mot = document.createElement(etat[c.id] ? "span" : "strong");
      mot.textContent = etat[c.id] ? "Présent" : (r.exigibles.indexOf(c) === -1 ? "À prévoir" : "À compléter");
      td3.appendChild(mot);
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    });
    table.append(cap, thead, tbody);
    contenu.append(top, table);

    var synthese = document.createElement("p");
    synthese.className = "carte";
    if (r.manquantes.length === 0) {
      synthese.textContent = "Modèle complet" + NNBSP + ": l’ensemble des mentions classiques et des 4 nouvelles mentions du décret 2022-1299 sont cochées.";
    } else if (!r.exigibles.length) {
      synthese.textContent = "Les nouvelles mentions deviennent obligatoires le " + dateReforme() + " pour une PME ou une micro-entreprise. Elles ne sont pas comptées dans l’amende avant cette date.";
    } else {
      synthese.textContent = points(r.exigibles.length) + " à compléter. Exposition théorique (CGI, art. 1737, II)" + NNBSP + ": " + eur(r.risqueParFacture) + " par facture, soit jusqu’à " + eur(r.risqueAnnuel) + " pour " + r.nbFactures + (r.nbFactures > 1 ? " factures par an." : " facture par an.");
    }
    contenu.appendChild(synthese);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(contenu, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }
    zone.hidden = false;
  });
})();
