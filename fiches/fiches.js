/* Fiches pratiques : bouton « Imprimer la liste », visible seulement si JavaScript est actif. Rien n’est enregistré. */
(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", function () {
    Array.prototype.forEach.call(document.querySelectorAll("button.imprimer"), function (b) {
      b.hidden = false;
      b.addEventListener("click", function () { window.print(); });
    });
  });
})();
