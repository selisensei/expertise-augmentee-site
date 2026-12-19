(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  var JOUR = 86400000;
  var REF_BCE = EA.tauxParSemestre("refi");
  var REF_LEGAL = EA.tauxParSemestre("pro");

  function utc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    var t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === iso ? t : NaN;
  }
  function semestre(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + (d.getUTCMonth() < 6 ? 1 : 2); }
  function libelleSemestre(s) { var p = s.split("-"); return (p[1] === "1" ? "1er" : "2e") + " semestre " + p[0]; }
  function lireNombre(id) { var v = document.getElementById(id).value.replace(",", "."); return v === "" ? NaN : Number(v); }
  function majoration() { return EA.c("majoration_points").valeur; }

  /* Calcul pur, exposé pour les tests manuels : renvoie le détail par semestre. */
  function calculer(p) {
    var debut = utc(p.echeance), fin = utc(p.paiement);
    if (isNaN(debut) || isNaN(fin)) { return { erreur: "Indiquez les deux dates." }; }
    if (!Number.isFinite(p.montant) || !(p.montant > 0)) { return { erreur: "Indiquez un montant positif." }; }
    var jours = Math.round((fin - debut) / JOUR);
    if (jours <= 0) { return { jours: 0, lignes: [], penalites: 0, indemnite: 0, total: 0, alertes: [] }; }
    var groupes = [], index = {};
    for (var t = debut + JOUR; t <= fin; t += JOUR) {
      var s = semestre(t);
      if (!(s in index)) { index[s] = groupes.length; groupes.push({ semestre: s, jours: 0 }); }
      groupes[index[s]].jours += 1;
    }
    if (p.mode === "contrat") {
      if (!Number.isFinite(p.tauxContrat) || p.tauxContrat < 0) { return { erreur: "Indiquez le taux prévu au contrat." }; }
    } else {
      var inconnus = groupes.filter(function (g) { return !REF_BCE[g.semestre]; });
      if (!p.bceUnique && inconnus.length > 1) {
        return { erreur: "Plusieurs taux BCE manquent. Calculez chaque semestre séparément." };
      }
      if ((p.bceUnique || inconnus.length) && (!Number.isFinite(p.bceSaisi) || p.bceSaisi < 0)) {
        return { erreur: "Renseignez le taux BCE " + (p.bceUnique ? "à appliquer à toute la période." : "du " + libelleSemestre(inconnus[0].semestre) + ".") };
      }
    }
    var alertes = [], penalites = 0;
    groupes.forEach(function (g) {
      var bce = null, verifie = false;
      if (p.mode === "contrat") {
        g.taux = p.tauxContrat;
        var cleLegal = REF_LEGAL[g.semestre];
        if (cleLegal) {
          var plancher = EA.c("plancher_multiple_taux_legal").valeur * EA.c(cleLegal).valeur;
          if (p.tauxContrat < plancher - 1e-9) {
            alertes.push("Au " + libelleSemestre(g.semestre) + ", le taux contractuel est inférieur au plancher de " + EA.pct(plancher) + " (3 fois le taux de l’intérêt légal de " + EA.pct(EA.c(cleLegal).valeur) + ").");
          }
        } else {
          alertes.push("Taux de l’intérêt légal du " + libelleSemestre(g.semestre) + " non vérifié par cet outil" + NNBSP + ": le respect du plancher n’a pas pu être contrôlé pour ce semestre.");
        }
      } else {
        if (!p.bceUnique && REF_BCE[g.semestre]) { bce = EA.c(REF_BCE[g.semestre]).valeur; verifie = true; }
        else { bce = p.bceSaisi; }
        if (!verifie && !p.bceUnique) {
          alertes.push("Taux BCE de référence du " + libelleSemestre(g.semestre) + " non vérifié par cet outil" + NNBSP + ": le taux saisi (" + EA.pct(p.bceSaisi) + ") a été utilisé.");
        }
        g.bce = bce; g.verifie = verifie; g.taux = bce + majoration();
      }
      g.montant = p.montant * g.taux / 100 * g.jours / 365;
      penalites += g.montant;
    });
    var indemnite = EA.c("indemnite_forfaitaire").valeur;
    return { jours: jours, lignes: groupes, penalites: penalites, indemnite: indemnite, total: penalites + indemnite, alertes: alertes };
  }

  function afficherReferences() {
    var corps = document.getElementById("table-references");
    EA.remplacer(corps, Object.keys(REF_BCE).map(function (s) {
      var v = EA.c(REF_BCE[s]).valeur;
      return EA.el("tr", null,
        EA.el("th", { scope: "row" }, libelleSemestre(s)),
        EA.el("td", { "class": "nombre" }, EA.pct(v)),
        EA.el("td", { "class": "nombre" }, EA.pct(v + majoration()))
      );
    }));
  }

  function lireParametres() {
    var mode = document.querySelector("input[name=mode]:checked").value;
    return {
      montant: lireNombre("montant"),
      echeance: document.getElementById("echeance").value,
      paiement: document.getElementById("paiement").value,
      mode: mode,
      tauxContrat: lireNombre("taux-contrat"),
      bceSaisi: lireNombre("bce"),
      bceUnique: document.getElementById("bce-unique").checked
    };
  }

  function courrierRelance(p, r) {
    var ech = p.echeance ? p.echeance.split("-").reverse().join("/") : "[date d’échéance]";
    var pay = p.paiement ? p.paiement.split("-").reverse().join("/") : "[date du jour]";
    var detailTaux = r.lignes.map(function (g) {
      return "- " + libelleSemestre(g.semestre) + " (" + g.jours + " j) : taux annuel " + EA.pct(g.taux) + " -> " + EA.euros(g.montant);
    }).join("\n");
    return [
      "Objet : Mise en demeure de régler une facture impayée — facture n° [RÉFÉRENCE]",
      "",
      "Madame, Monsieur,",
      "",
      "Sauf erreur ou omission, la facture n° [RÉFÉRENCE] d’un montant de " + EA.euros(p.montant) + ", arrivée à échéance le " + ech + ", demeure impayée à la date du " + pay + " (soit " + r.jours + " jour" + (r.jours > 1 ? "s" : "") + " de retard).",
      "",
      "Conformément aux articles L441-10 et D441-5 du Code de commerce, ce retard entraîne de plein droit, sans qu’un rappel soit nécessaire :",
      detailTaux,
      "- Indemnité forfaitaire pour frais de recouvrement : " + EA.euros(r.indemnite) + " (non soumise à la TVA).",
      "",
      "Total des pénalités et indemnité exigibles à ce jour : " + EA.euros(r.total) + " (en sus du principal de " + EA.euros(p.montant) + ", soit " + EA.euros(p.montant + r.total) + " au total).",
      "",
      "À défaut de règlement sous 8 jours à compter de la réception de la présente, le dossier sera transmis pour recouvrement contentieux.",
      "",
      "Modèle indicatif généré localement sur expertise-augmentee.fr (à adapter à vos conditions générales de vente)."
    ].join("\n");
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (r.jours === 0) {
      noeuds.push(EA.el("p", null, "Aucun retard" + NNBSP + ": le paiement est intervenu au plus tard à l’échéance."));
    } else {
      noeuds.push(EA.el("p", null, "Retard" + NBSP + ": ", EA.el("strong", null, r.jours + " jour" + (r.jours > 1 ? "s" : ""))));
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(r.total)));
      noeuds.push(EA.el("p", null, "soit " + EA.euros(r.penalites) + " de pénalités et " + EA.euros(r.indemnite) + " d’indemnité forfaitaire."));
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Détail par semestre"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Semestre"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Jours"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Taux annuel"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Pénalités")
        )),
        EA.el("tbody", null, r.lignes.map(function (g) {
          var tdTaux = g.bce !== null && g.bce !== undefined
            ? EA.el("td", { "class": "nombre" }, EA.pct(g.taux), " ", EA.el("span", { "class": "aide" }, "BCE " + EA.pct(g.bce) + (g.verifie ? ", vérifié" : ", saisi")))
            : EA.el("td", { "class": "nombre" }, EA.pct(g.taux));
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, libelleSemestre(g.semestre)),
            EA.el("td", { "class": "nombre" }, String(g.jours)),
            tdTaux,
            EA.el("td", { "class": "nombre" }, EA.euros(g.montant))
          );
        }))
      ));
      r.alertes.forEach(function (a) { noeuds.push(EA.el("p", { "class": "alerte" }, a)); });
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && r.jours > 0 && p) {
      var det = document.createElement("details");
      det.className = "kit-client";
      var sum = document.createElement("summary");
      sum.textContent = "Générer le modèle de relance / mise en demeure pré-rempli";
      var ta = document.createElement("textarea");
      ta.id = "courrier-penalites";
      ta.rows = 12;
      ta.setAttribute("aria-label", "Modèle de mise en demeure pré-rempli");
      ta.value = courrierRelance(p, r);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-copier-cible", "courrier-penalites");
      btn.textContent = "Copier le courrier";
      det.append(sum, ta, btn);
      zone.appendChild(det);
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  function basculer() {
    var contrat = document.querySelector("input[name=mode]:checked").value === "contrat";
    document.getElementById("bloc-contrat").hidden = !contrat;
    document.getElementById("bloc-bce").hidden = contrat;
  }

  document.addEventListener("DOMContentLoaded", function () {
    afficherReferences();
    Array.prototype.forEach.call(document.querySelectorAll("input[name=mode]"), function (el) { el.addEventListener("change", basculer); });
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      if (p.mode === "contrat" && !(p.tauxContrat >= 0)) { rendre({ erreur: "Indiquez le taux prévu au contrat." }); return; }
      rendre(calculer(p), p);
    });
  });
  window.EA_PENALITES = { calculer: calculer, courrierRelance: courrierRelance };
})();
