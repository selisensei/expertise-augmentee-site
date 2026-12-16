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
  var api = {
    echapperCsv: echapperCsv,
    extraireTableauxCsv: extraireTableauxCsv,
    nomFichierCsv: nomFichierCsv
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_JUSTIFICATIF = api; }
  if (typeof document === "undefined") { return; }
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
  print.textContent = "Imprimer le calcul et ses sources";
  var share = document.createElement("button");
  share.type = "button";
  share.className = "secondaire";
  share.textContent = "Copier le lien de cette simulation";
  var csvBtn = document.createElement("button");
  csvBtn.type = "button";
  csvBtn.className = "secondaire";
  csvBtn.textContent = "Exporter en CSV (Excel)";
  csvBtn.hidden = true;
  actions.append(print, share, csvBtn);
  result.after(actions, paper);
  function node(tag, value) {
    var el = document.createElement(tag);
    el.textContent = value;
    return el;
  }
  function encodeScenario() {
    var params = new URLSearchParams();
    Array.from(form.elements).forEach(function (field) {
      if (!field.matches("input,select") || field.type === "hidden" || field.disabled || field.closest("[hidden]")) { return; }
      var key = field.id || field.name;
      if (!key) { return; }
      if (field.type === "radio") {
        if (field.checked && field.name) { params.set(field.name, field.value); }
        return;
      }
      if (field.type === "checkbox") {
        params.set(key, field.checked ? "1" : "0");
        return;
      }
      if (field.value !== "") { params.set(key, field.value); }
    });
    return params.toString();
  }
  function restoreScenario() {
    var hash = window.location.hash || "";
    if (!hash.startsWith("#s=")) { return; }
    var params = new URLSearchParams(hash.slice(3));
    var applied = false;
    params.forEach(function (val, key) {
      var byId = document.getElementById(key);
      if (byId && form.contains(byId) && byId.matches("input,select") && byId.type !== "radio") {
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
    if (applied) {
      var submit = form.querySelector('button[type="submit"]');
      if (submit) {
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      }
    }
  }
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
    if (!initial) { result.hidden = true; }
  }
  function ready() {
    if (result.hidden || !details.textContent.trim() || details.querySelector('[role="alert"]')) {
      actions.hidden = true;
      csvBtn.hidden = true;
      return;
    }
    actions.hidden = false;
    csvBtn.hidden = details.querySelectorAll("table").length === 0;
    var now = new Date().toLocaleDateString("fr-FR");
    paper.replaceChildren(node("p","L’Expertise Augmentée · Calcul indicatif du "+now),
      node("h2",document.querySelector("main h1").textContent), node("h3","Hypothèses saisies"));
    var list = document.createElement("ul");
    Array.from(form.elements).forEach(function (field) {
      if (!field.matches("input,select") || field.type === "hidden" || field.disabled || field.closest("[hidden]") ||
          !field.value || (field.type === "radio" && !field.checked)) { return; }
      var label = field.labels && field.labels[0];
      var name = label ? label.textContent.trim() : field.name || field.id;
      var value = field.value;
      if (field.type === "radio") { value = ""; }
      if (field.type === "checkbox") { value = field.checked ? "oui" : "non"; }
      if (field.tagName === "SELECT") { value = field.selectedOptions[0].textContent; }
      if (field.type === "date") { value = value.split("-").reverse().join("/"); }
      if (field.type === "number") { value = value.replace(".",","); }
      list.appendChild(node("li",name+(value ? " — "+value : "")));
    });
    paper.append(list, node("h3","Résultat"));
    var copy = details.cloneNode(true);
    copy.removeAttribute("id");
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
  form.addEventListener("input", clear);
  form.addEventListener("change", function () { if (!initial) { clear(); } });
  form.addEventListener("reset", clear);
  new MutationObserver(ready).observe(details,{childList:true,subtree:true,characterData:true});
  print.addEventListener("click", function () {
    document.body.classList.add("impression-calcul");
    window.print();
  });
  share.addEventListener("click", function () {
    var q = encodeScenario();
    var base = window.location.href.split("#")[0];
    var url = q ? base + "#s=" + q : base;
    if (q && window.history && window.history.replaceState) {
      try { window.history.replaceState(null, "", "#s=" + q); } catch (_e) {}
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
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { restoreScenario(); ready(); });
  } else {
    window.setTimeout(function () { restoreScenario(); ready(); }, 0);
  }
})();
