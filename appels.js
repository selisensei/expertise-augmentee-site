/* Appel « Pour votre dossier » : les champs principaux ouvrent le simulateur prérempli.
   Les valeurs voyagent dans l'ancre (#s=champ=valeur&…), que le navigateur n'envoie jamais au serveur. Sans script, il reste
   le lien simple vers le simulateur. */
(function () {
  "use strict";
  /* saisies : [[champ, valeur], …]. Un champ vide garde l'exemple du simulateur. */
  function adresse(page, saisies) {
    var p = new URLSearchParams();
    saisies.forEach(function (s) { var v = String(s[1] || "").trim(); if (v) { p.set(s[0], v); } });
    return p.toString() ? page + "#s=" + p.toString() : page;
  }
  /* La date du lecteur, ajoutée à ce qu'il a saisi : sans elle, le simulateur garderait la date de son exemple.
     reglages : { jour, annee, annees } ; une année absente de la liste du simulateur n'est pas envoyée. */
  function dater(saisies, reglages, maintenant) {
    if (!saisies.some(function (s) { return String(s[1] || "").trim(); })) { return saisies; }
    var an = String(maintenant.getFullYear()), deux = function (n) { return (n < 10 ? "0" : "") + n; }, plus = [];
    if (reglages.jour) { plus.push([reglages.jour, an + "-" + deux(maintenant.getMonth() + 1) + "-" + deux(maintenant.getDate())]); }
    if (reglages.annee && String(reglages.annees || "").split(" ").indexOf(an) >= 0) { plus.push([reglages.annee, an]); }
    return saisies.concat(plus);
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { adresse: adresse, dater: dater }; }
  if (typeof document === "undefined") { return; }
  document.querySelectorAll(".appel-choix a[data-scenario]").forEach(function (a) { a.hash = "s=" + a.getAttribute("data-scenario"); });
  document.querySelectorAll("form[data-appel]").forEach(function (form) {
    var lien = form.parentNode.querySelector("a.bouton");
    form.hidden = false;
    if (lien) { lien.hidden = true; }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      window.location.href = adresse(form.getAttribute("data-appel"), dater(Array.prototype.map.call(form.querySelectorAll("input"), function (i) {
        return [i.getAttribute("data-champ"), i.value];
      }), form.dataset, new Date()));
    });
  });
})();
