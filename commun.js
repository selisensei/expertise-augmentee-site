/* Utilitaires partagés par les outils. Aucune requête réseau : les données viennent de donnees.js. */
(function () {
  "use strict";
  var D = window.EA_DONNEES;
  var NBSP = " ";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  function c(cle) {
    var v = D && D.constantes[cle];
    if (!v) { throw new Error("Constante absente de donnees.json : " + cle); }
    return v;
  }
  function nombre(x, decimales) {
    return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(x);
  }
  function euros(x) { return nombre(x, 2) + NBSP + "€"; }
  function eurosEntiers(x) { return nombre(x, 0) + NBSP + "€"; }
  function pct(x) { return nombre(x, 2) + NBSP + "%"; }
  function dateIso(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dateTexte(d) {
    if (typeof d === "string") { d = dateIso(d); }
    var j = d.getDate();
    return (j === 1 ? "1er" : String(j)) + NBSP + MOIS[d.getMonth()] + " " + d.getFullYear();
  }
  function echapper(s) {
    return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch]; });
  }
  function citation(cle) {
    var v = c(cle);
    return "Source" + NBSP + ": <a href=\"" + echapper(v.source_url) + "\">" + echapper(v.source_titre) + "</a>, vérifié le " + dateTexte(v.verifie_le) + ".";
  }
  function valeurTexte(cle) {
    var v = c(cle);
    /* Barème ou fraction : la constante porte elle-même le texte de sa valeur. */
    if (typeof v.texte === "string") { return v.texte; }
    if (v.unite === "%") { return pct(v.valeur); }
    if (v.unite === "€") { return v.valeur >= 1000 ? eurosEntiers(v.valeur) : nombre(v.valeur, 0) + NBSP + "€"; }
    if (v.unite === "date") { return dateTexte(v.valeur); }
    if (v.unite === "points") { return nombre(v.valeur, 0) + NBSP + "points"; }
    if (typeof v.valeur === "boolean") { return v.valeur ? "oui" : "non"; }
    return String(v.valeur);
  }
  /* Remplit les éléments marqués data-valeur="cle" et data-source="cle", puis la liste des sources. */
  function remplir() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-valeur]"), function (el) { el.textContent = valeurTexte(el.getAttribute("data-valeur")); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-source]"), function (el) { el.innerHTML = citation(el.getAttribute("data-source")); });
    var liste = document.getElementById("liste-sources");
    if (liste) {
      var cles = liste.getAttribute("data-cles").split(/\s+/);
      liste.innerHTML = cles.map(function (k) {
        var v = c(k);
        return "<li><strong>" + echapper(v.libelle) + "</strong>" + NBSP + ": " + valeurTexte(k) + ". " + citation(k) + "</li>";
      }).join("");
    }
  }
  window.EA = { c: c, nombre: nombre, euros: euros, eurosEntiers: eurosEntiers, pct: pct, dateIso: dateIso, dateTexte: dateTexte, echapper: echapper, citation: citation, valeurTexte: valeurTexte, remplir: remplir };
  document.addEventListener("DOMContentLoaded", remplir);
})();
