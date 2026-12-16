/* Fiche de calcul. Ne recopier que les données du calcul rendu, jamais les champs masqués. */
(function () {
  "use strict";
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
  actions.append(print, share);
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
    paper.replaceChildren();
    if (!initial) { result.hidden = true; }
  }
  function ready() {
    if (result.hidden || !details.textContent.trim() || details.querySelector('[role="alert"]')) {
      actions.hidden = true;
      return;
    }
    actions.hidden = false;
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
  window.addEventListener("afterprint", function () { document.body.classList.remove("impression-calcul"); });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { restoreScenario(); ready(); });
  } else {
    window.setTimeout(function () { restoreScenario(); ready(); }, 0);
  }
})();
