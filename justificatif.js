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
  var print = document.createElement("button");
  print.type = "button";
  print.textContent = "Imprimer le calcul et ses sources";
  result.after(print, paper);
  function node(tag, value) {
    var el = document.createElement(tag);
    el.textContent = value;
    return el;
  }
  function clear() {
    print.hidden = true;
    paper.replaceChildren();
    if (!initial) { result.hidden = true; }
  }
  function ready() {
    if (result.hidden || !details.textContent.trim() || details.querySelector('[role="alert"]')) {
      print.hidden = true;
      return;
    }
    print.hidden = false;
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
  window.addEventListener("afterprint", function () { document.body.classList.remove("impression-calcul"); });
  ready();
})();
