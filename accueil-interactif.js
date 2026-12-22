/* Accueil : un vrai calcul dans la Une. Les moteurs sont ceux des simulateurs ; le dessin montre où va chaque euro.
   Pure DOM, 0 cookie, 0 réseau. Le mouvement s'arrête seul après quelques secondes et respecte prefers-reduced-motion. */
(function () {
  "use strict";
  var NN = "\u202f";

  function euro(n) { return Math.round(n).toLocaleString("fr-FR").replace(/\s/g, NN) + NN + "€"; }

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
      reponse: "Votre salarié garde " + euro(r.netApresIrMensuel) + " par mois. Vous en dépensez " + euro(r.coutCompletMensuel) + ".",
      hypotheses: "Cadre, une part fiscale, " + euro(params.avantages) + " d’avantages par mois."
    };
  }

  function calculerDividendes(value) {
    var EA = window.EA, params = { benefice: 100000, statut: "sasu", partRemuneration: Number(value), optionFiscale: "pfu", tmi: 30, tauxReduitIS: true, capital: 0 };
    var r = window.EA_REM_DIV.calculer(params).choix;
    var part = EA.nombre(params.partRemuneration, 0) + "\u00a0%";
    return {
      params: params, page: "outils/remuneration-dividendes.html",
      valeur: part + " en salaire", total: { nom: "Somme disponible dans la société", montant: params.benefice, suffixe: "" },
      parts: [
        { cle: "net", nom: "Net pour vous", montant: r.netDisponible },
        { cle: "impot", nom: "Impôt sur le revenu", montant: r.irRem + r.irDiv },
        { cle: "cotisations", nom: "Cotisations", montant: r.cotisRem + r.psDiv },
        { cle: "autres", nom: "Impôt de la société", montant: r.is }
      ],
      reponse: "Avec " + part + " en salaire et le reste en dividendes, il vous reste " + euro(r.netDisponible) + " sur " + euro(params.benefice) + ".",
      hypotheses: "SASU, tranche à 30" + NN + "%, prélèvement forfaitaire sur les dividendes."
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
      hypotheses: "Activité libérale, 15" + NN + "% de dépenses, une part, sans ACRE" + (r.micro.eligible ? "." : ". Micro-entreprise" + NN + ": plafond dépassé.")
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
    var a = r.depart, b = r.depart + r.epaisseur, c = r.arrivee, d = r.arrivee + r.epaisseur;
    return "M0 " + a + "C50 " + a + " 50 " + c + " 100 " + c + "V" + d + "C50 " + d + " 50 " + b + " 0 " + b + "Z";
  }
  function fil(r) {
    var a = r.depart + r.epaisseur / 2, c = r.arrivee + r.epaisseur / 2;
    return "M0 " + a + "C50 " + a + " 50 " + c + " 100 " + c;
  }

  var api = { salaire: calculerSalaire, dividendes: calculerDividendes, statut: calculerStatut, disposer: disposer, modes: MODES };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ACCUEIL = api; }
  if (typeof document === "undefined") { return; }

  function boot() {
    var scene = document.querySelector("[data-scene-calcul]");
    if (!scene) { return; }
    var $ = function (id) { return document.getElementById(id); };
    var curseur = $("scene-curseur"), dessin = $("scene-flux"), liste = $("scene-parts"), annonce = $("scene-annonce"), suite = $("scene-suite");
    var boutons = Array.prototype.slice.call(scene.querySelectorAll("[data-calcul]"));
    var calme = window.matchMedia("(prefers-reduced-motion: reduce)");
    var mode = "salaire", courant, arret, dire, image, SVG = "http://www.w3.org/2000/svg";

    function vivant() {
      if (calme.matches) { return; }
      scene.classList.add("est-vivant");
      clearTimeout(arret);
      arret = setTimeout(function () { scene.classList.remove("est-vivant"); }, 4500);
    }
    /* Une ligne par part : le ruban, son fil animé et son étiquette, créés une fois par calcul. */
    function preparer(parts) {
      dessin.replaceChildren();
      liste.replaceChildren();
      parts.forEach(function (p, i) {
        ["path", "path"].forEach(function (t, k) {
          var e = document.createElementNS(SVG, t);
          e.setAttribute("class", (k ? "flux-fil flux-fil-" : "flux-ruban flux-") + p.cle);
          e.style.setProperty("--rang", i);
          dessin.appendChild(e);
        });
        var li = document.createElement("li"), nom = document.createElement("span"), montant = document.createElement("strong");
        li.className = "flux-part flux-part-" + p.cle;
        li.style.setProperty("--rang", i);
        nom.textContent = p.nom;
        li.append(nom, montant);
        liste.appendChild(li);
      });
    }
    function peindre(r, avancee) {
      var places = disposer(r.parts.map(function (p) { return Math.max(0, p.montant); }));
      r.parts.forEach(function (p, i) {
        dessin.children[i * 2].setAttribute("d", ruban(places[i]));
        dessin.children[i * 2 + 1].setAttribute("d", fil(places[i]));
        liste.children[i].style.top = places[i].centre + "%";
        liste.children[i].firstChild.textContent = p.nom;
        liste.children[i].lastChild.textContent = euro(p.montant * avancee);
      });
      $("scene-total-nom").textContent = r.total.nom;
      $("scene-total").textContent = euro(r.total.montant * avancee) + r.total.suffixe;
    }
    function rendre() {
      courant = MODES[mode].calcul(curseur.value);
      if (liste.children.length !== courant.parts.length) { preparer(courant.parts); }
      cancelAnimationFrame(image);
      peindre(courant, 1);
      $("scene-valeur").textContent = courant.valeur;
      $("scene-reponse").textContent = courant.reponse;
      $("scene-hypotheses").textContent = courant.hypotheses;
      curseur.setAttribute("aria-valuetext", courant.valeur);
      curseur.style.setProperty("--part", ((curseur.value - curseur.min) / (curseur.max - curseur.min) * 100) + "%");
      suite.href = courant.page;
      /* Lecteur d'écran : la réponse est dite une fois le geste terminé, pas à chaque pas. */
      clearTimeout(dire);
      dire = setTimeout(function () { annonce.textContent = courant.reponse; }, 700);
    }
    /* Entrée d'un calcul : les rubans se déroulent (feuille de style) et les montants montent jusqu'à leur valeur. */
    function entrer() {
      preparer(courant.parts);
      peindre(courant, 1);
      if (calme.matches) { return; }
      scene.classList.remove("est-entree");
      void scene.offsetWidth;
      scene.classList.add("est-entree");
      vivant();
      var r = courant, debut = performance.now();
      (function pas(t) {
        var x = Math.min(1, Math.max(0, (t - debut) / 900));
        peindre(r, 1 - Math.pow(1 - x, 3));
        if (x < 1) { image = requestAnimationFrame(pas); }
      })(debut);
    }
    function choisir(cle) {
      var m = MODES[cle];
      mode = cle;
      boutons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-calcul") === cle)); });
      curseur.min = m.min; curseur.max = m.max; curseur.step = m.pas; curseur.value = m.depart;
      $("scene-libelle").textContent = m.libelle;
      rendre();
      entrer();
    }

    boutons.forEach(function (b) { b.addEventListener("click", function () { choisir(b.getAttribute("data-calcul")); }); });
    curseur.addEventListener("input", function () { rendre(); vivant(); });
    suite.addEventListener("click", function () {
      try {
        sessionStorage.setItem("ea:apercu", JSON.stringify({ page: courant.page, params: courant.params, at: Date.now() }));
      } catch (_) { /* Stockage bloqué : l'outil s'ouvre avec ses valeurs de départ. */ }
    });
    choisir("salaire");
    annonce.textContent = "";
    clearTimeout(dire);
  }

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else { boot(); }
})();
