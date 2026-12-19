/* Page d'analyse : le test « suis-je concerné » devient cliquable, les gestes cochés sont retenus dans ce navigateur.
   Sans script, le test se lit en entier et les cases se cochent quand même. */
(function () {
  "use strict";
  function creer(parent, tag, texte, classe) {
    const el = document.createElement(tag);
    if (texte) el.textContent = texte;
    if (classe) el.className = classe;
    parent.appendChild(el);
    return el;
  }

  const bloc = document.querySelector(".test-concerne");
  const liste = bloc && bloc.querySelector("ol");
  const sinon = bloc && bloc.querySelector(".sinon span");
  if (liste && sinon) {
    const etapes = Array.from(liste.children).map(function (li) {
      const q = li.querySelector(".question"), oui = li.querySelector(".oui span");
      return q && oui ? { question: q.textContent, oui: oui.textContent } : null;
    });
    if (etapes.length && etapes.every(Boolean)) {
      const statique = [liste, bloc.querySelector(".sinon")];
      const parcours = creer(bloc, "div", "", "parcours");
      const montrer = function (tout) {
        statique.forEach(function (el) { el.hidden = !tout; });
        parcours.hidden = tout;
      };
      const poser = function (i) {
        parcours.textContent = "";
        if (etapes.length > 1) creer(parcours, "p", "Question " + (i + 1) + " sur " + etapes.length, "rang");
        const question = creer(parcours, "p", etapes[i].question, "question");
        question.tabIndex = -1;
        const reponses = creer(parcours, "div", "", "reponses");
        creer(reponses, "button", "Oui").addEventListener("click", function () { conclure(etapes[i].oui); });
        creer(reponses, "button", "Non").addEventListener("click", function () {
          if (i + 1 < etapes.length) { poser(i + 1); parcours.querySelector(".question").focus(); }
          else conclure(sinon.textContent);
        });
        reponses.querySelectorAll("button").forEach(function (b) { b.type = "button"; });
      };
      const conclure = function (texte) {
        parcours.textContent = "";
        const verdict = creer(parcours, "p", texte, "verdict");
        verdict.setAttribute("role", "status");
        verdict.tabIndex = -1;
        const suite = creer(parcours, "div", "", "reponses");
        const encore = creer(suite, "button", "Tester un autre cas");
        encore.type = "button";
        encore.addEventListener("click", function () { poser(0); parcours.querySelector(".question").focus(); });
        const tout = creer(suite, "button", "Voir toutes les questions", "discret");
        tout.type = "button";
        tout.addEventListener("click", function () { montrer(true); liste.tabIndex = -1; liste.focus(); });
        verdict.focus();
      };
      montrer(false);
      poser(0);
    }
  }

  const cases = Array.from(document.querySelectorAll(".gestes input[type=checkbox]"));
  const avance = document.querySelector(".gestes .avance");
  if (cases.length && avance) {
    const cle = "ea-gestes:" + location.pathname;
    let faits = [];
    try { faits = JSON.parse(localStorage.getItem(cle)) || []; } catch (e) { faits = []; }
    const dire = function () {
      const n = cases.filter(function (c) { return c.checked; }).length;
      avance.hidden = !n;
      avance.textContent = n === cases.length ? "Tout est fait." : n + (n > 1 ? " gestes faits sur " : " geste fait sur ") + cases.length + ".";
    };
    cases.forEach(function (c, i) {
      c.checked = faits.indexOf(i) >= 0;
      c.addEventListener("change", function () {
        dire();
        try {
          localStorage.setItem(cle, JSON.stringify(cases.map(function (x, k) { return x.checked ? k : -1; }).filter(function (k) { return k >= 0; })));
        } catch (e) { /* navigation privée : les cases restent utilisables */ }
      });
    });
    dire();
  }

  /* Onglets interactifs « Lecture par métier » (DOM pur, repli statique complet sans script). */
  const blocMetier = document.querySelector(".lecture-metier");
  const barreMetier = blocMetier && blocMetier.querySelector(".onglets-metier");
  if (blocMetier && barreMetier) {
    const boutonsM = Array.from(barreMetier.querySelectorAll("button[data-onglet-metier]"));
    const panneauxM = Array.from(blocMetier.querySelectorAll("[data-panneau-metier]"));
    if (boutonsM.length && panneauxM.length) {
      const activer = function (cle) {
        boutonsM.forEach(function (b) {
          b.setAttribute("aria-pressed", b.getAttribute("data-onglet-metier") === cle ? "true" : "false");
        });
        panneauxM.forEach(function (p) {
          p.hidden = p.getAttribute("data-panneau-metier") !== cle;
        });
      };
      barreMetier.hidden = false;
      boutonsM.forEach(function (b) {
        b.addEventListener("click", function () { activer(b.getAttribute("data-onglet-metier")); });
      });
      activer(boutonsM[0].getAttribute("data-onglet-metier"));
    }
  }
})();
