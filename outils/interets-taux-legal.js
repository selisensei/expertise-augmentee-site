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

  function joursTexte(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }
  function tauxTexte(r) {
    return r.lignes.map(function (g) { return EA.pct(g.taux); }).filter(function (t, i, l) { return i === 0 || t !== l[i - 1]; }).join(" puis ");
  }

  function origines(p, r) {
    var base = EA.c("taux_legal_base_jours").valeur, lignes = [];
    r.lignes.forEach(function (g) {
      lignes.push({ libelle: "Intérêts du " + libelleSemestre(g.semestre),
        calcul: EA.euros(p.montant) + " × " + EA.pct(g.taux) + " × " + joursTexte(g.jours) + " ÷ " + base + " = " + EA.euros(g.montant),
        cle: g.verifie ? REF[p.creancier][g.semestre] : null, hypothese: "Taux saisi, à vérifier dans l’arrêté du semestre" });
    });
    lignes.push({ libelle: "Nombre de jours de l’année", calcul: base + NBSP + "jours, même en année bissextile", cle: "taux_legal_base_jours" });
    lignes.push({ libelle: "Total des intérêts", calcul: r.lignes.map(function (g) { return EA.euros(g.montant); }).join(" + ") + " = " + EA.euros(r.interets),
      hypothese: "Somme des semestres, arrondie au centime à la fin" });
    return lignes;
  }

  /* Explication à remettre au client, ici le créancier : phrases fixes, montants du calcul au centime. */
  function lectureClient(p, r) {
    var reserve = "Calcul indicatif, d’après les dates et la somme indiquées. Il ne remplace pas l’étude de votre dossier.";
    if (r.jours === 0) {
      return { titre: "Vous n’avez pas d’intérêts à demander.",
        paragraphes: ["La somme de " + EA.euros(p.montant) + " a été payée au plus tard le " + EA.dateTexte(p.debut) + ", date de départ des intérêts.",
          "Les intérêts ne commencent que le lendemain de cette date."],
        verifier: ["Le point de départ des intérêts et la date réelle du paiement."], reserve: reserve };
    }
    return {
      titre: "Vous pouvez demander " + EA.euros(r.interets) + " d’intérêts.",
      paragraphes: [
        "Une somme de " + EA.euros(p.montant) + " vous est due. Elle produit des intérêts après le " + EA.dateTexte(p.debut) + ", et jusqu’au " + EA.dateTexte(p.fin) + ", soit " + joursTexte(r.jours) + ".",
        "Ces intérêts sont comptés jour par jour, au taux annuel de " + tauxTexte(r) + ". Ce taux officiel change chaque semestre." +
          (r.lignes.some(function (g) { return !g.verifie; }) ? " Un des taux a été saisi à la main" + NNBSP + ": il reste à vérifier." : ""),
        p.creancier === "part"
          ? "Le taux retenu est celui des particuliers. Si la somme vous est due pour votre activité professionnelle, un autre taux s’applique."
          : "Le taux retenu est celui des entreprises et des professionnels. Si vous réclamez cette somme à titre privé, un autre taux s’applique.",
        "Avec la somme de départ, vous pouvez demander " + EA.euros(p.montant + r.interets) + " au total."
      ],
      verifier: [
        "Le point de départ" + NNBSP + ": la date de la mise en demeure, ou celle fixée par le jugement.",
        "Une décision de justice" + NNBSP + ": le taux augmente de " + EA.c("taux_legal_majoration_points").valeur + NBSP + "points deux mois après qu’elle est devenue exécutoire. Cette hausse n’est pas comptée ici.",
        "Les paiements partiels déjà reçus, qui réduisent la somme de départ."
      ].concat(p.creancier === "pro" ? ["La nature de la dette" + NNBSP + ": une facture impayée entre professionnels suit les règles des pénalités de retard."] : []),
      reserve: reserve
    };
  }

  /* Dernier jour de chaque taux avant le suivant : les écarts de la frise sont alors les jours du tableau.
     Aucun repère s’il y en a trop pour une frise lisible. */
  function changements(r) {
    var liste = r.lignes.filter(function (g, i) { return i < r.lignes.length - 1 && g.taux !== r.lignes[i + 1].taux; }).map(function (g) {
      var s = g.semestre.split("-");
      return { date: s[0] + (s[1] === "1" ? "-06-30" : "-12-31"), nom: "Dernier jour à " + EA.pct(g.taux) };
    });
    return liste.length > 3 ? [] : liste;
  }

  /* Deux questions : combien de temps, et à quel taux. Le taux dépend de la qualité du créancier, l’erreur la plus courante. */
  function figures(p, r) {
    if (r.erreur || !r.jours) { return null; }
    var frise = { type: "frise", titre: joursTexte(r.jours) + " d’intérêts",
      jalons: [{ date: p.debut, nom: "Point de départ" }].concat(changements(r), [{ date: p.fin, nom: "Paiement, ou jour du calcul", cle: true }]),
      note: "Avec la somme de " + EA.euros(p.montant) + ", le total dû atteint " + EA.euros(p.montant + r.interets) + "." };
    var autre = calculer({ montant: p.montant, debut: p.debut, fin: p.fin, creancier: p.creancier === "part" ? "pro" : "part", tauxSaisi: NaN });
    /* Un taux saisi ne vaut que pour une qualité : la comparaison serait fausse. */
    if (autre.erreur || r.lignes.some(function (g) { return !g.verifie; })) { return [frise]; }
    var ligne = function (qui, nom) {
      var ici = p.creancier === qui;
      return { nom: nom + (ici ? " (retenu)" : ""), valeur: ici ? r.interets : autre.interets, cle: ici };
    };
    return [frise, { type: "barres", titre: "Le montant change selon qui réclame", format: EA.euros,
      lignes: [ligne("part", "Un particulier"), ligne("pro", "Un professionnel")] }];
  }

  function afficherTaux() {
    EA.remplacer(document.getElementById("table-taux"), SEMESTRES.map(function (s) {
      return EA.el("tr", null,
        EA.el("th", { scope: "row" }, libelleSemestre(s)),
        EA.el("td", { "class": "nombre" }, EA.pct(EA.c(REF.part[s]).valeur)),
        EA.el("td", { "class": "nombre" }, EA.pct(EA.c(REF.pro[s]).valeur))
      );
    }));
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
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (r.jours === 0) {
      noeuds.push(EA.el("p", { "class": "grand" }, "Aucun intérêt à demander"));
      noeuds.push(EA.el("p", null, "La date de paiement n’est pas postérieure au point de départ."));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(r.interets) + " d’intérêts pour " + joursTexte(r.jours)));
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Détail par semestre"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Semestre"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Jours"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Intérêts")
        )),
        EA.el("tbody", null, r.lignes.map(function (g) {
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, libelleSemestre(g.semestre), " ", EA.el("span", { "class": "aide" }, "à " + EA.pct(g.taux) + (g.verifie ? "" : " (taux saisi)"))),
            EA.el("td", { "class": "nombre" }, String(g.jours)),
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
    if (!r.erreur && p && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(p, r), origines: r.jours ? origines(p, r) : null, client: lectureClient(p, r) });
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
  window.EA_INTERETS = { calculer: calculer, courrierMiseEnDemeure: courrierMiseEnDemeure, origines: origines, lectureClient: lectureClient, figures: figures };
})();
