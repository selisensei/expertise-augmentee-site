/* Recherche et filtres de « De la loi au BOFiP ». Sans script, la liste entière reste lisible. Aucun réseau, aucun stockage. */
(function () {
  "use strict";
  /* Mots du métier absents des objets de la liste, et ce qu'ils y désignent. */
  var SYNONYMES = {
    "surtaxe": "contribution exceptionnelle", "apport-cession": "150-0 b ter", "apport cession": "150-0 b ter",
    "cir": "recherche", "cico": "recherche collaborative", "jei": "jeune entreprise", "cdhr": "contribution differentielle",
    "lmnp": "location meublee", "lmp": "location meublee", "per": "epargne retraite", "zfu": "zones franches urbaines",
    "qpv": "quartiers prioritaires", "zrr": "revitalisation rurale", "frr": "ruralites revitalisation", "tgap": "dechets",
    "pilier 2": "impot minimum mondial", "e-reporting": "facturation electronique", "e-invoicing": "facturation electronique",
    "management package": "management packages", "photovoltaique": "panneaux solaires", "robot": "robots"
  };
  function normaliser(texte) {
    return String(texte || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\u2019/g, "'").replace(/\s+/g, " ").trim();
  }
  /* Début de mot, sans la marque du pluriel ni l'e final : « facture » trouve « facturation ». */
  function racine(mot) { return mot.length < 5 ? mot : mot.replace(/(?:es|s|x|e)$/, ""); }
  function contient(cible, requete) {
    return requete.split(" ").every(function (mot) { return cible.indexOf(racine(mot)) !== -1; });
  }
  /* « 11 » ou « article 11 » désigne l'article 11 seul ; sinon chaque mot, ou son synonyme, doit figurer dans la ligne.
     Le numéro de la loi et « BOFiP » valent pour toute la liste : ils ne filtrent rien. */
  function correspond(numero, texte, requete, loi) {
    var q = normaliser(requete);
    if (loi) { q = q.replace(new RegExp("(?:\\bloi )?(?:n° ?|no )?" + loi + "(?!\\d)"), " "); }
    q = q.replace(/(^| )bofip(?= |$)/g, " ").replace(/\s+/g, " ").trim();
    var n = /^(?:art(?:icle|\.)? ?)?(\d{1,3})$/.exec(q);
    if (!q) { return true; }
    if (n) { return String(numero) === n[1]; }
    var cible = normaliser(texte);
    if (Object.prototype.hasOwnProperty.call(SYNONYMES, q)) {
      return new RegExp("(^|[^a-z0-9])" + q + "([^a-z0-9]|$)").test(cible) || contient(cible, SYNONYMES[q]);
    }
    return contient(cible, q);
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { correspond: correspond, normaliser: normaliser }; return; }

  function brancher() {
    var form = document.getElementById("lb-filtres");
    if (!form) { return; }
    var q = document.getElementById("lb-q"), g = document.getElementById("lb-g"), t = document.getElementById("lb-t");
    var compteur = document.getElementById("lb-n"), tout = document.getElementById("lb-tout"), loi = form.getAttribute("data-loi");
    var recents = document.querySelector("#lb-filtres + section");
    var groupes = [].slice.call(document.querySelectorAll(".lb-groupe"));
    function filtrer() {
      var total = 0;
      groupes.forEach(function (groupe) {
        var vus = 0;
        [].forEach.call(groupe.querySelectorAll("li"), function (li) {
          var numero = li.id.slice(1);
          var garde = (!g.value || groupe.getAttribute("data-g") === g.value || (g.value === "attendu" && li.textContent.indexOf("Texte attendu") !== -1)) && (!t.value || t.value.split(" ").indexOf(numero) !== -1) &&
            correspond(numero, li.textContent, q.value, loi);
          li.hidden = !garde;
          if (garde) { vus += 1; }
        });
        groupe.hidden = !vus;
        total += vus;
      });
      compteur.textContent = total ? total + (total > 1 ? " articles affichés" : " article affiché")
        : "Aucun résultat. Essayez un numéro d’article ou un autre mot : la liste est une sélection, pas la loi entière.";
      tout.hidden = !(q.value || g.value || t.value);
      /* La réponse suit le champ : « Ce qui a changé récemment » s'efface pendant une recherche. */
      if (recents) { recents.hidden = !tout.hidden; }
    }
    function vider() { q.value = ""; g.value = ""; t.value = ""; filtrer(); }
    form.hidden = false;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var premier = document.querySelector(".lb-groupe:not([hidden])");   /* « Entrée » amène à la réponse, souvent sous l'écran */
      if (premier && q.value) { premier.scrollIntoView({ block: "start" }); }
    });
    [q, g, t].forEach(function (champ) { champ.addEventListener("input", filtrer); });
    tout.addEventListener("click", function () { vider(); q.focus(); });
    /* Un lien vers une ligne ou un groupe masqué l'affiche de nouveau. */
    document.addEventListener("click", function (e) {
      var lien = e.target.closest ? e.target.closest('main a[href^="#"]') : null;
      var cible = lien && document.getElementById(lien.getAttribute("href").slice(1));
      if (cible && cible.closest("[hidden]")) { vider(); }
    });
    /* La recherche du site mène à « #a23 ». Un article absent de la sélection : la page le dit au lieu de rester muette. */
    var demande = /^#a(\d{1,3})$/.exec(location.hash);
    if (demande && !document.getElementById("a" + demande[1])) { q.value = demande[1]; }
    filtrer();
    if (demande && q.value) { form.scrollIntoView({ block: "start" }); }
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", brancher); } else { brancher(); }
})();
