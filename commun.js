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
      var series = liste.getAttribute("data-semestres");
      if (series) {
        series.split(" ").forEach(function (type) {
          var references = tauxParSemestre(type);
          Object.keys(references).forEach(function (s) {
            if (cles.indexOf(references[s]) === -1) { cles.push(references[s]); }
          });
        });
        var derniere = cles.map(function (cle) { return c(cle).verifie_le; }).sort().pop();
        var titre = document.getElementById("titre-sources");
        if (titre && derniere) { titre.textContent = "Sources, vérifiées le " + dateTexte(derniere); }
      }
      liste.innerHTML = cles.map(function (k) {
        var v = c(k);
        return "<li><strong>" + echapper(v.libelle) + "</strong>" + NBSP + ": " + valeurTexte(k) + ". " + citation(k) + "</li>";
      }).join("");
      afficherVerification(cles);
    }
  }
  function aujourdhui() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function dateCourte(iso) { var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  /* Ce que la page dit de ses valeurs : la vérification la plus ancienne et, pour chaque série datée dans donnees.json
     (valable_du, valable_jusqu_au), sa période la plus récente. Au-delà de cette période, la page le dit. */
  function verification(cles, jour) {
    var verifie = null, series = {};
    cles.forEach(function (k) {
      var v = c(k);
      if (/^\d{4}-\d{2}-\d{2}$/.test(v.verifie_le || "") && (!verifie || v.verifie_le < verifie)) { verifie = v.verifie_le; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.valable_jusqu_au || "")) { return; }
      var serie = k.replace(/_\d{4}(_.*)?$/, "");
      if (!series[serie] || v.valable_jusqu_au > c(series[serie]).valable_jusqu_au) { series[serie] = k; }
    });
    var periodes = Object.keys(series).sort().map(function (s) {
      var v = c(series[s]);
      return { cle: series[s], libelle: v.libelle, fin: v.valable_jusqu_au, depassee: jour > v.valable_jusqu_au };
    });
    return { verifie_le: verifie, periodes: periodes, depassee: periodes.some(function (p) { return p.depassee; }) };
  }
  function texteVerification(r) {
    var h = r.verifie_le ? "<p class=\"aide\">Valeurs vérifiées le " + dateTexte(r.verifie_le) + ".</p>" : "";
    r.periodes.forEach(function (p) {
      if (p.depassee) {
        h += "<p class=\"alerte\" role=\"alert\"><strong>Valeur peut-être dépassée" + NBSP + ":</strong> " + echapper(p.libelle) +
          ", valable jusqu’au " + dateCourte(p.fin) + ". La valeur suivante n’est pas encore dans les données de cet outil" + NBSP +
          ": pour une date postérieure au " + dateCourte(p.fin) + ", ne vous fiez pas au résultat et vérifiez la valeur en vigueur sur la source officielle.</p>";
      } else {
        h += "<p class=\"aide\">" + echapper(p.libelle) + NBSP + ": valable jusqu’au " + dateCourte(p.fin) + ".</p>";
      }
    });
    return h;
  }
  function afficherVerification(cles) {
    var zone = document.getElementById("verification");
    if (!zone) { return; }
    var r = verification(cles, aujourdhui());
    zone.innerHTML = texteVerification(r);
    var contenu = document.getElementById("resultat-contenu");
    /* Période dépassée : l'avertissement passe avant le résultat. */
    if (r.depassee && contenu && contenu.parentNode === zone.parentNode) { zone.parentNode.insertBefore(zone, contenu); }
  }
  function tauxParSemestre(prefixe) {
    var refs = {};
    Object.keys(D.constantes).sort().forEach(function (cle) {
      var m = /^(taux_legal_pro|taux_legal_part|bce_refi)_(\d{4})_s([12])$/.exec(cle);
      if (!m || m[1].split("_").pop() !== prefixe) { return; }
      var v = D.constantes[cle];
      if (!v || !Number.isFinite(v.valeur) || v.unite !== "%" || !/^https:\/\/\S+$/.test(v.source_url) ||
          !v.source_titre || !/^\d{4}-\d{2}-\d{2}$/.test(v.verifie_le) ||
          !Number.isFinite(Date.parse(v.verifie_le)) || new Date(v.verifie_le).toISOString().slice(0, 10) !== v.verifie_le) { return; }
      refs[m[2] + "-" + m[3]] = cle;
    });
    return refs;
  }
  window.EA = { tauxParSemestre: tauxParSemestre, c: c, nombre: nombre, euros: euros, eurosEntiers: eurosEntiers, pct: pct, dateIso: dateIso, dateTexte: dateTexte, echapper: echapper, citation: citation, valeurTexte: valeurTexte, remplir: remplir, verification: verification, texteVerification: texteVerification };
  document.addEventListener("DOMContentLoaded", remplir);
})();
