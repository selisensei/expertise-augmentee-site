/* Accueil V2 interactif : sélecteur des 5 mascottes et mini-simulateur à curseur. Pure DOM, 0 cookie, 0 réseau. */
(function () {
  "use strict";

  function euro(n) {
    return Math.round(n).toLocaleString("fr-FR").replace(/\s/g, "\u202f") + "\u202f€";
  }

  function calculerSalaire(brutAnnuel) {
    var brut = Math.max(20000, Math.min(120000, Number(brutAnnuel) || 42000));
    var netAvantIr = brut * 0.75;
    var netApresIr = netAvantIr * 0.94;
    var coutEmployeur = brut * 1.45;
    var max = coutEmployeur;
    return {
      valeur: euro(brut) + " brut / an",
      lignes: [
        { label: "Net en poche estimé (après IR)", montant: euro(netApresIr / 12) + " / mois", pct: Math.round((netApresIr / max) * 100), accent: true },
        { label: "Net avant impôt", montant: euro(netAvantIr / 12) + " / mois", pct: Math.round((netAvantIr / max) * 100), accent: false },
        { label: "Coût total employeur", montant: euro(coutEmployeur / 12) + " / mois", pct: 100, accent: false }
      ],
      bulle: "Pour 1\u202f€ net en poche, le coût employeur ressort autour de " + (coutEmployeur / netApresIr).toFixed(2).replace(".", ",") + "\u202f€ (statut cadre indicatif).",
      mascotte: "ines",
      mascotteNom: "Inès · Paie & social",
      ctaTexte: "Ouvrir la calculatrice complète et imprimer →",
      ctaHref: "outils/salaire-brut-net-employeur.html"
    };
  }

  function calculerStatut(caAnnuel) {
    var ca = Math.max(25000, Math.min(200000, Number(caAnnuel) || 80000));
    var env = ca * 0.85;
    var eurlMois = (env * 0.62) / 12;
    var sasuMois = (env * 0.51) / 12;
    var microEligible = ca <= 83600;   // plafond services 2026-2028 (donnees.json : micro_plafond_services)
    var microMois = microEligible ? ((ca * 0.744 - Math.max(0, ca * 0.66 - 11600) * 0.14) / 12) : 0;
    var max = Math.max(eurlMois, sasuMois, microMois, 1);
    var gagnant = microEligible && microMois >= eurlMois ? "la micro-entreprise" : "l’EURL (IS · TNS)";
    return {
      valeur: euro(ca) + " CA HT / an",
      lignes: [
        { label: "EURL à l’IS (gérant TNS)", montant: euro(eurlMois) + " / mois", pct: Math.round((eurlMois / max) * 100), accent: !microEligible || eurlMois > microMois },
        { label: "Micro-entreprise (BNC)", montant: microEligible ? euro(microMois) + " / mois" : "Hors plafond (> 83\u202f600\u202f€)", pct: microEligible ? Math.round((microMois / max) * 100) : 0, accent: microEligible && microMois >= eurlMois },
        { label: "SASU (assimilé salarié)", montant: euro(sasuMois) + " / mois", pct: Math.round((sasuMois / max) * 100), accent: false }
      ],
      bulle: microEligible
        ? "Avec 15\u202f% de frais estimés, " + gagnant + " maximise le net mensuel avant arbitrage protection sociale."
        : "Au-delà de 83\u202f600\u202f€ de CA en prestations, la micro-entreprise sort du plafond : l’EURL laisse plus de net immédiat que la SASU.",
      mascotte: "antoine",
      mascotteNom: "Antoine · Comptabilité et fiscalité",
      ctaTexte: "Comparer avec vos vraies charges et l’ACRE →",
      ctaHref: "outils/comparateur-statut-dirigeant.html"
    };
  }

  var api = { calculerSalaire: calculerSalaire, calculerStatut: calculerStatut };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ACCUEIL = api; }
  if (typeof document === "undefined") { return; }

  function initMascottes() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-mascotte-tab]"));
    var panels = Array.prototype.slice.call(document.querySelectorAll("[data-mascotte-panel]"));
    if (!tabs.length || !panels.length) { return; }
    function activer(id) {
      tabs.forEach(function (t) {
        var actif = t.getAttribute("data-mascotte-tab") === id;
        t.tabIndex = actif ? 0 : -1;
        t.setAttribute("aria-selected", actif ? "true" : "false");
        t.classList.toggle("est-actif", actif);
      });
      panels.forEach(function (p) {
        var actif = p.getAttribute("data-mascotte-panel") === id;
        p.hidden = !actif;
        if (actif) {
          p.classList.remove("stage-entree");
          void p.offsetWidth;
          p.classList.add("stage-entree");
        }
      });
    }
    function ouvrirLien() {
      var cible = document.getElementById(location.hash.slice(1));
      if (tabs.indexOf(cible) >= 0) {
        activer(cible.getAttribute("data-mascotte-tab"));
        cible.closest(".studio-stage").scrollIntoView({block: "nearest"});
      } else if (!location.hash) {
        activer(tabs[0].getAttribute("data-mascotte-tab"));
      }
    }
    function choisir(t) {
      activer(t.getAttribute("data-mascotte-tab"));
      if (location.protocol !== "file:") {
        history.replaceState(history.state, "", "#" + t.id);
      }
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { choisir(t); });
      t.addEventListener("keydown", function (event) {
        var n = tabs.length;
        var index = {ArrowLeft: (i+n-1)%n, ArrowRight: (i+1)%n, Home: 0, End: n-1}[event.key];
        if (typeof index !== "number") return;
        event.preventDefault();
        choisir(tabs[index]);
        tabs[index].focus();
      });
    });
    window.addEventListener("hashchange", ouvrirLien);
    ouvrirLien();
  }

  function initDemo() {
    var slider = document.getElementById("demo-curseur");
    var valEl = document.getElementById("demo-valeur");
    var labelEl = document.getElementById("demo-libelle");
    var minEl = document.getElementById("demo-min");
    var maxEl = document.getElementById("demo-max");
    var bulleEl = document.getElementById("demo-bulle");
    var imgEl = document.getElementById("demo-mascotte-img");
    var nomEl = document.getElementById("demo-mascotte-nom");
    var ctaEl = document.getElementById("demo-cta");
    var modes = Array.prototype.slice.call(document.querySelectorAll("[data-demo-mode]"));
    if (!slider || !valEl || !modes.length) { return; }

    var mode = "salaire";
    function rendre() {
      var res = mode === "salaire" ? calculerSalaire(slider.value) : calculerStatut(slider.value);
      valEl.textContent = res.valeur;
      res.lignes.forEach(function (l, idx) {
        var lbl = document.getElementById("demo-l-" + idx);
        var mnt = document.getElementById("demo-m-" + idx);
        var bar = document.getElementById("demo-b-" + idx);
        if (lbl) { lbl.textContent = l.label; }
        if (mnt) { mnt.textContent = l.montant; }
        if (bar) {
          bar.style.width = Math.max(l.pct, l.pct > 0 ? 4 : 0) + "%";
          bar.classList.toggle("est-accent", Boolean(l.accent));
        }
      });
      if (bulleEl) { bulleEl.textContent = res.bulle; }
      if (imgEl) {
        imgEl.src = "mascottes/" + res.mascotte + ".webp";
        imgEl.alt = res.mascotteNom;
      }
      if (nomEl) { nomEl.textContent = res.mascotteNom; }
      if (ctaEl) {
        ctaEl.textContent = res.ctaTexte;
        ctaEl.setAttribute("href", res.ctaHref);
      }
    }

    modes.forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-demo-mode") === "statut" ? "statut" : "salaire";
        modes.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        if (mode === "salaire") {
          slider.min = "20000"; slider.max = "120000"; slider.step = "1000"; slider.value = "42000";
          if (labelEl) { labelEl.textContent = "Salaire brut annuel"; }
          if (minEl) { minEl.textContent = "20\u202f000\u202f€"; }
          if (maxEl) { maxEl.textContent = "120\u202f000\u202f€"; }
        } else {
          slider.min = "25000"; slider.max = "200000"; slider.step = "2500"; slider.value = "80000";
          if (labelEl) { labelEl.textContent = "Chiffre d’affaires annuel HT"; }
          if (minEl) { minEl.textContent = "25\u202f000\u202f€"; }
          if (maxEl) { maxEl.textContent = "200\u202f000\u202f€"; }
        }
        rendre();
      });
    });

    slider.addEventListener("input", rendre);
    rendre();
  }

  function boot() {
    initMascottes();
    initDemo();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
