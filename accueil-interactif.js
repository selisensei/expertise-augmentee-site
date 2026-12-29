/* Accueil : le grand calcul. Les moteurs sont ceux des simulateurs ; le dessin montre où va chaque euro.
   Pure DOM, 0 cookie, 0 réseau. Les montants sont justes dès la première image : seuls les rubans se déroulent, une fois
   (accueil-scenes.css). L'exemple de départ est déjà dans la page, écrit par `affichage` (ea_media/edition.py). */
(function () {
  "use strict";
  var NN = "\u202f";

  function euro(n) { return Math.round(n).toLocaleString("fr-FR").replace(/\s/g, NN) + NN + "€"; }

  /* Sous 3 Smic, la réduction de cotisations n'est pas comptée : le coût affiché est un maximum. */
  function sousTroisSmic(brut) { return brut < 36 * window.EA.c("smic_mensuel_brut").valeur; }

  function calculerSalaire(value) {
    var brut = Number(value), params = { sens: "brut_annuel", montant: brut, statut: "cadre", parts: 1, avantages: 180 };
    var r = window.EA_SALAIRE.calculer(params);
    return {
      params: params, page: "outils/salaire-brut-net-employeur.html",
      valeur: euro(brut), total: { nom: "Coût pour l’employeur", montant: r.coutCompletMensuel, suffixe: " / mois" },
      parts: [
        { cle: "net", nom: "Net après impôt", montant: r.netApresIrMensuel },
        { cle: "impot", nom: "Impôt sur le revenu", montant: r.netAvantIrMensuel - r.netApresIrMensuel },
        { cle: "cotisations", nom: "Cotisations", montant: (r.cotSalAn + r.cotPatAn) / 12 },
        { cle: "autres", nom: "Avantages", montant: r.avantagesAn / 12 }
      ],
      reponse: "Votre salarié garde " + euro(r.netApresIrMensuel) + " par mois. Vous en dépensez " + (sousTroisSmic(brut) ? "au plus " : "") + euro(r.coutCompletMensuel) + ".",
      hypotheses: "Exemple 2026" + NN + ": cadre, une part fiscale, " + euro(params.avantages) + " d’avantages par mois. Estimation avec des taux de cotisations moyens. Jusqu’à environ 3\u00a0Smic, une réduction de cotisations peut baisser ce coût" + NN + ": elle n’est pas comptée ici."
    };
  }

  function calculerDividendes(value) {
    var EA = window.EA, params = { benefice: 100000, statut: "sasu", partRemuneration: Number(value), optionFiscale: "pfu", tmi: 30, tauxReduitIS: true, capital: 0 };
    var r = window.EA_REM_DIV.calculer(params).choix;
    var part = EA.nombre(params.partRemuneration, 0) + "\u00a0%";
    var choix = params.partRemuneration >= 100 ? "Avec tout en salaire" : params.partRemuneration <= 0 ? "Avec tout en dividendes" : "Avec " + part + " en salaire et le reste en dividendes";
    return {
      params: params, page: "outils/remuneration-dividendes.html",
      valeur: part + " en salaire", total: { nom: "Somme disponible dans la société", montant: params.benefice, suffixe: "" },
      parts: [
        { cle: "net", nom: "Net pour vous", montant: r.netDisponible },
        { cle: "impot", nom: "Impôt sur le revenu", montant: r.irRem + r.irDiv },
        { cle: "cotisations", nom: "Cotisations", montant: r.cotisRem + r.psDiv },
        { cle: "autres", nom: "Impôt de la société", montant: r.is }
      ],
      reponse: choix + ", il vous reste " + euro(r.netDisponible) + " sur " + euro(params.benefice) + ".",
      hypotheses: "Exemple 2026" + NN + ": SASU, tranche d’impôt à 30" + NN + "%, prélèvement forfaitaire sur les dividendes. Estimation."
    };
  }

  function calculerStatut(value) {
    var ca = Number(value), params = { ca_ht: ca, charges: Math.round(ca * 0.15), activite: "bnc", parts: 1 };
    var r = window.EA_STATUTS.comparerStatuts(ca, params.charges, params.activite, params.parts, null);
    var rang = [["l’EURL", r.eurl], ["la SASU", r.sasu]].concat(r.micro.eligible ? [["la micro-entreprise", r.micro]] : [])
      .sort(function (a, b) { return b[1].netDisponible - a[1].netDisponible; });
    var g = rang[0][1], ecart = g.netDisponible - rang[1][1].netDisponible;
    return {
      params: params, page: "outils/comparateur-statut-dirigeant.html",
      valeur: euro(ca), total: { nom: "Recettes avec " + rang[0][0], montant: ca, suffixe: " / an" },
      parts: [
        { cle: "net", nom: "Revenu après impôt", montant: g.netDisponible },
        { cle: "impot", nom: "Impôt sur le revenu", montant: g.ir },
        { cle: "cotisations", nom: "Cotisations", montant: g.cotisations },
        { cle: "autres", nom: "Dépenses", montant: params.charges }
      ],
      reponse: "Avec " + rang[0][0] + ", il vous reste " + euro(g.netDisponible) + " par an, soit " + euro(ecart) + " de plus qu’avec " + rang[1][0] + ".",
      hypotheses: "Exemple 2026" + NN + ": activité libérale, 15" + NN + "% de dépenses, une part, sans l’aide aux créateurs (ACRE)." + (r.micro.eligible ? "" : " Micro-entreprise" + NN + ": plafond dépassé.") + " Estimation."
    };
  }

  var MODES = {
    salaire: { calcul: calculerSalaire, libelle: "Salaire brut annuel", min: 24000, max: 120000, pas: 1000, depart: 42000 },
    statut: { calcul: calculerStatut, libelle: "Recettes annuelles hors taxes", min: 25000, max: 200000, pas: 2500, depart: 80000 },
    dividendes: { calcul: calculerDividendes, libelle: "Part versée en salaire", min: 0, max: 100, pas: 5, depart: 50 }
  };

  /* Place des rubans, en pourcentage du cadre. Chaque arrivée garde la hauteur de son étiquette ; l'épaisseur suit l'euro. */
  function disposer(montants) {
    var n = montants.length, total = montants.reduce(function (a, b) { return a + b; }, 0) || 1;
    var ecart = 3, mini = Math.min(22, (100 - ecart * (n - 1)) / n), bas = 0, haut = 78, i, t, y;
    function occupe(ep) { return montants.reduce(function (s, m) { return s + Math.max(mini, ep * m / total); }, ecart * (n - 1)); }
    for (i = 0; i < 30; i += 1) { t = (bas + haut) / 2; if (occupe(t) <= 100) { bas = t; } else { haut = t; } }
    var source = (100 - bas) / 2;
    y = (100 - occupe(bas)) / 2;
    return montants.map(function (m) {
      var e = bas * m / total, place = Math.max(mini, e), r = { depart: source, arrivee: y + (place - e) / 2, epaisseur: e, centre: y + place / 2 };
      source += e;
      y += place + ecart;
      return r;
    });
  }
  function ruban(r) {
    var x = function (n) { return Math.round(n * 100) / 100; };
    var a = x(r.depart), b = x(r.depart + r.epaisseur), c = x(r.arrivee), d = x(r.arrivee + r.epaisseur);
    return "M0 " + a + "C50 " + a + " 50 " + c + " 100 " + c + "V" + d + "C50 " + d + " 50 " + b + " 0 " + b + "Z";
  }
  /* Arrondis à l'euro dont la somme fait le total affiché. La première part, dite dans la phrase, garde son arrondi ;
     l'euro restant va à la part dont l'arrondi change le moins (moins d'un euro d'écart avec le simulateur). */
  function arrondir(montants, total) {
    var a = montants.map(Math.round), manque = Math.round(total) - a.reduce(function (s, n) { return s + n; }, 0), sens = manque < 0 ? -1 : 1;
    function gain(i) { return i && a[i] + sens >= 0 ? sens * (montants[i] - a[i]) : -Infinity; }
    for (; manque; manque -= sens) { a[a.reduce(function (g, _, i) { return gain(i) > gain(g) ? i : g; }, 0)] += sens; }
    return a;
  }
  /* Ce que la page montre d'un calcul : les mêmes textes et les mêmes tracés pour l'exemple écrit dans la page et pour le script. */
  function affichage(r) {
    var places = disposer(r.parts.map(function (p) { return Math.max(0, p.montant); }));
    var justes = arrondir(r.parts.map(function (p) { return p.montant; }), r.total.montant);
    return {
      valeur: r.valeur, reponse: r.reponse, hypotheses: r.hypotheses,
      total: { nom: r.total.nom, texte: euro(r.total.montant) + r.total.suffixe },
      parts: r.parts.map(function (p, i) {
        return { cle: p.cle, nom: p.nom, texte: euro(justes[i]), trace: ruban(places[i]), centre: Math.round(places[i].centre * 100) / 100 };
      })
    };
  }

  var api = { salaire: calculerSalaire, dividendes: calculerDividendes, statut: calculerStatut, disposer: disposer, affichage: affichage, modes: MODES };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ACCUEIL = api; }
  if (typeof document === "undefined") { return; }

  function boot() {
    var scene = document.querySelector("[data-scene-calcul]");
    if (!scene) { return; }
    var $ = function (id) { return document.getElementById(id); };
    var curseur = $("scene-curseur"), dessin = $("scene-flux"), liste = $("scene-parts"), annonce = $("scene-annonce"), suite = $("scene-suite");
    var boutons = Array.prototype.slice.call(scene.querySelectorAll("[data-calcul]"));
    var guides = Array.prototype.slice.call(scene.querySelectorAll("[data-guide]"));
    var mode = "salaire", courant, dire, SVG = "http://www.w3.org/2000/svg";

    /* Une page sans exemple (valeur officielle changée) n'a pas encore de rubans : ils sont créés une fois. */
    function preparer(parts) {
      parts.forEach(function (p) {
        var trace = document.createElementNS(SVG, "path"), li = document.createElement("li");
        trace.setAttribute("class", "as-ruban as-ruban-" + p.cle);
        dessin.appendChild(trace);
        li.className = "as-part as-part-" + p.cle;
        li.append(document.createElement("span"), " ", document.createElement("strong"));
        liste.appendChild(li);
      });
    }
    function rendre() {
      courant = MODES[mode].calcul(curseur.value);
      var vu = affichage(courant);
      if (!liste.children.length) { preparer(vu.parts); }
      vu.parts.forEach(function (p, i) {
        dessin.children[i].setAttribute("d", p.trace);
        liste.children[i].style.top = p.centre + "%";
        liste.children[i].querySelector("span").textContent = p.nom;
        liste.children[i].querySelector("strong").textContent = p.texte;
      });
      $("scene-total-nom").textContent = vu.total.nom;
      $("scene-total").textContent = vu.total.texte;
      $("scene-valeur").textContent = vu.valeur;
      $("scene-reponse").textContent = vu.reponse;
      $("scene-hypotheses").textContent = vu.hypotheses;
      curseur.setAttribute("aria-valuetext", vu.valeur);
      curseur.style.setProperty("--part", ((curseur.value - curseur.min) / (curseur.max - curseur.min) * 100) + "%");
      suite.href = (scene.getAttribute("data-racine") || "") + courant.page;
    }
    /* Lecteur d'écran : la réponse est dite une fois le geste terminé, pas à chaque pas. */
    function annoncer() {
      clearTimeout(dire);
      dire = setTimeout(function () { annonce.textContent = courant.reponse; }, 700);
    }
    function choisir(cle) {
      var m = MODES[cle];
      mode = cle;
      boutons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-calcul") === cle)); });
      guides.forEach(function (g) { g.hidden = g.getAttribute("data-guide") !== cle; });
      curseur.min = m.min; curseur.max = m.max; curseur.step = m.pas; curseur.value = m.depart;
      $("scene-libelle").textContent = m.libelle;
      rendre();
      annoncer();
    }

    boutons.forEach(function (b) { b.addEventListener("click", function () { choisir(b.getAttribute("data-calcul")); }); });
    curseur.addEventListener("input", function () { rendre(); annoncer(); });
    suite.addEventListener("click", function () {
      try {
        sessionStorage.setItem("ea:apercu", JSON.stringify({ page: courant.page, params: courant.params, at: Date.now() }));
      } catch (_) { /* Stockage bloqué : l'outil s'ouvre avec ses valeurs de départ. */ }
    });
    rendre();
    /* Les rubans se déroulent quand on arrive devant eux ; ensuite ils se transforment, sans jamais se vider. */
    var flux = scene.querySelector(".as-flux.as-deroule");
    if (flux && window.IntersectionObserver) {
      flux.classList.remove("as-deroule");
      new IntersectionObserver(function (vus, guet) {
        if (vus.some(function (v) { return v.isIntersecting; })) { guet.disconnect(); flux.classList.add("as-deroule"); }
      }, { threshold: 0.15 }).observe(flux);
    }
  }

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else { boot(); }
})();
