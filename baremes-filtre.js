/* Hydratation des constantes officielles depuis window.EA_DONNEES + filtre instantané. Pure DOM, 0 cookie, 0 réseau. */
(function () {
  "use strict";
  function normaliser(texte) {
    return String(texte || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }
  function correspond(texteLigne, requete) {
    var q = normaliser(requete);
    if (!q) { return true; }
    var cible = normaliser(texteLigne);
    return q.split(" ").every(function (mot) { return cible.indexOf(mot) !== -1; });
  }
  function classerFamille(cle, entree) {
    if (/(?:^tva_|^facture_|^efacture_|^pdp_|^rsi_|^ca3_|e_invoicing|facturation)/i.test(cle)) { return "tva"; }
    if (/(?:^taux_legal_|^bce_|^delai_|^penalit|^indemnite_forfaitaire|^majoration_points|^plancher_multiple|^bfr_)/i.test(cle)) { return "tresorerie"; }
    if (/(?:^smic_|^pass_|^pmss|^csg_|^crds_|^seuil_social|^licenciement_|^rupture_|^ferie_|^jours_ouvres|^cotisation|^salaire_|^travail_|^rgdu|^plafond_ss)/i.test(cle)) { return "social"; }
    if (/(?:^is_|^ir_|^pfu_|^dividendes_|^micro_|^cession_|^ik_|^amortissement_|^plus_value|^abattement_|^decote_|^tmi_)/i.test(cle)) { return "fiscalite"; }
    var lib = String((entree && entree.libelle) || "");
    if (/\b(tva|facture\s+[ée]lectronique|rsi|ca3)\b/i.test(lib)) { return "tva"; }
    if (/\b(int[ée]r[êe]t\s+l[ée]gal|bce|retard|paiement|recouvrement)\b/i.test(lib)) { return "tresorerie"; }
    if (/\b(smic|pass|urssaf|salari[ée]|licenciement|rupture|social|f[ée]ri[ée])\b/i.test(lib)) { return "social"; }
    if (/\b(imp[ôo]t|pfu|dividende|micro|cession|kilom[ée]trique|amortissement|is|ir)\b/i.test(lib)) { return "fiscalite"; }
    return "conformite";
  }
  var MOIS_COURTS = ["", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function formaterDateIso(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) { return String(iso || ""); }
    var p = iso.trim().split("-");
    var j = parseInt(p[2], 10);
    var m = parseInt(p[1], 10);
    return (j === 1 ? "1er" : String(j)) + " " + (MOIS_COURTS[m] || p[1]) + " " + p[0];
  }
  function copierTexte(texte, btn) {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") { return; }
    navigator.clipboard.writeText(texte).then(function () {
      var orig = btn.textContent;
      btn.textContent = "Copié ✓";
      btn.setAttribute("data-copie", "1");
      window.setTimeout(function () {
        btn.textContent = orig;
        btn.removeAttribute("data-copie");
      }, 1500);
    }).catch(function () {});
  }
  function formaterValeur(c) {
    if (c && typeof c.texte === "string" && c.texte.trim()) { return c.texte.trim(); }
    var val = c ? c.valeur : "";
    var unite = String((c && c.unite) || "").trim();
    if (unite.toLowerCase() === "date" && typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
      var p = val.trim().split("-");
      var j = parseInt(p[2], 10);
      var m = parseInt(p[1], 10);
      return (j === 1 ? "1er" : String(j)) + " " + (MOIS_COURTS[m] || p[1]) + " " + p[0];
    }
    if (typeof val === "boolean") { return val ? "Oui" : "Non"; }
    var txt;
    if (typeof val === "number") {
      txt = val.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
    } else {
      txt = String(val == null ? "" : val);
    }
    if (unite === "%" || unite === "€") { return txt + "\u202f" + unite; }
    return (txt + " " + unite).trim();
  }
  var api = {
    normaliser: normaliser,
    correspond: correspond,
    classerFamille: classerFamille,
    formaterValeur: formaterValeur
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_BAREMES = api; }
  if (typeof document === "undefined") { return; }

  var champ = document.getElementById("baremes-recherche");
  var compteur = document.getElementById("baremes-compteur");
  var btnImpr = document.getElementById("baremes-imprimer");
  var boutons = Array.prototype.slice.call(document.querySelectorAll("button[data-filtre-famille]"));
  var sections = Array.prototype.slice.call(document.querySelectorAll("section[data-section-famille]"));
  if (!sections.length) { return; }

  function hydraterDepuisDonnees() {
    var data = window.EA_DONNEES && window.EA_DONNEES.constantes;
    if (!data || typeof data !== "object") { return; }
    var assoc = {};
    var mapEl = document.getElementById("baremes-outils-map");
    if (mapEl && mapEl.textContent) {
      try { assoc = JSON.parse(mapEl.textContent); } catch (_e) { assoc = {}; }
    }
    var parFamille = { social: [], fiscalite: [], tva: [], tresorerie: [], conformite: [] };
    Object.keys(data).sort().forEach(function (cle) {
      var entree = data[cle];
      if (!entree || typeof entree !== "object") { return; }
      var fam = classerFamille(cle, entree);
      if (!parFamille[fam]) { parFamille[fam] = []; }
      parFamille[fam].push({ cle: cle, c: entree });
    });
    sections.forEach(function (sec) {
      var fam = sec.getAttribute("data-section-famille") || "";
      var tbody = sec.querySelector("tbody");
      var liste = parFamille[fam] || [];
      if (!tbody || !liste.length) { return; }
      tbody.replaceChildren();
      liste.forEach(function (item) {
        var cle = item.cle;
        var c = item.c;
        var libelle = String(c.libelle || cle);
        var val = formaterValeur(c);
        var srcTitre = String(c.source_titre || "Source officielle");
        var srcUrl = String(c.source_url || "");
        var verif = String(c.verifie_le || "");
        var tr = document.createElement("tr");
        tr.setAttribute("data-famille", fam);
        tr.setAttribute("data-recherche", (cle + " " + libelle + " " + val + " " + srcTitre).toLowerCase());

        var tdLib = document.createElement("td");
        var st = document.createElement("strong");
        st.textContent = libelle;
        var br1 = document.createElement("br");
        var noteCle = document.createElement("span");
        noteCle.className = "note";
        noteCle.textContent = "Clé : ";
        var code = document.createElement("code");
        code.textContent = cle;
        noteCle.appendChild(code);
        tdLib.append(st, br1, noteCle);

        var tdVal = document.createElement("td");
        tdVal.className = "val";
        var spanVal = document.createElement("span");
        spanVal.textContent = val;
        tdVal.appendChild(spanVal);
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          var btnCop = document.createElement("button");
          btnCop.type = "button";
          btnCop.className = "baremes-copier";
          btnCop.textContent = "Copier";
          btnCop.setAttribute("aria-label", "Copier " + val + " et sa source");
          (function (vTxt, sTxt, dTxt, bEl) {
            bEl.addEventListener("click", function () {
              var citation = vTxt + ", " + sTxt + (dTxt ? " (vérifié le " + formaterDateIso(dTxt) + ")" : "");
              copierTexte(citation, bEl);
            });
          })(val, srcTitre, verif, btnCop);
          tdVal.appendChild(btnCop);
        }

        var tdSrc = document.createElement("td");
        if (srcUrl.indexOf("https://") === 0) {
          var aSrc = document.createElement("a");
          aSrc.href = srcUrl;
          aSrc.rel = "noopener";
          aSrc.textContent = srcTitre + " ↗";
          tdSrc.appendChild(aSrc);
        } else {
          tdSrc.textContent = srcTitre;
        }
        if (verif) {
          tdSrc.appendChild(document.createElement("br"));
          var nv = document.createElement("span");
          nv.className = "note";
          nv.textContent = "Vérifié le " + formaterDateIso(verif);
          tdSrc.appendChild(nv);
        }

        var tdOut = document.createElement("td");
        var infoOut = assoc[cle];
        if (Array.isArray(infoOut) && infoOut.length >= 2) {
          var aOut = document.createElement("a");
          aOut.href = "../outils/" + infoOut[0];
          aOut.textContent = infoOut[1];
          tdOut.appendChild(aOut);
        } else {
          tdOut.textContent = "Aucun";
        }

        tr.append(tdLib, tdVal, tdSrc, tdOut);
        tbody.appendChild(tr);
      });
    });
  }

  hydraterDepuisDonnees();

  /* Sur téléphone, chaque thème montre ses six premières valeurs (style.css) ; ce bouton, une recherche ou un filtre ouvre le reste. */
  var ouvertes = [];
  sections.forEach(function (sec) {
    var n = sec.querySelectorAll("tbody tr").length;
    if (n <= 6) { ouvertes.push(sec); return; }
    var plus = document.createElement("button");
    plus.type = "button";
    plus.className = "secondaire baremes-tout";
    plus.textContent = "Afficher les " + n + " valeurs";
    plus.addEventListener("click", function () {
      var suite = sec.querySelectorAll("tbody tr")[6].querySelector("a, button");
      ouvertes.push(sec);
      appliquer();
      if (suite) { suite.focus({ preventScroll: true }); }
    });
    sec.appendChild(plus);
  });
  var etroit = window.matchMedia ? window.matchMedia("(max-width: 45rem)") : { matches: false };
  if (etroit.addEventListener) { etroit.addEventListener("change", function () { appliquer(); }); }

  var familleActive = "";
  function appliquer() {
    var q = champ ? champ.value : "";
    var visibles = 0, resume = false;
    sections.forEach(function (sec) {
      var fam = sec.getAttribute("data-section-famille") || "";
      var okFam = !familleActive || fam === familleActive;
      var lignes = Array.prototype.slice.call(sec.querySelectorAll("tbody tr"));
      var vSec = 0;
      lignes.forEach(function (tr) {
        var ok = okFam && correspond(tr.getAttribute("data-recherche") || tr.textContent, q);
        tr.hidden = !ok;
        if (ok) { vSec += 1; visibles += 1; }
      });
      sec.hidden = vSec === 0;
      var entiere = Boolean(q.trim() || familleActive) || ouvertes.indexOf(sec) !== -1;
      sec.classList.toggle("est-entiere", entiere);
      if (!entiere) { resume = true; }
    });
    if (compteur) {
      compteur.textContent = visibles + " valeur" + (visibles > 1 ? "s" : "") + " affichée" + (visibles > 1 ? "s" : "") + ".";
      if (resume && etroit.matches) { compteur.textContent = visibles + " valeurs, dont les six premières de chaque thème sont affichées."; }
    }
  }
  boutons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      familleActive = btn.getAttribute("data-filtre-famille") || "";
      boutons.forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      appliquer();
    });
  });
  if (champ) { champ.addEventListener("input", appliquer); }
  if (btnImpr) { btnImpr.addEventListener("click", function () { window.print(); }); }
  appliquer();
})();
