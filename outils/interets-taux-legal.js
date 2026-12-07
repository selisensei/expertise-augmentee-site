(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  var JOUR = 86400000;
  /* Semestres dont les taux ont été vérifiés : clés de donnees.json, par qualité du créancier. */
  var SEMESTRES = ["2024-1", "2024-2", "2025-1", "2025-2", "2026-1", "2026-2"];
  var REF = {
    part: { "2024-1": "taux_legal_part_2024_s1", "2024-2": "taux_legal_part_2024_s2", "2025-1": "taux_legal_part_2025_s1", "2025-2": "taux_legal_part_2025_s2", "2026-1": "taux_legal_part_2026_s1", "2026-2": "taux_legal_part_2026_s2" },
    pro: { "2024-1": "taux_legal_pro_2024_s1", "2024-2": "taux_legal_pro_2024_s2", "2025-1": "taux_legal_pro_2025_s1", "2025-2": "taux_legal_pro_2025_s2", "2026-1": "taux_legal_pro_2026_s1", "2026-2": "taux_legal_pro_2026_s2" }
  };

  function utc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  }
  function semestre(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + (d.getUTCMonth() < 6 ? 1 : 2); }
  function libelleSemestre(s) { var p = s.split("-"); return (p[1] === "1" ? "1er" : "2e") + " semestre " + p[0]; }

  /* Calcul pur, exposé pour les tests : p = { montant, debut, fin, creancier ("part" ou "pro"), tauxSaisi }. */
  function calculer(p) {
    var debut = utc(p.debut), fin = utc(p.fin);
    if (isNaN(debut) || isNaN(fin)) { return { erreur: "Indiquez les deux dates." }; }
    if (!(p.montant > 0)) { return { erreur: "Indiquez une somme positive." }; }
    if (!REF[p.creancier]) { return { erreur: "Choisissez la qualité du créancier." }; }
    var jours = Math.round((fin - debut) / JOUR);
    if (jours <= 0) { return { jours: 0, lignes: [], interets: 0, alertes: [] }; }
    var groupes = [], index = {};
    for (var t = debut + JOUR; t <= fin; t += JOUR) {
      var s = semestre(t);
      if (!(s in index)) { index[s] = groupes.length; groupes.push({ semestre: s, jours: 0 }); }
      groupes[index[s]].jours += 1;
    }
    var base = EA.c("taux_legal_base_jours").valeur, alertes = [], interets = 0;
    for (var i = 0; i < groupes.length; i++) {
      var g = groupes[i], cle = REF[p.creancier][g.semestre];
      if (cle) { g.taux = EA.c(cle).valeur; g.verifie = true; }
      else {
        if (!(p.tauxSaisi >= 0)) { return { erreur: "Le taux du " + libelleSemestre(g.semestre) + " n’est pas vérifié par cet outil" + NNBSP + ": saisissez le taux publié pour ce semestre." }; }
        g.taux = p.tauxSaisi; g.verifie = false;
        alertes.push("Taux du " + libelleSemestre(g.semestre) + " non vérifié par cet outil" + NNBSP + ": le taux saisi (" + EA.pct(p.tauxSaisi) + ") a été utilisé.");
      }
      g.montant = p.montant * g.taux / 100 * g.jours / base;
      interets += g.montant;
    }
    return { jours: jours, lignes: groupes, interets: interets, alertes: alertes };
  }

  function afficherTaux() {
    document.getElementById("table-taux").innerHTML = SEMESTRES.map(function (s) {
      return "<tr><th scope=\"row\">" + libelleSemestre(s) + "</th><td class=\"nombre\">" + EA.pct(EA.c(REF.part[s]).valeur) + "</td><td class=\"nombre\">" + EA.pct(EA.c(REF.pro[s]).valeur) + "</td></tr>";
    }).join("");
  }

  function lireNombre(id) { var v = document.getElementById(id).value.replace(",", "."); return v === "" ? NaN : Number(v); }
  function lireParametres() {
    return {
      montant: lireNombre("montant"),
      debut: document.getElementById("debut").value,
      fin: document.getElementById("fin").value,
      creancier: document.querySelector("input[name=creancier]:checked").value,
      tauxSaisi: lireNombre("taux-saisi")
    };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), h = "";
    if (r.erreur) { h = "<p class=\"alerte\" role=\"alert\">" + r.erreur + "</p>"; }
    else if (r.jours === 0) { h = "<p>Aucun intérêt" + NNBSP + ": la date de paiement n’est pas postérieure au point de départ.</p>"; }
    else {
      h += "<p>Durée" + NBSP + ": <strong>" + r.jours + " jour" + (r.jours > 1 ? "s" : "") + "</strong></p>";
      h += "<p class=\"grand\">" + EA.euros(r.interets) + "</p>";
      h += "<p>d’intérêts au taux légal sur " + EA.euros(p.montant) + ", soit " + EA.euros(p.montant + r.interets) + " au total.</p>";
      h += "<table><caption>Détail par semestre</caption><thead><tr><th scope=\"col\">Semestre</th><th scope=\"col\" class=\"nombre\">Jours</th><th scope=\"col\" class=\"nombre\">Taux annuel</th><th scope=\"col\" class=\"nombre\">Intérêts</th></tr></thead><tbody>";
      r.lignes.forEach(function (g) {
        h += "<tr><th scope=\"row\">" + libelleSemestre(g.semestre) + "</th><td class=\"nombre\">" + g.jours + "</td><td class=\"nombre\">" + EA.pct(g.taux) + (g.verifie ? "" : " <span class=\"aide\">saisi</span>") + "</td><td class=\"nombre\">" + EA.euros(g.montant) + "</td></tr>";
      });
      h += "</tbody></table>";
      r.alertes.forEach(function (a) { h += "<p class=\"alerte\">" + a + "</p>"; });
    }
    zone.innerHTML = h;
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    afficherTaux();
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      rendre(calculer(p), p);
    });
  });
  window.EA_INTERETS = { calculer: calculer };
})();
