(function () {
  "use strict";
  var EA = window.EA;
  var NNBSP = "\u202f";

  function dateConstante(cle, repli) {
    try {
      var d = window.EA_DONNEES;
      if (d && d.constantes && d.constantes[cle]) { return d.constantes[cle].valeur; }
    } catch (_e) {}
    return repli;
  }

  var CADRES = {
    ec: {
      titreClause: "Clause « Recours encadré à l’intelligence artificielle » (Lettre de mission — Expertise comptable)",
      execution: "de la présente lettre de mission",
      sujet: "le cabinet",
      secret: "le secret professionnel régi par l’ordonnance n° 45-2138 du 19 septembre 1945 et le code de déontologie des professionnels de l’expertise comptable",
      responsabilite: "L’expert-comptable demeure seul responsable des travaux, déclarations et conseils délivrés au client."
    },
    avocat: {
      titreClause: "Clause « Assistance par outils d’intelligence artificielle » (Convention d’honoraires — Avocat)",
      execution: "de la présente convention d’honoraires",
      sujet: "le cabinet",
      secret: "le secret professionnel absolu prévu par l’article 66-5 de la loi n° 71-1130 du 31 décembre 1971 et le Règlement intérieur national (RIN)",
      responsabilite: "L’avocat conserve l’entière maîtrise intellectuelle, la vérification des références jurisprudentielles et la responsabilité déontologique des actes et consultations."
    },
    daf: {
      titreClause: "Annexe contractuelle « Gouvernance IA et sécurité des données financières » (Direction financière)",
      execution: "du présent contrat de prestation",
      sujet: "l’entreprise",
      secret: "la confidentialité stricte des données comptables, fiscales, bancaires et de paie ainsi que le RGPD (règlement UE 2016/679)",
      responsabilite: "Toute sortie produite avec assistance IA fait l’objet d’une revue humaine documentée par la direction financière avant validation comptable ou réglementaire."
    }
  };

  /* identifiant de la case, mots de la clause, mots de l’explication au client */
  var USAGES = [
    ["usage-recherche", "recherche documentaire", "chercher"],
    ["usage-synthese", "structuration de synthèses", "résumer"],
    ["usage-controle", "contrôles de cohérence", "contrôler la cohérence"],
    ["usage-tri", "pré-classement de pièces", "classer des pièces"]
  ];

  /* p.usages : identifiants autorisés. Absent, les quatre usages le sont. */
  function generer(p) {
    var autorises = USAGES.filter(function (u) { return !p.usages || p.usages.indexOf(u[0]) !== -1; });
    if (!autorises.length) { return { erreur: "Cochez au moins un usage de l’IA autorisé, dans «\u202fPréciser ma situation\u202f»." }; }
    var tous = autorises.length === USAGES.length, liste = autorises.map(function (u) { return u[1]; }).join(", ");
    var cadre = CADRES[p.metier] || CADRES.ec;
    var dForm = EA ? EA.dateTexte(dateConstante("ai_act_formation_date", "2025-02-02")) : "2 février 2025";
    var dInterdit = EA ? EA.dateTexte(dateConstante("ai_act_interdictions_date", "2025-02-02")) : "2 février 2025";
    var dArt50 = EA ? EA.dateTexte(dateConstante("ai_act_art50_date", "2026-08-02")) : "2 août 2026";

    var blocDonnees = {
      anonymise: "Aucune donnée nominative, aucun numéro SIREN, NIR ou élément permettant d’identifier le client ou ses salariés n’est saisi dans un système d’IA sans anonymisation préalable complète.",
      dpa: "Lorsque des pièces ou données de dossier sont traitées, le recours est strictement limité à des outils professionnels couverts par un contrat de sous-traitance RGPD (article 28) garantissant contractuellement l’absence de réutilisation et de réentraînement des modèles sur les données confiées.",
      local: "Les traitements assistés par IA sont exécutés exclusivement sur une infrastructure locale ou un environnement cloud souverain dédié, sans transfert vers des services grand public."
    }[p.donnees] || "";

    var blocHeb = p.hebergement === "ue"
      ? "Les données traitées par les outils habilités sont hébergées exclusivement au sein de l’Union européenne."
      : "Les données sont hébergées au sein de l’Union européenne ou, à défaut, encadrées par les clauses contractuelles types (CCT) de la Commission européenne et une évaluation de transfert.";

    var blocTransp = p.transparence === "mention"
      ? "Toute synthèse ou note préparée avec assistance IA porte une mention explicite d’usage d’IA après relecture humaine. Cet engagement s’ajoute aux obligations de transparence de l’article 50 du règlement (UE) 2024/1689 (en vigueur depuis le " + dArt50 + "), qui ne visent que certains échanges et contenus."
      : "Tous les livrables remis au client font l’objet d’une révision humaine systématique et d’une responsabilité professionnelle complète ; sur simple demande, le client est informé des catégories d’outils d’assistance utilisés. Les obligations de transparence de l’article 50 du règlement (UE) 2024/1689 (en vigueur depuis le " + dArt50 + ") sont appliquées aux échanges et contenus qu’elles visent.";

    var clause = [
      cadre.titreClause,
      "",
      "1. Périmètre d’usage — Dans le cadre de l’exécution " + cadre.execution + ", " + cadre.sujet + " peut recourir à des outils d’assistance fondés sur l’intelligence artificielle (" + liste + "), à l’exclusion de toute décision automatisée sans contrôle humain.",
      "",
      "2. Secret professionnel et protection des données — L’utilisation de ces outils respecte " + cadre.secret + ". " + blocDonnees + " " + blocHeb,
      "",
      "3. Supervision humaine et transparence — " + cadre.responsabilite + " " + blocTransp,
      "",
      "4. Maîtrise de l’IA — Conformément à l’article 4 du règlement (UE) 2024/1689 (applicable depuis le " + dForm + ", modifié en juillet 2026 par le règlement (UE) 2026/1744), des mesures sont prises pour développer la maîtrise de l’IA. Les collaborateurs habilités sont formés aux limites, risques d’erreur factuelle et règles de vérification propres aux systèmes d’IA.",
      "",
      "Texte indicatif généré localement sur expertise-augmentee.fr — à relire et adapter avant signature."
    ].join("\n");

    var charte = [
      "TRAME DE CHARTE INTERNE D’USAGE DE L’IA",
      "",
      "1. Outils autorisés : seuls les outils validés par la direction et inscrits au registre interne des usages IA peuvent être utilisés. Tout compte personnel ou service grand public gratuit est interdit pour les dossiers." + (tous ? "" : " Seuls usages autorisés : " + liste + "."),
      "2. Pratiques exclues : " + (p.metier === "daf" ? "l’entreprise" : "le cabinet") + " s’interdit toute reconnaissance des émotions, notation sociale ou catégorisation biométrique sensible. L’article 5 du règlement européen (AI Act), en vigueur depuis le " + dInterdit + ", interdit ces pratiques, avec des exceptions limitées.",
      "3. Règle sur les données : " + blocDonnees + " " + blocHeb,
      "4. Contrôle humain obligatoire : aucune citation légale, référence jurisprudentielle, montant ou date généré par une IA ne peut être repris sans vérification directe dans la source officielle (Légifrance, BOFiP, Urssaf, pièce comptable).",
      "5. Formation et traçabilité (AI Act art. 4, en vigueur depuis le " + dForm + ") : chaque utilisateur suit la session annuelle de sensibilisation (limites, biais, confidentialité) et signale immédiatement tout incident de saisie au référent IA / DPO.",
      "",
      "Trame indicative générée localement sur expertise-augmentee.fr — à adapter à votre organisation."
    ].join("\n");

    return {
      titreClause: cadre.titreClause,
      clause: clause,
      charte: charte,
      metier: CADRES[p.metier] ? p.metier : "ec",
      donnees: p.donnees,
      hebergement: p.hebergement,
      transparence: p.transparence,
      usages: autorises.map(function (u) { return u[0]; }),
      tousUsages: tous,
      /* Une installation réservée et un stockage hors d’Europe se contredisent dans le même texte. */
      contradiction: p.donnees === "local" && p.hebergement !== "ue"
    };
  }

  function reponse() { return "Votre clause et votre charte sont prêtes à relire avant signature"; }

  function origines(r) {
    var lignes = [
      ["Maîtrise de l’IA (article 4), citée dans la clause", "ai_act_formation_date"],
      ["Transparence (article 50), citée dans la clause", "ai_act_art50_date"],
      ["Pratiques interdites (article 5), citées dans la charte", "ai_act_interdictions_date"]
    ].map(function (o) { return { libelle: o[0], calcul: "En vigueur depuis le " + EA.dateTexte(EA.c(o[1]).valeur), cle: o[1] }; });
    if (r && !r.tousUsages) { lignes.push({ libelle: "Usages autorisés", calcul: r.usages.length + " sur " + USAGES.length + " cochés", hypothese: "Choix de votre part, repris dans la clause et la charte" }); }
    return lignes;
  }

  /* À quoi sert la clause, dit à celui qui va la signer. Elle n’est pas réécrite : seul le texte signé compte. */
  function lectureClient(r) {
    var qui = { ec: "votre expert-comptable", avocat: "votre avocat", daf: "l’entreprise" }[r.metier];
    var document_ = { ec: "votre lettre de mission", avocat: "votre convention d’honoraires", daf: "votre contrat de prestation" }[r.metier];
    var verbes = USAGES.filter(function (u) { return r.usages.indexOf(u[0]) !== -1; }).map(function (u) { return u[2]; });
    var pour = r.tousUsages ? "chercher, résumer ou classer des pièces" : verbes.slice(0, -1).join(", ") + (verbes.length > 1 ? " ou " : "") + verbes[verbes.length - 1];
    var phrases = ["Cette clause complète " + document_ + ". Elle dit que " + qui + " peut s’aider de l’IA pour " + pour + ", mais jamais pour laisser l’outil décider seul."];
    var protegees = (r.metier === "daf" ? "Les données confiées" : "Vos informations") + " y sont protégées";
    phrases.push({
      anonymise: protegees + NNBSP + ": rien de ce qui permet d’identifier une personne ou une entreprise n’est saisi dans une IA sans avoir été rendu anonyme avant.",
      dpa: protegees + NNBSP + ": elles ne passent que par des outils professionnels, dont le contrat interdit de les réutiliser pour entraîner l’IA.",
      local: protegees + NNBSP + ": l’IA fonctionne sur une installation réservée, sans passer par un service grand public."
    }[r.donnees] || "La clause précise comment les données sont protégées.");
    phrases.push(r.transparence === "mention"
      ? "Une synthèse préparée avec l’IA le signale toujours, et une personne la relit avant de vous la remettre."
      : "Une personne relit tout ce qui vous est remis. Vous pouvez demander quels types d’outils ont été utilisés.");
    phrases.push(r.metier === "daf"
      ? "La direction financière contrôle les résultats obtenus avec l’IA avant de les valider."
      : (r.metier === "avocat" ? "Votre avocat" : "Votre expert-comptable") + " reste responsable du travail, avec ou sans IA.");
    var verifier = [
      "Les outils réellement utilisés, et s’ils respectent ce que dit la clause.",
      r.hebergement === "ue" ? "Le lieu de stockage des données" + NNBSP + ": la clause promet l’Union européenne uniquement." : "Le lieu de stockage des données" + NNBSP + ": la clause permet une sortie de l’Union européenne, sous contrat type."
    ];
    if (r.contradiction) { verifier.push("La cohérence du texte" + NNBSP + ": une installation réservée et un stockage hors d’Europe vont rarement ensemble."); }
    return {
      titre: "Cette clause fixe les règles d’usage de l’IA dans " + (r.metier === "daf" ? "le cadre de votre contrat." : "votre dossier."),
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Cette explication n’a pas de valeur contractuelle" + NNBSP + ": seul le texte signé compte."
    };
  }

  function lireParametres() {
    return {
      metier: document.getElementById("metier").value,
      donnees: document.getElementById("donnees").value,
      hebergement: document.getElementById("hebergement").value,
      transparence: document.getElementById("transparence").value,
      usages: USAGES.filter(function (u) { var c = document.getElementById(u[0]); return !c || c.checked; }).map(function (u) { return u[0]; })
    };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu");
    var res = document.getElementById("resultat");
    if (r.erreur) {
      EA.remplacer(zone, EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
      res.hidden = false;
      return;
    }
    zone.replaceChildren();

    function bloc(titre, id, texte, labelBtn) {
      var wrap = document.createElement("div");
      wrap.className = "kit-client";
      var h3 = document.createElement("h3");
      h3.textContent = titre;
      var ta = document.createElement("textarea");
      ta.id = id;
      ta.rows = 12;
      ta.setAttribute("aria-label", titre);
      ta.value = texte;
      /* Le texte se lit en entier, sans défiler dans une fenêtre : la hauteur suit la largeur du champ. */
      if ("ResizeObserver" in window) {
        var largeur = 0;
        new ResizeObserver(function () {
          if (!ta.clientWidth || ta.clientWidth === largeur) { return; }
          largeur = ta.clientWidth;
          ta.rows = 2;
          ta.rows = Math.ceil(ta.scrollHeight / parseFloat(window.getComputedStyle(ta).lineHeight)) || 12;
        }).observe(ta);
      }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-copier-cible", id);
      btn.textContent = labelBtn;
      wrap.append(h3, btn, ta);
      return wrap;
    }

    var grand = document.createElement("p");
    grand.className = "grand";
    grand.textContent = reponse();
    zone.append(
      grand,
      r.contradiction ? EA.el("p", { "class": "alerte" }, "Vos réponses 2 et 3 se contredisent" + NNBSP + ": la clause promet une installation réservée, puis permet un stockage hors de l’Union européenne. Corrigez l’une des deux avant de copier le texte.") : "",
      bloc("La clause", "clause-ia-texte", r.clause, "Copier la clause"),
      bloc("La charte interne", "charte-ia-texte", r.charte, "Copier la charte interne")
    );
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { origines: origines(r), client: lectureClient(r) });
    }
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(generer(lireParametres()));
    });
  });

  window.EA_EXEMPLES = [
    { label: "Comptable · fournisseur sous contrat", valeurs: { metier: "ec", donnees: "dpa" } },
    { label: "Avocat · IA signalée", valeurs: { metier: "avocat", donnees: "dpa", transparence: "mention" } },
    { label: "Entreprise · serveurs dédiés", valeurs: { metier: "daf", donnees: "local" } }
  ];
  window.EA_CLAUSE_IA = { generer: generer, reponse: reponse, origines: origines, lectureClient: lectureClient };
})();
