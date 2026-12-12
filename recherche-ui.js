/* Recherche instantanée côté client sur window.EA_RECHERCHE. Zéro requête réseau, zéro cookie, rendu DOM sûr. */
(function () {
  "use strict";

  var LABELS = {
    publication: "Publication",
    outil: "Outil",
    fiche: "Fiche pratique",
    repere: "Repère",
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
      if (filtre && filtre !== "tout" && item.type !== filtre) {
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
      var resultats = rechercher(index, requete, filtreActif);
      vider(conteneur);
      if (suivant !== true) { guider(requete.trim().length > 2 && resultats[0]); }

      if (!resultats.length) {
        statut.textContent = "Aucun résultat pour cette recherche. Essayez un autre terme ou affichez tous les types de contenu.";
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
