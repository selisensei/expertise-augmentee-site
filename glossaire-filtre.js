/* Filtre instantané du glossaire : 100 % DOM pur, sans cookie, sans stockage local, sans appel réseau. */
(function () {
  "use strict";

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

  function correspondEntree(entree, jetons, lettre) {
    if (lettre && String(entree.lettre || "").toUpperCase() !== lettre) {
      return false;
    }
    if (!jetons.length) {
      return true;
    }
    var cible = entree.index !== undefined
      ? entree.index
      : normaliser((entree.terme || "") + " " + (entree.definition || ""));
    for (var i = 0; i < jetons.length; i += 1) {
      if (cible.indexOf(jetons[i]) === -1) {
        return false;
      }
    }
    return true;
  }

  function filtrerEntrees(entrees, requeteBrute, lettreBrute) {
    if (!Array.isArray(entrees)) {
      return [];
    }
    var requete = normaliser(requeteBrute);
    var jetons = requete ? requete.split(" ") : [];
    var lettre = String(lettreBrute || "").trim().toUpperCase();
    var out = [];
    for (var i = 0; i < entrees.length; i += 1) {
      if (correspondEntree(entrees[i], jetons, lettre)) {
        out.push(entrees[i]);
      }
    }
    return out;
  }

  var api = {
    normaliser: normaliser,
    correspondEntree: correspondEntree,
    filtrerEntrees: filtrerEntrees
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.EA_GLOSSAIRE = api;
  }
  if (typeof document === "undefined") {
    return;
  }

  function initialiser() {
    var barre = document.querySelector(".glossaire-filtre");
    if (!barre) {
      return;
    }
    var champ = barre.querySelector("#glossaire-recherche");
    var boutonReset = barre.querySelector("#glossaire-reset");
    var compteur = barre.querySelector(".glossaire-compteur");
    var boutonsLettre = Array.prototype.slice.call(barre.querySelectorAll("[data-filtre-lettre]"));
    var messageVide = document.getElementById("glossaire-vide");
    var navLettres = document.querySelector("nav.lettres");

    var listes = Array.prototype.slice.call(document.querySelectorAll("dl.glossaire"));
    var groupes = [];
    var entrees = [];

    for (var i = 0; i < listes.length; i += 1) {
      var dl = listes[i];
      var lettreGroupe = String(dl.getAttribute("data-lettre") || "").toUpperCase();
      var titre = lettreGroupe
        ? document.querySelector('h2[data-lettre="' + lettreGroupe + '"]')
        : null;
      var enfants = Array.prototype.slice.call(dl.children);
      var pairesGroupe = [];
      for (var j = 0; j < enfants.length; j += 1) {
        var noeud = enfants[j];
        if (!noeud.tagName || noeud.tagName.toUpperCase() !== "DT") {
          continue;
        }
        var dd = noeud.nextElementSibling;
        if (!dd || !dd.tagName || dd.tagName.toUpperCase() !== "DD") {
          dd = null;
        }
        var terme = noeud.getAttribute("data-terme") || noeud.textContent || "";
        var lettre = String(noeud.getAttribute("data-lettre") || lettreGroupe || "").toUpperCase();
        var definition = dd ? (dd.textContent || "") : "";
        var item = {
          dt: noeud,
          dd: dd,
          terme: terme,
          lettre: lettre,
          definition: definition,
          index: normaliser(terme + " " + definition)
        };
        entrees.push(item);
        pairesGroupe.push(item);
      }
      groupes.push({
        dl: dl,
        titre: titre,
        lettre: lettreGroupe,
        paires: pairesGroupe
      });
    }

    if (!entrees.length) {
      return;
    }

    var lettreActive = "";

    function majBoutonsLettre() {
      for (var k = 0; k < boutonsLettre.length; k += 1) {
        var b = boutonsLettre[k];
        var val = String(b.getAttribute("data-filtre-lettre") || "").toUpperCase();
        b.setAttribute("aria-pressed", val === lettreActive ? "true" : "false");
      }
    }

    function appliquer() {
      var requete = champ ? normaliser(champ.value) : "";
      var jetons = requete ? requete.split(" ") : [];
      var visibles = 0;

      for (var g = 0; g < groupes.length; g += 1) {
        var grp = groupes[g];
        var visiblesGroupe = 0;
        for (var p = 0; p < grp.paires.length; p += 1) {
          var item = grp.paires[p];
          var ok = correspondEntree(item, jetons, lettreActive);
          item.dt.hidden = !ok;
          if (item.dd) {
            item.dd.hidden = !ok;
          }
          if (ok) {
            visibles += 1;
            visiblesGroupe += 1;
          }
        }
        grp.dl.hidden = visiblesGroupe === 0;
        if (grp.titre) {
          grp.titre.hidden = visiblesGroupe === 0;
        }
      }

      if (compteur) {
        if (visibles === 0) {
          compteur.textContent = "Aucun terme affiché sur " + entrees.length + ".";
        } else if (visibles === 1) {
          compteur.textContent = "1 terme affiché sur " + entrees.length;
        } else if (visibles === entrees.length) {
          compteur.textContent = visibles + " termes affichés";
        } else {
          compteur.textContent = visibles + " termes affichés sur " + entrees.length;
        }
      }

      if (messageVide) {
        messageVide.hidden = visibles > 0;
      }
      if (boutonReset) {
        boutonReset.hidden = !(requete || lettreActive);
      }
      majBoutonsLettre();
    }

    function reinitialiser(focusChamp) {
      if (champ) {
        champ.value = "";
      }
      lettreActive = "";
      appliquer();
      if (focusChamp && champ && typeof champ.focus === "function") {
        champ.focus();
      }
    }

    if (champ) {
      champ.addEventListener("input", appliquer);
      champ.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && (champ.value || lettreActive)) {
          ev.preventDefault();
          reinitialiser(false);
        }
      });
    }

    for (var bIdx = 0; bIdx < boutonsLettre.length; bIdx += 1) {
      (function (bouton) {
        bouton.addEventListener("click", function () {
          var val = String(bouton.getAttribute("data-filtre-lettre") || "").toUpperCase();
          lettreActive = val === lettreActive ? "" : val;
          appliquer();
        });
      })(boutonsLettre[bIdx]);
    }

    if (boutonReset) {
      boutonReset.addEventListener("click", function () {
        reinitialiser(true);
      });
    }

    window.addEventListener("hashchange", function () {
      var cibleId = String(window.location.hash || "").replace(/^#/, "");
      if (!cibleId) {
        return;
      }
      var cible = document.getElementById(cibleId);
      if (cible && cible.hidden) {
        reinitialiser(false);
      }
    });

    if (navLettres) {
      navLettres.hidden = true;
    }
    barre.hidden = false;
    appliquer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialiser);
  } else {
    initialiser();
  }
})();
