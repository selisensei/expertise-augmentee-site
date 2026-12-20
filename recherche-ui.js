/* Recherche instantanée côté client sur window.EA_RECHERCHE. Zéro requête réseau, zéro cookie, rendu DOM sûr. */
(function () {
  "use strict";

  var LABELS = {
    publication: "Publication",
    outil: "Outil",
    fiche: "Fiche pratique",
    repere: "Repère",
    video: "Cas pratique vidéo",
    glossaire: "Glossaire"
  };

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

  function urlSure(url) {
    var u = String(url || "").trim();
    if (!u) { return false; }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u)) { return false; }
    return true;
  }

  function preparer(entrees) {
    if (!Array.isArray(entrees)) { return []; }
    return entrees.map(function (item, idx) {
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
        nTitre: normaliser(item.titre),
        nResume: normaliser(item.resume),
        nMots: normaliser(item.mots),
        nRubrique: normaliser(item.rubrique)
      };
    });
  }

  function marquerScore(item, requete, jetons) {
    if (!jetons.length) { return 1; }
    var score = 0;
    if (requete.length >= 2 && item.nTitre.indexOf(requete) !== -1) {
      score += 40;
    } else if (requete.length >= 2 && item.nResume.indexOf(requete) !== -1) {
      score += 12;
    }
    for (var i = 0; i < jetons.length; i += 1) {
      var tok = jetons[i];
      var s = 0;
      if (item.nTitre.indexOf(tok) !== -1) {
        s += 12;
        if (item.nTitre === tok || item.nTitre.indexOf(tok) === 0 || item.nTitre.indexOf(" " + tok) !== -1) {
          s += 6;
        }
      }
      if (item.nResume.indexOf(tok) !== -1) {
        s += 5;
      }
      if (item.nRubrique && item.nRubrique.indexOf(tok) !== -1) {
        s += 4;
      }
      if (item.nMots.indexOf(tok) !== -1) {
        s += 2;
      }
      if (s === 0) {
        return 0;
      }
      score += s;
    }
    return score;
  }

  // À défaut de correspondance littérale, orienter vers des ressources éditoriales existantes.
  var parcours = [
    [/\b(sal+aires?|embauch\w*|bulletins?|fiches? de paie|charges sociales|cout employeur)\b/,
      ["outils/salaire-brut-net-employeur.html","cas-pratiques/salaire-brut-net-employeur.html","outils/seuils-sociaux.html"]],
    [/\b(bfr|rentabilite|rentable|tresorerie|fonds de roulement)\b/,
      ["outils/seuil-rentabilite-bfr.html","cas-pratiques/seuil-rentabilite-bfr.html","outils/delai-paiement.html"]],
    [/\b(en retard|retard de (reglement|paiement)|facture impayee)\b/,
      ["outils/penalites-retard.html","fiches/recouvrement-impayes.html","outils/delai-paiement.html"]],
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
    [/\b(impaye|impayes|recouvrer|relance|relancer|recouvrement|ne pai[et]|ne regl[e]|non paye|pas paye|non reglee)\b/,
      ["fiches/recouvrement-impayes.html","outils/penalites-retard.html","outils/delai-paiement.html"]],
    [/\b(bilan|cloture|cloturer|inventaire)\b/,["fiches/cloture-annuelle.html","outils/amortissement.html"]],
    [/\b(recrut\w*|chomage|embauch\w*)\b/,["reperes/observatoire.html","outils/jours-ouvres.html"]],
    [/\b(factur\w*|plateformes?)\b.*\b(electroniqu\w*|recept\w*|emettre|recevoir|agree\w*)\b|\b(recevoir|emettre|reception)\b.*\bfactures?\b/,
      ["reperes/dossier-factures.html","reperes/facture-electronique.html","outils/facture-electronique.html"]],
    [/\b(ia|intelligence artificielle|confidentialite|chatgpt)\b/,["fiches/ia-au-cabinet.html"]],
    [/\b(agenda|calendrier|echeances|dsn)\b/,["reperes/agenda.html","reperes/calendrier-fiscal-2027.html"]],
    [/\b(interets|interet legal)\b/,["outils/interets-taux-legal.html"]],
    [/\b(tva|ht|ttc)\b/,["outils/tva-ht-ttc.html","outils/franchise-tva.html"]]
  ];
  function rechercher(index, requeteBrute, filtre) {
    var requete = normaliser(requeteBrute);
    var jetons = requete ? requete.split(" ") : [];
    var correspondances = [];
    var parcoursTrouve = parcours.find(function (p) { return p[0].test(requete); });
    for (var i = 0; i < index.length; i += 1) {
      var item = index[i];
      if (filtre && filtre !== "tout" && item.type !== filtre && !(filtre === "repere" && item.type === "video")) {
        continue;
      }
      var score = marquerScore(item, requete, jetons);
      if (parcoursTrouve) {
        var place = parcoursTrouve[1].indexOf(item.url);
        if (place >= 0) { score = Math.max(score, 9 - place); }
      }
      if (score > 0) {
        correspondances.push({ item: item, score: score });
      }
    }
    correspondances.sort(function (a, b) {
      if (b.score !== a.score) { return b.score - a.score; }
      return a.item.idx - b.item.idx;
    });
    return correspondances.map(function (c) { return c.item; });
  }

  function vider(noeud) {
    while (noeud.firstChild) {
      noeud.removeChild(noeud.firstChild);
    }
  }

  function creerCarte(item) {
    var article = document.createElement("article");
    article.className = "carte";

    var surtitre = document.createElement("p");
    surtitre.className = "surtitre";
    var etiquette = LABELS[item.type] || item.type;
    surtitre.textContent = item.rubrique ? etiquette + " · " + item.rubrique : etiquette;
    article.appendChild(surtitre);

    var h2 = document.createElement("h2");
    if (urlSure(item.url)) {
      var lien = document.createElement("a");
      lien.setAttribute("href", item.url);
      lien.textContent = item.titre;
      h2.appendChild(lien);
    } else {
      h2.textContent = item.titre;
    }
    article.appendChild(h2);

    if (item.resume) {
      var p = document.createElement("p");
      p.textContent = item.resume;
      article.appendChild(p);
    }
    return article;
  }

  // Chaque domaine contribue au plus une fois. Les résultats documentaires restent disponibles.
  function orienter(requete, filtre) {
    var box = document.getElementById("avis-guides");
    if (!box) return;
    vider(box);
    box.hidden = true;
    if (filtre !== "tout" || !requete.trim()) return;
    var sujets = [
      [/\b(micro|reel|independant|regime)\b/, "antoine", "Antoine", "Comparer les régimes selon vos charges", "micro-vs-reel"],
      [/\b(sasu|eurl|statut|societe)\b/, "antoine", "Antoine", "Comparer les statuts du dirigeant", "comparateur-statut-dirigeant"],
      [/\b(embauch\w*|salaires?|paie|recrut\w*|bulletin)\b/, "ines", "Inès", "Estimer le coût du poste", "salaire-brut-net-employeur"],
      [/\b(tresorerie|bfr|rentable|rentabilite|financement|embauch\w*)\b/, "hugo", "Hugo", "Tester la marge de trésorerie", "seuil-rentabilite-bfr"],
      [/\b(factures?|mentions?)\b/, "claire", "Claire", "Vérifier les mentions de facture", "controleur-mentions-facture"],
      [/\b(echeances?|calendrier|2027|facturation electronique)\b/, "auguste", "Auguste", "Préparer les échéances", "feuille-de-route-2027"]
    ];
    var noms = new Set();
    sujets.forEach(function (s) {
      if (!s[0].test(normaliser(requete)) || noms.has(s[1]) || noms.size >= 4) return;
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
      embauche: ["Embaucher", /embauch|recrut|salaire|salari[eé]|brut|paie\b|budget employeur/,
        "Quel montant voulez-vous expliquer ?",
        ["Le salaire ou le coût du poste", "Inès", "salaire-brut-net-employeur", "Choisissez votre point de départ, puis comparez le net et le coût complet sur la même période."],
        ["La trésorerie disponible", "Hugo", "seuil-rentabilite-bfr", "Ajoutez le coût du poste aux charges fixes et observez le nouveau point mort."],
        ["Le changement d’effectif", "Inès", "seuils-sociaux", "Comparez l’effectif actuel et le nouvel effectif."] ],
      statut: ["Choisir un statut", /micro|societe|sasu|statut|eurl|regime reel|independant/,
        "Quelles options souhaitez-vous comparer ?",
        ["Micro ou réel", "Antoine", "micro-vs-reel", "Gardez le chiffre d’affaires fixe et faites varier vos charges."],
        ["Micro, EURL ou SASU", "Antoine", "comparateur-statut-dirigeant", "Indiquez les charges, l’activité et la situation fiscale avant de comparer."],
        ["Salaire ou dividendes", "Hugo", "remuneration-dividendes", "Examinez séparément le coût pour la société et le revenu du dirigeant."] ],
      factures: ["Facturer", /factur|reglement|impaye|retard|creance|client ne paie/,
        "À quelle étape en êtes-vous ?",
        ["Avant l’envoi", "Claire", "controleur-mentions-facture", "Vérifiez les mentions présentes puis les exceptions propres au dossier."],
        ["À l’échéance", "Hugo", "delai-paiement", "Vérifiez la date de départ du délai dans le contrat."],
        ["Après un retard", "Hugo", "penalites-retard", "Relevez l’échéance et la date du règlement pour vérifier la durée du retard."],
        ["Passage à la facture électronique", "Auguste", "diagnostic-facture-electronique", "Distinguez le profil de votre entreprise et les opérations concernées."] ],
      tresorerie: ["Financer l’activité", /tresorerie|bfr|marge|rentab|financ|investi/,
        "Quelle hypothèse souhaitez-vous tester ?",
        ["Un client paie plus tard", "Hugo", "seuil-rentabilite-bfr", "Changez le délai client sans déplacer les échéances fournisseurs."],
        ["Un achat de matériel", "Antoine", "amortissement", "Précisez le prix et la date de mise en service. Distinguez amortissement et décaissement."] ],
      calendrier: ["Préparer les échéances", /echeance|2027|calendrier|agenda|date limite/,
        "Quelle échéance recherchez-vous ?",
        ["Le programme de l’entreprise", "Auguste", "feuille-de-route-2027", "Sélectionnez le profil de l’entreprise et vérifiez la première démarche."],
        ["La facturation électronique", "Auguste", "facture-electronique", "Choisissez la taille d’entreprise et distinguez réception et émission."],
        ["Le régime de TVA", "Antoine", "regime-tva-2027", "Vérifiez l’activité et le chiffre d’affaires des périodes demandées."] ]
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
      step.textContent = (viaAI ? "Suggestion de l’IA locale · " : "") + label + " · " + question;
      next.replaceChildren();
      choices.forEach(([title,guide,slug,instruction]) => {
        next.append(button(title, () => {
          stop();
          step.textContent = guide + " · " + instruction;
          const link = document.createElement("a");
          link.href = "outils/" + slug + ".html";
          link.textContent = "Ouvrir l’outil · " + title + " →";
          next.replaceChildren(link,button("Autre hypothèse", () => select(key,false)));
          link.focus();
        }));
      });
      next.firstChild.focus();
    }
    function refresh() {
      stop();
      const q = window.EA_RECHERCHE_UI.normaliser(field.value);
      const matches = names.filter(k => topics[k][1].test(q));
      const all = document.querySelector('[data-filtre="tout"]');
      box.hidden = !q || (all && all.getAttribute("aria-pressed") !== "true") ||
        (!matches.length && !available && !!document.querySelector("#resultats-recherche a"));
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
        else step.textContent = "Aucun thème certain. Choisissez un sujet ci-dessus.";
      } catch (_) {
        if (token === generation) step.textContent = "IA locale indisponible. Les choix ci-dessus restent accessibles.";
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
      if (qInit) { champ.value = qInit; }
      if (tInit && (tInit === "tout" || LABELS[tInit])) { filtreActif = tInit; }
    }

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
      if (suivant !== true) { guider(requete.trim().length > 2 && resultats[0]); }

      if (!resultats.length) {
        statut.textContent = document.getElementById("avis-guides") && !document.getElementById("avis-guides").hidden
          ? "Plusieurs sujets repérés. Suivez les étapes proposées ou précisez votre question."
          : "Aucun résultat pour cette recherche. Essayez un autre terme ou affichez tous les types de contenu.";
        return;
      }

      var pluriel = resultats.length > 1 ? "résultats" : "résultat";
      statut.textContent = resultats.length + " " + pluriel + (requete.trim() ? " pour « " + requete.trim() + " »." : " disponibles sur le site.");

      var fragment = document.createDocumentFragment();
      var fin = suite ? Math.min(limite, resultats.length) : resultats.length;
      if (suite && fin < resultats.length) {
        suite.hidden = false;
        suite.textContent = "Afficher la suite (" + (resultats.length - fin) + " restants)";
        statut.textContent += " Les " + fin + " premiers sont affichés.";
      }
      for (var i = 0; i < fin; i += 1) {
        fragment.appendChild(creerCarte(resultats[i]));
      }
      conteneur.appendChild(fragment);
      if (suivant === true && conteneur.children[limite - 12]) {
        var lien = conteneur.children[limite - 12].querySelector("a");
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
  }

  window.EA_RECHERCHE_UI = {
    normaliser: normaliser,
    preparer: preparer,
    rechercher: rechercher
  };

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
