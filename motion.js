/* Mouvement du site : barre de progression, apparition au défilement, sommaire et pastille « Dans cette page ». DOM pur, rien d'enregistré. */
(function () {
  "use strict";

  /* L'ancre d'un intertitre : son texte sans accent ni numéro d'ordre, 40 caractères au plus, unique dans la page. */
  function ancre(texte, existe) {
    var base = String(texte).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^[-0-9]+/, "").slice(0, 40).replace(/-+$/, "") || "partie";
    var id = base, n = 2;
    while (existe(id)) { id = base + "-" + n; n += 1; }
    return id;
  }

  /* Le rang du dernier intertitre passé au-dessus de la limite (-1 avant le premier). `hauts` : leurs positions, dans l'ordre. */
  function rang(hauts, limite) {
    var i, r = -1;
    for (i = 0; i < hauts.length; i += 1) { if (hauts[i] <= limite) { r = i; } }
    return r;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { ancre: ancre, rang: rang }; }
  if (typeof document === "undefined") { return; }

  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Barre de progression (2 px) sur toute page longue. Son mouvement est écrit en CSS.
  //    Une analyse a déjà la sienne (lecture.js) : jamais deux barres. L'accueil et les simulateurs n'en ont pas.
  function initProgression() {
    var main = document.querySelector("main");
    if (!main || document.body.classList.contains("mode-embed")) { return; }
    if (document.querySelector("article.publication, .redaction, .atelier-simulateur")) { return; }
    if (main.offsetHeight < 2 * window.innerHeight) { return; }
    var barre = document.createElement("div");
    barre.className = "barre-progression";
    barre.setAttribute("aria-hidden", "true");
    document.body.prepend(barre);
  }

  // 2. Apparition au défilement (tout reste visible sans JS). Le navigateur qui sait animer au défilement le fait en CSS,
  //    avec la même liste (style.css, « Le corps de la page ») : ce repli ne sert qu'aux autres, jamais les deux à la fois.
  function initRevelations() {
    if (reduit || typeof IntersectionObserver === "undefined") { return; }
    if (window.CSS && CSS.supports && CSS.supports("animation-timeline: view()")) { return; }
    var corps = "";
    try {   // un navigateur sans « :has() » garde les blocs en place, sans erreur
      if (document.querySelector("main:not(:has(.atelier-simulateur, .chemin))")) {
        corps = "main > h2, main > aside.decider, main > section:not(.univers-hero), main > .table-defilante, main > .bloc, main > details, main > dl, ";
      }
    } catch (e) { corps = ""; }
    var selecteur = corps + "main .checklist > li, main .grille > *, ul.outils > li, .comp-synthese, .bilan-conformite, .orientateur-ia";
    var els = Array.prototype.slice.call(document.querySelectorAll(selecteur));
    if (!els.length) { return; }
    document.documentElement.classList.add("ea-motion-pret");
    var io = new IntersectionObserver(function (entries) {
      var ordre = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        var el = entry.target;
        el.style.setProperty("--ea-delai", Math.min(ordre * 45, 225) + "ms");
        el.classList.add("ea-visible");
        io.unobserve(el);
        ordre += 1;
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });

    els.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        el.classList.add("ea-visible");
      } else {
        el.classList.add("ea-reveler");
        io.observe(el);
      }
    });
  }

  // 3. « Dans cette page » : sur une longue page, une pastille dit la partie en cours et ouvre la liste des parties.
  function initRepere() {
    var main = document.querySelector("main");
    if (!main || typeof IntersectionObserver === "undefined") { return; }
    if (/mode-embed|mode-presentation|vue-client/.test(document.documentElement.className + " " + document.body.className)) { return; }
    if (document.querySelector(".rail-article, .rp-sauts, .atelier-simulateur, .redaction")) { return; }
    var titres = Array.prototype.filter.call(main.querySelectorAll("h2"), function (h) {
      return h.getClientRects().length && h.textContent.trim() && !h.closest(".tete-page, aside, nav, details, dialog, .sr-only");
    });
    if (titres.length < 4) { return; }

    var nav = document.createElement("nav"), bouton = document.createElement("button"), liste = document.createElement("ol");
    var lu = document.createElement("span"), titre = document.createElement("span"), portrait = document.querySelector(".tete-guide img, .univers-hero .univers-portrait");
    nav.className = "repere-lecture";
    nav.setAttribute("aria-label", "Dans cette page");
    nav.hidden = true;
    bouton.type = "button";
    bouton.setAttribute("aria-expanded", "false");
    bouton.setAttribute("aria-controls", "repere-liste");
    liste.id = "repere-liste";
    liste.hidden = true;
    if (portrait) {
      var image = document.createElement("img");
      image.src = portrait.getAttribute("src");
      image.alt = "";
      image.width = 28;
      image.height = 28;
      bouton.appendChild(image);
    }
    lu.className = "sr-only";
    titre.className = "repere-titre";
    bouton.appendChild(lu);
    bouton.appendChild(titre);
    var poses = [];
    titres.forEach(function (h) {
      // Dans le glossaire, l'ancre est sur la section : le titre, collé en haut, n'a plus de place fixe où sauter.
      var section = h.parentNode.tagName === "SECTION" && h.parentNode.firstElementChild === h ? h.parentNode.id : "";
      if (!h.id && !section) {
        h.id = ancre(h.textContent, function (id) { return !!document.getElementById(id); });
        poses.push(h.id);
      }
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = "#" + (h.id || section);
      a.textContent = h.textContent.trim();
      li.appendChild(a);
      liste.appendChild(li);
    });
    nav.appendChild(bouton);
    nav.appendChild(liste);
    document.body.appendChild(nav);
    var liens = liste.querySelectorAll("a");

    // Un lien reçu vers une partie dont l'ancre vient d'être posée : le navigateur n'a pas pu y aller seul.
    var voulu = "";
    try { voulu = decodeURIComponent(window.location.hash.slice(1)); } catch (e) { voulu = ""; }
    if (voulu && poses.indexOf(voulu) >= 0) { document.getElementById(voulu).scrollIntoView(); }

    var courant = "", vides = false;
    function suivre() {
      // Une partie qu'un filtre a cachée n'est ni passée ni proposée : elle quitte les deux listes et le compte.
      var montres = titres.map(function (h) { return h.getClientRects().length > 0; });
      var r = rang(titres.map(function (h, i) { return montres[i] ? h.getBoundingClientRect().top : Infinity; }), window.innerHeight * 0.3);
      var etat = r + "|" + montres.join();
      if (etat === courant) { return; }
      courant = etat;
      var total = montres.filter(Boolean).length, place = montres.slice(0, r + 1).filter(Boolean).length;
      vides = total < 1;
      montres.forEach(function (montre, i) { liste.children[i].hidden = copie.children[i].hidden = !montre; });
      lu.textContent = r < 0 ? "" : "Partie " + place + " sur " + total + " : ";
      titre.textContent = r < 0 ? "Dans cette page" : titres[r].textContent.trim();
      bouton.style.setProperty("--part", (r < 0 ? 0 : Math.round(100 * place / total)) + "%");
      Array.prototype.forEach.call(liens, function (a, i) {
        [a, liensSuivis[i]].forEach(function (lien) {
          if (i === r) { lien.setAttribute("aria-current", "true"); } else { lien.removeAttribute("aria-current"); }
        });
        liensSuivis[i].classList.toggle("est-lu", i < r);
      });
    }
    // Sur grand écran, la même liste suit la lecture dans la marge de droite.
    var suivi = document.createElement("div"), cadre = document.createElement("nav"), copie = document.createElement("ol"), intitule = document.createElement("p");
    suivi.className = "sommaire-suivi est-ecarte";
    cadre.setAttribute("aria-label", "Sommaire de la page");
    intitule.className = "sommaire-titre";
    if (portrait) { intitule.appendChild(bouton.querySelector("img").cloneNode()); }
    intitule.appendChild(document.createTextNode("Dans cette page"));
    Array.prototype.forEach.call(liste.children, function (li) { copie.appendChild(li.cloneNode(true)); });
    cadre.appendChild(intitule);
    cadre.appendChild(copie);
    suivi.appendChild(cadre);
    main.insertBefore(suivi, main.firstChild);
    var liensSuivis = copie.querySelectorAll("a");

    // La zone suivie remonte jusqu'au début de la page : un saut d'écran entier est vu aussi.
    var guet = new IntersectionObserver(suivre, { rootMargin: "1000000px 0px -70% 0px", threshold: [0, 1] });
    titres.forEach(function (h) { guet.observe(h); });
    suivre();

    function fermer(retour) {
      liste.hidden = true;
      bouton.setAttribute("aria-expanded", "false");
      if (retour) { bouton.focus(); }
    }
    bouton.addEventListener("click", function () {
      var ouvrir = liste.hidden;
      liste.hidden = !ouvrir;
      bouton.setAttribute("aria-expanded", ouvrir ? "true" : "false");
    });
    liste.addEventListener("click", function (e) { if (e.target.closest("a")) { fermer(false); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !liste.hidden) { fermer(true); } });
    document.addEventListener("click", function (e) { if (!liste.hidden && !nav.contains(e.target)) { fermer(false); } });

    // La pastille paraît quand le bandeau a quitté l'écran et s'efface devant le pied de page.
    var tete = document.querySelector(".tete-page, .univers-hero"), pied = document.querySelector("footer.pied");
    var teteVue = !!tete, piedVu = false;
    function montrer() {
      var cache = vides || teteVue || piedVu || (suivi.getClientRects().length > 0 && !suivi.classList.contains("est-ecarte"));
      if (nav.hidden === cache) { return; }
      nav.hidden = cache;
      if (cache) { fermer(false); }
    }
    if (tete) { new IntersectionObserver(function (e) { teteVue = e[e.length - 1].isIntersecting; montrer(); }).observe(tete); }
    if (pied) { new IntersectionObserver(function (e) { piedVu = e[e.length - 1].isIntersecting; montrer(); }).observe(pied); }
    placerSommaire(main, suivi, titres, montrer, suivre);
    montrer();
  }

  /* Ce qui remplit la marge de droite : un bloc peint, un tableau, une image, un champ, ou un titre assez long pour l'atteindre. */
  function depasse(el, boite, gauche) {
    var nom = el.tagName, plage, s;
    if (!boite.width || boite.right <= gauche) { return false; }
    if (/^(TABLE|FIGURE|IMG|SVG|INPUT|BUTTON|SELECT|DETAILS|VIDEO|CANVAS)$/i.test(nom)) { return true; }
    if (/^(P|H2|H3|H4|LI|A|SPAN|STRONG|DD|DT)$/.test(nom)) {
      plage = document.createRange();
      plage.selectNodeContents(el);
      if (plage.getBoundingClientRect().right > gauche) { return true; }
    }
    s = getComputedStyle(el);
    return s.backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(s.borderRightWidth) > 0;
  }

  // Le sommaire part de la première partie et s'écarte tant qu'un bloc large est à sa hauteur.
  function placerSommaire(main, suivi, titres, changer, suivre) {
    var cadre = suivi.firstChild, vus = [], garde = null, attente = 0;
    /* Les blocs qui atteignent la marge. On descend seulement dans ce qui l'atteint, et jamais dans un bloc déjà retenu :
       un barème ou un glossaire entier se mesure sans lire chaque case ni chaque définition. */
    function relever(parent, gauche, larges) {
      Array.prototype.forEach.call(parent.children, function (el) {
        if (el === suivi || el.matches(".tete-page, .univers-hero")) { return; }
        var boite = el.getBoundingClientRect();
        if (boite.width && boite.right <= gauche) { return; }
        if (depasse(el, boite, gauche)) { larges.push({ el: el, haut: boite.top, bas: boite.bottom }); } else { relever(el, gauche, larges); }
      });
    }
    function poser() {
      suivre();
      if (garde) { garde.disconnect(); }
      vus = [];
      if (!suivi.getClientRects().length) { suivi.classList.add("est-ecarte"); changer(); return; }
      var premier = titres.find(function (h) { return h.getClientRects().length; });
      if (!premier) { suivi.classList.add("est-ecarte"); changer(); return; }
      var origine = main.getBoundingClientRect().top, fin = main.offsetHeight, haut = (main.querySelector("aside.decider") || premier).getBoundingClientRect().top - origine;
      var hauteur = cadre.offsetHeight + 24, larges = [];
      var gauche = suivi.getBoundingClientRect().left - 12, marge = 112, bas = Math.max(0, window.innerHeight - marge - hauteur);
      garde = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) {
          var i = vus.indexOf(e.target);
          if (e.isIntersecting && i < 0) { vus.push(e.target); }
          if (!e.isIntersecting && i >= 0) { vus.splice(i, 1); }
        });
        suivi.classList.toggle("est-ecarte", vus.length > 0);
        changer();
      }, { rootMargin: -marge + "px 0px " + -bas + "px 0px" });
      relever(main, gauche, larges);
      larges = larges.filter(function (b) {
        if (b.bas - origine <= haut) { return false; }
        // À sa place de départ aussi, le sommaire attend que la marge soit libre.
        if (b.haut - origine < haut + hauteur) { haut = b.bas - origine + 24; }
        return true;
      });
      suivi.style.top = Math.round(haut) + "px";
      if (haut + hauteur > fin) { suivi.classList.add("est-ecarte"); changer(); return; }
      suivi.classList.remove("est-ecarte");
      larges.forEach(function (b) { garde.observe(b.el); });
      changer();
    }
    // Un repli qu'on ouvre ou une fenêtre qu'on élargit change la hauteur ou la largeur de la page.
    // Pendant une saisie dans un filtre, une seule mesure, une fois la page posée.
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(function () { clearTimeout(attente); attente = setTimeout(poser, 120); }).observe(main);
    } else { poser(); }
  }

  // Analyse : la partie en cours du sommaire de droite, pour un navigateur qui ne connaît pas « :target-current ».
  function initPlan() {
    if (typeof IntersectionObserver === "undefined" || (window.CSS && CSS.supports && CSS.supports("selector(a:target-current)"))) { return; }
    var liens = [], parties = [];
    Array.prototype.forEach.call(document.querySelectorAll('.rail-article .plan-article a[href^="#"]'), function (a) {
      var cible = document.getElementById(a.getAttribute("href").slice(1));
      if (cible) { liens.push(a); parties.push(cible); }
    });
    if (!parties.length) { return; }
    var guet = new IntersectionObserver(function () {
      var r = rang(parties.map(function (p) { return p.getBoundingClientRect().top; }), window.innerHeight * 0.3);
      liens.forEach(function (a, i) { if (i === r) { a.setAttribute("aria-current", "true"); } else { a.removeAttribute("aria-current"); } });
    }, { rootMargin: "1000000px 0px -70% 0px", threshold: [0, 1] });
    parties.forEach(function (p) { guet.observe(p); });
  }

  function boot() {
    initPlan();
    initProgression();
    initRevelations();
    // La page s'affiche d'abord : le sommaire se construit à l'image suivante, dans une tâche à part.
    if (window.requestAnimationFrame) { requestAnimationFrame(function () { setTimeout(initRepere, 0); }); } else { initRepere(); }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
