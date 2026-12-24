/* Le champ de recherche de outils/index.html : un point de départ tiré de window.EA_GRAPHE, puis la liste filtrée.
   Tout se passe dans la page. Pure DOM, 0 cookie. */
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
    var vides = { le: 1, la: 1, les: 1, un: 1, une: 1, des: 1, de: 1, du: 1, et: 1, ou: 1, en: 1, au: 1, aux: 1, pour: 1, sur: 1, par: 1, dans: 1, mon: 1, ma: 1, mes: 1, son: 1, sa: 1, ses: 1, je: 1, qui: 1, que: 1,
      vous: 1, votre: 1, vos: 1, il: 1, est: 1, ce: 1, se: 1, quel: 1, quelle: 1, comment: 1, avec: 1, ai: 1, faire: 1, faut: 1, avoir: 1,
      ne: 1, pas: 1, me: 1, vais: 1, dois: 1, doit: 1, peux: 1, puis: 1, suis: 1, on: 1 };
    return normaliser(texte).split(" ").filter(function (w) { return w.length >= 2 && !vides[w]; });
  }
  /* Mots courants et leur équivalent dans la liste (repris de l'ancien champ « Quel calcul souhaitez-vous faire »). */
  var TERMES = { impayes: "retard", impaye: "retard", bilan: "comptabilite", vehicule: "kilometriques", voiture: "kilometriques",
    cac: "commissaire", is: "impot", jours: "ouvres", facturation: "facture" };

  function contient(texte, mot) {
    var racine = mot.length > 4 ? mot.replace(/[sx]$/, "") : mot;
    return (" " + texte).indexOf(" " + racine) !== -1;
  }
  /* Le mot entier, sans la marque du pluriel : « paie » ne vaut ni « payer » ni « paiement ». */
  function entier(texte, mot) {
    var racine = mot.length > 4 ? mot.replace(/[sx]$/, "") : mot;
    return new RegExp("(^| )" + racine.replace(/[^a-z0-9]/g, "\\$&") + "[sx]?( |$)").test(texte);
  }
  /* Les lignes à garder : celles qui répondent au plus grand nombre de mots de la question. Sans mot utile, toutes. */
  /* « Paie » désigne aussi un sujet entier : ses simulateurs passent avant « un client paie en retard ». `sujets` : le titre du groupe
     de chaque ligne. */
  var NOMS_DE_SUJET = { paie: 1, paies: 1 };
  function choisir(textes, requete, sujets) {
    var mots = tokens(requete), haut = 0;
    if (!mots.length) { return textes.map(function () { return true; }); }
    /* Un mot court que la liste écrit en entier ne se cherche plus par son début. */
    var exacts = mots.map(function (m) { return m.length < 6 && textes.some(function (t) { return entier(t, m); }); });
    var notes = textes.map(function (t, k) {
      /* Le mot écrit compte double de son équivalent : « IS » trouve l'impôt sur les sociétés avant les autres impôts. */
      var n = mots.reduce(function (somme, m, i) {
        if (sujets && Object.prototype.hasOwnProperty.call(NOMS_DE_SUJET, m) && entier(sujets[k], m.replace(/s$/, ""))) { return somme + 3; }
        return somme + ((exacts[i] ? entier(t, m) : contient(t, m)) ? 2 : (Object.prototype.hasOwnProperty.call(TERMES, m) && contient(t, TERMES[m]) ? 1 : 0));
      }, 0);
      haut = Math.max(haut, n);
      return n;
    });
    return notes.map(function (n) { return haut > 0 && n === haut; });
  }
  function compter(n) {
    return n ? n + (n === 1 ? " outil disponible" : " outils disponibles") : "Aucun outil trouvé. Essayez un autre mot, ou affichez tous les outils.";
  }

  function scorifier(graphe, requete, limite) {
    var mots = tokens(requete);
    if (!mots.length || !Array.isArray(graphe)) { return []; }
    var res = [];
    graphe.forEach(function (sit) {
      var champ = normaliser((sit.etiquette || "") + " " + (sit.mots || "") + " " + (sit.outil_titre || ""));
      var motsChamp = champ.split(" ");
      var score = 0;
      mots.forEach(function (m) {
        if (motsChamp.indexOf(m) !== -1) { score += 4; }
        else if (contient(champ, m)) { score += 2; }
        else if (m.length >= 4 && motsChamp.some(function (w) { return w.indexOf(m.slice(0, 4)) === 0; })) { score += 1; }
      });
      /* Un seul début de mot ressemblant ne suffit pas : mieux vaut ne rien proposer qu'une page sans rapport. */
      if (score > 1) { res.push({ situation: sit, score: score }); }
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, limite || 2);
  }
  /* Le point de départ proposé : la meilleure situation dont l'outil fait partie des lignes gardées ; à égalité, l'outil le plus haut
     dans la liste. Si la liste répond déjà sans elle, aucune proposition : une page sans rapport ferait perdre du temps. */
  function proposer(graphe, requete, pages) {
    var trouves = scorifier(graphe, requete, 99);
    if (!pages.length) { return trouves.length ? trouves[0].situation : null; }
    trouves = trouves.filter(function (x) { return pages.indexOf(relier(x.situation.outil_url)) !== -1; });
    trouves = trouves.filter(function (x) { return x.score === trouves[0].score; });
    trouves.sort(function (a, b) { return pages.indexOf(relier(a.situation.outil_url)) - pages.indexOf(relier(b.situation.outil_url)); });
    return trouves.length ? trouves[0].situation : null;
  }

  var api = { normaliser: normaliser, scorifier: scorifier, choisir: choisir, proposer: proposer, compter: compter };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ORIENTATION = api; }
  if (typeof document === "undefined") { return; }

  function relier(url) {
    return url.indexOf("outils/") === 0 ? url.slice(7) : "../" + url;
  }

  /* Ce que le lien apporte, d'après la rubrique où il mène. */
  function role(url) {
    return { fiches: "Les étapes à suivre", reperes: "Les étapes à suivre", comparatifs: "Pour comparer", comparateur: "Pour comparer",
      simulations: "Des montants déjà calculés", kits: "Pour écrire à vos clients" }[url.split("/")[0]] || "Pour comprendre";
  }

  function boot() {
    var champ = document.getElementById("orient-requete");
    var zone = document.getElementById("orient-resultat");
    var btnEff = document.getElementById("orient-effacer");
    var graphe = window.EA_GRAPHE || [];
    if (!champ || !zone || !graphe.length) { return; }

    var listes = Array.prototype.slice.call(document.querySelectorAll("main ul.outils"));
    var puces = Array.prototype.slice.call(document.querySelectorAll("button[data-orient-exemple]"));
    var compte = document.getElementById("orient-compte"), dire;
    var lignes = [];
    listes.forEach(function (ul) {
      var groupe = ul.previousElementSibling, sujet = groupe ? normaliser(groupe.textContent) : "";
      Array.prototype.slice.call(ul.children).forEach(function (li) {
        var a = li.querySelector("a"), nom = a.querySelector("strong"), texte = a.querySelector(".vt-texte");
        lignes.push({ li: li, sujet: sujet, page: a.getAttribute("href"),
          texte: normaliser(nom.textContent + " " + (texte ? texte.textContent : a.textContent) + " " + (li.getAttribute("data-mots") || "")) });
      });
    });

    function filtrerCatalogue(q, garde, page) {
      var n = 0;
      lignes.forEach(function (l, i) {
        var ok = garde[i] || l.page === page;   /* le simulateur proposé reste toujours dans la liste */
        l.li.hidden = !ok;
        if (ok) { n += 1; }
        /* Une carte trouvée s'affiche tout de suite : elle n'attend pas l'apparition au défilement de motion.js. */
        if (q) { l.li.classList.remove("ea-reveler"); }
      });
      listes.forEach(function (ul) {
        var vide = !Array.prototype.some.call(ul.children, function (li) { return !li.hidden; }), h2 = ul.previousElementSibling;
        if (h2 && h2.tagName === "H2") { h2.hidden = vide; }
        ul.hidden = vide;
      });
      /* Le compte s'écrit une fois la frappe terminée : le lecteur d'écran ne l'entend qu'une fois. */
      clearTimeout(dire);
      dire = setTimeout(function () { compte.textContent = q ? compter(n) : ""; }, 700);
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
      var garde = choisir(lignes.map(function (l) { return l.texte; }), texte, lignes.map(function (l) { return l.sujet; }));
      var top = texte ? proposer(graphe, texte, lignes.filter(function (l, i) { return garde[i]; }).map(function (l) { return l.page; })) : null;
      zone.replaceChildren();
      zone.hidden = !top;
      filtrerCatalogue(texte, garde, top ? relier(top.outil_url) : "");
      setAuguste(!texte ? "neutre" : (top ? "trouve" : "cherche"));
      if (!top) { return; }

      var titre = document.createElement("p"), liens = document.createElement("div");
      titre.className = "orientateur-titre-res";
      titre.textContent = top.etiquette;
      liens.className = "orientateur-suite";
      [["", top.outil_titre, top.outil_url, "bouton"], [role(top.fiche_url), top.fiche_titre, top.fiche_url, ""],
        [role(top.dossier_url), top.dossier_titre, top.dossier_url, ""]].forEach(function (e) {
        var a = document.createElement("a");
        a.href = relier(e[2]);
        if (e[3]) {
          a.className = e[3];
          a.textContent = e[1] + " →";
          liens.appendChild(a);
          return;
        }
        var ligne = document.createElement("p"), genre = document.createElement("span");
        genre.textContent = e[0] + "\u202f: ";
        a.textContent = e[1];
        ligne.append(genre, a);
        liens.appendChild(ligne);
      });
      zone.append(titre, liens);
    }

    function vider() {
      champ.value = "";
      puces.forEach(function (p) { p.setAttribute("aria-pressed", "false"); });
      afficher("");
    }
    champ.addEventListener("input", function () {
      puces.forEach(function (p) { p.setAttribute("aria-pressed", String(p.getAttribute("data-orient-exemple") === champ.value)); });
      afficher(champ.value);
    });
    if (btnEff) {
      btnEff.addEventListener("click", function () { vider(); champ.focus(); });
    }
    /* Un lien vers un groupe (#salaries-et-paie) doit le trouver même si la liste est filtrée. */
    window.addEventListener("hashchange", vider);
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
