/* Le moment de deux sortes de pages : le compte de chaque partie d'une fiche, et le mois en cours sur le ruban de l'année.
   DOM pur. Sans ce script, les listes se cochent et les liens du ruban marchent quand même. */
(function () {
  "use strict";
  var MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

  function compte(faites, total) { return faites + " sur " + total; }

  /* Le rang de la première date qui n'est pas passée (-1 si l'année est finie). `fins` : dates AAAA-MM-JJ. */
  function prochaine(fins, jour) {
    for (var i = 0; i < fins.length; i += 1) { if (fins[i] >= jour) { return i; } }
    return -1;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { compte: compte, prochaine: prochaine }; }
  if (typeof document === "undefined") { return; }

  function tous(s, dans) { return Array.prototype.slice.call((dans || document).querySelectorAll(s)); }

  // 1. Fiche : la pastille de la partie et le sommaire disent ce qui reste à faire.
  function initChemin() {
    var listes = tous(".chemin-coche");
    if (!listes.length) { return; }
    function titre(liste) {
      var e = liste.previousElementSibling;
      while (e && e.tagName !== "H2") { e = e.previousElementSibling; }
      return e;
    }
    function afficher() {
      listes.forEach(function (liste) {
        var cases = tous("input[data-etape]", liste), faites = cases.filter(function (c) { return c.checked; }).length, h = titre(liste);
        liste.setAttribute("data-compte", compte(faites, cases.length));
        liste.classList.toggle("est-fait", faites === cases.length);
        if (!h || !h.id) { return; }
        tous('.sommaire-suivi a[href="#' + h.id + '"], .repere-lecture a[href="#' + h.id + '"]').forEach(function (a) {
          a.setAttribute("data-fait", faites + "/" + cases.length);
          a.classList.toggle("est-termine", faites === cases.length);
        });
      });
    }
    document.addEventListener("change", afficher);
    window.addEventListener("pageshow", afficher);
    afficher();
    // Le sommaire se construit un peu après la page (motion.js) : on le complète quand il arrive.
    if (window.MutationObserver) {
      var guet = new MutationObserver(function () {
        if (document.querySelector(".repere-lecture")) { guet.disconnect(); setTimeout(afficher, 0); }
      });
      guet.observe(document.body, { childList: true });
    }
  }

  // 2. Agenda et calendrier : le mois qu'on lit, et, dans l'agenda, les dates que le filtre laisse.
  function initAnnee() {
    var ruban = document.querySelector(".ruban-annee");
    if (!ruban) { return; }
    var liens = tous("a", ruban), dates = tous(".agenda > li"), reperes = [];

    function lire() {
      var limite = ruban.getBoundingClientRect().bottom + 90, courant = -1;
      reperes.forEach(function (r) { if (r.el.getClientRects().length && r.el.getBoundingClientRect().top <= limite) { courant = r.mois; } });
      if (ruban.parentNode.getBoundingClientRect().bottom < limite) { courant = -1; }
      liens.forEach(function (a, i) {
        if (i + 1 === courant) { a.setAttribute("aria-current", "true"); } else { a.removeAttribute("aria-current"); }
      });
    }
    function compter() {
      var vues = dates.filter(function (li) { return !li.hidden; });
      dates.forEach(function (li) { li.classList.remove("tete-mois", "est-prochaine"); li.removeAttribute("data-titre"); li.removeAttribute("id"); });
      liens.forEach(function (a, i) {
        var duMois = vues.filter(function (li) { return li.getAttribute("data-mois") === String(i + 1); });
        if (duMois[0]) { duMois[0].classList.add("tete-mois"); duMois[0].id = "mois-" + (i + 1); duMois[0].setAttribute("data-titre", MOIS[i]); }
        a.querySelector("small").textContent = duMois.length;
        a.querySelector(".sr-only").textContent = duMois.length > 1 ? " dates" : " date";
        tous("i", a).forEach(function (trait, n) { trait.hidden = n >= duMois.length; });
      });
      var d = new Date(), jour = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      var suivante = vues[prochaine(vues.map(function (li) { return li.getAttribute("data-fin") || li.querySelector("time").getAttribute("datetime"); }), jour)];
      if (suivante) { suivante.classList.add("est-prochaine"); }
      relever();
    }
    var guet = null;
    function relever() {
      reperes = liens.map(function (a, i) { return { mois: i + 1, el: document.getElementById("mois-" + (i + 1)) }; }).filter(function (r) { return r.el; });
      if (guet) { guet.disconnect(); }
      if (typeof IntersectionObserver === "undefined") { return; }
      guet = new IntersectionObserver(lire, { rootMargin: "1000000px 0px -" + Math.max(0, window.innerHeight - 260) + "px 0px", threshold: [0, 1] });
      reperes.forEach(function (r) { guet.observe(r.el); });
      guet.observe(ruban.parentNode);
    }
    if (dates.length) {
      // Le filtre de la page (edition.js) a déjà agi quand ce compte se refait.
      document.addEventListener("change", function () { setTimeout(compter, 0); });
      window.addEventListener("pageshow", function () { setTimeout(compter, 0); });
      compter();
    } else { relever(); }
    // À la fin d'un saut, le mois visé est à sa place : on relit une dernière fois.
    document.addEventListener("scrollend", lire);
  }

  function boot() { initChemin(); initAnnee(); }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else { boot(); }
})();
