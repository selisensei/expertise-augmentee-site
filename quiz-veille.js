/* Quiz mensuel « 5 minutes de veille vérifiée » (16/12/2026) : 100 % local, sans cookie, sans appel réseau. */
(function () {
  "use strict";
  var conteneur = document.getElementById("quiz-questions");
  var bilan = document.getElementById("quiz-bilan");
  if (!conteneur || !bilan) { return; }

  var cartes = Array.from(conteneur.querySelectorAll(".quiz-carte"));
  var total = cartes.length;
  var repondues = 0;
  var score = 0;

  function majBilan() {
    if (repondues < total) { return; }
    bilan.replaceChildren();
    var h2 = document.createElement("h2");
    h2.textContent = "Score : " + score + " / " + total;
    var p = document.createElement("p");
    p.textContent = score === total
      ? "Sans faute sur les repères vérifiés du moment."
      : "Relisez les sources officielles ci-dessus pour chaque point manqué.";
    var ta = document.createElement("textarea");
    ta.id = "quiz-partage-texte";
    ta.rows = 3;
    ta.setAttribute("readonly", "");
    ta.setAttribute("aria-label", "Résultat à partager avec votre équipe");
    ta.value = "Quiz sur les règles 2026-2027 : score " + score + "/" + total + " sur L’Expertise Augmentée (" + window.location.href.split("#")[0] + ")";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-copier-cible", "quiz-partage-texte");
    btn.textContent = "Copier le score pour votre équipe";
    bilan.append(h2, p, ta, btn);
    bilan.hidden = false;
    bilan.focus();
  }

  cartes.forEach(function (carte) {
    var attendu = carte.getAttribute("data-verdict");
    var zoneRep = carte.querySelector(".quiz-reponse");
    var verdictEl = carte.querySelector(".quiz-verdict-etat");
    var boutons = Array.from(carte.querySelectorAll("button[data-choix]"));
    boutons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (carte.getAttribute("data-fait") === "1") { return; }
        carte.setAttribute("data-fait", "1");
        var choix = btn.getAttribute("data-choix");
        var juste = choix === attendu;
        if (juste) { score += 1; }
        repondues += 1;
        boutons.forEach(function (b) { b.disabled = true; });
        if (verdictEl) {
          verdictEl.textContent = juste ? "Bonne réponse — " : "À retenir — ";
        }
        if (zoneRep) { zoneRep.hidden = false; }
        majBilan();
      });
    });
  });
})();
