/* Atelier Simulateurs V7 : scénarios cabinet en 1 clic, recalcul réactif, état d’attente, FAQ accordéon. Pure DOM, 0 cookie. */
(function () {
  "use strict";

  var SCENARIOS = {
    "impot-societes": [
      { label: "TPE · 35 k€", valeurs: { benefice: "35000", mois: "12", ca: "420000" } },
      { label: "PME · 100 k€", valeurs: { benefice: "100000", mois: "12", ca: "2000000" } },
      { label: "ETI · 3,5 M€", valeurs: { benefice: "3500000", mois: "12", ca: "15000000" } }
    ],
    "salaire-brut-net-employeur": [
      { label: "Non-cadre · 30 k€", valeurs: { sens: "brut_annuel", montant: "30000", statut: "non_cadre", parts: "1", avantages: "140" } },
      { label: "Cadre · 48 k€", valeurs: { sens: "brut_annuel", montant: "48000", statut: "cadre", parts: "1", avantages: "200" } },
      { label: "Proche SMIC · 23 k€", valeurs: { sens: "brut_annuel", montant: "23000", statut: "smic", parts: "1", avantages: "100" } }
    ],
    "impot-revenu": [
      { label: "Célibataire · 38 k€", valeurs: { revenu: "38000", parts: "1", supplement: "0" } },
      { label: "Couple · 78 k€ (2 parts)", valeurs: { revenu: "78000", parts: "2", supplement: "0" } },
      { label: "Prime +10 k€ · 65 k€", valeurs: { revenu: "65000", parts: "1", supplement: "10000" } }
    ],
    "remuneration-dividendes": [
      { label: "SASU · 80 k€ (50/50)", valeurs: { benefice: "80000", statut: "sasu", partRemuneration: "50" } },
      { label: "SASU · 120 k€ (30/70)", valeurs: { benefice: "120000", statut: "sasu", partRemuneration: "30" } },
      { label: "EURL · 90 k€ (60/40)", valeurs: { benefice: "90000", statut: "eurl", partRemuneration: "60" } }
    ],
    "micro-vs-reel": [
      { label: "Consultant · 55 k€", valeurs: { ca: "55000", charges: "12000" } },
      { label: "Prestation · 75 k€", valeurs: { ca: "75000", charges: "24000" } },
      { label: "Commerce · 140 k€", valeurs: { ca: "140000", charges: "95000" } }
    ],
    "cession-titres-plus-value": [
      { label: "Cession · 250 k€", valeurs: { prix_cession: "250000", prix_acquisition: "20000", frais: "5000" } },
      { label: "Cession · 650 k€", valeurs: { prix_cession: "650000", prix_acquisition: "50000", frais: "15000" } }
    ],
    "seuils-sociaux": [
      { label: "Cap 11 salariés", valeurs: { effectif_actuel: "10", effectif_cible: "12" } },
      { label: "Cap 50 salariés", valeurs: { effectif_actuel: "48", effectif_cible: "52" } },
      { label: "Cap 250 salariés", valeurs: { effectif_actuel: "240", effectif_cible: "260" } }
    ],
    "seuil-rentabilite-bfr": [
      { label: "Cabinet · 350 k€", valeurs: { ca: "350000", charges_fixes: "160000", delai_clients: "45", delai_fournisseurs: "30" } },
      { label: "PME négoce · 1,2 M€", valeurs: { ca: "1200000", charges_fixes: "280000", delai_clients: "60", delai_fournisseurs: "45" } }
    ],
    "regime-tva-2027": [
      { label: "TPE · 180 k€", valeurs: { ca_n1: "180000", ca_n: "210000" } },
      { label: "PME · 950 k€", valeurs: { ca_n1: "950000", ca_n: "1050000" } },
      { label: "PME · 1,4 M€", valeurs: { ca_n1: "1400000", ca_n: "1500000" } }
    ],
    "feuille-de-route-2027": [
      { label: "TPE · 8 salariés", valeurs: { ca_ht: "450000", effectif: "8" } },
      { label: "PME · 48 salariés", valeurs: { ca_ht: "4800000", effectif: "48" } },
      { label: "ETI · 280 salariés", valeurs: { ca_ht: "52000000", effectif: "280" } }
    ],
    "tva-ht-ttc": [
      { label: "1 000 € HT · 20 %", valeurs: { sens: "ht", montant: "1000", taux: "normal" } },
      { label: "12 500 € HT · 20 %", valeurs: { sens: "ht", montant: "12500", taux: "normal" } },
      { label: "2 400 € HT · 10 %", valeurs: { sens: "ht", montant: "2400", taux: "intermediaire" } }
    ],
    "penalites-retard": [
      { label: "Facture 5 000 €", valeurs: { montant: "5000" } },
      { label: "Facture 24 000 €", valeurs: { montant: "24000" } }
    ],
    "amortissement": [
      { label: "Matériel · 15 k€ / 5 ans", valeurs: { valeur: "15000", duree: "5" } },
      { label: "Équipement · 60 k€ / 7 ans", valeurs: { valeur: "60000", duree: "7" } }
    ],
    "taille-entreprise": [
      { label: "Petite · 25 sal.", valeurs: { bilan: "1800000", ca: "3200000", salaries: "25" } },
      { label: "Moyenne · 85 sal.", valeurs: { bilan: "11000000", ca: "19000000", salaries: "85" } }
    ],
    "revision-loyer-commercial": [
      { label: "Boutique · 24 k€ (ILC)", valeurs: { indice_type: "ILC", loyer: "24000", indice_base: "131.67", indice_nouveau: "137.71" } },
      { label: "Bureaux · 60 k€ (ILAT)", valeurs: { indice_type: "ILAT", loyer: "60000", indice_base: "130.00", indice_nouveau: "136.50" } }
    ],
    "comparateur-statut-dirigeant": [
      { label: "Consultant · 60 k€", valeurs: { activite: "bnc", ca_ht: "60000", charges: "8000", parts: "1" } },
      { label: "Indépendant · 95 k€", valeurs: { activite: "bnc", ca_ht: "95000", charges: "18000", parts: "1" } },
      { label: "Commerce · 150 k€", valeurs: { activite: "ventes", ca_ht: "150000", charges: "85000", parts: "2" } }
    ],
    "controleur-mentions-facture": [
      { label: "TPE · 120 factures/an", valeurs: { montant_facture: "1500", nb_factures: "120" } },
      { label: "PME · 1 200 factures/an", valeurs: { montant_facture: "4200", nb_factures: "1200" } }
    ]
  };

  function scenariosPour(slug) {
    return SCENARIOS[String(slug || "").trim()] || [];
  }

  function declencher(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Un groupe de boutons radio arrive en RadioNodeList (form.elements[nom]) : on coche celui dont la valeur correspond.
  function appliquerRadio(groupe, val) {
    var cible = null;
    Array.prototype.forEach.call(groupe, function (r) {
      if (r && r.type === "radio" && r.value === val) { cible = r; }
    });
    if (!cible) { return false; }
    Array.prototype.forEach.call(groupe, function (r) { if (r && r.type === "radio") { r.checked = r === cible; } });
    declencher(cible);
    return true;
  }

  function appliquerValeurs(form, valeurs) {
    if (!form || !valeurs) { return false; }
    var modifie = false;
    Object.keys(valeurs).forEach(function (cle) {
      var val = String(valeurs[cle]);
      var groupe = form.elements ? form.elements[cle] : null;
      if (groupe && typeof groupe.length === "number" && groupe.tagName !== "SELECT") {
        if (appliquerRadio(groupe, val)) { modifie = true; }
        return;
      }
      var el = document.getElementById(cle) || groupe;
      if (!el) { return; }
      if (el.type === "radio") {
        if (appliquerRadio([el], val)) { modifie = true; }
        return;
      }
      if (el.tagName === "SELECT") {
        var existe = Array.prototype.some.call(el.options, function (o) { return o.value === val; });
        if (!existe) { return; }
      }
      el.value = val;
      declencher(el);
      modifie = true;
    });
    return modifie;
  }

  var api = { SCENARIOS: SCENARIOS, scenariosPour: scenariosPour, appliquerValeurs: appliquerValeurs };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ATELIER = api; }
  if (typeof document === "undefined") { return; }

  function initialiserAtelier() {
    var atelier = document.querySelector(".atelier-simulateur");
    var form = document.getElementById("formulaire");
    var result = document.getElementById("resultat");
    var details = document.getElementById("resultat-contenu");
    if (!form || !result || !details) { return; }

    var slug = atelier ? atelier.getAttribute("data-outil") : "";
    var listeScenarios = scenariosPour(slug);
    var submitBtn = form.querySelector('button[type="submit"]');

    // 1. Scénarios types cabinet en 1 clic au-dessus du formulaire
    if (listeScenarios.length && !form.querySelector(".atelier-scenarios")) {
      var barre = document.createElement("div");
      barre.className = "atelier-scenarios";
      barre.setAttribute("role", "group");
      barre.setAttribute("aria-label", "Scénarios types cabinet");
      var leg = document.createElement("span");
      leg.className = "atelier-scenarios-titre";
      leg.textContent = "Scénarios types";
      barre.appendChild(leg);
      listeScenarios.forEach(function (sc) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "atelier-puce";
        b.textContent = sc.label;
        b.addEventListener("click", function () {
          barre.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          if (appliquerValeurs(form, sc.valeurs) && submitBtn) {
            form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
          }
        });
        barre.appendChild(b);
      });
      form.prepend(barre);
    }

    // 2. Mascotte expressive & état d'attente sobre dans la colonne résultat
    var VOIX_CALC = {
      "antoine": {
        "reflechit": "Gardez la période de calcul sous les yeux.",
        "attention": "Quel seuil s’applique à votre situation ?",
        "approuve": "Reprenez la base de calcul avant de comparer les montants.",
        "explique": "Modifiez un seul montant pour isoler son effet.",
        "sourire": "Notez les hypothèses avec le chiffre retenu."
      },
      "ines": {
        "reflechit": "Pour qui faites-vous cette estimation ?",
        "attention": "Vérifiez les dates et la convention collective applicable.",
        "approuve": "Quel point faudra-t-il expliquer au salarié ?",
        "explique": "Pour l’expliquer simplement, partez de la situation du salarié.",
        "sourire": "Gardez la période et le profil du salarié avec le résultat."
      },
      "claire": {
        "reflechit": "Quel texte s’applique à votre dossier ?",
        "attention": "Relisez la condition signalée et les exceptions prévues.",
        "approuve": "Vérifiez le champ d’application du texte.",
        "explique": "Distinguez la règle générale des exceptions liées au dossier.",
        "sourire": "Conservez la date et la référence du texte consulté."
      },
      "hugo": {
        "reflechit": "Quelle décision voulez-vous prendre ?",
        "attention": "Quelle hypothèse fragilise le plus votre scénario ?",
        "approuve": "Comparez avec une hypothèse plus prudente.",
        "explique": "Testez une variante et mesurez l’écart avec votre point de départ.",
        "sourire": "Présentez les deux scénarios avec leurs hypothèses."
      }
    };
    var carteMascotte = document.getElementById("mascotte-calcul");
    var imgMascotte = carteMascotte ? carteMascotte.querySelector(".mascotte-calcul-img") : null;
    var bulleMascotte = document.getElementById("mascotte-calcul-bulle");
    var slugMascotte = carteMascotte ? (carteMascotte.getAttribute("data-mascotte") || "antoine") : "antoine";
    var dernierEtat = "";
    function reagirMascotte(etat) {
      if (!carteMascotte || !imgMascotte || !bulleMascotte) { return; }
      var voix = VOIX_CALC[slugMascotte] || VOIX_CALC.antoine;
      var cible = "../mascottes/expr/" + slugMascotte + "-" + etat + ".webp";
      carteMascotte.classList.remove("est-alerte", "est-approuve", "est-reflechit");
      if (etat === "attention") { carteMascotte.classList.add("est-alerte"); }
      if (etat === "approuve" || etat === "sourire") { carteMascotte.classList.add("est-approuve"); }
      if (etat === "reflechit") { carteMascotte.classList.add("est-reflechit"); }
      if (imgMascotte.getAttribute("src") !== cible) {
        imgMascotte.src = cible;
        imgMascotte.classList.remove("ea-pop-actif");
        void imgMascotte.offsetWidth;
        imgMascotte.classList.add("ea-pop-actif");
      }
      if (dernierEtat !== etat && voix[etat]) {
        bulleMascotte.textContent = voix[etat];
        bulleMascotte.classList.remove("ea-bulle-actif");
        void bulleMascotte.offsetWidth;
        bulleMascotte.classList.add("ea-bulle-actif");
      }
      dernierEtat = etat;
    }

    var attente = document.querySelector(".atelier-attente");
    var dejaCalcule = !result.hidden && Boolean(details.textContent.trim());
    function syncEtat() {
      var texteRes = details.textContent.trim();
      var actif = !result.hidden && Boolean(texteRes);
      if (attente) { attente.hidden = actif; }
      if (actif) {
        dejaCalcule = true;
        result.classList.remove("atelier-maj");
        void result.offsetWidth;
        result.classList.add("atelier-maj");
        var alerte = result.querySelector('[role="alert"]:not([hidden]), [aria-invalid="true"]');
        reagirMascotte(alerte ? "attention" : "explique");
      }
    }
    new MutationObserver(syncEtat).observe(details, { childList: true, subtree: true, characterData: true });
    new MutationObserver(syncEtat).observe(result, { attributes: true, attributeFilter: ["hidden"] });
    if (atelier) {
      atelier.addEventListener("click", function (e) {
        var b = e.target && typeof e.target.closest === "function" ? e.target.closest(".actions-calcul button, [data-copier-cible]") : null;
        if (b && dejaCalcule) { reagirMascotte("sourire"); }
      });
    }
    syncEtat();

    // 3. Recalcul réactif doux (debounce 240 ms) + calcul initial sans voler le focus ni faire scroller
    if (submitBtn) {
      function soumettreSilencieusement(estInitial) {
        if (typeof form.checkValidity === "function" && !form.checkValidity()) { return; }
        var actifAvant = document.activeElement;
        var sx = window.scrollX || 0;
        var sy = estInitial ? 0 : (window.scrollY || 0);
        var selStart = null;
        var selEnd = null;
        if (actifAvant && (actifAvant.tagName === "INPUT" || actifAvant.tagName === "TEXTAREA")) {
          try {
            selStart = actifAvant.selectionStart;
            selEnd = actifAvant.selectionEnd;
          } catch (_e) {}
        }
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        var restaurer = function () {
          if (estInitial) {
            if (document.activeElement && (document.activeElement === result || result.contains(document.activeElement))) {
              document.activeElement.blur();
            }
          } else if (actifAvant && actifAvant !== document.body && document.activeElement !== actifAvant) {
            try { actifAvant.focus({ preventScroll: true }); } catch (_e) {}
            if (selStart !== null && typeof actifAvant.setSelectionRange === "function") {
              try { actifAvant.setSelectionRange(selStart, selEnd); } catch (_e) {}
            }
          }
          window.scrollTo(sx, sy);
        };
        restaurer();
        window.requestAnimationFrame(restaurer);
      }
      var chrono = null;
      var planifierRecalcul = function () {
        if (!dejaCalcule) { return; }
        reagirMascotte("reflechit");
        window.clearTimeout(chrono);
        chrono = window.setTimeout(function () { soumettreSilencieusement(false); }, 240);
      };
      form.addEventListener("change", planifierRecalcul);
      form.addEventListener("input", planifierRecalcul);
      if (!dejaCalcule) {
        window.setTimeout(function () {
          if (dejaCalcule) { return; }
          soumettreSilencieusement(true);
        }, 0);
      }
    }
  }

  // 4. Amélioration progressive des FAQ en accordéon éditorial minimaliste (HTML statique intact pour SEO/FAQPage)
  function initialiserFaqAccordeon() {
    var sec = document.querySelector('section[aria-labelledby="titre-faq"]');
    if (!sec || sec.classList.contains("faq-accordeon-pret")) { return; }
    var titres = Array.prototype.slice.call(sec.querySelectorAll("h3"));
    if (!titres.length) { return; }
    sec.classList.add("faq-accordeon-pret");
    titres.forEach(function (h3, idx) {
      var reponse = h3.nextElementSibling;
      if (!reponse || reponse.tagName !== "P") { return; }
      var idRep = "faq-rep-" + idx;
      reponse.id = idRep;
      reponse.classList.add("faq-reponse");
      var ouvert = idx === 0;
      reponse.hidden = !ouvert;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-declencheur";
      btn.setAttribute("aria-expanded", ouvert ? "true" : "false");
      btn.setAttribute("aria-controls", idRep);
      var txt = document.createElement("span");
      txt.textContent = h3.textContent;
      var signe = document.createElement("span");
      signe.className = "faq-signe";
      signe.setAttribute("aria-hidden", "true");
      signe.textContent = ouvert ? "−" : "+";
      btn.append(txt, signe);

      btn.addEventListener("click", function () {
        var prochain = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", prochain ? "true" : "false");
        reponse.hidden = !prochain;
        signe.textContent = prochain ? "−" : "+";
      });

      h3.classList.add("faq-question");
      h3.replaceChildren(btn);
    });
  }

  function boot() {
    try {
      var demo = JSON.parse(sessionStorage.getItem("ea:apercu") || "null");
      var fields = {
        "outils/salaire-brut-net-employeur.html": ["sens","montant","statut","parts","avantages"],
        "outils/comparateur-statut-dirigeant.html": ["ca_ht","charges","activite","parts"]
      };
      if (demo && Object.prototype.hasOwnProperty.call(fields, demo.page) &&
          location.pathname.endsWith("/" + demo.page)) {
        sessionStorage.removeItem("ea:apercu");
        if (!location.hash && !location.search && Date.now() - demo.at < 60000) {
          fields[demo.page].forEach(function (id) {
            document.getElementById(id).value = String(demo.params[id]);
          });
        }
      }
    } catch (_) { /* Le formulaire reste utilisable sans stockage. */ }
    initialiserAtelier();
    initialiserFaqAccordeon();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
