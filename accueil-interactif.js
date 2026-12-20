/* Accueil V2 interactif : sélecteur des 5 mascottes et mini-simulateur à curseur. Pure DOM, 0 cookie, 0 réseau. */
(function () {
  "use strict";

  function euro(n) {
    return Math.round(n).toLocaleString("fr-FR").replace(/\s/g, "\u202f") + "\u202f€";
  }

  function ligne(label, montant, max, accent) {
    return { label: label, montant: montant === null ? "Hors plafond" :
      montant.toLocaleString("fr-FR", {style:"currency", currency:"EUR"}) + " / mois",
      pct: Math.max(0, Math.round(100 * montant / max)), accent: accent };
  }

  function calculerSalaire(value) {
    var brut = Number(value);
    var params = {sens:"brut_annuel", montant:brut, statut:"cadre", parts:1, avantages:180};
    var r = window.EA_SALAIRE.calculer(params);
    var max = r.coutCompletMensuel;
    return {
      params: params, valeur: euro(brut) + " brut / an",
      lignes: [
        ligne("Net estimé après impôt", r.netApresIrMensuel, max, true),
        ligne("Net avant impôt", r.netAvantIrMensuel, max, false),
        ligne("Coût complet employeur", max, max, false)
      ],
      bulle: "Cadre, une part fiscale et " + euro(params.avantages) + " d’avantages mensuels. Ajustez ces hypothèses dans la calculatrice.",
      mascotte: "ines", mascotteNom: "Inès · Paie et social",
      ctaTexte: "Affiner cette estimation →", ctaHref: "outils/salaire-brut-net-employeur.html"
    };
  }

  function calculerStatut(value) {
    var ca = Number(value);
    var params = {ca_ht:ca, charges:Math.round(ca * 0.15), activite:"bnc", parts:1};
    var r = window.EA_STATUTS.comparerStatuts(ca, params.charges, params.activite, params.parts, null);
    var e = r.eurl.netDisponible / 12;
    var m = r.micro.eligible ? r.micro.netDisponible / 12 : null;
    var a = r.sasu.netDisponible / 12;
    var max = Math.max(e, m, a, 1);
    return {
      params: params, valeur: euro(ca) + " CA HT / an",
      lignes: [
        ligne("EURL à l’IS", e, max, e === max),
        ligne("Micro-entreprise (BNC)", m, max, m === max),
        ligne("SASU à l’IS", a, max, a === max)
      ],
      bulle: "Net estimé en BNC, une part, sans ACRE et " + euro(params.charges) + " de charges par an (15 %). Comparez aussi la protection sociale.",
      mascotte: "antoine", mascotteNom: "Antoine · Comptabilité et fiscalité",
      ctaTexte: "Comparer avec vos charges →", ctaHref: "outils/comparateur-statut-dirigeant.html"
    };
  }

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

    if (ctaEl) ctaEl.addEventListener("click", function () {
      var demo = mode === "salaire" ? calculerSalaire(slider.value) : calculerStatut(slider.value);
      try {
        sessionStorage.setItem("ea:apercu", JSON.stringify({page:demo.ctaHref, params:demo.params, at:Date.now()}));
      } catch (_) {
        ctaEl.textContent = "Stockage bloqué · ressaisissez le montant dans l’outil";
      }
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
