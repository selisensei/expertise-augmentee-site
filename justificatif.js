/* Fiche de calcul. Ne recopier que les données du calcul rendu, jamais les champs masqués. */
(function () {
  "use strict";
  function echapperCsv(valeur) {
    var s = String(valeur == null ? "" : valeur)
      .replace(/[\u00a0\u202f]/g, " ")
      .replace(/\r\n|\r|\n/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (/[;"\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }
  function texteCellule(cell) {
    if (!cell) { return ""; }
    if (typeof cell.cloneNode === "function" && typeof cell.querySelectorAll === "function") {
      var copie = cell.cloneNode(true);
      var caches = copie.querySelectorAll('.colonne[aria-hidden="true"]');
      for (var i = 0; i < caches.length; i += 1) {
        if (caches[i].parentNode) { caches[i].parentNode.removeChild(caches[i]); }
      }
      return copie.textContent || "";
    }
    return cell.textContent || "";
  }
  function cellulesDeLigne(row) {
    if (!row) { return []; }
    if (row.cells && row.cells.length) { return Array.prototype.slice.call(row.cells); }
    if (typeof row.querySelectorAll === "function") {
      return Array.prototype.slice.call(row.querySelectorAll("th,td"));
    }
    return [];
  }
  function lignesTableau(table) {
    var sections = [];
    if (table.tHead && table.tHead.rows) { sections.push(table.tHead); }
    if (table.tBodies && table.tBodies.length) {
      for (var b = 0; b < table.tBodies.length; b += 1) { sections.push(table.tBodies[b]); }
    }
    if (table.tFoot && table.tFoot.rows) { sections.push(table.tFoot); }
    var rows = [];
    if (sections.length) {
      sections.forEach(function (sec) {
        if (sec && sec.rows) {
          for (var r = 0; r < sec.rows.length; r += 1) { rows.push(sec.rows[r]); }
        }
      });
    } else if (table.rows && table.rows.length) {
      rows = Array.prototype.slice.call(table.rows);
    } else if (typeof table.querySelectorAll === "function") {
      rows = Array.prototype.slice.call(table.querySelectorAll("tr"));
    }
    return rows.map(function (row) {
      return cellulesDeLigne(row).map(function (cell) { return echapperCsv(texteCellule(cell)); }).join(";");
    }).filter(function (ligne) { return ligne.length > 0; });
  }
  function extraireTableauxCsv(conteneur) {
    if (!conteneur) { return ""; }
    var tables = Array.isArray(conteneur)
      ? conteneur
      : (typeof conteneur.querySelectorAll === "function" ? Array.prototype.slice.call(conteneur.querySelectorAll("table")) : []);
    var blocs = [];
    tables.forEach(function (table) {
      var lignes = lignesTableau(table);
      if (!lignes.length) { return; }
      var titre = table.caption && table.caption.textContent ? table.caption.textContent.trim() : "";
      blocs.push({ titre: titre, lignes: lignes });
    });
    if (!blocs.length) { return ""; }
    var sortie = [];
    blocs.forEach(function (bloc, idx) {
      if (idx > 0) { sortie.push(""); }
      if (blocs.length > 1 && bloc.titre) { sortie.push(echapperCsv(bloc.titre)); }
      bloc.lignes.forEach(function (l) { sortie.push(l); });
    });
    return "\uFEFF" + sortie.join("\r\n") + "\r\n";
  }
  function nomFichierCsv(pathname) {
    var chemin = String(pathname || "");
    var base = chemin.split("/").pop() || "calcul";
    var slug = base.replace(/\.html?$/i, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
    return (slug || "calcul") + "-expertise-augmentee.csv";
  }
  function estModeEmbed(search, hash) {
    var s = String(search || "");
    var h = String(hash || "");
    return /(?:^\?|&)embed=1(?:&|$)/i.test(s) || /^#embed(?:$|&|=1)/i.test(h);
  }
  function formaterEnteteCabinet(cabinet, dossier, dateFr) {
    var cab = String(cabinet || "").replace(/\s+/g, " ").trim().slice(0, 90);
    var dos = String(dossier || "").replace(/\s+/g, " ").trim().slice(0, 70);
    var d = String(dateFr || "");
    var base = "L’Expertise Augmentée · Calcul indicatif du " + d;
    if (!cab && !dos) { return base; }
    var morceaux = [];
    if (cab) { morceaux.push("Préparé par " + cab); }
    if (dos) { morceaux.push("Dossier " + dos); }
    return morceaux.join(" · ") + " — Barèmes vérifiés " + base;
  }
  var api = {
    echapperCsv: echapperCsv,
    extraireTableauxCsv: extraireTableauxCsv,
    nomFichierCsv: nomFichierCsv,
    estModeEmbed: estModeEmbed,
    formaterEnteteCabinet: formaterEnteteCabinet
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_JUSTIFICATIF = api; }
  if (typeof document === "undefined") { return; }
  if (typeof window !== "undefined" && document.body && estModeEmbed(window.location.search, window.location.hash)) {
    document.body.classList.add("mode-embed");
    var mainEl = document.querySelector("main");
    if (mainEl && !document.querySelector(".bandeau-embed")) {
      var bandeau = document.createElement("aside");
      bandeau.className = "bandeau-embed";
      bandeau.setAttribute("aria-label", "Source du calculateur");
      var span = document.createElement("span");
      span.textContent = "Calculateur gratuit · Barèmes officiels vérifiés par ";
      var lien = document.createElement("a");
      lien.href = "https://expertise-augmentee.fr" + (window.location.pathname || "/outils/index.html");
      lien.target = "_blank";
      lien.rel = "noopener";
      lien.textContent = "L’Expertise Augmentée ↗";
      bandeau.append(span, lien);
      mainEl.appendChild(bandeau);
    }
  }
  var form = document.getElementById("formulaire");
  var result = document.getElementById("resultat");
  var details = document.getElementById("resultat-contenu");
  if (!form || !result || !details) { return; }
  var initial = !result.hidden && !form.querySelector('button[type="submit"]');
  var paper = document.createElement("section");
  paper.className = "justificatif";
  var actions = document.createElement("div");
  actions.className = "actions-calcul";
  var print = document.createElement("button");
  print.type = "button";
  print.setAttribute("data-imprimer", ""); // image-reponse.js place « Garder l'image » juste avant
  print.textContent = "Imprimer";
  var share = document.createElement("button");
  share.type = "button";
  share.className = "secondaire";
  share.textContent = "Copier le lien";
  var csvBtn = document.createElement("button");
  csvBtn.type = "button";
  csvBtn.className = "secondaire";
  csvBtn.textContent = "Exporter (Excel)";
  csvBtn.hidden = true;
  var perso = document.createElement("details");
  perso.className = "perso-cabinet";
  /* Trois gestes restent visibles sous le résultat : le lien client, l'image, l'impression. Le reste est ici. */
  var persoSum = document.createElement("summary");
  persoSum.textContent = "Plus d’options";
  var options = document.createElement("div");
  options.className = "ir-options";
  options.append(share, csvBtn);
  var persoGrid = document.createElement("div");
  persoGrid.className = "perso-cabinet-grille";
  var lblCab = document.createElement("label");
  lblCab.textContent = "Nom du cabinet ou de l’entreprise (facultatif)";
  var inpCab = document.createElement("input");
  inpCab.type = "text";
  inpCab.maxLength = 90;
  inpCab.placeholder = "Ex. Cabinet Martin & Associés";
  inpCab.autocomplete = "organization";
  if (window.EA_THEME && document.body.classList.contains("mode-embed")) { inpCab.value = window.EA_THEME.lire(window.location.hash).cabinet; }
  lblCab.appendChild(inpCab);
  var lblDos = document.createElement("label");
  lblDos.textContent = "Référence client ou dossier (facultatif)";
  var inpDos = document.createElement("input");
  inpDos.type = "text";
  inpDos.maxLength = 70;
  inpDos.placeholder = "Ex. SAS Exemple — Clôture 2026";
  lblDos.appendChild(inpDos);
  var persoNote = document.createElement("p");
  persoNote.className = "note";
  persoNote.textContent = "Mention imprimée sur la fiche justificative uniquement. Rien n’est enregistré ni envoyé.";
  persoGrid.append(lblCab, lblDos);
  perso.append(persoSum, options, persoGrid, persoNote);
  actions.append(print, perso);
  result.after(actions);
  // L’impression ne garde que les enfants directs de <main> marqués .justificatif : la fiche y est donc placée,
  // hors de .atelier-simulateur (sinon elle est masquée avec lui et la page imprimée sort vide).
  var hote = result.closest ? result.closest("main") : null;
  if (hote) { hote.appendChild(paper); } else { actions.after(paper); }
  function node(tag, value) {
    var el = document.createElement(tag);
    el.textContent = value;
    return el;
  }
  /* Un champ est inscrit dans le lien sous son identifiant, à défaut sous son nom ; des cases qui partagent
     le même nom, sous « nom:valeur ». */
  function cleChamp(f) {
    var groupe = !f.id && f.type === "checkbox" && Array.from(form.elements).filter(function (x) { return x.name === f.name; }).length > 1;
    return f.id || (groupe && f.name ? f.name + ":" + f.value : f.name);
  }
  function encodeScenario() {
    var params = new URLSearchParams();
    Array.from(form.elements).forEach(function (field) {
      if (!field.matches("input,select") || field.type === "hidden" || field.type === "file" || field.disabled || field.closest("[hidden]")) { return; }
      var key = cleChamp(field);
      if (!key) { return; }
      if (field.type === "radio") {
        if (field.checked && field.name) { params.set(field.name, field.value); }
        return;
      }
      if (field.type === "checkbox") {
        params.set(key, field.checked ? "1" : "0");
        return;
      }
      /* Un champ vidé reste vide à l’ouverture du lien, au lieu de reprendre sa valeur d’exemple. */
      params.set(key, field.value);
    });
    return params.toString();
  }
  function restoreScenario(ancre) {
    var hash = ancre || window.location.hash || "";
    if (!hash.startsWith("#s=")) { return; }
    var params = new URLSearchParams(hash.slice(3));
    var applied = false;
    function champ(key) { return Array.from(form.elements).find(function (f) { return cleChamp(f) === key; }); }
    /* Lien abîmé : un choix que la liste ne propose pas est ignoré, elle garde le sien. Sauf dans un lien client :
       la liste reste vide, et la page avertit le client que ce n'est plus la réponse envoyée. */
    var client = params.has("ea-client");
    function inconnu(n, val) { return !client && n.tagName === "SELECT" && !Array.from(n.options).some(function (o) { return o.value === val; }); }
    params.forEach(function (val, key) {
      var byId = champ(key);
      if (byId && byId.matches("input,select") && byId.type !== "radio") {
        if (inconnu(byId, val)) { return; }
        if (byId.type === "checkbox") { byId.checked = val === "1" || val === "true"; }
        else { byId.value = val; }
        byId.dispatchEvent(new Event("change", { bubbles: true }));
        byId.dispatchEvent(new Event("input", { bubbles: true }));
        applied = true;
        return;
      }
      var radios = form.querySelectorAll('input[type="radio"]');
      Array.from(radios).forEach(function (r) {
        if (r.name === key && r.value === val) {
          r.checked = true;
          r.dispatchEvent(new Event("change", { bubbles: true }));
          applied = true;
        }
      });
    });
    /* Changer un mode (euros ou pourcentage) convertit parfois un autre champ : les montants du lien ont le dernier mot. */
    params.forEach(function (val, key) {
      var n = champ(key);
      if (n && n.matches("input,select") && !/^(radio|checkbox)$/.test(n.type) && n.value !== val && !inconnu(n, val)) {
        n.value = val;
        n.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    if (applied) {
      form.dispatchEvent(new CustomEvent("ea:valeurs")); // les chiffres ne sont plus ceux de l'exemple
      var submit = form.querySelector('button[type="submit"]');
      if (submit) {
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      }
    }
  }
  /* Ce que le lecteur a saisi, écrit comme à l'écran : { cle, nom, valeur, groupe }. « groupe » nomme la question d'un bouton radio. */
  function champsSaisis() {
    return Array.from(form.elements).filter(function (field) {
      return field.matches("input:not([data-curseur-de]),select") && field.type !== "hidden" && field.type !== "file" && !field.disabled && !field.closest("[hidden]") &&
        field.value && (field.type !== "radio" || field.checked);
    }).map(function (field) {
      var label = field.labels && field.labels[0], name = label ? label.textContent.trim() : field.name || field.id, value = field.value, groupe = name;
      if (field.type === "radio") {
        value = "";
        var g = field.closest('[role="radiogroup"][aria-label]'), f = field.closest("fieldset");
        groupe = g ? g.getAttribute("aria-label") : f && f.querySelector("legend") ? f.querySelector("legend").textContent.trim() : "Votre choix";
      }
      if (field.type === "checkbox") { value = field.checked ? "oui" : "non"; }
      if (field.tagName === "SELECT") { value = field.selectedOptions[0].textContent; }
      if (field.type === "date") { value = value.split("-").reverse().join("/"); }
      if (field.type === "number") { value = value.replace(".",","); }
      return { cle: field.type === "radio" ? field.name : cleChamp(field), nom: name, valeur: value, groupe: groupe };
    });
  }
  api.scenario = encodeScenario;
  api.champsSaisis = champsSaisis;
  api.restaurer = restoreScenario;
  function copyText(text, btn) {
    function done() {
      var orig = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", orig);
      btn.textContent = "Lien copié";
      window.setTimeout(function () { btn.textContent = orig; }, 2200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (_e) {}
    document.body.removeChild(ta);
  }
  function clear() {
    actions.hidden = true;
    csvBtn.hidden = true;
    paper.replaceChildren();
    /* Dans l’atelier, le calcul suit la saisie : le résultat reste à l’écran, sans actions, jusqu’au suivant.
       Une saisie invalide le masque (atelier-simulateur.js). */
    if (!initial && !form.closest(".atelier-simulateur")) { result.hidden = true; }
  }
  function ready() {
    var client = window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.entete ? window.EA_LIEN_CLIENT.entete() : null;
    if (result.hidden || !details.textContent.trim() || details.querySelector('[role="alert"]')) {
      actions.hidden = true;
      csvBtn.hidden = true;
      return;
    }
    actions.hidden = false;
    csvBtn.hidden = details.querySelectorAll("table").length === 0;
    var now = new Date().toLocaleDateString("fr-FR");
    var entete = formaterEnteteCabinet(inpCab.value, inpDos.value, now);
    paper.replaceChildren(node("p", entete),
      node("h2",document.querySelector("main h1").textContent), client || "", node("h3","Hypothèses saisies"));
    var list = document.createElement("ul");
    champsSaisis().forEach(function (c) { list.appendChild(node("li", c.nom + (c.valeur ? " — " + c.valeur : ""))); });
    paper.append(list, node("h3","Résultat"));
    var copy = details.cloneNode(true);
    copy.removeAttribute("id");
    copy.querySelectorAll("[data-hors-impression]").forEach(function (el) { el.remove(); });
    /* Les deux lectures vont dans la fiche, quel que soit l’onglet ouvert à l’écran. */
    copy.querySelectorAll(".lecture-vue").forEach(function (el) {
      el.hidden = false;
      if (el.closest(".detail-calcul")) { return; }
      el.prepend(node("h4", el.classList.contains("lecture-client") ? "Explication pour le client" : "Détail du calcul"));
    });
    /* La figure est la même dans les deux lectures : une seule suffit sur le papier. */
    if (copy.querySelector(".lecture-vue:not(.lecture-client) .figure-outil")) { copy.querySelectorAll(".lecture-client .figure-outil").forEach(function (el) { el.remove(); }); }
    copy.querySelectorAll("details").forEach(function (el) { el.open = true; });
    copy.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
    paper.appendChild(copy);
    var sources = document.getElementById("liste-sources");
    if (sources) {
      var refs = sources.cloneNode(true);
      refs.removeAttribute("id");
      paper.append(node("h3","Références de l’outil et dates de vérification"),refs);
    }
    paper.append(node("p","Calcul effectué dans le navigateur. Les taux saisis restent à vérifier auprès de la source officielle."));
  }
  inpCab.addEventListener("input", ready);
  inpDos.addEventListener("input", ready);
  form.addEventListener("input", clear);
  form.addEventListener("change", function () { if (!initial) { clear(); } });
  form.addEventListener("reset", clear);
  new MutationObserver(ready).observe(details,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden"]});
  print.addEventListener("click", function () {
    /* Une lettre complétée après le calcul part avec son texte, pas avec celui du départ. */
    ready();
    document.body.classList.add("impression-calcul");
    window.print();
  });
  share.addEventListener("click", function () {
    var q = encodeScenario();
    var base = window.location.href.split("#")[0];
    /* Dans le cadre d'un cabinet, son nom et sa couleur suivent le lien copié. */
    var theme = window.EA_THEME ? window.EA_THEME.courante.replace(/^#/, "&") : "";
    var url = q ? base + "#s=" + q + theme : base;
    if (q && window.history && window.history.replaceState) {
      try { window.history.replaceState(null, "", "#s=" + q + theme); } catch (_e) {}
    }
    copyText(url, share);
  });
  csvBtn.addEventListener("click", function () {
    var csv = extraireTableauxCsv(details);
    if (!csv) { return; }
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nomFichierCsv(window.location && window.location.pathname);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("impression-calcul"); });
  function ouvrir() {
    restoreScenario();
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.ouvert) { window.EA_LIEN_CLIENT.ouvert(); }
    ready();
  }
  /* Les moteurs s’abonnent au formulaire sur DOMContentLoaded, parfois après ce fichier : un lien se rejoue juste ensuite. */
  var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  if (document.readyState === "complete" || (nav && nav.domContentLoadedEventEnd > 0)) { window.setTimeout(ouvrir, 0); }
  else { document.addEventListener("DOMContentLoaded", function () { window.setTimeout(ouvrir, 0); }); }
})();
