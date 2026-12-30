/* Recherche instantanée côté client sur window.EA_RECHERCHE. Zéro requête réseau, zéro cookie, rendu DOM sûr. */
(function () {
  "use strict";

  /* Le nom de chaque sorte de page, le même que dans le menu. */
  var LABELS = {
    sujet: "Sujet",
    publication: "Analyse",
    constante: "Chiffre officiel",
    outil: "Simulateur",
    exemple: "Exemple déjà calculé",
    fiche: "Fiche pratique",
    dossier: "Synthèse",
    comparatif: "Comparatif",
    modele: "Modèle",
    repere: "Repère",
    video: "Vidéo",
    glossaire: "Glossaire",
    service: "Le site"
  };
  /* Ce que chaque filtre rassemble. */
  var GROUPES = {
    fiche: ["fiche", "dossier", "comparatif", "modele", "video", "exemple"],
    repere: ["repere", "constante", "sujet"]
  };
  /* Les mots qui désignent une sorte de page : « analyses », « dernier décryptage social ». */
  var SORTES = {
    publication: "analyse decryptage article actualite publication", outil: "simulateur calculateur calcul outil", exemple: "exemple calcule",
    fiche: "fiche pratique", dossier: "synthese dossier", comparatif: "comparatif comparer", modele: "modele email mail lettre",
    video: "video film", glossaire: "glossaire definition"
  };
  /* Le lecteur nomme la sorte de page qu'il veut : « outils paie », « e-mail facture électronique », « dernier décryptage social ».
     Ce mot choisit la sorte ; les autres mots cherchent le sujet. */
  var DEMANDES = [
    [/^(outils?|simulateurs?|simulations?|calculateurs?|calculs?|calculer)$/, ["outil", "sujet"]],
    [/^(emails?|e|mails?|courriels?|modeles?)$/, ["modele"]],
    [/^(decryptages?|analyses|actualites?)$/, ["publication"]]
  ];
  var MOIS = "janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(" ");
  /* À correspondance égale, la page qui répond passe avant celle qui définit. */
  var POIDS = { sujet: 14, outil: 5, fiche: 4, comparatif: 3, modele: 3, dossier: 2, repere: 2 };
  var VIDES = " le la les un une des de du d l et ou en au aux a pour sur par dans mon ma mes son sa ses je j qui que qu quel quelle quels quelles est sont ce cette se s comment combien quand avec ai vous votre vos il elle on nos notre faut faire dois doit peut dernier derniere derniers dernieres prochain prochaine prochains prochaines recent recents recente recentes ";

  /* Trop courants pour désigner une page à eux seuls : « taux AT/MP » ne mène pas aux intérêts au taux légal. */
  var COURANTS = /^(tau|date|limit|delai|montant|regl)$/;   /* des racines : « taux » devient « tau » */

  function normaliser(texte) {
    return String(texte || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[’'`]/g, " ")
      .replace(/[^a-z0-9€%]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* Deux façons d'écrire la même demande, ramenées au mot qu'emploient les pages. */
  function lireRequete(texte) { return normaliser(texte).replace(/\bdeep ?fakes?\b/g, "hypertrucage").replace(/\bfacturx\b/g, "factur x"); }

  function urlSure(url) {
    var u = String(url || "").trim();
    if (!u) { return false; }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u)) { return false; }
    return true;
  }

  /* Un mot sans la marque du pluriel, puis sans l'e final : « taxes » et « taxe », « congés » et « congé » se valent ; « paie » et
     « paiement » non. Le singulier et le pluriel passent par la même règle, sinon l'un des deux ne trouve plus rien. */
  function racine(mot) {
    var singulier = mot.length < 4 ? mot : mot.replace(/[sx]$/, "");
    return singulier.length < 5 ? singulier : singulier.replace(/e$/, "");
  }
  function decouper(texte) { return normaliser(texte).split(" ").filter(Boolean).map(racine); }

  /* Les douze mois du calendrier gardent leurs places dans l'index, mais dans l'ordre du temps, à partir du mois en cours. */
  function ordonnerMois(items, jour) {
    var mois = items.filter(function (i) { return /calendrier-\d{4}-\d\d\.html$/.test(i.url); });
    var places = mois.map(function (i) { return i.idx; }), ici = jour.getFullYear() * 12 + jour.getMonth();
    function quand(i) {
      var m = /calendrier-(\d{4})-(\d\d)/.exec(i.url), n = Number(m[1]) * 12 + Number(m[2]) - 1;
      return n < ici ? n + 1200 : n;
    }
    mois.sort(function (a, b) { return quand(a) - quand(b); }).forEach(function (i, n) { i.idx = places[n]; });
    return items;
  }

  function preparer(entrees, jour) {
    if (!Array.isArray(entrees)) { return []; }
    return ordonnerMois(entrees.map(function (item, idx) {
      return {
        idx: idx,
        type: String(item.type || ""),
        titre: String(item.titre || ""),
        url: String(item.url || ""),
        resume: String(item.resume || ""),
        rubrique: String(item.rubrique || ""),
        date: String(item.date || ""),
        mots: String(item.mots || ""),
        origine: String(item.origine || ""),
        editeur: String(item.editeur || ""),
        extrait: String(item.extrait || ""),
        nTitre: " " + normaliser(item.titre) + " ",
        nResume: " " + normaliser(item.resume) + " ",
        champs: [[decouper(item.titre), 18, 10], [decouper(item.resume), 5, 3], [decouper(item.rubrique), 4, 2],
          [decouper(item.mots), 4, 2], [decouper(item.cite), 1, 0], [decouper(SORTES[item.type]), 6, 0]]
      };
    }), jour || new Date());
  }

  /* Mot entier, ou début de mot quand il est assez long ou qu'aucune page n'emploie le mot entier. */
  function noter(item, jeton, entier) {
    return item.champs.reduce(function (somme, c, n) {
      if (n === 4 && somme) { return somme; }   /* le texte de la page ne compte que si rien d'autre n'a répondu */
      if (c[0].indexOf(jeton) !== -1) { return somme + c[1]; }
      return somme + (!entier && c[2] && c[0].some(function (m) { return m.indexOf(jeton) === 0; }) ? c[2] : 0);
    }, 0);
  }

  function marquerScore(item, phrases, jetons, entiers, rares, partiel) {
    if (!jetons.length) { return 1; }
    var score = 0, trouves = 0, net = false;
    function porte(texte) { return phrases.some(function (p) { return p.length >= 2 && texte.indexOf(" " + p + " ") !== -1; }); }
    if (porte(item.nTitre)) { score += 40; } else if (porte(item.nResume)) { score += 12; }
    for (var i = 0; i < jetons.length; i += 1) {
      var s = noter(item, jetons[i], entiers[i] || (partiel && jetons[i].length < 3));
      if (s === 0 && !partiel) { return 0; }
      if (s) { trouves += 1; net = net || rares[i] || (!COURANTS.test(jetons[i]) && item.champs[0][0].indexOf(jetons[i]) !== -1); }
      score += s;
    }
    /* Page proche : plus de la moitié des mots, ou un mot qui la désigne vraiment (dans son titre, ou presque introuvable ailleurs). */
    if (!trouves || (partiel && trouves * 2 <= jetons.length && !net)) { return 0; }
    if (partiel) { score += trouves * 100; }
    return item.type === "glossaire" ? score * 0.4 : score + (POIDS[item.type] || 0);
  }

  // Les questions du métier et les pages choisies pour y répondre, dans l'ordre. La première règle qui convient s'applique.
  // L'ordre des mots est libre. Les exclusions évitent de confondre recrutement, effectifs et fin de contrat.
  function ensemble(a, b, sauf) {
    return {test: function (q) { return a.test(q) && b.test(q) && !(sauf && sauf.test(q)); }};
  }
  var emploi = /\b(salariee?s?|employee?s?|postes?|recrut\w*|embauch\w*)\b/;
  var budget = /\b(cout\w*|prix|combien|budget|charges?|bruts?|nets?|revient|reviendr\w*)\b/;
  var sortie = /\b(licenci\w*|ruptures?|depart|preavis|indemnites?|chomage)\b/;
  var facture = /\bfactures?\b/;
  var tva = /\btva\b/;
  var client = /\b(cliente?s?|factures?|creances?|debiteurs?)\b/;
  var impaye = {test: function (q) {
    return (client.test(q) || !/\b(tva|impots?|salaires?|employeur)\b/.test(q)) &&
      /\b(impayee?s?|recouvrer|relancer?|recouvrement|ne (me )?(pai[et]|paye|regle)|non payee?|pas payee?|non reglee?|tarde\w* a (me )?(payer|regler))\b/.test(q);
  }};
  var temps = /\b(conges?|jours? (ouvr\w*|travaill\w*)|heures? sup\w*)\b/;
  var taille = /\b(pme|tpe|eti|taille de (l |mon )?entreprise)\b/;
  var franchise = ensemble(tva, /\b(ne (paie|paye|facture) pas|quand (dois je )?facturer|exonere\w*|sans tva|non assujetti\w*)\b/, client);

  /* Les simulateurs de paie, de jours et de pénalités entre professionnels
     ne répondent pas à ces demandes. Liens fixes dans recherche.html. */
  function sourceDirecte(texte) {
    var q = normaliser(texte);
    if (!tva.test(q) && /\b(chambres? d hotes?|locations? meublees?|meubles? (de )?(tourisme|classes?|non classes?))\b/.test(q) &&
        (/\b(micro|plafonds?|seuils?|abattements?)\b/.test(q) || /^(chambres? d hotes?|locations? meublees?|meubles? de tourisme)$/.test(q))) return "hebergement";
    if (client.test(q)) return "";
    if (/\b(salaires?|employeurs?|ma paie|ma paye|paie en retard|paye en retard)\b/.test(q) &&
        /\b(retards?|impayee?s?|non (paiement|verse\w*|paye\w*)|ne (me )?(paie|paye|verse) (pas|plus)|pas (recu|verse\w*|paye\w*))\b/.test(q) &&
        !tva.test(q) && !/\b(impots?|cotisations?|charges|urssaf|dsn|fournisseurs?)\b/.test(q)) return "salaire";
    if (tva.test(q) && /\b(retards?|trop tard|impayee?|ne peux (plus|pas) (la )?(payer|regler))\b/.test(q)) return "tva";
    if (/\bconges?\b/.test(q) && /\b(droits?|acquis|acquer\w*|combien de jours (de |des )?conges?)\b/.test(q) &&
        !/\b(maladie|paternite|maternite|parental|accident|arret|heures? sup\w*|jours? ouvr\w*)\b/.test(q)) return "conges";
    return "";
  }
  var parcours = [
    [/^(outils?|simulateurs?|calculateurs?)$/,["outils/index.html"]],
    [/^(analyses?|decryptages?|articles?|actualites?)$/,["publications/index.html","reperes/radar.html"]],
    [/^(modeles?|e?mails?|e mails?)$/,["kits/index.html"]],
    [/^factur\w* electroniques?( 20\d\d)?$/,["reperes/facture-electronique.html","outils/facture-electronique.html","outils/diagnostic-facture-electronique.html","reperes/dossier-factures.html","reperes/trajet-facture-electronique.html"]],
    [/\b(dates?|limites?|echeances?|quand)\b.*\b(das ?2|cfe|cvae|is|ca ?12|taxes? sur les salaires|honoraires)\b|\b(das ?2|cfe|cvae|is|ca ?12|taxes? sur les salaires|honoraires)\b.*\b(dates?|limites?|echeances?|quand)\b|\btaxes? sur les salaires\b/,
      ["reperes/agenda.html","reperes/calendrier-fiscal-2027.html"]],
    [/\bai act\b|\bia act\b|\bhypertrucages?\b/,["outils/diagnostic-ai-act.html","fiches/ia-au-cabinet.html"]],
    [/\b(csrd|vsme|durabilite)\b/,["outils/diagnostic-csrd.html","dossiers/reformes-2027.html"]],
    [franchise, ["outils/franchise-tva.html","fiches/depassement-seuil-tva.html"]],
    [ensemble(/\b(quand|dates?|delais?|echeances?|calendrier)\b/, /\b(impots?|declaration de revenus)\b/, /\b(tva|societes?)\b/),
      ["reperes/calendrier-fiscal-2027.html","reperes/agenda.html"]],
    [ensemble(tva, /\b(numero|n[o°]|cle|siren|siret|intracommunautaire)\b/, /\b(mentions?|obligatoires?)\b/),
      ["outils/numero-tva-siren.html"]],
    [ensemble(/\b(tva|franchise)\b/, /\b(depass\w*|franchi(?:r|ss\w*|e?s?)|sortie|sortir|sors|perds|perte)\b/, /\b(taux|ttc|ht)\b/),
      ["fiches/depassement-seuil-tva.html","outils/franchise-tva.html"]],
    [ensemble(tva, /\b(plafonds?|assujetti\w*|chiffre d affaires|redevable\w*)\b/, /\b(date|echeance|ttc|ht|mensuel\w*|regime reel)\b/),
      ["outils/franchise-tva.html","fiches/depassement-seuil-tva.html","outils/regime-tva-2027.html"]],
    [ensemble(/\bsasu\b/, /\beurl\b/, /\b(chomage|dividendes?|remuneration)\b/),
      ["comparatifs/sasu-ou-eurl-2027.html","outils/comparateur-statut-dirigeant.html"]],
    [ensemble(/\bmicro\b/, /\breel\b/, tva),["outils/micro-vs-reel.html","comparatifs/micro-entreprise-ou-reel-2027.html"]],
    [/\b(point mort|charges fixes|besoin de tresorerie)\b/,["outils/seuil-rentabilite-bfr.html"]],
    [/\bamorti\w*\b/,["outils/amortissement.html"]],
    [/^(?:calcul\w* |simul\w* )?(?:de |d |mon |l )*ir(?: 20\d\d)?$/,["outils/impot-revenu.html"]],
    [ensemble(/\blicenci\w*\b/, /\brupture\w*\b/),["comparatifs/rupture-conventionnelle-ou-licenciement-2027.html","outils/rupture-conventionnelle.html","outils/indemnite-licenciement.html"]],
    [/^(?!.*\bchomage\b).*\blicenci\w*\b/,["outils/indemnite-licenciement.html","comparatifs/rupture-conventionnelle-ou-licenciement-2027.html"]],
    [/^(?!.*\bchomage\b).*\bruptures? conventionnelles?\b/,["outils/rupture-conventionnelle.html","comparatifs/rupture-conventionnelle-ou-licenciement-2027.html"]],
    [ensemble(/\b(effectifs?|salariee?s?)\b/, /\b(seuils?|depass\w*|effectifs?|franchi\w*)\b/, /\b(tva|conges?|heures?)\b/),["outils/seuils-sociaux.html"]],
    [ensemble(taille, /\b(combien (d |de )?(salariee?s?|employee?s?)|effectifs?|nombre de salariee?s?)\b/),["outils/taille-entreprise.html"]],
    [ensemble(emploi, budget, {test: function (q) { return sortie.test(q) || temps.test(q); }}),["outils/salaire-brut-net-employeur.html","cas-pratiques/salaire-brut-net-employeur.html","outils/seuil-rentabilite-bfr.html"]],
    [/\b(charges? patronales?|cout patronal|cout salarial|du brut au net|du net au brut|touche en net)\b/,["outils/salaire-brut-net-employeur.html"]],
    [ensemble(/\b(penalites?|interets?)\b/, /\b(retards?|factures?|impayee?s?)\b/),["outils/penalites-retard.html","outils/facture-impayee.html"]],
    [ensemble(facture, /\b(echeances?|jours?|quand|date limite|delais?)\b/, /\b(impayee?s?|retard|electroniques?|emission|emettre|declar\w*)\b/),
      ["outils/delai-paiement.html","outils/penalites-retard.html"]],
    [/\bfactures? impayees?\b/,["outils/facture-impayee.html","fiches/recouvrement-impayes.html","outils/penalites-retard.html","outils/delai-paiement.html"]],
    [/\bconges?\b.*\b(maladies?|arrets?|accidents?)\b|\b(maladies?|arrets?|accidents?)\b.*\bconges?\b/,["fiches/conges-payes-arret-maladie-report.html","outils/jours-ouvres.html"]],
    [/\bheures? sup\w*\b.*\bconges?\b|\bconges?\b.*\bheures? sup\w*\b/,["fiches/heures-supplementaires-conges-payes.html","outils/jours-ouvres.html"]],
    [/\bseuils?\b.*\btva\b|\btva\b.*\bseuils?\b|\bfranchise\b/,["outils/franchise-tva.html","outils/regime-tva-2027.html"]],
    [/\bcalcul\w*\b.*\btva\b|\btva\b.*\bcalcul\w*\b/,["outils/tva-ht-ttc.html","outils/franchise-tva.html"]],
    [/\b(relance[rs]?|mises? en demeure)\b/,["outils/facture-impayee.html","fiches/recouvrement-impayes.html","outils/penalites-retard.html"]],
    [/^penalites?$|\bpenalites?\b.*\b(retards?|paiements?|factures?)\b/,["outils/penalites-retard.html","outils/delai-paiement.html"]],
    [/\b(echeances?|dates?|quand|prochaines?|calendrier|agenda|declar\w*)\b.*\btva\b|\btva\b.*\b(echeances?|dates?|quand|prochaines?|calendrier|agenda)\b/,
      ["reperes/agenda.html","outils/regime-tva-2027.html","fiches/fin-rsi-tva-2027.html"]],
    [/\btva mensuel\w*\b/,["reperes/agenda.html","outils/regime-tva-2027.html"]],
    [/\bchomage\b.*\bpartiel\b|\bactivite partielle\b/,
      ["glossaire.html#activite-partielle","publications/20261214-quelles-sont-les-mesures-pour-preserver-l-emploi.html"]],
    [/^(?!.*\btaux\b).*(?:\bchomage\b.*\b(ruptures?|licencie\w*)\b|\b(ruptures?|licencie\w*)\b.*\bchomage\b)/,
      ["comparatifs/rupture-conventionnelle-ou-licenciement-2027.html","outils/rupture-conventionnelle.html"]],
    [/^(?!.*\btaux\b).*(?:\bchomage\b.*\b(sasu|eurl)\b|\b(sasu|eurl)\b.*\bchomage\b)/,["comparatifs/sasu-ou-eurl-2027.html"]],
    [/^tva$/,["univers/impots-et-tva.html","outils/regime-tva-2027.html","outils/franchise-tva.html"]],
    [/^paies?$|\b(bulletins?|fiches?) de paie\b/,["univers/salaries-et-paie.html","outils/salaire-brut-net-employeur.html","outils/rupture-conventionnelle.html",
      "outils/indemnite-licenciement.html","outils/seuils-sociaux.html","outils/jours-ouvres.html"]],
    [/\bfec\b/,["outils/controle-fec.html","fiches/controle-fiscal-fec.html"]],
    [/\bnotes? de frais\b/,["outils/indemnites-kilometriques.html","comparatifs/ik-ou-vehicule-societe-2026.html"]],
    [/\bcong\w* payes?\b|\bconges?\b/,["outils/jours-ouvres.html"]],
    [/\b(auto ?entrepreneurs?|micro ?entrepreneurs?|micro ?entreprises?)\b/,
      ["outils/micro-vs-reel.html","comparatifs/micro-entreprise-ou-reel-2027.html","outils/franchise-tva.html","reperes/acre-micro-entrepreneur.html"]],
    [/\b(acomptes? (d )?is|is acomptes?|impots? (sur les )?societes?|^is)\b/,["outils/impot-societes.html","reperes/calendrier-fiscal-2027.html"]],
    [/\bliasses?\b/,["fiches/cloture-annuelle.html","reperes/calendrier-fiscal-2027.html"]],
    [/\bcomptes? courants?\b/,["outils/remuneration-dividendes.html","comparatifs/sasu-ou-eurl-2027.html"]],
    [/\blettres? de mission\b/,["outils/generateur-clause-ia.html","fiches/modeles-cabinet.html"]],
    [/\bheures? sup\w*\b/,["reperes/smic-2027.html"]],
    [/\bplateformes? agre\w*\b|\b(pdp|pa)\b/,["comparateur/index.html","reperes/facture-electronique.html","outils/diagnostic-facture-electronique.html"]],
    [/\bdividendes?\b/,["outils/remuneration-dividendes.html","comparatifs/pfu-ou-bareme-progressif-2026.html"]],
    [/\bbofip\b|\blois? de finances\b/,["reperes/loi-de-finances-*-bofip.html"]],   /* * : l'année demandée, sinon la plus récente */
    [/\b(sal+aires?|embauch\w*|bulletins?|fiches? de paie|charges sociales|cout employeur)\b/,
      ["outils/salaire-brut-net-employeur.html","cas-pratiques/salaire-brut-net-employeur.html","outils/seuils-sociaux.html"]],
    [/\b(bfr|rentabilite|rentable|tresorerie|fonds de roulement)\b/,
      ["outils/seuil-rentabilite-bfr.html","cas-pratiques/seuil-rentabilite-bfr.html","outils/delai-paiement.html"]],
    [/\b(en retard|retard de (reglement|paiement)|facture impayee)\b/,
      ["outils/penalites-retard.html","outils/facture-impayee.html","fiches/recouvrement-impayes.html","outils/delai-paiement.html"]],
    [/\b(loyers?|ilat|ilc)\b/,["outils/revision-loyer-commercial.html"]],
    [/\b(indemnites? de depart|quitter mon emploi|fin de contrat)\b/,
      ["outils/rupture-conventionnelle.html","outils/indemnite-licenciement.html"]],
    [/\b(kilomet\w*|frais de voiture|frais de trajet)\b/,["outils/indemnites-kilometriques.html"]],
    [/\b(jours? (travaill\w*|ouvr\w*)|nombre de jours)\b/,["outils/jours-ouvres.html"]],
    [/\b(passer en societe|choisir (mon |un )?statut|creer une societe)\b/,
      ["outils/comparateur-statut-dirigeant.html","outils/micro-vs-reel.html"]],
    [/\bfactures?\b.*\b(envoyer|relire|verifier)\b|\b(envoyer|relire|verifier)\b.*\bfactures?\b/,
      ["outils/controleur-mentions-facture.html","cas-pratiques/controleur-mentions-facture.html"]],
    [/\b(videos?|films?|cas pratiques?)\b/,["cas-pratiques/index.html"]],
    [ensemble(/\bcliente?s?\b/, /\b(pas ete payee?|refuse\w*|refus|toujours pas|jamais paye)\b/),
      ["fiches/recouvrement-impayes.html","outils/facture-impayee.html","outils/penalites-retard.html"]],
    [impaye,
      ["fiches/recouvrement-impayes.html","outils/facture-impayee.html","outils/penalites-retard.html","outils/delai-paiement.html"]],
    [/\b(bilan|cloture|cloturer|inventaire)\b/,["fiches/cloture-annuelle.html","outils/amortissement.html"]],
    [/\b(recrut\w*|chomage|embauch\w*)\b/,["reperes/observatoire.html","outils/jours-ouvres.html"]],
    [/\b(factur\w*|plateformes?)\b.*\b(electroniqu\w*|recept\w*|emettre|recevoir|agree\w*)\b|\b(recevoir|emettre|reception)\b.*\bfactures?\b/,
      ["reperes/dossier-factures.html","reperes/facture-electronique.html","outils/facture-electronique.html"]],
    [/\b(ia|intelligence artificielle|confidentialite|chatgpt)\b/,["fiches/ia-au-cabinet.html"]],
    [/\b(agenda|calendrier|echeances|dsn)\b/,["reperes/agenda.html","reperes/calendrier-fiscal-2027.html"]],
    [/\b(interets|interet legal)\b/,["outils/interets-taux-legal.html"]],
    [/\b(tva|ht|ttc)\b/,["outils/tva-ht-ttc.html","outils/franchise-tva.html"]]
  ];
  /* « échéances janvier » : la page de ce mois. « article 23 BOFiP » : la ligne de l'article dans le relevé. */
  function moisDemande(requete) {
    if (!/^(\w+( 20\d\d)?)$|\b(echeances?|dates?|calendrier|agenda|declar\w*|limites?)\b/.test(requete)) { return ""; }
    var n = requete.split(" ").reduce(function (trouve, m) { return trouve < 0 ? MOIS.indexOf(m) : trouve; }, -1);
    return n < 0 ? "" : ("0" + (n + 1)).slice(-2);
  }
  function choisies(index, requete, reste) {
    var regle = parcours.find(function (p) { return p[0].test(requete); }) || parcours.find(function (p) { return p[0].test(reste); });
    var annee = (/\b20\d\d\b/.exec(requete) || [""])[0], mois = moisDemande(requete);
    var urls = (regle ? regle[1] : []).map(function (url) {
      if (url.indexOf("*") === -1) { return url; }
      var bouts = url.split("*"), pages = index.map(function (i) { return i.url; }).filter(function (u) {
        return u.indexOf(bouts[0]) === 0 && /^\d{4}$/.test(u.slice(bouts[0].length, -bouts[1].length)) && u.slice(-bouts[1].length) === bouts[1];
      }).sort();
      return pages.find(function (u) { return annee && u.indexOf(annee) !== -1; }) || pages.pop();
    });
    var page = mois && index.find(function (i) { return new RegExp("calendrier-" + (annee || "\\d{4}") + "-" + mois + "\\.html$").test(i.url); });
    return page ? [page.url].concat(urls) : urls;
  }

  /* `rechercher.partiel` : vrai quand aucune page n'a tous les mots, et que les plus proches sont montrées. */
  function rechercher(index, requeteBrute, filtre) {
    var requete = lireRequete(String(requeteBrute || "").slice(0, 250));
    if (sourceDirecte(requete)) { rechercher.partiel = false; return []; }
    var mots = requete ? requete.split(" ") : [];
    var utiles = mots.filter(function (m) { return VIDES.indexOf(" " + m + " ") === -1; });
    var nouveau = /\b(derni\w*|recent\w*)\b/.test(requete);
    function demande(m) {
      if (nouveau && /^(analyse|article|publication)s?$/.test(m)) { return DEMANDES[2]; }
      return DEMANDES.find(function (d) { return d[0].test(m) && (m !== "e" || /\be mails?\b/.test(requete)); });
    }
    var voulus = utiles.map(demande).filter(Boolean)[0];
    var sujet = utiles.filter(function (m) { return !demande(m); });
    var reste = sujet.join(" ");
    var sortes = voulus && reste ? voulus[1] : [];
    var recent = nouveau && voulus === DEMANDES[2];
    var jetons = (reste ? sujet : utiles.length ? utiles : mots).map(racine);
    var combien = jetons.map(function (j) {
      return index.filter(function (i) { return i.champs.some(function (c) { return c[0].indexOf(j) !== -1; }); }).length;
    });
    var entiers = jetons.map(function (j, n) { return j.length < 5 && combien[n] > 0; });
    var rares = combien.map(function (n) { return n > 0 && n <= 3; });
    var liste = choisies(index, requete, reste);
    var types = GROUPES[filtre] || [filtre];
    function passe(partiel) {
      var sortie = index.reduce(function (notes, item) {
        if (filtre && filtre !== "tout" && types.indexOf(item.type) === -1) { return notes; }
        var score = marquerScore(item, reste && reste !== requete ? [requete, reste] : [requete], jetons, entiers, rares, partiel);
        /* Une page choisie à la main pour cette question passe devant ; un simple chiffre qui y mène ne prend pas sa place. */
        var place = item.type === "constante" ? -1 : liste.indexOf(item.url);
        if (place >= 0) { score += 100 - 8 * place; }
        if (score > 0 && sortes.indexOf(item.type) !== -1 && (item.type !== "sujet" || place >= 0)) { score += 150; }
        /* « dernier » : les analyses de ce sujet, la plus récente d'abord (l'index est déjà dans cet ordre). */
        if (score > 0 && recent && item.type === "publication") {
          score = !reste || jetons.every(function (j) { return item.champs[0][0].concat(item.champs[2][0]).indexOf(j) !== -1; }) ? 900 : 800;
        }
        if (score > 0) { notes.push({ item: item, score: score, place: place }); }
        return notes;
      }, []);
      /* Entre elles, les pages choisies gardent l'ordre choisi, même si le titre de la deuxième répète la question. */
      if (!recent) {
        var tenues = sortie.filter(function (c) { return c.place >= 0 && (!sortes.length || sortes.indexOf(c.item.type) !== -1); });
        var points = tenues.map(function (c) { return c.score; }).sort(function (a, b) { return b - a; });
        tenues.sort(function (a, b) { return a.place - b.place; }).forEach(function (c, n) { c.score = points[n]; });
      }
      return sortie;
    }
    var correspondances = passe(false);
    rechercher.partiel = !correspondances.length && jetons.length > 1;
    if (rechercher.partiel) { correspondances = passe(true); }
    correspondances.sort(function (a, b) {
      if (b.score !== a.score) { return b.score - a.score; }
      if (a.place >= 0 && b.place >= 0 && a.place !== b.place) { return a.place - b.place; }
      return a.item.idx - b.item.idx;
    });
    var article = /\barticles? (\d{1,3})\b/.exec(requete);
    return correspondances.map(function (c) {
      if (!article || !/loi-de-finances-\d{4}-bofip\.html$/.test(c.item.url)) { return c.item; }
      return Object.assign({}, c.item, { titre: c.item.titre + " · article " + article[1], url: c.item.url + "#a" + article[1] });
    });
  }

  function vider(noeud) {
    while (noeud.firstChild) {
      noeud.removeChild(noeud.firstChild);
    }
  }

  /* Le guide de chaque sujet : son portrait, son prénom et son métier, écrits en entier. */
  var GUIDES = {
    "impots-et-tva": ["antoine", "Antoine, comptabilité et fiscalité"], "salaries-et-paie": ["ines", "Inès, gestionnaire de paie"],
    "factures-et-regles": ["claire", "Claire, juriste"], "tresorerie-et-dirigeant": ["hugo", "Hugo, directeur financier"],
    "agenda-et-nouveautes": ["auguste", "Auguste, veille et calendrier"]
  };

  /* Écrit `texte` dans `noeud` ; les mots tapés y sont surlignés, au début d'un mot, accents et majuscules ignorés. */
  function surligner(noeud, texte, jetons) {
    if (!jetons || !jetons.length || !document.createTextNode) { noeud.textContent = texte; return noeud; }
    String(texte).split(/([\s’'(),.:;«»]+)/).forEach(function (mot, n) {
      var simple = n % 2 ? "" : normaliser(mot);
      if (simple && jetons.some(function (j) { return simple.indexOf(j) === 0; })) {
        var marque = document.createElement("mark");
        marque.textContent = mot;
        noeud.appendChild(marque);
      } else if (mot) { noeud.appendChild(document.createTextNode(mot)); }
    });
    return noeud;
  }

  function creerCarte(item, jetons) {
    var article = document.createElement("article");
    article.className = "carte";
    var guide = item.type === "sujet" && !(jetons && jetons.length) && GUIDES[String(item.url).replace(/^univers\/|\.html$/g, "")];
    if (guide) {
      article.className = "carte carte-guide";
      var portrait = document.createElement("img");
      portrait.src = "mascottes/" + guide[0] + ".webp";
      portrait.alt = "";
      portrait.width = portrait.height = 112;
      article.appendChild(portrait);
    }

    var surtitre = document.createElement("p");
    surtitre.className = "surtitre";
    surtitre.textContent = guide ? "avec " + guide[1] : LABELS[item.type] || item.type;
    article.appendChild(surtitre);

    var h2 = document.createElement("h2");
    if (urlSure(item.url)) {
      var lien = document.createElement("a");
      lien.setAttribute("href", item.url);
      surligner(lien, item.titre, jetons);
      h2.appendChild(lien);
    } else {
      surligner(h2, item.titre, jetons);
    }
    article.appendChild(h2);

    if (item.resume) {
      article.appendChild(surligner(document.createElement("p"), item.resume, jetons));
    }
    return article;
  }

  // Chaque domaine contribue au plus une fois. Les résultats documentaires restent disponibles.
  function orienter(requete, filtre) {
    var box = document.getElementById("avis-guides");
    if (!box) return;
    vider(box);
    box.hidden = true;
    if (filtre !== "tout" || !requete.trim() || sourceDirecte(requete)) return;
    var sujets = [
      [/\b(micro|reel|independant|regime)\b/, "antoine", "Antoine", "Comparer les régimes selon vos charges", "micro-vs-reel"],
      [/\b(sasu|eurl|statut|societe)\b/, "antoine", "Antoine", "Comparer les statuts du dirigeant", "comparateur-statut-dirigeant"],
      [/\b(embauch\w*|salaires?|salariee?s?|employee?s?|charges patronales|recrut\w*|bulletin|fiche de paie)\b/, "ines", "Inès", "Estimer le coût du poste", "salaire-brut-net-employeur"],
      [/\b(tresorerie|bfr|rentable|rentabilite|financement|embauch\w*)\b/, "hugo", "Hugo", "Tester la marge de trésorerie", "seuil-rentabilite-bfr"],
      [impaye, "claire", "Claire", "Préparer une relance", "facture-impayee"],
      [impaye, "hugo", "Hugo", "Estimer les pénalités de retard", "penalites-retard"],
      [/\b(factures?|mentions?)\b/, "claire", "Claire", "Vérifier les mentions de facture", "controleur-mentions-facture"],
      [/\b(echeances?|calendrier|2027|facturation electronique)\b/, "auguste", "Auguste", "Préparer les échéances", "feuille-de-route-2027"]
    ];
    var noms = new Set();
    var q = normaliser(requete);
    sujets.forEach(function (s) {
      if (s[1] === "ines" && (temps.test(q) || sortie.test(q) || taille.test(q) || franchise.test(q))) return;
      if (!s[0].test(q) || noms.has(s[1]) || noms.size >= 4) return;
      noms.add(s[1]);
      var a = document.createElement("a");
      a.href = "outils/" + s[4] + ".html";
      var portrait = document.createElement("img");
      portrait.src = "mascottes/" + s[1] + ".webp";
      portrait.width = portrait.height = 42;
      portrait.alt = "";
      a.append(portrait, s[2] + " · " + s[3]);
      box.appendChild(a);
    });
    box.hidden = noms.size < 2;
  }

  /* L'IA facultative ne choisit qu'un thème. Les questions et les liens sont éditoriaux. */
  function initEntretien() {
    "use strict";
    const $ = id => document.getElementById(id);
    const field = $("champ-recherche"), box = $("entretien"), menu = $("entretien-choix");
    const step = $("entretien-etape"), next = $("entretien-suite"), ai = $("avis-local");
    if (!field || !box || !menu || !step || !next || !ai || !window.EA_RECHERCHE_UI ||
        typeof box.replaceChildren !== "function" || typeof window.addEventListener !== "function") return;
    const topics = {
      embauche: ["Embaucher", /embauch|recrut|salaire|salarie|employe|brut|paie\b|charges patronales/,
        "Quel montant voulez-vous expliquer ?",
        ["Le salaire ou le coût du poste", "Inès", "salaire-brut-net-employeur", "Choisissez votre point de départ, puis comparez le net et le coût complet sur la même période."],
        ["La trésorerie disponible", "Hugo", "seuil-rentabilite-bfr", "Ajoutez le coût du poste aux charges fixes et regardez à partir de quand vous êtes rentable."],
        ["Le changement d’effectif", "Inès", "seuils-sociaux", "Comparez l’effectif actuel et le nouvel effectif."] ],
      statut: ["Choisir un statut", /micro|societe|sasu|statut|eurl|regime reel|independant/,
        "Quelles options souhaitez-vous comparer ?",
        ["Micro ou réel", "Antoine", "micro-vs-reel", "Gardez le même chiffre d’affaires et changez vos charges."],
        ["Micro, EURL ou SASU", "Antoine", "comparateur-statut-dirigeant", "Indiquez les charges, l’activité et la situation fiscale avant de comparer."],
        ["Salaire ou dividendes", "Hugo", "remuneration-dividendes", "Examinez séparément le coût pour la société et le revenu du dirigeant."] ],
      factures: ["Facturer", /factur|reglement|impaye|retard|creance|client ne paie/,
        "À quelle étape en êtes-vous ?",
        ["Avant l’envoi", "Claire", "controleur-mentions-facture", "Vérifiez les mentions présentes puis les exceptions propres au dossier."],
        ["À l’échéance", "Hugo", "delai-paiement", "Vérifiez la date de départ du délai dans le contrat."],
        ["Après un retard", "Hugo", "penalites-retard", "Relevez l’échéance et la date du règlement pour vérifier la durée du retard."],
        ["Passage à la facture électronique", "Auguste", "diagnostic-facture-electronique", "Indiquez votre entreprise et vos clients, puis lisez vos dates."] ],
      tresorerie: ["Financer l’activité", /tresorerie|bfr|marge|rentab|financ|investi/,
        "Que voulez-vous tester ?",
        ["Un client paie plus tard", "Hugo", "seuil-rentabilite-bfr", "Changez le délai de vos clients, pas celui de vos fournisseurs."],
        ["Un achat de matériel", "Antoine", "amortissement", "Précisez le prix et la date de mise en service. L’amortissement est une charge étalée, pas une sortie d’argent."] ],
      calendrier: ["Préparer les échéances", /echeance|2027|calendrier|agenda|date limite/,
        "Quelle échéance recherchez-vous ?",
        ["Le programme de l’entreprise", "Auguste", "feuille-de-route-2027", "Répondez aux questions, puis préparez la première date de la liste."],
        ["La facturation électronique", "Auguste", "facture-electronique", "Choisissez la taille de l’entreprise : recevoir et envoyer ont chacun leur date."],
        ["Le régime de TVA", "Antoine", "regime-tva-2027", "Indiquez l’activité et le chiffre d’affaires de chaque période demandée."] ]
    };
    const names = Object.keys(topics);
    let generation = 0, available = false, session = null;
    const options = {expectedInputs:[{type:"text",languages:["fr"]}],expectedOutputs:[{type:"text",languages:["fr"]}]};
    const model = window.LanguageModel;
    function button(label, fn) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    }
    function stop() {
      generation++;
      if (session) session.destroy();
      session = null;
      ai.disabled = false;
    }
    function select(key, viaAI) {
      stop();
      const [label,,question,...choices] = topics[key];
      step.textContent = (viaAI ? "Suggestion de l’IA de cet appareil · " : "") + label + " · " + question;
      next.replaceChildren();
      choices.forEach(([title,guide,slug,instruction]) => {
        next.append(button(title, () => {
          stop();
          step.textContent = guide + " · " + instruction;
          const link = document.createElement("a");
          link.href = "outils/" + slug + ".html";
          link.textContent = "Ouvrir le simulateur · " + title + " →";
          next.replaceChildren(link,button("Autre hypothèse", () => select(key,false)));
          link.focus();
        }));
      });
      next.firstChild.focus();
    }
    function refresh() {
      stop();
      const q = window.EA_RECHERCHE_UI.normaliser(field.value);
      if (sourceDirecte(q)) { box.hidden = true; return; }
      const matches = names.filter(k => {
        if (k === "embauche" && (temps.test(q) || taille.test(q) || franchise.test(q) || sortie.test(q) || (/\b(client\w*|facture\w*)\b/.test(q) && !emploi.test(q)))) return false;
        if (k === "factures" && impaye.test(q)) return true;
        return topics[k][1].test(q);
      });
      const all = document.querySelector('[data-filtre="tout"]');
      box.hidden = !q || (all && all.getAttribute("aria-pressed") !== "true") ||
        (!matches.length && !available && !!document.querySelector("#reponse a, #resultats-recherche a"));
      menu.replaceChildren();
      next.replaceChildren();
      step.textContent = "";
      ai.hidden = !available;
      $("entretien-situation").textContent = matches.length > 1 ? "Plusieurs sujets se croisent. Commencez par une décision." :
        matches.length ? "Choisissez un thème pour préciser votre question." : "Choisissez le sujet le plus proche de votre situation.";
      (matches.length ? matches : names).forEach(k => menu.append(button(topics[k][0], () => select(k,false))));
      if (matches.length && matches.length < names.length) menu.append(button("Autre sujet", () => {
        stop();
        next.replaceChildren();
        step.textContent = "Choisissez un autre thème.";
        names.filter(k => !matches.includes(k)).forEach(k => next.append(button(topics[k][0], () => select(k,false))));
        next.firstChild.focus();
      }));
    }
    field.addEventListener("input", refresh);
    document.querySelectorAll("[data-filtre], #exemples button").forEach(b => b.addEventListener("click", refresh));
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", e => { if (e.persisted) refresh(); });
    ai.addEventListener("click", async () => {
      stop();
      const token = generation;
      ai.disabled = true;
      next.replaceChildren();
      step.textContent = "Recherche d’un thème sur cet appareil…";
      const timeout = setTimeout(() => {
        if (token === generation) {
          stop();
          step.textContent = "Choisissez directement un thème ci-dessus.";
        }
      }, 15000);
      try {
        const current = await model.create(options);
        if (token !== generation) { current.destroy(); return; }
        session = current;
        const prompt = "Classe la demande entre guillemets. Réponds uniquement par un identifiant parmi " +
          names.join(", ") + ", autre. Si la demande est ambiguë, réponds autre. Demande : " + JSON.stringify(field.value.slice(0,400));
        const key = (await current.prompt(prompt)).trim().toLowerCase();
        if (token !== generation) return;
        if (names.includes(key)) select(key,true);
        else step.textContent = "Aucun thème trouvé. Choisissez un sujet ci-dessus.";
      } catch (_) {
        if (token === generation) step.textContent = "L’IA de cet appareil ne répond pas. Choisissez un sujet ci-dessus.";
      } finally {
        clearTimeout(timeout);
        if (token === generation) stop();
      }
    });
    refresh();
    if (model && typeof model.availability === "function" && typeof model.create === "function") {
      Promise.resolve().then(() => model.availability(options)).then(state => {
        if (state !== "available") return;
        available = true;
        ai.hidden = false;
        $("entretien-note").textContent = "Sur demande, l’IA de cet appareil suggère un thème. Les parcours sont rédigés à l’avance. Évitez les informations confidentielles.";
        if (!next.childNodes.length) refresh();
      }).catch(() => {});
    }
  }

  function init() {
    var champ = document.getElementById("champ-recherche");
    var form = document.getElementById("form-recherche");
    var statut = document.getElementById("statut-recherche");
    var conteneur = document.getElementById("resultats-recherche");
    var boutons = Array.prototype.slice.call(document.querySelectorAll("[data-filtre]"));
    if (!champ || !statut || !conteneur) { return; }

    if (!Array.isArray(window.EA_RECHERCHE) || !window.EA_RECHERCHE.length) {
      statut.textContent = "La recherche est momentanément indisponible. Utilisez les liens ci-dessous.";
      document.getElementById("acces-direct").hidden = false;
      if (form) { form.hidden = true; }
      return;
    }
    var index = preparer(window.EA_RECHERCHE);
    var filtreActif = "tout";

    if (typeof URLSearchParams === "function" && window.location && window.location.search) {
      var params = new URLSearchParams(window.location.search);
      var qInit = params.get("q");
      var tInit = params.get("type");
      if (qInit) { champ.value = qInit.slice(0, 250); }
      if (tInit && (tInit === "tout" || LABELS[tInit])) { filtreActif = tInit; }
    }

    function reprendreQuestion() {
      if (!window.location || !/^#q=/.test(window.location.hash) || typeof URLSearchParams !== "function") return false;
      const texte = new URLSearchParams(window.location.hash.slice(1)).get("q");
      champ.value = (texte || "").slice(0, 250);
      filtreActif = "tout";
      try { window.history.replaceState(window.history.state, "", window.location.pathname); }
      catch (_) { /* Fichier local sans accès à l’historique. */ }
      return true;
    }
    const reprise = reprendreQuestion();
    if (typeof window.addEventListener === "function") window.addEventListener("hashchange", function () {
      if (!reprendreQuestion()) return;
      majBoutons();
      champ.dispatchEvent(new Event("input", {bubbles:true}));
      champ.focus();
    });

    function majBoutons() {
      boutons.forEach(function (btn) {
        var actif = btn.getAttribute("data-filtre") === filtreActif;
        btn.setAttribute("aria-pressed", actif ? "true" : "false");
      });
    }

    var suggestions = document.getElementById("exemples");
    if (suggestions && suggestions.querySelectorAll) {
      suggestions.hidden = false;
      suggestions.querySelectorAll("button").forEach(function (b) {
        b.addEventListener("click", function () {
          champ.value = b.textContent;
          filtreActif = "tout";
          majBoutons();
          afficher();
          champ.focus();
        });
      });
    }
    function guider(item) {
      var zone = document.getElementById("reponse");
      if (!zone) { return; }
      vider(zone);
      zone.hidden = !item;
      if (!item) { return; }
      var titre = document.createElement("h2");
      titre.textContent = "Par où commencer";
      var a = document.createElement("a");
      a.textContent = item.titre + " →";
      if (urlSure(item.url)) { a.setAttribute("href", item.url); }
      var p = document.createElement("p");
      p.textContent = item.resume;
      zone.appendChild(titre);
      zone.appendChild(a);
      zone.appendChild(p);
      if (item.extrait && item.origine.indexOf("https://") === 0) {
        var extrait = document.createElement("blockquote");
        extrait.textContent = item.extrait + (/[.!?…]$/.test(item.extrait.trim()) ? "" : " […]");
        zone.appendChild(extrait);
        var source = document.createElement("a");
        source.setAttribute("href", item.origine);
        source.textContent = "Vérifier le passage · " + (item.editeur || "Source officielle");
        zone.appendChild(source);
      }
    }
    var suite = document.getElementById("suite-recherche");
    var limite = 12;
    if (suite) {
      suite.addEventListener("click", function () {
        limite += 12;
        afficher(true);
      });
    }
    function afficher(suivant) {
      if (suivant !== true) { limite = 12; }
      if (suite) { suite.hidden = true; }
      var requete = champ.value || "";
      orienter(requete, filtreActif);
      var resultats = rechercher(index, requete, filtreActif);
      vider(conteneur);
      var guide = document.getElementById("reponse") && requete.trim().length > 2 && resultats[0], deja = guide ? 1 : 0;
      if (suivant !== true) { guider(guide); }

      var source = sourceDirecte(requete);
      ["salaire", "tva", "conges", "hebergement"].forEach(function (nom) {
        var carte = document.getElementById("source-" + nom);
        if (carte) carte.hidden = filtreActif !== "tout" || source !== nom;
      });
      if (source) {
        statut.textContent = filtreActif === "tout" ? "Pour cette question, consultez la source officielle." :
          "Aucun résultat dans cette catégorie. Sélectionnez « Tout » pour consulter la source officielle.";
        return;
      }
      if (!resultats.length) {
        statut.textContent = document.getElementById("avis-guides") && !document.getElementById("avis-guides").hidden
          ? "Plusieurs sujets repérés. Suivez les étapes proposées ou précisez votre question."
          : "Aucune page trouvée avec ces mots. Essayez un seul mot, ou choisissez un sujet dans le menu.";
        return;
      }

      var pluriel = resultats.length > 1 ? "résultats" : "résultat";
      statut.textContent = rechercher.partiel ? "Aucune page ne contient tous ces mots. Les plus proches : " + resultats.length + " " + pluriel + "." :
        resultats.length + " " + pluriel + (requete.trim() ? " pour « " + requete.trim() + " »." : " disponibles sur le site.");

      // Champ vide : les cinq guides d'abord. Sinon, les mots de deux lettres et plus qui disent quelque chose sont surlignés.
      var mots = lireRequete(requete).split(" ").filter(function (m) { return m.length > 1 && VIDES.indexOf(" " + m + " ") === -1; }).map(racine);
      conteneur.className = "grille" + (mots.length || filtreActif !== "tout" ? "" : " est-accueil");
      var fragment = document.createDocumentFragment();
      var fin = suite ? Math.min(limite, resultats.length) : resultats.length;
      if (suite && fin < resultats.length) {
        suite.hidden = false;
        suite.textContent = "Afficher la suite (" + (resultats.length - fin) + " restants)";
        statut.textContent += " Les " + fin + " premiers sont affichés.";
      }
      for (var i = deja; i < fin; i += 1) {   /* la première réponse est déjà dans « Par où commencer » */
        fragment.appendChild(creerCarte(resultats[i], mots));
      }
      conteneur.appendChild(fragment);
      if (suivant === true && conteneur.children[limite - 12 - deja]) {
        var lien = conteneur.children[limite - 12 - deja].querySelector("a");
        if (lien) { lien.focus(); }
      }
    }

    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        afficher();
      });
    }

    champ.addEventListener("input", afficher);

    boutons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        filtreActif = btn.getAttribute("data-filtre") || "tout";
        majBoutons();
        afficher();
      });
    });

    majBoutons();
    afficher();
    initEntretien();
    if (reprise) champ.focus();
  }

  window.EA_RECHERCHE_UI = {
    sourceDirecte: sourceDirecte,
    LABELS: LABELS,
    normaliser: normaliser,
    preparer: preparer,
    rechercher: rechercher
  };

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
