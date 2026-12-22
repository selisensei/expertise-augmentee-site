/* Plan du site : filtre des pages sur l'appareil, sans envoi. Sans script, tout le plan reste affiché. */
(function () {
  "use strict";
  var champ = document.getElementById("plan-filtre");
  var resultat = document.getElementById("plan-resultat");
  var vide = document.getElementById("plan-vide");
  if (!champ || !resultat) { return; }
  var bloc = champ.closest(".plan-filtre");
  if (bloc) { bloc.hidden = false; }
  var sections = Array.prototype.slice.call(document.querySelectorAll(".plan-univers"));

  function normaliser(texte) {
    return (texte || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ");
  }

  sections.forEach(function (section) {
    section.querySelectorAll(".plan-liens > li").forEach(function (li) {
      li.setAttribute("data-norme", normaliser(li.getAttribute("data-texte") || li.textContent));
    });
  });

  function filtrer() {
    var mots = normaliser(champ.value).split(/\s+/).filter(Boolean);
    var total = 0;
    sections.forEach(function (section) {
      var visibles = 0;
      section.querySelectorAll("li[data-norme]").forEach(function (li) {
        var texte = li.getAttribute("data-norme");
        var ok = mots.every(function (m) { return texte.indexOf(m) >= 0; });
        li.hidden = !ok;
        if (ok) { visibles += li.querySelectorAll("a").length || 1; }   // une série compte ses liens
      });
      section.querySelectorAll(".plan-famille").forEach(function (famille) {
        famille.hidden = !famille.querySelector("li[data-norme]:not([hidden])");
      });
      section.hidden = mots.length > 0 && visibles === 0;
      var details = section.querySelector("details");
      if (details && mots.length) { details.open = true; }
      total += visibles;
    });
    if (!mots.length) {
      resultat.textContent = "";
      if (vide) { vide.hidden = true; }
      return;
    }
    resultat.textContent = total === 0 ? "Aucune page trouvée." : total + (total > 1 ? " pages trouvées." : " page trouvée.");
    if (vide) { vide.hidden = total !== 0; }
  }

  champ.addEventListener("input", filtrer);
  document.querySelectorAll("[data-aller]").forEach(function (lien) {
    lien.addEventListener("click", function () {
      var cible = document.getElementById("plan-" + lien.getAttribute("data-aller"));
      var section = cible && cible.closest(".plan-univers");
      if (section && section.hidden) { champ.value = ""; filtrer(); }   // un filtre ne doit pas cacher l'univers choisi
      var details = cible && cible.closest("details");
      if (details) { details.open = true; }
    });
  });
  var depart = new URLSearchParams(window.location.search).get("q");
  if (depart) { champ.value = depart.slice(0, 60); filtrer(); }
})();
