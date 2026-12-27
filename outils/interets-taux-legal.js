(function () {
  "use strict";
  if (!window.EA || !window.EA_DONNEES) { return; }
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

  function finSemestre(s) { return s.slice(0, 4) + (s.slice(5) === "1" ? "-06-30" : "-12-31"); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function lendemain(d) { return iso(utc(d) + JOUR); }
  function majoration() { return EA.c("taux_legal_majoration_points").valeur; }
  /* Dernier jour des deux mois qui suivent la date où la décision est devenue exécutoire ; le 31 décembre mène au dernier jour de février. */
  function finDesDeuxMois(d) {
    var a = d.split("-"), dernier = new Date(Date.UTC(+a[0], +a[1] + 2, 0)).getUTCDate();
    return iso(Date.UTC(+a[0], +a[1] + 1, Math.min(+a[2], dernier)));
  }

  /* Calcul pur, exposé pour les tests : p = { montant, debut, fin, creancier ("part" ou "pro"), tauxSaisi, executoire (date ou vide) }. */
  function calculer(p) {
    var debut = utc(p.debut), fin = utc(p.fin);
    if (isNaN(debut) || isNaN(fin)) { return { erreur: "Indiquez les deux dates." }; }
    if (!Number.isFinite(p.montant) || !(p.montant > 0)) { return { erreur: "Indiquez une somme positive." }; }
    if (p.creancier !== "part" && p.creancier !== "pro") { return { erreur: "Choisissez la qualité du créancier." }; }
    var jours = Math.round((fin - debut) / JOUR);
    if (jours <= 0) { return { jours: 0, lignes: [], interets: 0, alertes: [] }; }
    var groupes = [], index = {}, seuil = isNaN(utc(p.executoire)) ? Infinity : utc(finDesDeuxMois(p.executoire));
    for (var t = debut + JOUR; t <= fin; t += JOUR) {
      /* Un semestre se coupe en deux quand la hausse du taux commence en cours de route. */
      var s = semestre(t), k = s + (t > seuil ? "+" : "");
      if (!(k in index)) { index[k] = groupes.length; groupes.push({ semestre: s, jours: 0, majoree: t > seuil }); }
      groupes[index[k]].jours += 1;
      groupes[index[k]].fin = iso(t);
    }
    if (manquants(groupes, p.creancier).length > 1) {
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
      g.base = g.taux;
      if (g.majoree) { g.taux += majoration(); }
      g.montant = p.montant * g.taux / 100 * g.jours / base;
      interets += g.montant;
    }
    return { jours: jours, lignes: groupes, interets: interets, alertes: alertes };
  }

  function manquants(groupes, creancier) {
    return groupes.map(function (g) { return g.semestre; }).filter(function (s, i, l) { return !REF[creancier][s] && l.indexOf(s) === i; });
  }
  /* Semestres traversés, dans l’ordre, que leur taux soit connu ou non. */
  function traverses(p) {
    var liste = [], debut = utc(p.debut), fin = utc(p.fin);
    for (var t = debut + JOUR; t <= fin; t += JOUR) { var s = semestre(t); if (liste[liste.length - 1] !== s) { liste.push(s); } }
    return liste;
  }
  function absents(p) { return manquants(traverses(p).map(function (s) { return { semestre: s }; }), p.creancier); }

  /* Un taux manque : le compte s’arrête à la fin du dernier semestre connu, et le dit. Null si rien n’est calculable ainsi.
     Rend { p, r } ; r.arret = { date, demande, absents }. */
  function arreter(p) {
    if (!(calculer(p).erreur) || !REF[p.creancier]) { return null; }
    var liste = absents(p), arret = null;
    if (!liste.length) { return null; }
    traverses(p).every(function (s) {
      if (liste.indexOf(s) >= 0) { return false; }
      arret = finSemestre(s);
      return true;
    });
    if (!arret) { return null; }
    var q = Object.assign({}, p, { fin: arret }), r = calculer(q);
    if (r.erreur) { return null; }
    r.arret = { date: arret, demande: p.fin, absents: liste };
    return { p: q, r: r };
  }
  function phraseArret(a) {
    return "Le compte s’arrête au " + EA.dateTexte(a.date) + NNBSP + ": le taux légal " + (a.absents.length > 1 ? "des semestres suivants" : "du " + libelleSemestre(a.absents[0])) +
      " n’est pas encore dans cet outil. La suite, jusqu’au " + EA.dateTexte(a.demande) + ", reste à ajouter.";
  }
  function detailTaux(g) { return g.majoree ? EA.pct(g.base) + " + " + majoration() + NBSP + "points" : ""; }

  function joursTexte(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }
  function tauxTexte(r) {
    return r.lignes.map(function (g) { return EA.pct(g.taux); }).filter(function (t, i, l) { return i === 0 || t !== l[i - 1]; }).join(" puis ");
  }

  function origines(p, r) {
    var base = EA.c("taux_legal_base_jours").valeur, lignes = [];
    r.lignes.forEach(function (g) {
      lignes.push({ libelle: "Intérêts du " + libelleSemestre(g.semestre) + (g.majoree ? ", taux augmenté" : ""),
        calcul: EA.euros(p.montant) + " × " + (g.majoree ? "(" + detailTaux(g) + ")" : EA.pct(g.taux)) + " × " + joursTexte(g.jours) + " ÷ " + base + " = " + EA.euros(g.montant),
        cle: g.verifie ? REF[p.creancier][g.semestre] : null, hypothese: "Taux saisi, à vérifier dans l’arrêté du semestre" });
    });
    if (r.lignes.some(function (g) { return g.majoree; })) {
      lignes.push({ libelle: "Hausse après une décision de justice", calcul: "+ " + majoration() + NBSP + "points à partir du " + EA.dateTexte(lendemain(finDesDeuxMois(p.executoire))), cle: "taux_legal_majoration_points" });
      lignes.push({ libelle: "Décision exécutoire", calcul: "Le " + EA.dateTexte(p.executoire) + ", plus deux mois", hypothese: "Date saisie. Le jour exact de départ de la hausse est à vérifier dans le dossier" });
    } else if (!isNaN(utc(p.executoire))) {
      lignes.push({ libelle: "Décision exécutoire", calcul: "Le " + EA.dateTexte(p.executoire) + ". La hausse du taux commence le " + EA.dateTexte(lendemain(finDesDeuxMois(p.executoire))) + ", après la fin du compte", hypothese: "Date saisie, sans effet sur ce résultat" });
    }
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
    var hausse = r.lignes.filter(function (g) { return g.majoree; });
    return {
      titre: "Vous pouvez demander " + EA.euros(r.interets) + " d’intérêts" + (r.arret ? ", au " + EA.dateTexte(r.arret.date) : "") + ".",
      paragraphes: [
        "Une somme de " + EA.euros(p.montant) + " vous est due. Elle produit des intérêts après le " + EA.dateTexte(p.debut) + ", et jusqu’au " + EA.dateTexte(p.fin) + ", soit " + joursTexte(r.jours) + ".",
        "Ces intérêts sont comptés jour par jour, au taux annuel de " + tauxTexte(r) + ". Ce taux officiel change chaque semestre." +
          (r.lignes.some(function (g) { return !g.verifie; }) ? " Un des taux a été saisi à la main" + NNBSP + ": il reste à vérifier." : "") +
          (hausse.length ? " Il augmente de " + majoration() + NBSP + "points à partir du " + EA.dateTexte(lendemain(finDesDeuxMois(p.executoire))) + ", deux mois après la date où la décision de justice est devenue exécutoire." : ""),
        p.creancier === "part"
          ? "Le taux retenu est celui des particuliers. Si la somme vous est due pour votre activité professionnelle, un autre taux s’applique."
          : "Le taux retenu est celui des entreprises et des professionnels. Si vous réclamez cette somme à titre privé, un autre taux s’applique.",
        "Avec la somme de départ, vous pouvez demander " + EA.euros(p.montant + r.interets) + " au total." + (r.arret ? " " + phraseArret(r.arret) : "")
      ],
      verifier: [
        "Le point de départ" + NNBSP + ": la date de la mise en demeure, ou celle fixée par le jugement.",
        hausse.length ? "La date où la décision de justice est devenue exécutoire" + NNBSP + ": elle fixe le début de la hausse du taux." : "Une décision de justice" + NNBSP + ": le taux augmente de " + EA.c("taux_legal_majoration_points").valeur + NBSP + "points deux mois après qu’elle est devenue exécutoire. " + (isNaN(utc(p.executoire)) ? "Cette hausse n’est pas comptée ici." : "Ici, la hausse commence le " + EA.dateTexte(lendemain(finDesDeuxMois(p.executoire))) + ", après la fin du compte."),
        "Les paiements partiels déjà reçus, qui réduisent la somme de départ."
      ].concat(p.creancier === "pro" ? ["La nature de la dette" + NNBSP + ": une facture impayée entre professionnels suit les règles des pénalités de retard."] : []),
      reserve: reserve
    };
  }

  /* Dernier jour de chaque taux avant le suivant : les écarts de la frise sont alors les jours du tableau.
     Aucun repère s’il y en a trop pour une frise lisible. */
  function changements(r) {
    var liste = r.lignes.filter(function (g, i) { return i < r.lignes.length - 1 && g.taux !== r.lignes[i + 1].taux; }).map(function (g) {
      return { date: g.fin, nom: "Dernier jour à " + EA.pct(g.taux) };
    });
    return liste.length > 3 ? [] : liste;
  }

  /* Deux questions : combien de temps, et à quel taux. Le taux dépend de la qualité du créancier, l’erreur la plus courante. */
  function figures(p, r) {
    if (r.erreur || !r.jours) { return null; }
    var frise = { type: "frise", titre: joursTexte(r.jours) + " d’intérêts",
      jalons: [{ date: p.debut, nom: "Point de départ" }].concat(changements(r), [{ date: p.fin, nom: r.arret ? "Compte arrêté" + NNBSP + ": taux suivant manquant" : "Paiement, ou jour du calcul", cle: true }]),
      note: "Avec la somme de " + EA.euros(p.montant) + ", le total dû atteint " + EA.euros(p.montant + r.interets) + "." };
    var autre = calculer({ montant: p.montant, debut: p.debut, fin: p.fin, creancier: p.creancier === "part" ? "pro" : "part", tauxSaisi: NaN, executoire: p.executoire });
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

  /* Le champ du taux n’apparaît que si un seul semestre manque, avec son nom. */
  function basculer(p) {
    var bloc = document.getElementById("bloc-taux"), nom = document.getElementById("nom-taux"), liste = absents(p);
    if (!bloc || !nom) { return; }
    bloc.hidden = liste.length !== 1;
    if (liste.length === 1) { nom.textContent = "Taux légal du " + libelleSemestre(liste[0]) + " (%), si vous le connaissez"; }
  }

  function lireNombre(id) { var v = document.getElementById(id).value.replace(",", "."); return v === "" ? NaN : Number(v); }
  function lireParametres() {
    return {
      montant: lireNombre("montant"),
      debut: document.getElementById("debut").value,
      fin: document.getElementById("fin").value,
      creancier: document.querySelector("input[name=creancier]:checked").value,
      tauxSaisi: lireNombre("taux-saisi"),
      executoire: (document.getElementById("executoire") || {}).value || ""
    };
  }

  function courrierMiseEnDemeure(p, r) {
    var deb = p.debut ? p.debut.split("-").reverse().join("/") : "[date de départ]";
    var fin = p.fin ? p.fin.split("-").reverse().join("/") : "[date d’arrêté]";
    var detail = r.lignes.map(function (g) {
      return "- " + libelleSemestre(g.semestre) + " (" + g.jours + NBSP + "jour" + (g.jours > 1 ? "s" : "") + " à " + EA.pct(g.taux) + (g.majoree ? ", soit " + detailTaux(g) : "") + ") : " + EA.euros(g.montant);
    }).join("\n");
    var hausse = r.lignes.some(function (g) { return g.majoree; }) ? "" : " Ce total ne compte pas la hausse de " + majoration() + NBSP + "points qui peut suivre une décision de justice exécutoire.";
    return [
      "Objet : demande de paiement et décompte des intérêts au taux légal, dossier [RÉFÉRENCE]",
      "",
      "Madame, Monsieur,",
      "",
      "Selon l’article 1231-6 du Code civil et l’article L313-2 du Code monétaire et financier, la somme de " + EA.euros(p.montant) + " produit des intérêts au taux légal. Voici le décompte du " + deb + " au " + fin + ", soit " + joursTexte(r.jours) + " :",
      detail,
      "",
      "Total des intérêts au " + fin + " : " + EA.euros(r.interets) + ". Avec la somme de départ, le total est de " + EA.euros(p.montant + r.interets) + "." + hausse
    ].concat(r.arret ? ["", "Les intérêts dus à partir du " + lendemain(r.arret.date).split("-").reverse().join("/") + " s’y ajoutent : [montant à calculer]."] : [],
      ["", "Je vous demande de payer cette somme au plus tard le [date limite].", "", "Cordialement,", "", "[Votre nom et votre signature]"]).join("\n");
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (r.jours === 0) {
      noeuds.push(EA.el("p", { "class": "grand" }, "Aucun intérêt à demander"));
      noeuds.push(EA.el("p", null, "La date de paiement n’est pas postérieure au point de départ."));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(r.interets) + " d’intérêts" + (r.arret ? ", compte arrêté au " + EA.dateTexte(r.arret.date) : " pour " + joursTexte(r.jours))));
      if (r.arret) { noeuds.push(EA.el("p", { "class": "alerte" }, phraseArret(r.arret))); }
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Détail par semestre"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Semestre"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Jours"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Intérêts")
        )),
        EA.el("tbody", null, r.lignes.map(function (g) {
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, libelleSemestre(g.semestre), " ", EA.el("span", { "class": "aide" }, "à " + EA.pct(g.taux) + (g.majoree ? " (" + detailTaux(g) + ")" : "") + (g.verifie ? "" : " (taux saisi)"))),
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
      sum.textContent = "Écrire la demande de paiement avec le décompte";
      var ta = document.createElement("textarea");
      ta.id = "courrier-interets";
      ta.rows = 11;
      ta.setAttribute("aria-label", "Demande de paiement à compléter");
      ta.value = courrierMiseEnDemeure(p, r);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-copier-cible", "courrier-interets");
      btn.textContent = "Copier la lettre";
      det.append(sum, EA.el("p", { "class": "note" }, "Modèle indicatif" + NNBSP + ": remplacez les mentions entre crochets, et vérifiez le type de créancier et le titre qui fonde votre demande."), ta, btn);
      zone.appendChild(det);
    }
    if (!r.erreur && p && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(p, r), origines: r.jours ? origines(p, r) : null, client: lectureClient(p, r),
        montant: { nom: r.arret ? "Intérêts au " + EA.dateTexte(r.arret.date) : "Intérêts à demander", valeur: Math.round(r.interets * 100) / 100, format: EA.euros } });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    afficherTaux();
    var periode = document.getElementById("periode-taux");
    if (periode && SEMESTRES.length) { periode.textContent = " Taux connus" + NNBSP + ": du " + libelleSemestre(SEMESTRES[0]) + " au " + libelleSemestre(SEMESTRES[SEMESTRES.length - 1]) + "."; }
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      basculer(p);
      var partiel = arreter(p);
      if (partiel) { rendre(partiel.r, partiel.p); } else { rendre(calculer(p), p); }
    });
  });
  window.EA_EXEMPLES = [
    { label: "Entreprise · 25 k€", valeurs: { montant: "25000", debut: "2025-10-01", fin: "2026-09-30", creancier: "pro" } },
    { label: "Particulier · 3 k€", valeurs: { montant: "3000", debut: "2026-01-15", fin: "2026-11-15", creancier: "part" } },
    { label: "Après un jugement · 20 k€", valeurs: { montant: "20000", debut: "2026-01-15", fin: "2026-11-15", creancier: "pro", executoire: "2026-03-10" } }
  ];
  window.EA_INTERETS = { calculer: calculer, arreter: arreter, finDesDeuxMois: finDesDeuxMois, courrierMiseEnDemeure: courrierMiseEnDemeure, origines: origines, lectureClient: lectureClient, figures: figures };
})();
