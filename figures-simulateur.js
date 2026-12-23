/* Figures communes des simulateurs (23/12/2026) : un résultat se voit avant de se lire. DOM pur, aucune requête.
   Un moteur donne `figure` (ou une liste) à EA_LECTURE.presenter ; chaque nombre vient de son calcul.
   { type: "repartition", titre, parts: [{ nom, valeur }], format }            un total découpé (quatre parts au plus)
   { type: "barres", titre, lignes: [{ nom, valeur, cle }], format }           des montants comparés
   { type: "jauge", titre, valeur, nom, seuils: [{ x, nom }], max, format }    une valeur face à ses seuils
   { type: "frise", titre, jalons: [{ date, nom, cle }] }                      des dates, espacées comme dans le temps
   { type: "colonnes", titre, colonnes: [{ nom, parts: [n, n] }], noms, format } une évolution, deux parts au plus
   { type: "parcours", titre, etapes: [{ nom, detail, etat }] }                etat : "fait", "ici", "attente"
   Toutes acceptent `note`, une phrase sous la figure. */
(function () {
  "use strict";
  var JOUR = 86400000, AVANT = {};

  function borner(x, min, max) { return Math.min(max, Math.max(min, x)); }

  /* Parts en pour cent du total, sans négatif ni valeur illisible ; null si rien n'est à montrer. */
  function repartir(parts) {
    var gardees = (parts || []).filter(function (p) { return p && isFinite(p.valeur) && p.valeur > 0; });
    var total = gardees.reduce(function (s, p) { return s + p.valeur; }, 0);
    if (!gardees.length || gardees.length > 4) { return null; }
    return gardees.map(function (p) { return { nom: p.nom, valeur: p.valeur, part: p.valeur / total * 100 }; });
  }

  /* Position de chaque date sur 0-100, dans l'ordre ; null s'il en manque ou s'il n'y a pas d'écart. */
  function placer(jalons) {
    var liste = (jalons || []).map(function (j) { return { nom: j.nom, date: j.date, cle: Boolean(j.cle), t: Date.parse(j.date + "T12:00:00Z") }; });
    if (liste.length < 2 || liste.some(function (j) { return isNaN(j.t); })) { return null; }
    liste.sort(function (a, b) { return a.t - b.t; });
    var debut = liste[0].t, duree = liste[liste.length - 1].t - debut;
    if (duree < JOUR) { return null; }
    liste.forEach(function (j) { j.x = (j.t - debut) / duree * 100; });
    return liste;
  }

  var api = { repartir: repartir, placer: placer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_FIGURES = api; }
  if (typeof document === "undefined") { return; }

  function el() { return window.EA.el.apply(null, arguments); }
  function ecrire(spec) { return spec.format || function (x) { return window.EA.eurosEntiers(Math.round(x)); }; }

  /* La taille part de sa valeur précédente : on voit ce que le dernier réglage a changé. */
  function mesurer(noeud, cle, axe, valeur) {
    var avant = AVANT[cle];
    AVANT[cle] = valeur;
    noeud.style[axe] = (avant === undefined ? valeur : avant).toFixed(2) + "%";
    if (avant !== undefined && avant !== valeur) {
      window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { noeud.style[axe] = valeur.toFixed(2) + "%"; }); });
    }
    return noeud;
  }

  var DESSINS = {
    repartition: function (spec, id) {
      var parts = repartir(spec.parts), f = ecrire(spec);
      if (!parts) { return null; }
      var segments = [], barre = el("div", { "class": "fig-barre", "aria-hidden": "true" });
      var legende = el("ul", { "class": "fig-legende" });
      parts.forEach(function (p, i) {
        var s = mesurer(el("span", { "class": "fig-part fig-ton-" + (i + 1) }), id + i, "width", p.part);
        var li = el("li", { "class": "fig-cle fig-cle-" + (i + 1) }, el("span", { "class": "fig-nom" }, p.nom), " ",
          el("span", { "class": "fig-montant" }, el("strong", null, f(p.valeur)), " ", el("span", { "class": "fig-pct" }, (p.part < 1 ? "<\u00a01" : window.EA.nombre(p.part, 0)) + "\u00a0%")));
        [s, li].forEach(function (n) {
          n.addEventListener("pointerenter", function () { barre.classList.add("est-visee"); s.classList.add("est-visee"); });
          n.addEventListener("pointerleave", function () { barre.classList.remove("est-visee"); s.classList.remove("est-visee"); });
        });
        segments.push(s);
        legende.appendChild(li);
      });
      segments.forEach(function (s) { barre.appendChild(s); });
      return [barre, legende];
    },
    barres: function (spec, id) {
      var f = ecrire(spec), max = Math.max.apply(null, spec.lignes.map(function (l) { return l.valeur; }));
      if (!(max > 0)) { return null; }
      return el("ul", { "class": "fig-barres" }, spec.lignes.map(function (l, i) {
        return el("li", { "class": l.cle ? "est-cle" : "" }, el("span", { "class": "fig-nom" }, l.nom), " ", el("strong", null, f(l.valeur)),
          el("span", { "class": "fig-piste", "aria-hidden": "true" }, mesurer(el("span", null), id + i, "width", borner(l.valeur / max * 100, 0, 100))));
      }));
    },
    jauge: function (spec, id) {
      var seuils = spec.seuils || [];
      /* Au centime quand l’arrondi ferait lire « 85 000 € » au-dessus d’un seuil de 85 000 €. */
      var f = spec.format || (spec.valeur % 1 && seuils.some(function (s) { return Math.abs(s.x - spec.valeur) < 1; }) ? window.EA.euros : ecrire(spec));
      var max = spec.max || 1.15 * Math.max.apply(null, [spec.valeur].concat(seuils.map(function (s) { return s.x; })));
      if (!(max > 0) || !isFinite(spec.valeur)) { return null; }
      var x = borner(spec.valeur / max * 100, 0, 100);
      return [
        el("p", { "class": "fig-valeur" }, el("span", { "class": "fig-nom" }, spec.nom || "Votre situation"), " ", el("strong", null, f(spec.valeur))),
        el("div", { "class": "fig-jauge", "aria-hidden": "true" }, mesurer(el("span", { "class": "fig-plein" }), id, "width", x),
          seuils.map(function (s) { return el("i", { style: "left:" + borner(s.x / max * 100, 0, 100).toFixed(2) + "%" }); })),
        el("ul", { "class": "fig-seuils" }, seuils.map(function (s) {
          return el("li", { "class": spec.valeur > s.x ? "est-passe" : "" }, el("span", { "class": "fig-nom" }, s.nom), " ", el("strong", null, f(s.x)), " ",
            el("span", { "class": "fig-pct" }, spec.valeur > s.x ? "dépassé" : spec.valeur === s.x ? "atteint" : "encore " + f(s.x - spec.valeur)));
        }))
      ];
    },
    frise: function (spec, id) {
      var liste = placer(spec.jalons);
      if (!liste) { return null; }
      return [
        el("div", { "class": "fig-ligne", "aria-hidden": "true" }, liste.map(function (j, i) {
          return mesurer(el("i", { "class": j.cle ? "est-cle" : "" }), id + i, "left", j.x);
        })),
        el("ol", { "class": "fig-jalons" }, liste.map(function (j, i) {
          var ecart = i ? Math.round((j.t - liste[i - 1].t) / JOUR) : 0;
          return el("li", { "class": j.cle ? "est-cle" : "" }, el("strong", null, window.EA.dateTexte(j.date)), " ", el("span", { "class": "fig-nom" }, j.nom),
            ecart ? [" ", el("span", { "class": "fig-pct" }, "+\u00a0" + window.EA.nombre(ecart, 0) + (ecart > 1 ? " jours" : " jour"))] : null);
        }))
      ];
    },
    colonnes: function (spec, id) {
      var f = ecrire(spec), somme = function (c) { return c.parts.reduce(function (s, x) { return s + x; }, 0); };
      var max = Math.max.apply(null, spec.colonnes.map(somme));
      if (!(max > 0) || spec.colonnes.length > 40) { return null; }
      return [
        el("ul", { "class": "fig-legende" }, spec.noms.map(function (n, i) { return el("li", { "class": "fig-cle fig-cle-" + (i + 1) }, el("span", { "class": "fig-nom" }, n)); })),
        el("div", { "class": "fig-colonnes" + (spec.colonnes.length > 8 ? " est-dense" : ""), role: "img",
          "aria-label": spec.colonnes.map(function (c) { return c.nom + "\u202f: " + c.parts.map(f).join(", "); }).join(" ; ") }, spec.colonnes.map(function (c, i) {
          return el("div", { "class": "fig-colonne", title: c.nom + "\u202f: " + c.parts.map(function (x, k) { return spec.noms[k] + " " + f(x); }).join(", ") },
            el("div", null, c.parts.map(function (x, k) { return mesurer(el("span", { "class": "fig-ton-" + (k + 1) }), id + i + "-" + k, "height", borner(x / max * 100, 0, 100)); })),
            el("small", null, c.nom));
        }))
      ];
    },
    parcours: function (spec) {
      return el("ol", { "class": "fig-parcours" }, spec.etapes.map(function (e) {
        var mot = { fait: "Fait", ici: "Vous êtes ici", attente: "À venir" }[e.etat];
        return el("li", { "class": "est-" + e.etat }, el("strong", null, e.nom), " ", el("span", { "class": "fig-nom" }, e.detail || ""), " ", el("span", { "class": "fig-pct" }, mot));
      }));
    }
  };

  function dessiner(spec) {
    var corps = spec && DESSINS[spec.type] ? DESSINS[spec.type](spec, spec.type + spec.titre) : null;
    if (!corps) { return null; }
    return el("figure", { "class": "figure-outil figure-" + spec.type }, el("figcaption", null, spec.titre), corps,
      spec.note ? el("p", { "class": "fig-note" }, spec.note) : null);
  }
  api.dessiner = function (figures) {
    return (Array.isArray(figures) ? figures : [figures]).filter(Boolean).map(dessiner).filter(Boolean);
  };
}());
