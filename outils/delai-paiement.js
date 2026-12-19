(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";
  var JOUR = 86400000;

  function utc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function finDeMois(t) { var d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0); }
  function jours(cle) { return EA.c(cle).valeur; }

  /* Calcul pur, exposé pour les tests : p = { mode, emission, reception }.
     Modes : "60j" (60 jours date d’émission), "45fdm-a" (émission + 45 jours, puis fin du mois),
     "45fdm-b" (fin du mois d’émission + 45 jours), "periodique" (facture récapitulative), "defaut" (aucun délai convenu). */
  function calculer(p) {
    var depart = p.mode === "defaut" ? utc(p.reception) : utc(p.emission), echeance;
    if (isNaN(depart)) {
      return { erreur: p.mode === "defaut" ? "Indiquez la date de réception des marchandises ou d’exécution de la prestation." : "Indiquez la date d’émission de la facture." };
    }
    if (p.mode === "60j") { echeance = depart + jours("delai_max_jours") * JOUR; }
    else if (p.mode === "45fdm-a") { echeance = finDeMois(depart + jours("delai_fdm_jours") * JOUR); }
    else if (p.mode === "45fdm-b") { echeance = finDeMois(depart) + jours("delai_fdm_jours") * JOUR; }
    else if (p.mode === "periodique") { echeance = depart + jours("delai_periodique_jours") * JOUR; }
    else if (p.mode === "defaut") { echeance = depart + jours("delai_defaut_jours") * JOUR; }
    else { return { erreur: "Choisissez le délai qui s’applique." }; }
    return { echeance: iso(echeance), penalites: iso(echeance + JOUR) };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", null, "Date limite de paiement" + NBSP + ":"));
      noeuds.push(EA.el("p", { "class": "grand" }, EA.dateTexte(r.echeance)));
      noeuds.push(EA.el("p", null,
        "Les pénalités de retard et l’indemnité forfaitaire de recouvrement sont dues à partir du " + EA.dateTexte(r.penalites) + " si la facture n’est pas réglée. Calculez-les avec le ",
        EA.el("a", { href: "penalites-retard.html" }, "calculateur de pénalités de retard"),
        "."
      ));
    }
    EA.remplacer(zone, noeuds);
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    function bascule() { document.getElementById("champ-reception").hidden = f.mode.value !== "defaut"; }
    Array.prototype.forEach.call(f.mode, function (r) { r.addEventListener("change", bascule); });
    bascule();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({ mode: f.mode.value, emission: f.emission.value, reception: f.reception.value }));
    });
  });
  window.EA_DELAI = { calculer: calculer };
})();
