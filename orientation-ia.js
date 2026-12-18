/* Orientateur métier intelligent sur outils/index.html. Scoring lexical local sur window.EA_GRAPHE. Pure DOM, 0 cookie. */
(function () {
  "use strict";
  function normaliser(texte) {
    return String(texte || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9€%]+/g, " ")
      .trim();
  }
  function tokens(texte) {
    var vides = { le: 1, la: 1, les: 1, un: 1, une: 1, des: 1, de: 1, du: 1, et: 1, ou: 1, en: 1, au: 1, aux: 1, pour: 1, sur: 1, par: 1, dans: 1, mon: 1, ma: 1, mes: 1, son: 1, sa: 1, ses: 1, client: 1, je: 1, qui: 1, que: 1 };
    return normaliser(texte).split(" ").filter(function (w) { return w.length >= 2 && !vides[w]; });
  }
  function scorifier(graphe, requete) {
    var mots = tokens(requete);
    if (!mots.length || !Array.isArray(graphe)) { return []; }
    var res = [];
    graphe.forEach(function (sit) {
      var champ = normaliser((sit.etiquette || "") + " " + (sit.mots || "") + " " + (sit.outil_titre || ""));
      var motsChamp = champ.split(" ");
      var score = 0;
      mots.forEach(function (m) {
        if (motsChamp.indexOf(m) !== -1) { score += 4; }
        else if (champ.indexOf(m) !== -1) { score += 2; }
        else if (m.length >= 4 && motsChamp.some(function (w) { return w.indexOf(m.slice(0, 4)) === 0; })) { score += 1; }
      });
      if (score > 0) { res.push({ situation: sit, score: score }); }
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, 2);
  }

  var api = { normaliser: normaliser, scorifier: scorifier };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ORIENTATION = api; }
  if (typeof document === "undefined") { return; }

  function relier(url) {
    return url.indexOf("outils/") === 0 ? url.slice(7) : "../" + url;
  }

  function boot() {
    var champ = document.getElementById("orient-requete");
    var zone = document.getElementById("orient-resultat");
    var btnEff = document.getElementById("orient-effacer");
    var graphe = window.EA_GRAPHE || [];
    if (!champ || !zone || !graphe.length) { return; }

    var listes = Array.prototype.slice.call(document.querySelectorAll("main ul.outils"));
    var puces = Array.prototype.slice.call(document.querySelectorAll("button[data-orient-exemple]"));

    function filtrerCatalogue(q) {
      var mots = tokens(q);
      listes.forEach(function (ul) {
        var visibles = 0;
        Array.prototype.slice.call(ul.querySelectorAll("li")).forEach(function (li) {
          var t = normaliser(li.textContent);
          var ok = !mots.length || mots.some(function (m) { return t.indexOf(m) !== -1; });
          li.hidden = !ok;
          if (ok) { visibles += 1; }
        });
        var h2 = ul.previousElementSibling;
        if (h2 && h2.tagName === "H2") { h2.hidden = visibles === 0; }
        ul.hidden = visibles === 0;
      });
    }

    var augusteImg = document.querySelector(".orientateur-mascotte");
    function setAuguste(expr) {
      if (!augusteImg) { return; }
      var cible = expr === "neutre" ? "../mascottes/auguste.webp" : ("../mascottes/expr/auguste-" + expr + ".webp");
      if (augusteImg.getAttribute("src") === cible) { return; }
      augusteImg.src = cible;
      augusteImg.classList.remove("ea-pop-actif");
      void augusteImg.offsetWidth;
      augusteImg.classList.add("ea-pop-actif");
    }

    function afficher(q) {
      var texte = String(q || "").trim();
      if (btnEff) { btnEff.hidden = !texte; }
      var matches = scorifier(graphe, texte);
      if (!matches.length) {
        zone.hidden = true;
        zone.replaceChildren();
        filtrerCatalogue(texte);
        setAuguste(texte ? "cherche" : "neutre");
        return;
      }
      setAuguste("trouve");
      var top = matches[0].situation;
      zone.replaceChildren();

      var titre = document.createElement("p");
      titre.className = "orientateur-titre-res";
      titre.textContent = "Parcours recommandé : " + top.etiquette;

      var grille = document.createElement("div");
      grille.className = "orientateur-trio";

      var etapes = [
        { num: "1 · Chiffrer", titre: top.outil_titre, meta: top.repere_valeur ? ("Repère vérifié : " + top.repere_valeur) : "Calcul local instantané", href: relier(top.outil_url) },
        { num: "2 · Sécuriser", titre: top.fiche_titre, meta: "Méthode, pièces et contrôles", href: relier(top.fiche_url) },
        { num: "3 · Décider", titre: top.dossier_titre, meta: "Vue d’ensemble et sources", href: relier(top.dossier_url) }
      ];
      etapes.forEach(function (e) {
        var a = document.createElement("a");
        a.className = "orientateur-carte";
        a.href = e.href;
        var k = document.createElement("span");
        k.className = "orientateur-etape";
        k.textContent = e.num;
        var st = document.createElement("strong");
        st.textContent = e.titre;
        var m = document.createElement("span");
        m.className = "note";
        m.textContent = e.meta;
        a.append(k, st, m);
        grille.appendChild(a);
      });

      zone.append(titre, grille);
      zone.hidden = false;
      filtrerCatalogue(texte);
    }

    champ.addEventListener("input", function () { afficher(champ.value); });
    if (btnEff) {
      btnEff.addEventListener("click", function () {
        champ.value = "";
        puces.forEach(function (p) { p.setAttribute("aria-pressed", "false"); });
        afficher("");
        champ.focus();
      });
    }
    puces.forEach(function (p) {
      p.addEventListener("click", function () {
        puces.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        p.setAttribute("aria-pressed", "true");
        champ.value = p.getAttribute("data-orient-exemple") || "";
        afficher(champ.value);
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
