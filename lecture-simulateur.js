/* Lecture d'un résultat de simulateur : réponse toujours visible, curseurs, courbe, deux lectures (dossier, client),
   origine de chaque chiffre. DOM pur, aucune requête, rien d'enregistré. */
(function () {
  "use strict";
  var SVG = "http://www.w3.org/2000/svg";

  /* Chaque moteur déclare ses curseurs dans window.EA_CURSEURS : { champ: function (lire) → [min, max, pas] }.
     `lire(id)` rend la valeur d’un autre champ quand une borne en dépend. */

  function borner(x, min, max) { return Math.min(max, Math.max(min, x)); }

  /* Graduations rondes (1, 2 ou 5 × 10^n), au plus `n` intervalles, de part et d'autre des données. */
  function graduations(min, max, n) {
    if (!(max > min)) { max = min + 1; }
    var brut = (max - min) / Math.max(1, n);
    var base = Math.pow(10, Math.floor(Math.log(brut) / Math.LN10));
    var pas = [1, 2, 5, 10].map(function (m) { return m * base; }).filter(function (p) { return p >= brut - 1e-9; })[0];
    var sortie = [];
    for (var x = Math.floor(min / pas) * pas; x < max + pas - 1e-9; x += pas) { sortie.push(Math.round(x * 100) / 100); }
    return sortie;
  }

  /* Ordonnée d'une série de points [x, y] triés, par interpolation. */
  function interpoler(points, x) {
    for (var i = 1; i < points.length; i += 1) {
      if (x <= points[i][0]) {
        var a = points[i - 1], b = points[i];
        return b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      }
    }
    return points[points.length - 1][1];
  }

  /* La valeur clé d'un résultat, seulement quand elle est unique et en euros : la ligne mise en avant d'un dessin en barres,
     ou la première part d'un total découpé. Null dans le doute. */
  function valeurCle(spec, ecrire) {
    /* L'outil peut nommer lui-même sa réponse chiffrée : spec.montant = { nom, valeur, format }. Elle passe avant le dessin. */
    var m = spec && spec.montant;
    if (m) { return isFinite(m.valeur) && m.valeur !== null ? { cle: "montant|" + m.nom, nom: m.nom, valeur: m.valeur, format: m.format || ecrire } : null; }
    var f = [].concat(spec && spec.figure || []).filter(Boolean)[0], trouve = null;
    if (!f) { return null; }
    if (f.type === "barres") {
      var cles = f.lignes.filter(function (l) { return l.cle; });
      trouve = cles.length === 1 ? cles[0] : null;
    } else if (f.type === "repartition") { trouve = (f.parts || [])[0]; }
    if (!trouve || !isFinite(trouve.valeur)) { return null; }
    /* « Jusqu’à 10 ans » : une tranche n'est qu'un morceau de la réponse, son écart tromperait. */
    if (/^(?:jusqu’à|au-delà|à|de)\s[^:]*\d/i.test(trouve.nom)) { return null; }
    /* « Votre choix : 50 % de rémunération » : le réglage est après les deux-points, la grandeur reste la même. */
    var nom = /^votre choix\s*:/i.test(trouve.nom) ? "Votre choix" : trouve.nom;
    var format = f.format || ecrire, texte = format(trouve.valeur);
    if (!/€\s*$/.test(texte)) { return null; }
    var pas = /,\d\d\s*€\s*$/.test(texte) ? 100 : 1; // l'écart se calcule sur les montants affichés
    return { cle: [f.type, f.titre, nom].join("|"), nom: nom, valeur: Math.round(trouve.valeur * pas) / pas, format: format };
  }
  /* « Net en poche : 120 € de plus qu’avec votre réglage précédent. » Vide si les deux grandeurs ne sont pas la même, ou à moins de 1 € d'écart. */
  function ecartReglage(avant, apres) {
    if (!avant || !apres || avant.cle !== apres.cle) { return ""; }
    var d = apres.valeur - avant.valeur;
    return Math.abs(d) < 1 - 1e-9 ? "" : apres.nom + "\u202f: " + apres.format(Math.abs(d)) + (d > 0 ? " de plus" : " de moins") + " qu’avec votre réglage précédent.";
  }

  var api = { graduations: graduations, interpoler: interpoler, valeurCle: valeurCle, ecartReglage: ecartReglage, derniere: null };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_LECTURE = api; }
  if (typeof document === "undefined") { return; }

  function el(tag, attrs) {
    return window.EA.el.apply(null, [tag, attrs].concat(Array.prototype.slice.call(arguments, 2)));
  }
  function svg(tag, attrs, texte) {
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
    if (texte !== undefined) { n.textContent = texte; }
    return n;
  }
  function court(x) {
    return Math.abs(x) >= 1000 ? window.EA.nombre(x / 1000, x % 1000 ? 1 : 0) + "\u00a0k€" : window.EA.nombre(x, 0) + "\u00a0€";
  }

  /* `formatX` (facultatif) écrit les repères du bas quand ils ne sont pas en euros : kilomètres, années…
     spec : { titre, axe, resume, x, formatX, series: [{ nom, points }] (deux au plus), bascule: { x, texte }, champ, versChamp } */
  function courbe(spec, largeur) {
    var L = borner(Math.round(largeur || 560), 270, 680), H = L < 400 ? 230 : 260;
    var xs = spec.series[0].points, xMin = xs[0][0], xMax = xs[xs.length - 1][0];
    var ys = [].concat.apply([], spec.series.map(function (s) { return s.points.map(function (p) { return p[1]; }); }));
    var gy = graduations(Math.min.apply(null, ys), Math.max.apply(null, ys), 4);
    var yMin = gy[0], yMax = gy[gy.length - 1];
    /* Marge de gauche selon le libellé le plus long : « 1 000 k€ » était coupé. */
    var g = { h: 14, d: 14, b: 34, g: 10 + 7 * Math.max.apply(null, gy.map(function (y) { return court(y).length; })) };
    var ecrireX = spec.formatX || court;
    var X = function (x) { return g.g + (x - xMin) / (xMax - xMin || 1) * (L - g.g - g.d); };
    var Y = function (y) { return H - g.b - (y - yMin) / (yMax - yMin || 1) * (H - g.h - g.b); };
    var dessin = svg("svg", { "class": "courbe-svg", viewBox: "0 0 " + L + " " + H, role: "img", "aria-label": spec.resume, focusable: "false" });
    gy.forEach(function (y) {
      dessin.appendChild(svg("line", { "class": y === 0 ? "courbe-zero" : "courbe-grille", x1: g.g, x2: L - g.d, y1: Y(y), y2: Y(y) }));
      dessin.appendChild(svg("text", { x: g.g - 6, y: Y(y) + 4, "text-anchor": "end" }, court(y)));
    });
    var reperes = graduations(xMin, xMax, L < 400 ? 4 : 5).filter(function (x) { return x <= xMax; }).map(function (x) {
      return { x: x, texte: ecrireX(x), ancre: x === xMin ? "start" : X(x) > L - 22 ? "end" : "middle" };
    });
    /* Deux repères qui se toucheraient : l'avant-dernier s'efface. */
    var n = reperes.length, dernier = reperes[n - 1], avant = reperes[n - 2];
    if (n > 2 && X(dernier.x) - X(avant.x) < 7 * (avant.texte.length / 2 + dernier.texte.length * (dernier.ancre === "end" ? 1 : 0.5))) { reperes.splice(n - 2, 1); }
    reperes.forEach(function (r) {
      dessin.appendChild(svg("text", { x: X(r.x), y: H - 14, "text-anchor": r.ancre }, r.texte));
    });
    if (spec.bascule) {
      var bx = X(spec.bascule.x);
      dessin.appendChild(svg("line", { "class": "courbe-bascule", x1: bx, x2: bx, y1: g.h, y2: H - g.b }));
    }
    spec.series.forEach(function (s, i) {
      dessin.appendChild(svg("polyline", { "class": "courbe-serie courbe-serie-" + (i + 1), points: s.points.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" ") }));
    });
    var px = borner(spec.x, xMin, xMax);
    dessin.appendChild(svg("line", { "class": "courbe-position", x1: X(px), x2: X(px), y1: g.h, y2: H - g.b }));
    spec.series.forEach(function (s, i) {
      dessin.appendChild(svg("circle", { "class": "courbe-point courbe-point-" + (i + 1), cx: X(px), cy: Y(interpoler(s.points, px)), r: 5.5 }));
    });
    var champ = spec.champ && document.getElementById(spec.champ);
    if (champ) {
      dessin.classList.add("est-reglable");
      dessin.addEventListener("click", function (e) {
        var r = dessin.getBoundingClientRect();
        var x = xMin + borner(((e.clientX - r.left) * L / r.width - g.g) / (L - g.g - g.d), 0, 1) * (xMax - xMin);
        champ.value = String(spec.versChamp ? spec.versChamp(x) : Math.round(x / 100) * 100);
        champ.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    var legende = el("ul", { "class": "courbe-legende" }, spec.series.map(function (s, i) {
      return el("li", { "class": "courbe-cle-" + (i + 1) }, s.nom + "\u202f: ", el("strong", null, window.EA.eurosEntiers(Math.round(interpoler(s.points, px)))));
    }));
    return el("figure", { "class": "courbe" },
      el("figcaption", null, el("strong", null, spec.titre), el("span", null, spec.axe)),
      legende, dessin, spec.bascule ? el("p", { "class": "courbe-note" }, spec.bascule.texte) : null);
  }

  var originesOuvertes = null;
  function listeOrigines(origines) {
    var volet = el("details", { "class": "origines" },
      el("summary", null, "D’où vient chaque chiffre"),
      el("dl", null, origines.map(function (o) {
        var source = null;
        if (o.cle) {
          var v = window.EA.c(o.cle);
          source = el("dd", { "class": "origine-source" }, el("a", { href: v.source_url }, v.source_titre), ", vérifié le " + window.EA.dateTexte(v.verifie_le));
        }
        return [el("dt", null, o.libelle), el("dd", null, o.calcul), source || el("dd", { "class": "origine-source" }, o.hypothese || "Calcul à partir des lignes ci-dessus")];
      })));
    /* Ouvert, il le reste au recalcul : on suit une origine en bougeant un curseur. */
    volet.open = Boolean(originesOuvertes);
    volet.addEventListener("toggle", function () { if (volet.isConnected) { originesOuvertes = volet.open; } });
    return volet;
  }

  function texteClient(c, lien) {
    return [c.titre].concat(c.paragraphes, c.verifier.length ? ["À vérifier ensemble\u202f:"] : [], c.verifier.map(function (v) { return "– " + v; }), [c.reserve], lien ? ["Retrouver ce calcul et changer les réglages\u202f: " + lien] : []).join("\n\n");
  }
  /* Vue client (lien-client.js) : le client lit la réponse, il n’a pas de texte à recopier. */
  function vueClient() { return Boolean(window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue); }
  function lectureClient(c) {
    var copier = el("button", { type: "button", "class": "secondaire", "data-hors-impression": "" }, "Copier cette explication");
    copier.addEventListener("click", function () {
      var fin = function (t) { copier.textContent = t; window.setTimeout(function () { copier.textContent = "Copier cette explication"; }, 2200); };
      if (!navigator.clipboard) { fin("Copie impossible ici"); return; }
      navigator.clipboard.writeText(texteClient(c, window.EA_LIEN_CLIENT ? window.EA_LIEN_CLIENT.lien() : "")).then(function () { fin("Explication copiée"); }, function () { fin("Copie impossible ici"); });
    });
    return [el("p", { "class": "client-titre" }, c.titre), c.paragraphes.map(function (p) { return el("p", null, p); }),
      c.verifier.length ? [el("p", { "class": "client-sous-titre" }, "À vérifier ensemble"), el("ul", null, c.verifier.map(function (v) { return el("li", null, v); }))] : null,
      el("p", { "class": "note" }, c.reserve), vueClient() ? null : [copier,
        el("p", { "class": "note", "data-hors-impression": "" }, "Le texte copié se termine par un lien vers ce calcul. Les montants y sont lisibles par toute personne qui l’a.")]];
  }

  /* Range le résultat en deux lectures. La légende de la courbe porte déjà les montants : la liste de chiffres est alors retirée. Le choix de l'onglet survit au recalcul. */
  var lecture = "dossier";
  /* Effet du dernier réglage : deux gestes terminés se comparent, jamais deux pas du même curseur. */
  var GESTE = 700, reference = null, aComparer = false, ecartVu = false, dernierEcart = "", saisie = true, premiere = true;
  function valeurAffichee() { return valeurCle(api.derniere.spec, function (x) { return window.EA.eurosEntiers(Math.round(x)); }); }
  api.montant = function () { return api.derniere ? valeurAffichee() : null; };
  function comparerReglages() {
    if (!aComparer || !api.derniere) { return ""; }
    aComparer = false;
    saisie = false;
    var valeur = valeurAffichee();
    var texte = ecartReglage(reference, valeur), ligne = document.querySelector("#resultat-contenu .ir-ecart");
    reference = valeur;
    dernierEcart = texte;
    if (ligne && texte) { ecartVu = true; ligne.classList.add("est-reserve", "est-neuf"); ligne.textContent = texte; }
    return texte;
  }
  function presenter(zone, spec) {
    /* La première réponse se dessine sous les yeux ; ensuite, seul ce qui change bouge (style.css). Les montants, eux, sont justes tout de suite. */
    zone.classList.toggle("est-premier", premiere && typeof IntersectionObserver !== "undefined");
    var verdict = zone.querySelector(".grand");
    /* L'image à garder (image-reponse.js) part de la dernière réponse affichée. */
    api.derniere = { spec: spec, verdict: verdict ? verdict.textContent : "" };
    /* Quitter un champ relance le calcul sans rien changer : la ligne d'effet reste alors en place. */
    var v = valeurAffichee(), inchange = !saisie && Boolean(dernierEcart && reference && v && v.cle === reference.cle && v.valeur === reference.valeur);
    aComparer = !inchange;
    var ecart = verdict ? el("p", { "class": "ir-ecart" + (ecartVu ? " est-reserve" : ""), "data-hors-impression": "" }, inchange ? dernierEcart : "") : null;
    var corps = Array.prototype.filter.call(zone.childNodes, function (n) { return n !== verdict && !(spec.courbe && n.matches && n.matches("ul.chiffres")); });
    /* Résultat encore masqué : sa largeur est celle de la colonne, moins ses marges. */
    var colonne = zone.closest(".atelier-col-resultat");
    var largeur = zone.clientWidth || (colonne ? colonne.clientWidth - 48 : 560);
    /* Une figure par lecture : un nœud ne peut pas être à deux endroits. */
    var figures = function () { return spec.figure && window.EA_FIGURES ? window.EA_FIGURES.dessiner(spec.figure) : null; };
    if (vueClient()) {
      if (originesOuvertes === null) { originesOuvertes = true; }
      window.EA.remplacer(zone, verdict, ecart,
        el("div", { "class": "lecture-vue lecture-client" }, figures(), lectureClient(spec.client)),
        spec.origines ? listeOrigines(spec.origines) : null,
        el("details", { "class": "origines detail-calcul" }, el("summary", null, "Le détail du calcul"),
          el("div", { "class": "lecture-vue" }, spec.courbe ? courbe(spec.courbe, largeur) : null, corps)));
      return;
    }
    var vues = {
      dossier: el("div", { "class": "lecture-vue" }, figures(), spec.courbe ? courbe(spec.courbe, largeur) : null, corps, spec.origines ? listeOrigines(spec.origines) : null),
      client: el("div", { "class": "lecture-vue lecture-client" }, figures(), lectureClient(spec.client))
    };
    var boutons = [["dossier", "Pour votre dossier"], ["client", "Pour votre client"]].map(function (d) {
      var b = el("button", { type: "button", "data-lecture": d[0] }, d[1]);
      b.addEventListener("click", function () { lecture = d[0]; choisir(); });
      return b;
    });
    function choisir() {
      boutons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lecture") === lecture)); });
      Object.keys(vues).forEach(function (k) { vues[k].hidden = k !== lecture; });
    }
    choisir();
    var barre = el("div", { "class": "lecture-choix", role: "group", "aria-label": "Présentation du résultat", "data-hors-impression": "" }, boutons);
    window.EA.remplacer(zone, verdict, ecart, barre, vues.dossier, vues.client);
    /* Une figure attend d'être à l'écran pour se dessiner : sinon, le lecteur la trouverait déjà finie. */
    if (zone.classList.contains("est-premier")) {
      var guet = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("est-vu"); guet.unobserve(e.target); } });
      }, { threshold: 0.35 });
      zone.querySelectorAll("figure").forEach(function (f) { guet.observe(f); });
    }
  }
  api.presenter = presenter;

  function poserCurseurs(form) {
    var config = window.EA_CURSEURS;
    if (!config) { return; }
    var lire = function (id) { var n = document.getElementById(id); return n ? n.value : ""; };
    var liste = Object.keys(config).map(function (id) {
      var champ = document.getElementById(id);
      if (!champ) { return null; }
      var nom = champ.labels && champ.labels[0] ? champ.labels[0].textContent.trim() : id;
      var curseur = el("input", { type: "range", "class": "curseur", "data-curseur-de": id, "aria-label": nom + ", curseur" });
      champ.after(curseur);
      curseur.addEventListener("input", function (e) {
        e.stopPropagation();
        champ.value = curseur.value;
        form.setAttribute("data-glisse", "");
        champ.dispatchEvent(new Event("input", { bubbles: true }));
        form.removeAttribute("data-glisse");
      });
      curseur.addEventListener("change", function (e) { e.stopPropagation(); });
      return { curseur: curseur, champ: champ, bornes: config[id] };
    }).filter(Boolean);
    function suivre() {
      liste.forEach(function (c) {
        var b = c.bornes(lire);
        c.curseur.min = b[0]; c.curseur.max = b[1]; c.curseur.step = b[2];
        c.curseur.value = c.champ.value === "" ? b[0] : c.champ.value; // champ vide : au minimum, pas au milieu
        c.curseur.style.setProperty("--part", (b[1] > b[0] ? borner((Number(c.champ.value) - b[0]) / (b[1] - b[0]), 0, 1) * 100 : 0) + "%");
      });
    }
    form.addEventListener("input", suivre);
    form.addEventListener("change", suivre);
    suivre();
  }

  /* Sur écran étroit, la réponse reste collée en bas tant que le résultat n'est pas à l'écran.
     C'est aussi la seule annonce faite aux lecteurs d'écran : une phrase, pas tout le tableau, et une seule fois,
     700 ms après le dernier geste ; un curseur ne la répète pas à chaque pas. */
  function poserReponse(atelier, form, resultat, details) {
    var texte = el("span", { "aria-hidden": "true" });
    var annonce = el("p", { "class": "sr-only", role: "status" });
    var barre = el("div", { "class": "reponse-directe" }, texte);
    var lien = el("a", { "class": "reponse-lien", href: "#resultat" }, "Voir le détail");
    var boite = el("div", { "class": "reponse-boite" }, barre, annonce, lien), chrono = 0;
    function finDeGeste() {
      chrono = 0;
      var ecart = comparerReglages(), t = texte.textContent, phrase = t && ecart ? t + (/[.?!]$/.test(t) ? " " : ". ") + ecart : t;
      if (t !== (annonce.getAttribute("data-reponse") || "")) { annonce.setAttribute("data-reponse", t); annonce.textContent = phrase; }
    }
    function attendreFin() { window.clearTimeout(chrono); chrono = window.setTimeout(finDeGeste, GESTE); }
    form.addEventListener("input", function () { saisie = true; attendreFin(); });
    /* Avant le calcul que ce geste déclenche (capture) : le dessin d'ouverture ne se rejoue pas. */
    form.addEventListener("input", function () {
      premiere = false;
      document.querySelectorAll(".est-premier").forEach(function (n) { n.classList.remove("est-premier"); });
    }, true);
    atelier.appendChild(boite);
    resultat.removeAttribute("aria-live");
    function maj() {
      var erreur = details.querySelector('[role="alert"]');
      var grand = details.querySelector(".grand");
      var t = resultat.hidden ? "" : (erreur && !grand ? erreur : grand || { textContent: "" }).textContent.trim();
      if (texte.textContent !== t) { texte.textContent = t; }
      boite.classList.toggle("est-vide", !t);
      if (aComparer || t !== (annonce.getAttribute("data-reponse") || "")) { attendreFin(); }
    }
    new MutationObserver(maj).observe(details, { childList: true, subtree: true });
    new MutationObserver(maj).observe(resultat, { attributes: true, attributeFilter: ["hidden"] });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { boite.classList.toggle("est-lue", e[e.length - 1].isIntersecting || !vueClient() && e[e.length - 1].boundingClientRect.top < 0); }, { rootMargin: "0px 0px -20% 0px" }).observe(resultat);
    }
    maj();
  }

  /* Colonne de saisie collée à l'écran : en haut si elle y tient, sinon par le bas, pour que son dernier champ reste atteignable. */
  function suivreSaisie(colonne) {
    if (!colonne || !("ResizeObserver" in window)) { return; }
    /* La ligne des sujets reste en haut de l'écran (reperage.css) : la colonne se pose dessous. */
    function occupe() {
      var tete = document.querySelector("header.entete"), style = tete && getComputedStyle(tete);
      return style && style.position === "sticky" ? tete.offsetHeight + parseFloat(style.top) : 0;
    }
    function mesurer() { colonne.style.setProperty("--suivi", Math.min(20 + occupe(), window.innerHeight - colonne.offsetHeight - 20) + "px"); }
    new ResizeObserver(mesurer).observe(colonne);
    window.addEventListener("resize", mesurer);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var atelier = document.querySelector(".atelier-simulateur");
    var form = document.getElementById("formulaire");
    var resultat = document.getElementById("resultat");
    var details = document.getElementById("resultat-contenu");
    if (!atelier || !form || !resultat || !details || !window.EA || document.querySelector("#alerte-calcul:not([hidden])")) { return; }
    poserCurseurs(form);
    poserReponse(atelier, form, resultat, details);
    suivreSaisie(atelier.querySelector(".atelier-col-saisie"));
  });
})();
