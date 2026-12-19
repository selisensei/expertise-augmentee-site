(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  var JOUR = 86400000;
  var REF = { part: EA.tauxParSemestre("part"), pro: EA.tauxParSemestre("pro") };
  var SEMESTRES = Object.keys(REF.part).filter(function (s) { return REF.pro[s]; });

  function utc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    var t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === iso ? t : NaN;
  }
  function semestre(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + (d.getUTCMonth() < 6 ? 1 : 2); }
  function libelleSemestre(s) { var p = s.split("-"); return (p[1] === "1" ? "1er" : "2e") + " semestre " + p[0]; }

  /* Calcul pur, exposé pour les tests : p = { montant, debut, fin, creancier ("part" ou "pro"), tauxSaisi }. */
  function calculer(p) {
    var debut = utc(p.debut), fin = utc(p.fin);
    if (isNaN(debut) || isNaN(fin)) { return { erreur: "Indiquez les deux dates." }; }
    if (!Number.isFinite(p.montant) || !(p.montant > 0)) { return { erreur: "Indiquez une somme positive." }; }
    if (p.creancier !== "part" && p.creancier !== "pro") { return { erreur: "Choisissez la qualité du créancier." }; }
    var jours = Math.round((fin - debut) / JOUR);
    if (jours <= 0) { return { jours: 0, lignes: [], interets: 0, alertes: [] }; }
    var groupes = [], index = {};
    for (var t = debut + JOUR; t <= fin; t += JOUR) {
      var s = semestre(t);
      if (!(s in index)) { index[s] = groupes.length; groupes.push({ semestre: s, jours: 0 }); }
      groupes[index[s]].jours += 1;
    }
    if (groupes.filter(function (g) { return !REF[p.creancier][g.semestre]; }).length > 1) {
      return { erreur: "Plusieurs taux manquent. Calculez chaque semestre séparément avec son taux publié." };
    }
    var base = EA.c("taux_legal_base_jours").valeur, alertes = [], interets = 0;
    for (var i = 0; i < groupes.length; i++) {
      var g = groupes[i], cle = REF[p.creancier][g.semestre];
      if (cle) { g.taux = EA.c(cle).valeur; g.verifie = true; }
      else {
        if (!Number.isFinite(p.tauxSaisi) || p.tauxSaisi < 0) { return { erreur: "Le taux du " + libelleSemestre(g.semestre) + " n’est pas vérifié par cet outil" + NNBSP + ": saisissez le taux publié pour ce semestre." }; }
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

  function courrierMiseEnDemeure(p, r) {
    var deb = p.debut ? p.debut.split("-").reverse().join("/") : "[date de départ]";
    var fin = p.fin ? p.fin.split("-").reverse().join("/") : "[date d’arrêté]";
    var detail = r.lignes.map(function (g) {
      return "- " + libelleSemestre(g.semestre) + " (" + g.jours + " j) : taux légal " + EA.pct(g.taux) + " -> " + EA.euros(g.montant);
    }).join("\n");
    return [
      "Objet : Décompte des intérêts au taux légal et mise en demeure — dossier [RÉFÉRENCE]",
      "",
      "Madame, Monsieur,",
      "",
      "En application de l’article 1231-6 du Code civil et de l’article L313-2 du Code monétaire et financier, la somme principale de " + EA.euros(p.montant) + " porte intérêts au taux légal du " + deb + " au " + fin + " (" + r.jours + " jour" + (r.jours > 1 ? "s" : "") + ") selon le décompte suivant :",
      detail,
      "",
      "Total des intérêts arrêtés au " + fin + " : " + EA.euros(r.interets) + ", portant la créance totale à " + EA.euros(p.montant + r.interets) + " (hors éventuelle majoration de 5 points après décision exécutoire).",
      "",
      "Modèle indicatif généré localement sur expertise-augmentee.fr (à vérifier selon la qualité du créancier et le titre)."
    ].join("\n");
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
    if (!r.erreur && r.jours > 0 && p) {
      var det = document.createElement("details");
      det.className = "kit-client";
      var sum = document.createElement("summary");
      sum.textContent = "Générer le décompte de mise en demeure pré-rempli";
      var ta = document.createElement("textarea");
      ta.id = "courrier-interets";
      ta.rows = 11;
      ta.setAttribute("aria-label", "Décompte de mise en demeure pré-rempli");
      ta.value = courrierMiseEnDemeure(p, r);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-copier-cible", "courrier-interets");
      btn.textContent = "Copier le décompte";
      det.append(sum, ta, btn);
      zone.appendChild(det);
    }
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
  window.EA_INTERETS = { calculer: calculer, courrierMiseEnDemeure: courrierMiseEnDemeure };
})();
