(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", FINE = "\u202f", FIN = "2028-06-30", DEBUT = "2027-01-01";
  var BOFIP = "https://bofip.impots.gouv.fr/doctrine/", IMPOTS = "https://www.impots.gouv.fr/professionnel/questions/";
  var FACTURES = { url: BOFIP + "BOI-TVA-DECLA-30-20-20-10", titre: "Doctrine fiscale, mentions générales des factures" };

  /* Une entrée n'existe que si son texte vient d'une source officielle lue le 23/12/2026.
     genre : « numero » (l'article change de numéro, nouveau numéro publié), « mots » (l'ancien article disparaît, la mention
     s'écrit sans numéro du nouveau code), « stable » (rien à changer). */
  var SITUATIONS = [
    { id: "franchise", genre: "numero", nom: "Je ne facture pas la TVA (micro-entreprise, franchise en base)",
      ancienne: ["TVA non applicable, art. 293 B du CGI"],
      nouvelle: ["TVA non applicable, article L. 233-3 du code des impositions sur les biens et services (CIBS)"],
      pourquoi: "L’article 293 B du code général des impôts devient l’article L. 233-3 du nouveau code. Votre régime, lui, ne change pas.",
      source: { url: IMPOTS + "en-tant-que-micro-entrepreneur-puis-je-etre-redevable-de-la-tva", titre: "impots.gouv.fr, micro-entrepreneur et TVA" } },
    { id: "batiment", genre: "stable", nom: "Je suis sous-traitant du bâtiment et mon client paie la TVA",
      ancienne: ["Autoliquidation", "Autoliquidation, art. 283-2 nonies du CGI"], nouvelle: ["Autoliquidation"],
      pourquoi: "Le mot «" + FINE + "Autoliquidation" + FINE + "» suffit. Aucun article n’est exigé" + FINE + ": si votre modèle en cite un, retirez-le.",
      source: { url: BOFIP + "BOI-RES-TVA-000269", titre: "Doctrine fiscale, sous-traitance de travaux de construction" } },
    { id: "services-ue", genre: "stable", nom: "Je vends un service à une entreprise d’un autre pays de l’Union européenne",
      ancienne: ["Autoliquidation", "Autoliquidation, art. 283-2 du CGI"], nouvelle: ["Autoliquidation"],
      pourquoi: "Quand c’est votre client qui doit la TVA dans son pays, le mot «" + FINE + "Autoliquidation" + FINE + "» suffit. Aucun article n’est exigé.",
      plus: "Indiquez aussi votre numéro de TVA et celui de votre client.",
      source: { url: BOFIP + "BOI-TVA-DECLA-30-20-20-30", titre: "Doctrine fiscale, mentions propres à certaines opérations" } },
    { id: "livraison-ue", genre: "mots", nom: "Je vends des biens à une entreprise d’un autre pays de l’Union européenne",
      ancienne: ["Exonération TVA, art. 262 ter-I du code général des impôts"],
      nouvelle: ["Exonération de TVA, livraison intracommunautaire, article 138 de la directive 2006/112/CE"],
      pourquoi: "La facture peut citer la directive européenne au lieu du code français. Cette référence ne change pas en 2027.",
      plus: "Indiquez aussi votre numéro de TVA et celui de votre client.",
      source: { url: BOFIP + "BOI-TVA-CHAMP-30-20-10", titre: "Doctrine fiscale, livraisons intracommunautaires" } },
    { id: "export", genre: "mots", nom: "Je vends des biens expédiés hors de l’Union européenne",
      ancienne: ["Exonération de TVA, art. 262 I du CGI"],
      nouvelle: ["Exonération de TVA, exportation de biens, article 146 de la directive 2006/112/CE"],
      pourquoi: "La facture peut citer la directive européenne au lieu du code français. Cette référence ne change pas en 2027.",
      plus: "Gardez la preuve que les biens ont quitté l’Union européenne.",
      source: { url: BOFIP + "BOI-TVA-CHAMP-30-30-10-20", titre: "Doctrine fiscale, exportations" } },
    { id: "outre-mer", genre: "numero", nom: "Je vends des biens depuis la métropole vers un département d’outre-mer",
      ancienne: ["Exonération de TVA en application de l’article 294 du Code général des impôts"],
      nouvelle: ["Exonération de TVA en application de l’article L. 211-7 du code des impositions sur les biens et services (CIBS)"],
      pourquoi: "La correspondance entre l’article 294 et l’article L. 211-7 vient d’impots.gouv.fr, mais la mention type de cette page cite encore l’article 294, admis jusqu’au 30" + NBSP + "juin 2028.",
      plus: "Sont visés la Guadeloupe, la Guyane, la Martinique, Mayotte et La Réunion.",
      source: { url: IMPOTS + "depuis-la-metropole-je-fais-une-livraison-de-marchandises-dans-les-dom-dois", titre: "impots.gouv.fr, livraisons vers l’outre-mer" } },
    { id: "local-nu", genre: "mots", nom: "Je loue un local professionnel nu ou un terrain non aménagé, sans TVA",
      ancienne: ["Exonération de TVA, art. 261 D, 2° du CGI"],
      nouvelle: ["Exonération de TVA, location d’un local professionnel nu", "Exonération de TVA, location d’un terrain non aménagé"],
      pourquoi: "L’administration admet que la facture nomme clairement l’opération exonérée, sans citer d’article. Prenez la mention qui correspond à votre bien.",
      plus: "La loi de finances pour 2027, pas encore promulguée, pourrait modifier le nouvel article" + FINE + ": il n’est donc pas cité ici. Si vous avez choisi de soumettre le loyer à la TVA, cette mention ne vous concerne pas.",
      source: FACTURES },
    { id: "formation", genre: "mots", nom: "Je suis organisme de formation, avec l’attestation d’exonération de TVA",
      ancienne: ["Exonération de TVA, art. 261, 4, 4° a du CGI"], nouvelle: ["Exonération de TVA, formation professionnelle continue"],
      pourquoi: "L’administration admet que la facture nomme clairement l’opération exonérée, sans citer d’article.", source: FACTURES },
    { id: "soins", genre: "mots", nom: "Je réalise des soins à la personne exonérés de TVA",
      ancienne: ["Exonération de TVA, art. 261, 4, 1° du CGI"],
      nouvelle: ["Exonération de TVA, soins à la personne, article 132, 1, c de la directive 2006/112/CE"],
      pourquoi: "La facture peut citer la directive européenne au lieu du code français. Cette référence ne change pas en 2027.",
      source: { url: BOFIP + "BOI-TVA-CHAMP-30-10-20-10", titre: "Doctrine fiscale, professions médicales et paramédicales" } },
    { id: "occasion", genre: "stable", nom: "Je revends des biens d’occasion ou des objets d’art, avec la TVA sur la marge",
      ancienne: ["Régime particulier – Biens d’occasion", "Régime particulier – Objets d’art", "Régime particulier – Objets de collection et d’antiquité"],
      nouvelle: ["Régime particulier – Biens d’occasion", "Régime particulier – Objets d’art", "Régime particulier – Objets de collection et d’antiquité"],
      pourquoi: "Ces mentions ne citent aucun article" + FINE + ": elles restent les mêmes. Prenez celle qui correspond au bien vendu.", source: FACTURES },
    { id: "voyages", genre: "stable", nom: "Je suis agence de voyage, avec la TVA sur la marge",
      ancienne: ["Régime particulier – Agences de voyage"], nouvelle: ["Régime particulier – Agences de voyage"],
      pourquoi: "Cette mention ne cite aucun article" + FINE + ": elle reste la même.", source: FACTURES },
    { id: "triangulaire", genre: "stable", nom: "J’achète dans un pays de l’Union et je fais livrer dans un autre (opération triangulaire)",
      ancienne: ["Application de l’article 141 de la directive 2006/112/CE du Conseil du 28 novembre 2006 relative au système commun de taxe sur la valeur ajoutée"],
      nouvelle: ["Application de l’article 141 de la directive 2006/112/CE du Conseil du 28 novembre 2006 relative au système commun de taxe sur la valeur ajoutée"],
      pourquoi: "Cette mention cite la directive européenne, pas le code français" + FINE + ": elle reste la même.",
      plus: "Indiquez aussi votre numéro de TVA et celui du destinataire.",
      source: { url: BOFIP + "BOI-TVA-DECLA-30-20-20-30", titre: "Doctrine fiscale, mentions propres à certaines opérations" } }
  ];
  var ETATS = { numero: "À changer", mots: "À reformuler", stable: "Rien à changer" };

  function trouver(id) { return SITUATIONS.filter(function (s) { return s.id === id; })[0] || null; }
  function simplifier(texte) {
    return String(texte || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2019'`]/g, "'")
      .replace(/[\s\u00a0\u202f.,;:()°\u2010-\u2015\-]+/g, " ").trim();
  }

  /* Ce que vaut une mention collée pour une situation : « conforme » (rien à reprendre), « article » (la bonne mention, plus un
     article du code français à retirer), « incomplete » (la mention exigée manque), « a-reformuler » (elle repose sur l'ancien article).
     Avec plusieurs mentions dans le texte, seul le numéro propre à la situation compte : l'article de l'une n'est pas reproché à l'autre. */
  function examiner(id, t, plusieurs) {
    var propre = {
      batiment: /\b2 nonies\b/, "services-ue": /\b283 2\b(?! nonies)/, occasion: /\b297\b/, voyages: /\b266\b/, triangulaire: /\b258 d\b/,
      "livraison-ue": /\b262 ter\b/, "export": /\b262\b(?! ter)/, "local-nu": /\b261 d\b|\bl ?231 28\b/, formation: /\b261 4 4\b|\b4 du 4 de l'article 261\b/, soins: /\b261 4 1\b|\b1 du 4 de l'article 261\b/
    }[id];
    var francais = (plusieurs && propre ? propre : /\b(?:26[126]|283|297|cgi|cibs)\b|code general|code des impositions|\bl ?2\d\d\b/).test(t);
    var directive = /\b(?:directive|dir)\b|\b2006[\/ ]112\b/.test(t), exonere = /\bexoner/.test(t);
    var exigee = {
      batiment: /auto ?liquidation/, "services-ue": /auto ?liquidation/, triangulaire: /(article|art) 141\b/,
      occasion: /regime particulier.*(biens d'occasion|objets d'art|objets de collection)/, voyages: /regime particulier.*agences? de voyage/
    }[id];
    if (exigee) { return !exigee.test(t) ? "incomplete" : (francais ? "article" : "conforme"); }
    var claire = {
      "livraison-ue": (directive && /(article|art) 138\b/.test(t)) || (exonere && /livraisons? intra/.test(t)),
      "export": (directive && /(article|art) 146\b/.test(t)) || (exonere && /\bexport/.test(t)),
      "local-nu": true, formation: true,
      soins: (directive && /(article|art) 132 1 c\b/.test(t)) || (exonere && /soins a la personne/.test(t))
    }[id];
    /* Rien à retirer mais une mention trop vague (« article 138 », sans la directive) : elle se complète, elle ne cite pas le code français. */
    return francais || claire === undefined ? "a-reformuler" : claire ? "conforme" : "incomplete";
  }

  function conformes(ids) { var e = {}; ids.forEach(function (id) { e[id] = "conforme"; }); return e; }

  /* Lit une mention collée. Rend { ids: situations reconnues, etat, article, examens }.
     etat : « reconnu », « a-jour » (nouvelle référence déjà en place), « perime » (numéro d'avant l'ordonnance du 27 juillet 2026),
     « mauvais-code » et « sans-code » (bon numéro, code faux ou absent), « deja » (mention en mots ou citant la directive, déjà conforme), « choisir » (plusieurs situations possibles), « inconnu-cgi » (article du CGI hors de l'outil), « inconnu », « vide ». */
  function lire(texte) {
    var t = simplifier(texte), ids = [];
    if (!t) { return { ids: [], etat: "vide" }; }
    /* Un nom de société ou une adresse n'est pas une mention : un numéro ne compte que près d'un mot de la TVA. */
    var cite = /\b(art|article|articles|cgi|cibs|code|tva|exonerations?|exoneree?s?|auto ?liquidation|directive)\b/.test(t);
    var seule = /^(?:l ?)?\d{3}(?: (?:bis|ter|quater|nonies|[a-e]|i{1,3}|\d{1,2}|du|cgi|cibs))*$/.test(t);
    if (!cite && !seule && !/regime particulier|marge|franchise en base|livraisons? intra|triangulaire/.test(t)) { return { ids: [], etat: "inconnu" }; }
    if (/\bl ?223(?: 3)?\b(?! \d)/.test(t)) { return { ids: ["franchise"], etat: "perime" }; }
    var neuf = { franchise: /\bl ?233 3\b/, "outre-mer": /\bl ?211 7\b/ };
    var ancien = [
      ["franchise", /\b293 ?b\b|franchise en base|tva non applicable$/], ["livraison-ue", /\b262 ter\b(?! (?:ii|2)\b)|(article|art) 138\b|livraisons? intra ?(communautaire|europeenne)/],
      ["export", /\b262 (1|i)\b|\b262 (du|cgi)\b|\b262$|(article|art) 146\b|\bexoner.*\bexport|\bexport.*\bexoner/], ["outre-mer", /(article|art) 294\b(?! \d)|\b294 (du |de )?(cgi|code)\b/], ["local-nu", /\b261 d (2|ii)\b|\bl ?231 28\b|\bexoner.*(local professionnel nu|terrain non amenage)/],
      ["formation", /\b261 4 4 a\b|\ba du 4 du 4 de l'article 261\b|\bexoner.*formation professionnelle|formation professionnelle.*\bexoner/], ["soins", /\b261 4 1\b|\b1 du 4 de l'article 261\b|\bexoner.*soins a la personne|soins a la personne.*\bexoner|(article|art) 132 1 c\b/],
      ["occasion", /\b297 [ae]\b|(regime particulier|marge).*(biens d'occasion|objets d'art|objets de collection)/], ["voyages", /\b266 1 e\b|(regime particulier|marge).*agences? de voyage/], ["triangulaire", /(article|art) 141\b|triangulaire/],
      ["batiment", /\b283 2 nonies\b|\b2 nonies\b|auto ?liquidation.*\bsous trait|\bsous trait.*auto ?liquidation/], ["services-ue", /\b283 2\b(?! (nonies|bis|ter|quater|quinquies|sexies|septies|octies))/]
    ];
    Object.keys(neuf).forEach(function (id) { if (neuf[id].test(t)) { ids.push(id); } });
    if (ids.length) {
      return { ids: ids, etat: /\bcibs\b|code des impositions/.test(t) ? "a-jour" : /\bcgi\b|code general/.test(t) ? "mauvais-code" : "sans-code", examens: /\bcibs\b|code des impositions/.test(t) ? conformes(ids) : {} };
    }
    ancien.forEach(function (x) { if (x[1].test(t)) { ids.push(x[0]); } });
    if (ids.length) {
      var examens = {};
      ids.forEach(function (id) { examens[id] = examiner(id, t, ids.length > 1); });
      /* Une mention en mots ou citant la directive, sans numéro d'article français, est déjà celle qui est conseillée. */
      return { ids: ids, etat: ids.length === 1 && trouver(ids[0]).genre === "mots" && examens[ids[0]] === "conforme" ? "deja" : "reconnu", examens: examens };
    }
    var m = /\b(2[5-9]\d(?: (?:bis|ter|quater|[a-f]))?)\b(?! (?:rue|avenue|boulevard|bd|chemin|route|place|allee|impasse|quai|cours)\b)/.exec(t);
    if (m && (seule || /\bcgi\b|code general|\bart(?:icles?)?\b/.test(t))) { return { ids: [], etat: "inconnu-cgi", auto: /auto ?liquidation/.test(t), article: m[1].toUpperCase().replace(/BIS|TER|QUATER/, function (s) { return s.toLowerCase(); }) }; }
    if (/auto ?liquidation/.test(t)) { return { ids: ["batiment", "services-ue"], etat: "choisir", examens: conformes(["batiment", "services-ue"]) }; }
    return { ids: [], etat: "inconnu" };
  }

  function boutonCopier(texte) {
    var etat = EA.el("span", { "class": "aide", role: "status" });
    var b = EA.el("button", { type: "button", "class": "secondaire", "data-hors-impression": "", "aria-label": "Copier la mention" + NBSP + ": " + texte }, "Copier la mention");
    b.addEventListener("click", function () {
      var echec = function () { etat.textContent = " La copie est bloquée par le navigateur" + FINE + ": sélectionnez le texte à la main."; };
      if (!navigator.clipboard) { echec(); return; }
      navigator.clipboard.writeText(texte).then(function () { etat.textContent = " Copié."; }, echec);
    });
    return EA.el("p", null, b, etat);
  }

  /* Ce qu'il faut faire selon la date de la facture, en phrases. */
  function calendrier(s) {
    if (s.genre === "stable") { return ["La mention est la même avant et après le " + EA.dateTexte(DEBUT) + "."]; }
    var fin = "L’ancienne mention reste admise jusqu’au " + EA.dateTexte(FIN) + ".";
    return s.genre === "numero"
      ? ["Facture datée de 2026" + NBSP + ": gardez l’ancienne mention, le nouvel article ne s’applique pas encore.", "Facture datée du " + EA.dateTexte(DEBUT) + " ou après" + NBSP + ": écrivez la nouvelle.", fin]
      : ["Vous pouvez employer cette mention dès maintenant.", fin];
  }

  /* À l’écran, un numéro d’article ne se coupe pas en fin de ligne ; le texte, donc la copie, garde ses tirets et espaces ordinaires. */
  function articles(t) {
    return t.split(/(L\. \d{3}-\d+|\b\d{3} ter(?:-I)?|\b\d{3}-\d(?: nonies)?|\b293 B\b|\b262 I\b|\b261 D, 2°|\b261, 4, \d°(?: a)?|\b132, 1, c\b)/).map(function (x, i) {
      return i % 2 ? EA.el("span", { style: "white-space:nowrap" }, x) : x;
    });
  }

  /* La décision en une ligne ; le texte à recopier vient juste après. */
  function decision(r) {
    var s = trouver(r.ids[0]);
    if (!s) { return ""; }
    if (r.ids.length > 1) { return r.etat === "choisir" ? "«" + FINE + "Autoliquidation" + FINE + "»" + NBSP + ": rien à changer dans ces deux cas" : "Plusieurs mentions reconnues" + NBSP + ": voyez chaque cas"; }
    var examen = (r.examens || {})[s.id];
    if (examen === "incomplete") { return "À corriger" + NBSP + ": écrivez la mention ci-dessous"; }
    if (examen === "article") { return s.nouvelle[0] === "Autoliquidation" ? "Gardez le mot «" + FINE + "Autoliquidation" + FINE + "», retirez l’article" : "Gardez la mention, retirez l’article"; }
    var article = (/L\. \d{3}-\d+/.exec(s.nouvelle[0]) || [""])[0];
    return {
      "a-jour": "Votre mention cite déjà le bon article",
      deja: "Votre mention convient déjà",
      perime: "À corriger" + NBSP + ": citez l’article " + article,
      "mauvais-code": "À corriger" + NBSP + ": citez le bon code",
      "sans-code": "À compléter" + NBSP + ": ajoutez le nom du code"
    }[r.etat] || { numero: "À changer en 2027" + NBSP + ": citez l’article " + article,
      mots: "À reformuler, sans article du code français", stable: "Rien à changer" + NBSP + ": gardez cette mention" }[s.genre];
  }

  /* Le libellé d’un cas quand le texte collé contient plusieurs mentions. */
  function etiquette(s, examen) {
    return { article: "Article à retirer", incomplete: "À corriger", conforme: s.genre === "stable" ? ETATS.stable : "Convient déjà" }[examen] || ETATS[s.genre];
  }

  function rendreSituation(s, seule, examen) {
    var noeuds = [EA.el("p", { "class": "aide" }, s.nom), EA.el("p", null, seule ? null : EA.el("strong", null, etiquette(s, examen) + ". "), (examen === "conforme" ? "Mention conseillée" : "Écrivez") + NBSP + ":")];
    s.nouvelle.forEach(function (m) { noeuds.push(EA.el("p", { "class": "carte" }, EA.el("strong", null, articles(m))), boutonCopier(m)); });
    noeuds.push(EA.el("p", null, articles(s.pourquoi)), s.plus ? EA.el("p", null, s.plus) : null);
    noeuds.push(EA.el("h3", null, "À partir de quand" + FINE + "?"), EA.el("ul", null, calendrier(s).map(function (x) { return EA.el("li", null, x); })));
    if (s.genre !== "stable") { noeuds.push(EA.el("p", null, "Ancienne mention" + NBSP + ": «" + FINE, articles(s.ancienne[0]), FINE + "».")); }
    noeuds.push(EA.el("p", { "class": "aide" }, "Source" + NBSP + ": ", EA.el("a", { href: s.source.url }, s.source.titre), ", lue le " + EA.dateTexte("2026-12-23") + "."));
    return noeuds;
  }

  function repondre(situation, texte) {
    if (String(texte || "").trim()) { return lire(texte); }
    return situation && trouver(situation) ? { ids: [situation], etat: "reconnu" } : { ids: [], etat: "vide" };
  }
  function message(r) {
    var fin = EA.dateTexte(FIN);
    return {
      vide: "Choisissez votre situation, ou collez la mention qui figure sur vos factures.",
      inconnu: "Aucune mention de TVA reconnue dans ce texte. Choisissez plutôt votre situation dans la liste.",
      "inconnu-cgi": "Votre mention cite l’article " + r.article + " du code général des impôts. Cet outil n’a pas de nouveau numéro confirmé pour cet article. Vous pouvez garder votre mention jusqu’au " + fin + ". " + (r.auto ? "Le mot « Autoliquidation » doit y rester." : "Si l’opération est exonérée, vous pouvez aussi la nommer clairement, sans citer d’article."),
      deja: "Votre mention nomme l’opération ou cite la directive européenne, sans article du code français : elle convient. Voici le texte conseillé, pour comparer.",
      perime: "Le numéro L. 223-3 a été remplacé avant même de s’appliquer. Le bon article est le L. 233-3.",
      "a-jour": "Votre mention cite déjà le nouvel article. Employez-la sur les factures datées du " + EA.dateTexte(DEBUT) + " ou après.",
      "mauvais-code": "Le numéro est le bon, mais pas le code : cet article se trouve dans le code des impositions sur les biens et services (CIBS), pas dans le code général des impôts. Corrigez votre mention.",
      "sans-code": "Le numéro est le bon. Ajoutez le nom du nouveau code, comme ci-dessous.",
      choisir: "Le mot «" + FINE + "Autoliquidation" + FINE + "» convient aux deux cas ci-dessous : si le vôtre y figure, vous n’avez rien à changer. Sinon, demandez à votre expert-comptable."
    }[r.etat] || (r.ids.length === 1 && (r.examens || {})[r.ids[0]] === "article" ? "L’article du code français n’est pas exigé. Il reste admis jusqu’au " + fin + "." : "") || (r.ids.length > 1 ? "Votre texte contient plusieurs mentions. Voici la réponse pour chacune." : "");
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), texte = message(r), noeuds = [], titre = decision(r);
    if (titre) { noeuds.push(EA.el("p", { "class": "grand" }, articles(titre))); }
    if (texte) { noeuds.push(EA.el("p", r.ids.length ? null : { "class": "alerte", role: "alert" }, articles(texte))); }
    r.ids.forEach(function (id, i) {
      if (r.ids.length > 1) { noeuds.push(EA.el("h3", null, "Cas " + (i + 1))); }
      noeuds = noeuds.concat(rendreSituation(trouver(id), r.ids.length === 1, (r.examens || {})[id]));
    });
    EA.remplacer(zone, noeuds);
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      var f = document.getElementById("formulaire");
      if (!f || !f.mention) { return; }
      /* La dernière saisie l'emporte : choisir une situation vide la mention collée, et l'inverse. */
      f.situation.addEventListener("change", function () { if (f.situation.value) { f.mention.value = ""; } });
      f.mention.addEventListener("input", function () { if (f.mention.value.trim()) { f.situation.value = ""; } });
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        rendre(repondre(f.situation.value, f.mention.value));
      });
    });
  }
  window.EA_EXEMPLES = [
    { label: "Sous-traitance du bâtiment", valeurs: { situation: "batiment" } },
    { label: "Vente à une entreprise de l’Union", valeurs: { situation: "livraison-ue" } },
    { label: "Formation exonérée", valeurs: { situation: "formation" } }
  ];
  window.EA_MENTIONS_TVA = { decision: decision, etiquette: etiquette, situations: SITUATIONS, etats: ETATS, lire: lire, repondre: repondre, message: message, calendrier: calendrier };
})();
