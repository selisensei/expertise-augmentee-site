(function () {
  "use strict";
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
      secret: "Secret professionnel (ordonnance du 19 septembre 1945 et code de déontologie OEC) : aucune pièce comptable, fiscale ou sociale identifiable ne doit transiter par un outil grand public qui réutilise les saisies pour l’entraînement.",
      clause: "Insérer une clause dédiée dans la lettre de mission précisant le recours encadré à l’IA, la supervision systématique par un professionnel, le lieu d’hébergement et l’absence d’entraînement sur les données clients."
    },
    avocat: {
      libelle: "Cabinet d’avocats",
      secret: "Secret professionnel absolu (article 66-5 de la loi du 31 décembre 1971, règles du CNB et RIN) : interdisez toute saisie de dossiers, conclusions ou consultations dans un service sans engagement contractuel de zéro réutilisation et hébergement sécurisé, ou anonymisez intégralement avant saisie.",
      clause: "Ajouter une clause d’information dans la convention d’honoraires précisant la nature de l’assistance IA, le maintien du contrôle juridique humain et les garanties de confidentialité du fournisseur."
    },
    daf: {
      libelle: "Direction financière d’entreprise",
      secret: "Confidentialité financière et RGPD : protégez les données comptables, de paie, de trésorerie et les informations sensibles. Exigez un contrat de sous-traitance RGPD (article 28) validé avec la DSI et le délégué à la protection des données (DPO).",
      clause: "Formaliser une note de gouvernance interne et une annexe sécurité dans les contrats fournisseurs (hébergement UE, non-réutilisation des données, journalisation des accès)."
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
      titreNiveau = "Risque inacceptable : pratique interdite (article 5)";
      resume = "Cet usage entre dans les pratiques interdites par l’article 5 du règlement (UE) 2024/1689, en vigueur depuis le " + EA.dateTexte(dInterdit) + ". Il ne peut pas être déployé dans votre organisation.";
      alerte = "Arrêt ou refus immédiat recommandé : la reconnaissance des émotions sur le lieu de travail, la notation sociale et la catégorisation biométrique sensible sont prohibées dans l’Union européenne.";
      marquageArt50 = "Sans objet : le système est interdit et ne doit pas être mis en service.";
    } else if (p.usage === "scoring_rh") {
      niveau = "haut_risque";
      titreNiveau = "Système d’IA à haut risque (annexe III)";
      resume = "Le recrutement, la gestion ou l’évaluation des salariés et l’évaluation de la solvabilité de personnes physiques relèvent de la catégorie haut risque (annexe III). Les obligations spécifiques entrent en application de façon échelonnée à partir de 2027, mais la préparation et le RGPD s’imposent dès maintenant.";
      alerte = "Exigences renforcées : vérifiez la conformité du fournisseur, assignez un contrôle humain compétent, informez les personnes concernées (salariés, candidats ou clients), réalisez une analyse d’impact RGPD (AIPD) et conservez les journaux d’activité.";
      marquageArt50 = "Si une interaction directe avec une IA a lieu ou si un contenu est généré pour les personnes concernées, informez-les clairement conformément à l’article 50 (en vigueur depuis le " + EA.dateTexte(dArt50) + ").";
    } else if (p.usage === "contenu_public") {
      niveau = "transparence";
      titreNiveau = "Risque limité : obligation de transparence (article 50)";
      resume = "Les obligations de transparence de l’article 50 s’appliquent depuis le " + EA.dateTexte(dArt50) + " (avec fin du délai transitoire fournisseurs au 2" + NBSP + "décembre 2026).";
      alerte = "Signalez clairement toute interaction directe avec une IA (agent conversationnel) et tout contenu généré ou modifié par IA diffusé au public sans contrôle éditorial humain effectif.";
      marquageArt50 = "Obligatoire : affichez une mention claire (ou l’icône européenne dédiée) lorsque le contenu informe le public sans responsabilité éditoriale humaine, ou lorsqu’une image, un audio ou une vidéo synthétique est diffusé. Pour une note client relue et assumée par un professionnel, la mention reste une bonne pratique de transparence.";
    } else if (p.usage === "tri_pieces") {
      niveau = "minimal";
      titreNiveau = "Risque minimal AI Act (vigilance forte sur les données)";
      resume = "L’extraction, l’OCR et le pré-classement de pièces comptables, factures ou contrats sans décision autonome sur une personne physique relèvent du risque minimal au sens de l’AI Act. Les obligations transversales (maîtrise de l’IA, RGPD, déontologie) restent pleinement applicables.";
      alerte = sensible ? "Données clients détectées : le risque principal est ici le secret professionnel et le RGPD, pas la classification produit de l’AI Act." : "";
      marquageArt50 = "Pas de marquage public exigé pour un tri strictement interne ; documentez toutefois l’outil dans votre registre interne des usages IA.";
    } else {
      niveau = "minimal";
      titreNiveau = "Risque minimal AI Act (cadre interne obligatoire)";
      resume = "La synthèse, la recherche documentaire et l’aide à la rédaction interne avec relecture humaine systématique relèvent du risque minimal. L’obligation de maîtrise de l’IA (article 4) s’applique déjà depuis le " + EA.dateTexte(dFormation) + ".";
      alerte = sensible ? "Données clients détectées : sécurisez le contrat fournisseur (zéro réutilisation, RGPD article 28) ou anonymisez systématiquement les dossiers avant saisie." : "";
      marquageArt50 = "Pas de marquage public requis tant que la production reste interne ou fait l’objet d’une révision et d’une responsabilité éditoriale humaine complète.";
    }

    var obligations = [
      {
        titre: "Maîtrise de l’IA du personnel (article 4, AI Act)",
        detail: "En vigueur depuis le " + EA.dateTexte(dFormation) + ". Formez les collaborateurs qui utilisent l’outil (limites, erreurs factuelles, biais, vérification des références) et gardez une trace datée des sessions."
      },
      {
        titre: "Transparence et marquage IA (article 50, AI Act)",
        detail: marquageArt50
      },
      {
        titre: "Confidentialité et secret professionnel (" + metier.libelle + ")",
        detail: metier.secret + (sensible ? " Priorité haute : vous avez indiqué saisir des données clients ou personnelles sensibles." : " Vous indiquez travailler sans données identifiantes : inscrivez cette règle dans votre charte pour éviter toute dérive.")
      },
      {
        titre: "Encadrement contractuel et lettre de mission",
        detail: metier.clause
      },
      {
        titre: "Registre interne des usages IA",
        detail: "Tenez un registre simple recensant chaque outil utilisé (y compris les usages spontanés), son fournisseur, son niveau de risque AI Act, les données autorisées, le référent interne et la date de contrôle."
      }
    ];

    var checklist = [];
    if (niveau === "interdit") {
      checklist.push("Suspendre ou refuser tout déploiement de cet usage interdit par l’article 5 de l’AI Act.");
      checklist.push("Informer les équipes par écrit que cette pratique est prohibée et l’inscrire dans la charte IA interne.");
      checklist.push("Vérifier qu’aucun outil déjà souscrit n’active ce type de module par défaut.");
      checklist.push("Documenter la décision de refus dans votre registre interne de gouvernance IA.");
    } else {
      checklist.push("Inscrire l’outil dans le registre interne des usages IA avec son niveau de risque (" + niveau.replace("_", " ") + ") et le nom du référent.");
      if (sensible) {
        checklist.push("Vérifier et signer le contrat de sous-traitance RGPD (article 28), l’absence de réentraînement sur vos données et la durée de conservation.");
        checklist.push("Définir une règle d’anonymisation préalable pour les pièces et dossiers couverts par le secret professionnel.");
      } else {
        checklist.push("Interdire dans la charte interne toute saisie de noms de clients, numéros SIREN, NIR ou pièces non anonymisées dans cet outil.");
      }
      if (niveau === "haut_risque") {
        checklist.push("Réaliser une analyse d’impact (AIPD RGPD et impact droits fondamentaux), désigner un superviseur humain et informer les personnes évaluées.");
        checklist.push("Exiger du fournisseur sa documentation de conformité AI Act et activer la conservation des journaux (logs).");
      } else if (niveau === "transparence") {
        checklist.push("Mettre en place le marquage clair des contenus générés ou modifiés par IA (article 50) et vérifier la chaîne de validation éditoriale humaine.");
      } else {
        checklist.push("Imposer une relecture humaine systématique des chiffres, articles de loi, références fiscales et jurisprudences avant toute utilisation.");
      }
      checklist.push("Former l’équipe à la maîtrise de l’IA (article 4) et conserver les attestations ou supports de sensibilisation.");
      checklist.push(p.metier === "daf"
        ? "Faire valider la fiche outil par la direction financière, la DSI et le DPO."
        : "Mettre à jour votre modèle de lettre de mission ou de convention d’honoraires avec une clause de transparence IA.");
    }

    return {
      metier: metier.libelle,
      niveau: niveau,
      titreNiveau: titreNiveau,
      resume: resume,
      alerte: alerte,
      sensible: sensible,
      obligations: obligations,
      checklist: checklist
    };
  }

  function lireFormulaire() {
    return {
      metier: document.querySelector("input[name=metier]:checked").value,
      usage: document.querySelector("input[name=usage]:checked").value,
      donnees: document.querySelector("input[name=donnees]:checked").value
    };
  }

  function rendre(focusResultat) {
    var r = diagnostiquer(lireFormulaire());
    var zone = document.getElementById("resultat-contenu");
    var btnPrint = document.getElementById("imprimer-checklist");
    var etiquette = {
      interdit: "Interdit (art. 5)",
      haut_risque: "Haut risque",
      transparence: "Transparence (art. 50)",
      minimal: "Risque minimal"
    }[r.niveau];

    var noeuds = [
      EA.el("p", { "class": "compteur" }, etiquette),
      EA.el("p", { "class": "grand", style: "font-size:var(--step-2)" }, r.titreNiveau),
      EA.el("p", null, r.resume)
    ];
    if (r.alerte) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "status" }, r.alerte));
    }

    noeuds.push(EA.el("h3", null, "Obligations applicables (" + r.metier + ")"));
    noeuds.push(EA.el("table", null,
      EA.el("caption", null, "Matrice de conformité et de gouvernance"),
      EA.el("thead", null, EA.el("tr", null,
        EA.el("th", { scope: "col" }, "Volet"),
        EA.el("th", { scope: "col" }, "Ce qu’il faut appliquer")
      )),
      EA.el("tbody", null, r.obligations.map(function (o) {
        return EA.el("tr", null,
          EA.el("th", { scope: "row" }, o.titre),
          EA.el("td", null, o.detail)
        );
      }))
    ));

    noeuds.push(EA.el("h3", null, "Check-list imprimable de gouvernance IA"));
    noeuds.push(EA.el("ul", { "class": "checklist" }, r.checklist.map(function (item, i) {
      return EA.el("li", null, EA.el("label", null,
        EA.el("input", { type: "checkbox", name: "check-ai-" + (i + 1) }),
        " ",
        EA.el("span", null, item)
      ));
    })));
    noeuds.push(EA.el("p", { "class": "aide" }, "Diagnostic établi localement le " + EA.dateTexte(new Date()) + ". Cochez les points vérifiés puis imprimez votre fiche (aucune donnée n’est transmise)."));

    EA.remplacer(zone, noeuds);
    if (btnPrint) { btnPrint.hidden = false; }
    if (focusResultat) { document.getElementById("resultat").focus(); }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("change", function () { rendre(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); rendre(true); });
    var btnPrint = document.getElementById("imprimer-checklist");
    if (btnPrint) {
      btnPrint.addEventListener("click", function () { window.print(); });
    }
    rendre(false);
  });

  window.EA_DIAG_AI = { diagnostiquer: diagnostiquer };
})();
