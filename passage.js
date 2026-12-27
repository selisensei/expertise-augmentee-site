/* Seuls les identifiants des tâches cochées passent dans le fragment local. */
(function () {
  "use strict";
  const barres = document.querySelectorAll(".passage");
  const cases = Array.from(document.querySelectorAll(".checklist input[data-etape]"));
  if (!cases.length) return;
  const coches = () => cases.filter(c => c.checked).map(c => c.dataset.etape);
  // La liste finie, le guide de la page l'approuve : son portrait n'est chargé qu'à ce moment-là.
  const portrait = document.querySelector(".tete-guide img");
  function saluer(barre, fini) {
    let fait = barre.querySelector(".passage-fait");
    if (!fini) { if (fait) fait.remove(); return; }
    if (fait) return;
    fait = document.createElement("strong");
    fait.className = "passage-fait";
    if (portrait) {
      const guide = document.createElement("img");
      guide.src = portrait.getAttribute("src").replace(/(\w+)\.webp$/, (tout, nom) => "expr/" + nom + (nom === "auguste" ? "-trouve" : "-approuve") + ".webp");
      guide.alt = "";
      guide.width = guide.height = 48;
      fait.appendChild(guide);
    }
    fait.appendChild(document.createTextNode("Liste terminée"));
    barre.querySelector("div").appendChild(fait);
  }
  function afficher() {
    const n = coches().length;
    barres.forEach(barre => {
      barre.hidden = barre.querySelector("div").hidden = false;
      const progression = barre.querySelector("progress");
      progression.max = cases.length;
      progression.value = n;
      barre.querySelector("span").textContent = n + " sur " + cases.length;
      saluer(barre, n === cases.length);
      const lien = barre.querySelector("a");
      if (lien) lien.textContent = n ? "Reprendre dans vos listes d’étapes →" : "Ouvrir la liste d’étapes →";
    });
  }
  barres.forEach(barre => {
    const lien = barre.querySelector("a");
    if (!lien) return;
    lien.addEventListener("click", e => {
      const ids = coches();
      if (!ids.length || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      location.assign(lien.href + "~" + ids.join("."));
    });
  });
  document.addEventListener("change", afficher);
  window.addEventListener("pageshow", afficher);
  afficher();
})();
