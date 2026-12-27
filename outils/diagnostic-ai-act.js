(function () {
  "use strict";
  if (!window.EA || !window.EA_DONNEES) { return; }
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";

  function dateConstante(cle, repli) {
    try {
      var d = window.EA_DONNEES;
      if (d && d.constantes && d.constantes[cle]) { return d.constantes[cle].valeur; }
    } catch (e) { /* repli */ }
    return repli;
  }

  var METIERS = {
    ec: {
      libelle: "Cabinet d’expertise comptable",
      secret: "Secret professionnel (ordonnance du 19 septembre 1945 et code de déontologie de l’Ordre, l’OEC)\u202f: aucune pièce comptable, fiscale ou sociale qui identifie un client ne doit entrer dans un outil grand public qui réutilise les saisies pour entraîner son IA.",
      clause: "Ajoutez une clause à la lettre de mission. Elle précise l’usage encadré de l’IA, le contrôle systématique par un professionnel et le lieu d’hébergement. Elle dit aussi que les données des clients n’entraînent pas l’IA."
    },
    avocat: {
      libelle: "Cabinet d’avocats",
      secret: "Secret professionnel absolu (article 66-5 de la loi du 31 décembre 1971, règles du CNB et RIN). Ne saisissez aucun dossier, conclusion ou consultation dans un service dont le contrat ne garantit pas la non-réutilisation des données et un hébergement sécurisé. Sinon, rendez les textes entièrement anonymes avant.",
      clause: "Ajoutez une clause d’information à la convention d’honoraires. Elle précise l’aide apportée par l’IA, le contrôle juridique humain et les garanties de confidentialité du fournisseur."
    },
    daf: {
      libelle: "Direction financière d’entreprise",
      secret: "Confidentialité financière et RGPD\u202f: protégez les données comptables, de paie, de trésorerie et les informations sensibles. Exigez un contrat de sous-traitance (article 28 du RGPD), validé avec la direction informatique et le délégué à la protection des données (DPO).",
      clause: "Écrivez une note interne sur l’usage de l’IA. Ajoutez une annexe de sécurité aux contrats des fournisseurs\u202f: hébergement dans l’Union européenne, non-réutilisation des données, historique des accès."
    }
  };

  /* Arbre de décision pur, exposé pour les tests.
     p = { metier: "ec"|"avocat"|"daf", usage: "synthese"|"contenu_public"|"tri_pieces"|"scoring_rh"|"biometrie_emotions", donnees: "oui"|"non" } */
  function diagnostiquer(p) {
    var metier = METIERS[p.metier] || METIERS.ec;
    var sensible = p.donnees === "oui";
    var dInterdit = dateConstante("ai_act_interdictions_date", "2025-02-02");
    var dFormation = dateConstante("ai_act_formation_date", "2025-02-02");
    var dArt50 = dateConstante("ai_act_art50_date", "2026-08-02");

    var niveau = "minimal";
    var titreNiveau = "";
    var resume = "";
    var alerte = "";
    var marquageArt50 = "";

    if (p.usage === "biometrie_emotions") {
      niveau = "interdit";
      titreNiveau = "Risque inacceptable\u202f: pratique en principe interdite (article 5)";
      resume = "L’article 5 du règlement (UE) 2024/1689 interdit cet usage depuis le " + EA.dateTexte(dInterdit) + ". Sauf exception prévue par ce texte, vous ne pouvez pas le mettre en place.";
      alerte = "Arrêtez ou refusez cet usage dès maintenant. La reconnaissance des émotions au travail est interdite, sauf pour des raisons médicales ou de sécurité. La notation sociale l’est quand elle entraîne un traitement défavorable injustifié, disproportionné ou sans rapport avec le contexte d’origine.";
      marquageArt50 = "Sans objet\u202f: sauf exception, le système ne doit pas être mis en service.";
    } else if (p.usage === "scoring_rh") {
      niveau = "haut_risque";
      titreNiveau = "Système d’IA à haut risque (annexe III)";
      resume = "Le recrutement, la gestion ou l’évaluation des salariés et l’évaluation de la solvabilité de personnes physiques relèvent de la catégorie haut risque (annexe III). Les obligations propres à ces usages s’appliquent à partir du " + EA.dateTexte(EA.c("ai_act_haut_risque_annexe3_date").valeur) + ". Préparez-les dès maintenant. Le RGPD, lui, s’applique déjà.";
      alerte = "Vérifiez la conformité du fournisseur et confiez le contrôle à une personne compétente. Informez les personnes concernées\u202f: salariés, candidats ou clients. Réalisez une analyse d’impact sur les données personnelles (AIPD) et conservez les journaux d’activité.";
      marquageArt50 = "Si les personnes concernées échangent directement avec une IA, elles doivent le savoir, sauf si c’est évident (article 50, en vigueur depuis le " + EA.dateTexte(dArt50) + ").";
    } else if (p.usage === "contenu_public") {
      niveau = "transparence";
      titreNiveau = "Risque limité\u202f: obligation de transparence (article 50)";
      resume = "Les obligations de transparence de l’article 50 s’appliquent depuis le " + EA.dateTexte(dArt50) + ". Les fournisseurs d’outils déjà sur le marché avant cette date avaient jusqu’au 2\u00a0décembre 2026 pour le marquage.";
      alerte = "Une personne qui échange avec une IA doit le savoir, sauf si c’est évident. Signalez les hypertrucages. Signalez aussi les textes produits par IA qui informent le public sur un sujet d’intérêt général, sauf s’ils ont été relus par une personne et si quelqu’un assume la responsabilité éditoriale.";
      marquageArt50 = "Mention obligatoire pour les hypertrucages\u202f: images, sons ou vidéos qui imitent le réel. Obligatoire aussi pour un texte produit par IA et publié pour informer le public sur un sujet d’intérêt général, sauf s’il a été relu par une personne et si quelqu’un assume la responsabilité éditoriale. Le marquage technique des contenus revient au fournisseur. Pour une note client relue et assumée par un professionnel, la mention reste une bonne pratique de transparence.";
    } else if (p.usage === "tri_pieces") {
      niveau = "minimal";
      titreNiveau = "Risque minimal AI Act (vigilance forte sur les données)";
      resume = "Lire, extraire et classer des pièces comptables, des factures ou des contrats relève du risque minimal, si l’outil ne décide pas seul du sort d’une personne physique. La maîtrise de l’IA, le RGPD et la déontologie s’appliquent quand même.";
      alerte = sensible ? "Des données de clients ou de salariés entrent dans l’outil\u202f: le vrai risque est ici le secret professionnel et le RGPD, pas le classement de l’AI Act." : "";
      marquageArt50 = "Rien à signaler au public pour un tri strictement interne. Inscrivez quand même l’outil dans votre registre interne des usages IA.";
    } else {
      niveau = "minimal";
      titreNiveau = "Risque minimal AI Act (maîtrise de l’IA à organiser)";
      resume = "Résumer, chercher et rédiger en interne, avec une relecture humaine systématique, relève du risque minimal. L’obligation de maîtrise de l’IA (article 4) s’applique déjà depuis le " + EA.dateTexte(dFormation) + ".";
      alerte = sensible ? "Des données de clients ou de salariés entrent dans l’outil\u202f: signez un contrat qui interdit de les réutiliser (article 28 du RGPD), ou rendez toujours les dossiers anonymes avant la saisie." : "";
      marquageArt50 = "Rien à signaler au public tant que le texte reste interne, ou s’il est relu par une personne et que quelqu’un en assume la responsabilité éditoriale.";
    }

    var obligations = [
      {
        titre: "Maîtrise de l’IA du personnel (article 4, AI Act)",
        detail: "En vigueur depuis le " + EA.dateTexte(dFormation) + ". Prenez des mesures pour développer la maîtrise de l’IA de vos équipes. Formez d’abord ceux qui utilisent l’outil à ses limites, à ses erreurs, à ses biais et à la vérification des références. Gardez une trace datée des sessions."
      },
      {
        titre: "Transparence et marquage IA (article 50, AI Act)",
        detail: marquageArt50
      },
      {
        titre: "Confidentialité et secret professionnel (" + metier.libelle + ")",
        detail: metier.secret + (sensible ? " C’est votre priorité\u202f: vous saisissez des données de clients ou des données personnelles." : " Vous travaillez sans données qui identifient une personne\u202f: inscrivez cette règle dans votre charte.")
      },
      {
        titre: "Contrats et lettre de mission (conseillé)",
        detail: metier.clause
      },
      {
        titre: "Registre interne des usages IA",
        detail: "Tenez une liste simple de chaque outil utilisé, y compris ceux adoptés sans demander. Notez le fournisseur, le niveau de risque, les données autorisées, le référent interne et la date de contrôle."
      }
    ];

    /* Un usage interdit ne se met pas en conformité : il ne reste que l’arrêt, l’information et la trace. */
    if (niveau === "interdit") {
      obligations = [
        { titre: "Pratique en principe interdite (article 5, AI Act)", detail: "En vigueur depuis le " + EA.dateTexte(dInterdit) + ". Sauf exception prévue par le règlement, l’outil ne doit être ni installé, ni utilisé." },
        { titre: "Outils déjà en place", detail: "Vérifiez qu’aucun logiciel déjà souscrit ne propose cette fonction, et désactivez-la s’il y en a une." },
        { titre: "Trace de la décision", detail: "Notez le refus dans votre registre interne des usages IA, et prévenez l’équipe par écrit." }
      ];
    }

    var checklist = [];
    if (niveau === "interdit") {
      checklist.push("Arrêter ou refuser cet usage, interdit par l’article 5 de l’AI Act.");
      checklist.push("Informer les équipes par écrit que cette pratique est en principe interdite et l’inscrire dans la charte IA interne.");
      checklist.push("Vérifier si l’usage est médical ou de sécurité, seule exception prévue pour les émotions au travail.");
      checklist.push("Vérifier qu’aucun outil déjà souscrit n’active cette fonction par défaut.");
      checklist.push("Noter la décision de refus dans votre registre interne des usages IA.");
    } else {
      checklist.push("Inscrire l’outil dans le registre interne des usages IA avec son niveau de risque (" + niveau.replace("_", " ") + ") et le nom du référent.");
      if (sensible) {
        checklist.push("Vérifier et signer le contrat avec le fournisseur (article 28 du RGPD)\u202f: pas d’entraînement de l’IA sur vos données, durée de conservation fixée.");
        checklist.push("Fixer une règle pour rendre anonymes les pièces et dossiers couverts par le secret professionnel.");
      } else {
        checklist.push("Interdire dans la charte interne de saisir des noms de clients, des numéros SIREN ou de sécurité sociale (NIR), ou des pièces non anonymes.");
      }
      if (niveau === "haut_risque") {
        checklist.push("Réaliser l’analyse d’impact sur les données personnelles (AIPD) et sur les droits fondamentaux, désigner la personne qui contrôle et informer les personnes évaluées.");
        checklist.push("Demander au fournisseur ses documents de conformité à l’AI Act et activer la conservation des journaux d’activité.");
      } else if (niveau === "transparence") {
        checklist.push("Signaler les hypertrucages et les textes d’intérêt général, sauf s’ils sont relus et si quelqu’un assume leur publication (article 50). Noter qui relit et qui assume la publication.");
      } else {
        checklist.push("Faire toujours relire par une personne les chiffres, articles de loi, références fiscales et jurisprudences avant de les utiliser.");
      }
      checklist.push("Prendre des mesures pour développer la maîtrise de l’IA dans l’équipe (article 4), par exemple une formation, et en garder une trace.");
      checklist.push(p.metier === "daf"
        ? "Faire valider l’outil par la direction financière, la direction informatique et le délégué à la protection des données (DPO)."
        : "Ajouter une clause sur l’IA à votre modèle de lettre de mission ou de convention d’honoraires.");
    }

    return {
      metier: metier.libelle,
      niveau: niveau,
      titreNiveau: titreNiveau,
      resume: resume,
      alerte: alerte,
      sensible: sensible,
      obligations: obligations,
      checklist: checklist,
      codeMetier: METIERS[p.metier] ? p.metier : "ec",
      usage: p.usage,
      dates: { interdictions: dInterdit, formation: dFormation, art50: dArt50 }
    };
  }

  /* La réponse en une phrase : le niveau, l’obligation et sa date. */
  function reponse(r) {
    if (r.niveau === "interdit") { return "Usage en principe interdit par l’AI Act depuis le " + EA.dateTexte(r.dates.interdictions); }
    if (r.niveau === "haut_risque") { return "Haut risque" + NNBSP + ": règles renforcées à partir du " + EA.dateTexte(EA.c("ai_act_haut_risque_annexe3_date").valeur); }
    if (r.niveau === "transparence") { return "Transparence sur l’IA exigée depuis le " + EA.dateTexte(r.dates.art50); }
    return "Risque minimal" + NNBSP + ": des mesures à prendre depuis le " + EA.dateTexte(r.dates.formation);
  }

  function origines(r) {
    var article = { interdit: "l’article 5", haut_risque: "l’annexe III", transparence: "l’article 50" }[r.niveau];
    var lignes = [{
      libelle: "Niveau de risque",
      calcul: article ? "Usage coché, comparé à " + article + " du règlement (UE) 2024/1689, modifié par le règlement (UE) 2026/1744" : "Usage coché, hors des cas de l’article 5, de l’article 50 et de l’annexe III",
      hypothese: "Classement d’après vos trois réponses, à confirmer sur l’outil réel"
    }];
    lignes.push({ libelle: "Pratiques interdites (article 5)", calcul: "En vigueur depuis le " + EA.dateTexte(r.dates.interdictions), cle: "ai_act_interdictions_date" });
    if (r.niveau !== "interdit") {
      lignes.push({ libelle: "Maîtrise de l’IA par l’équipe (article 4)", calcul: "En vigueur depuis le " + EA.dateTexte(r.dates.formation), cle: "ai_act_formation_date" });
      lignes.push({ libelle: "Transparence (article 50)", calcul: "En vigueur depuis le " + EA.dateTexte(r.dates.art50), cle: "ai_act_art50_date" });
    }
    if (r.niveau === "haut_risque") { lignes.push({ libelle: "Obligations du haut risque (annexe III)", calcul: "À partir du " + EA.dateTexte(EA.c("ai_act_haut_risque_annexe3_date").valeur), cle: "ai_act_haut_risque_annexe3_date" }); }
    return lignes;
  }

  /* Explication à remettre au client (ou, en entreprise, aux équipes concernées) : phrases fixes, dates du diagnostic. */
  function lectureClient(r) {
    var qui = { ec: "Votre cabinet comptable", avocat: "Votre cabinet d’avocats", daf: "Votre direction financière" }[r.codeMetier];
    var formation = EA.dateTexte(r.dates.formation), art50 = EA.dateTexte(r.dates.art50);
    var titre, phrases, verifier = [];
    if (r.niveau === "interdit") {
      titre = "Cet usage de l’IA est en principe interdit.";
      phrases = [
        "L’Union européenne interdit depuis le " + EA.dateTexte(r.dates.interdictions) + " de reconnaître les émotions au travail, sauf pour des raisons médicales ou de sécurité. Elle interdit aussi certaines notations des personnes selon leur comportement social, et certains classements d’après des données biométriques sensibles.",
        qui + " ne peut donc pas mettre en place cet outil, sauf si une exception s’applique.",
        "Si l’outil ne fait rien de tout cela, refaites le diagnostic."
      ];
      verifier = ["Un usage médical ou de sécurité, seule exception prévue pour les émotions au travail.", "Les outils déjà installés" + NNBSP + ": certains peuvent proposer ce type de fonction."];
    } else {
      if (r.niveau === "haut_risque") {
        titre = "Cet usage de l’IA touche des personnes" + NNBSP + ": il est très encadré.";
        phrases = [
          "L’outil sert à évaluer des candidats, des salariés ou la capacité de personnes à rembourser. La règle européenne classe cet usage à haut risque.",
          "Des obligations renforcées s’appliquent à partir du " + EA.dateTexte(EA.c("ai_act_haut_risque_annexe3_date").valeur) + ". Dès maintenant, les personnes évaluées doivent être informées et un humain compétent doit contrôler le résultat."
        ];
        verifier.push("La façon dont les personnes évaluées sont informées.", "Le nom de la personne qui contrôle les résultats de l’outil.");
      } else if (r.niveau === "transparence") {
        titre = "Vous devez savoir quand une IA vous répond, et certains contenus doivent être signalés.";
        phrases = [
          "Depuis le " + art50 + ", une personne qui échange avec une IA doit en être informée, sauf si c’est évident. Les images, sons et vidéos qui imitent le réel (hypertrucages) doivent aussi être signalés.",
          "Pour un texte relu et assumé par un professionnel, la mention reste une bonne pratique."
        ];
        verifier.push("L’endroit où la mention apparaît, sur le site ou sur le document.");
      } else {
        titre = "L’IA aide à préparer le travail. Une personne vérifie et décide.";
        phrases = [
          qui + (r.usage === "tri_pieces" ? " peut utiliser l’IA pour trier des pièces ou en extraire des informations." : " peut utiliser l’IA pour chercher, résumer ou aider à rédiger.") + " La règle européenne classe cet usage au niveau de risque le plus bas.",
          "Depuis le " + formation + ", " + (r.codeMetier === "daf" ? "votre entreprise" : "votre cabinet") + " doit prendre des mesures pour développer la maîtrise de l’IA de ses équipes. Il est conseillé d’expliquer les limites de l’outil et de vérifier les résultats.",
          "La réponse changerait si l’outil servait à noter des personnes ou à publier des contenus sans relecture."
        ];
      }
      phrases.push(r.sensible
        ? (r.codeMetier === "daf" ? "Vos données restent confidentielles. Elles" : "Vos documents restent couverts par le secret professionnel. Ils") + " ne doivent pas entrer dans un outil grand public qui réutilise ce qu’on y saisit."
        : "Aucune information permettant de vous identifier ne doit être saisie dans l’outil.");
      if (r.sensible) { verifier.push("Le contrat avec le fournisseur de l’outil" + NNBSP + ": lieu de stockage et interdiction de réutiliser les données."); }
      verifier.push(r.codeMetier === "daf" ? "Les données que chacun peut saisir ou non dans l’outil." : "Ce que prévoit " + (r.codeMetier === "avocat" ? "la convention d’honoraires" : "la lettre de mission") + " sur l’usage de l’IA.");
    }
    return {
      titre: titre,
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Explication indicative, d’après l’usage décrit. Elle ne remplace pas l’étude de l’outil réel."
    };
  }

  function isoJour(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* Le calendrier du règlement ; en bleu, la date qui concerne l’usage coché. */
  function figures(r, aujourdhui) {
    var visee = { interdit: "interdictions", minimal: "formation", transparence: "art50", haut_risque: "annexe3" }[r.niveau], dates = {};
    [["formation", r.dates.formation, "Mesures pour la maîtrise de l’IA"], ["interdictions", r.dates.interdictions, "Pratiques interdites"],
      ["art50", r.dates.art50, "Transparence sur l’IA"], ["annexe3", EA.c("ai_act_haut_risque_annexe3_date").valeur, "Règles du haut risque"]].forEach(function (d) {
      var j = dates[d[1]] = dates[d[1]] || { date: d[1], noms: [], cle: false };
      j.noms.push(d[2] + (d[0] === visee ? " (votre usage)" : ""));
      j.cle = j.cle || d[0] === visee;
    });
    var jalons = Object.keys(dates).map(function (iso) { return { date: iso, nom: dates[iso].noms.join(". "), cle: dates[iso].cle }; });
    jalons.push({ date: isoJour(aujourdhui), nom: "Aujourd’hui" });
    return { type: "frise", titre: "Votre usage dans le calendrier de l’AI Act", jalons: jalons };
  }

  function lireFormulaire() {
    return {
      metier: document.querySelector("input[name=metier]:checked").value,
      usage: document.querySelector("input[name=usage]:checked").value,
      donnees: document.querySelector("input[name=donnees]:checked").value
    };
  }

  /* Points déjà cochés, reconnus à leur texte : changer une réponse ne les efface pas. */
  var faites = {};

  function rendre(focusResultat) {
    var r = diagnostiquer(lireFormulaire());
    var zone = document.getElementById("resultat-contenu");
    var colonne = function (nom) { return EA.el("span", { "class": "colonne", "aria-hidden": "true" }, nom); };
    var noeuds = [
      EA.el("p", { "class": "grand" }, reponse(r)),
      EA.el("p", null, r.resume)
    ];
    if (r.alerte) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "status" }, r.alerte));
    }

    noeuds.push(EA.el("h3", null, "Votre liste à cocher"));
    noeuds.push(EA.el("ul", { "class": "checklist" }, r.checklist.map(function (item, i) {
      return EA.el("li", null, EA.el("label", null,
        EA.el("input", { type: "checkbox", name: "check-ai-" + (i + 1), value: item, checked: Boolean(faites[item]) }),
        " ",
        EA.el("span", null, item)
      ));
    })));
    noeuds.push(EA.el("p", { "class": "aide" }, "Réponse établie le " + EA.dateTexte(new Date()) + ". Cochez les points vérifiés, puis imprimez. Aucune donnée n’est transmise."));

    /* Sur téléphone, chaque obligation devient une fiche : le nom de la colonne précède la valeur. */
    noeuds.push(EA.el("details", { "class": "origines detail-calcul" }, EA.el("summary", null, "Le détail de chaque obligation"), EA.el("table", { "class": "lecture-table" },
      EA.el("caption", null, "Obligations et précautions (" + r.metier + ")"),
      EA.el("thead", null, EA.el("tr", null,
        EA.el("th", { scope: "col" }, "Sujet"),
        EA.el("th", { scope: "col" }, "Ce qu’il faut appliquer")
      )),
      EA.el("tbody", null, r.obligations.map(function (o) {
        return EA.el("tr", null,
          EA.el("th", { scope: "row", style: "overflow-wrap:break-word" }, colonne("Sujet"), o.titre),
          EA.el("td", { style: "overflow-wrap:break-word" }, colonne("Ce qu’il faut appliquer"), o.detail)
        );
      }))
    )));

    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r, new Date()), origines: origines(r), client: lectureClient(r) });
    }
    if (focusResultat) { document.getElementById("resultat").focus(); }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("change", function () { rendre(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); rendre(true); });
    document.getElementById("resultat-contenu").addEventListener("change", function (e) { if (e.target.type === "checkbox") { faites[e.target.value] = e.target.checked; } });
    rendre(false);
  });

  window.EA_EXEMPLES = [
    { label: "Comptable · tri de factures", valeurs: { metier: "ec", usage: "tri_pieces", donnees: "oui" } },
    { label: "Avocat · assistant en ligne", valeurs: { metier: "avocat", usage: "contenu_public", donnees: "non" } },
    { label: "Finance · tri de candidatures", valeurs: { metier: "daf", usage: "scoring_rh", donnees: "oui" } }
  ];
  window.EA_DIAG_AI = { diagnostiquer: diagnostiquer, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
})();
