/* Accueil : filtre du fil de la veille (tout, retenus, écartés) et jours restants avant chaque échéance,
   recomptés à la visite. Sans script, le fil entier et les dates restent lisibles. */
(function () {
  "use strict";
  const groupe = document.querySelector(".veille .tri-fil");
  const lignes = Array.from(document.querySelectorAll(".veille .fil-veille li"));
  if (groupe && lignes.length) {
    const boutons = Array.from(groupe.querySelectorAll("button"));
    const etat = document.querySelector(".veille .fil-etat");
    boutons.forEach(function (bouton) {
      bouton.addEventListener("click", function () {
        const filtre = bouton.dataset.filtre;
        let visibles = 0;
        boutons.forEach(function (b) { b.setAttribute("aria-pressed", b === bouton ? "true" : "false"); });
        lignes.forEach(function (ligne) {
          ligne.hidden = Boolean(filtre) && ligne.dataset.verdict !== filtre;
          if (!ligne.hidden) visibles += 1;
        });
        if (etat) etat.textContent = visibles + (visibles > 1 ? " documents affichés." : " document affiché.");
      });
    });
    groupe.hidden = false;
  }

  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  document.querySelectorAll(".accueil .reste[data-date]").forEach(function (el) {
    const p = el.dataset.date.split("-").map(Number);
    if (p.length !== 3 || p.some(Number.isNaN)) return;
    const jours = Math.round((new Date(p[0], p[1] - 1, p[2]) - aujourdhui) / 86400000);
    el.textContent = jours > 0 ? "J-" + jours : jours === 0 ? "Aujourd’hui" : "Passée";
  });
})();
