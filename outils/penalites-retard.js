(function () {
  "use strict";
  if (!window.EA || !window.EA_DONNEES) { return; }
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
  function lireNombre(id) { var n = document.getElementById(id), v = n ? String(n.value).replace(",", ".") : ""; return v === "" ? NaN : Number(v); }
  function finSemestre(s) { return s.slice(0, 4) + (s.slice(5) === "1" ? "-06-30" : "-12-31"); }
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
    /* Frais réels justifiés : seul ce qui dépasse l’indemnité forfaitaire s’y ajoute. */
    var surplus = Number.isFinite(p.frais) ? Math.max(0, p.frais - indemnite) : 0;
    return { jours: jours, lignes: groupes, penalites: penalites, indemnite: indemnite, surplus: surplus, total: penalites + indemnite + surplus, alertes: alertes,
      parJour: p.montant * groupes[groupes.length - 1].taux / 100 / 365 };
  }

  /* Semestres de la période sans taux BCE vérifié. Le découpage vient du même moteur, à taux nul. */
  function manquants(p) {
    if (p.mode === "contrat" || p.bceUnique) { return []; }
    var r = calculer({ montant: p.montant, echeance: p.echeance, paiement: p.paiement, mode: "contrat", tauxContrat: 0 });
    return r.erreur ? [] : r.lignes.map(function (g) { return g.semestre; }).filter(function (s) { return !REF_BCE[s]; });
  }

  /* Un taux manque : le compte s’arrête à la fin du dernier semestre connu, et le dit. Null si rien n’est calculable ainsi.
     Rend { p, r } ; r.arret = { date, demande, absents, jours : retard total }. */
  function arreter(p) {
    var absents = manquants(p), arret = null;
    if (!absents.length || !calculer(p).erreur) { return null; }
    var compte = calculer({ montant: p.montant, echeance: p.echeance, paiement: p.paiement, mode: "contrat", tauxContrat: 0 });
    compte.lignes.every(function (g) {
      if (absents.indexOf(g.semestre) >= 0) { return false; }
      arret = finSemestre(g.semestre);
      return true;
    });
    if (!arret) { return null; }
    var q = Object.assign({}, p, { paiement: arret, bceSaisi: NaN }), r = calculer(q);
    if (r.erreur) { return null; }
    r.arret = { date: arret, demande: p.paiement, absents: absents, jours: compte.jours };
    return { p: q, r: r };
  }
  function lendemain(iso) { return new Date(utc(iso) + JOUR).toISOString().slice(0, 10); }
  function phraseArret(a) {
    var n = a.absents.length;
    return "Le compte s’arrête au " + EA.dateTexte(a.date) + NNBSP + ": le taux de la Banque centrale européenne " + (n > 1 ? "des semestres suivants" : "du " + libelleSemestre(a.absents[0])) +
      " n’est pas encore dans cet outil. La suite, jusqu’au " + EA.dateTexte(a.demande) + ", reste à ajouter.";
  }

  function joursTexte(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }
  /* Taux successifs, sans répéter deux semestres de même taux : « 12,15 % puis 12,40 % ». */
  function tauxTexte(r) {
    return r.lignes.map(function (g) { return EA.pct(g.taux); }).filter(function (t, i, l) { return i === 0 || t !== l[i - 1]; }).join(" puis ");
  }

  /* Taux du contrat inférieur au minimum légal sur au moins un semestre dont le taux légal est connu. */
  function sousPlancher(p, r) {
    return p.mode === "contrat" && r.lignes.some(function (g) {
      var cle = REF_LEGAL[g.semestre];
      return cle && p.tauxContrat < EA.c("plancher_multiple_taux_legal").valeur * EA.c(cle).valeur - 1e-9;
    });
  }

  function origines(p, r) {
    var lignes = [];
    r.lignes.forEach(function (g) {
      var s = libelleSemestre(g.semestre), cle = REF_LEGAL[g.semestre];
      if (p.mode === "contrat") {
        lignes.push({ libelle: "Taux du " + s, calcul: EA.pct(g.taux) + " par an", hypothese: "Taux saisi, à relire dans le contrat ou les conditions générales de vente" });
        if (cle) {
          var legal = EA.c(cle).valeur, multiple = EA.c("plancher_multiple_taux_legal").valeur;
          lignes.push({ libelle: "Taux minimum du " + s, calcul: multiple + " × " + EA.pct(legal) + " = " + EA.pct(multiple * legal), cle: cle });
        }
      } else {
        lignes.push({ libelle: "Taux du " + s, calcul: "Taux BCE de " + EA.pct(g.bce) + " + " + majoration() + NBSP + "points = " + EA.pct(g.taux),
          cle: g.verifie ? REF_BCE[g.semestre] : null, hypothese: "Taux BCE saisi, à vérifier sur le site de la BCE" });
      }
      lignes.push({ libelle: "Pénalités du " + s, calcul: EA.euros(p.montant) + " × " + EA.pct(g.taux) + " × " + joursTexte(g.jours) + " ÷ 365 = " + EA.euros(g.montant),
        hypothese: "Prorata sur 365 jours" + NNBSP + ": méthode usuelle, à comparer à vos conditions générales de vente" });
    });
    if (p.mode !== "contrat") {
      lignes.push({ libelle: "Majoration ajoutée au taux BCE", calcul: majoration() + NBSP + "points, sauf autre taux prévu au contrat", cle: "majoration_points" });
    }
    lignes.push({ libelle: "Indemnité forfaitaire", calcul: EA.euros(r.indemnite) + " par facture payée en retard", cle: "indemnite_forfaitaire" });
    if (r.surplus) { lignes.push({ libelle: "Frais au-delà de l’indemnité", calcul: EA.euros(p.frais) + " − " + EA.euros(r.indemnite) + " = " + EA.euros(r.surplus), hypothese: "Frais saisis, à justifier par des factures" }); }
    else if (p.frais > 0) { lignes.push({ libelle: "Frais de recouvrement", calcul: EA.euros(p.frais) + ", déjà couverts par l’indemnité" + NNBSP + ": rien à ajouter", hypothese: "Frais saisis dans le formulaire" }); }
    if (p.reglee) { lignes.push({ libelle: "Situation de la facture", calcul: "Déjà payée, avec " + joursTexte(r.arret ? r.arret.jours : r.jours) + " de retard", hypothese: "Réponse saisie dans le formulaire" }); }
    lignes.push({ libelle: "Total à réclamer en plus de la facture", calcul: EA.euros(r.penalites) + " + " + EA.euros(r.indemnite) + (r.surplus ? " + " + EA.euros(r.surplus) : "") + " = " + EA.euros(r.total) });
    return lignes;
  }

  /* Explication à remettre au client, ici le créancier : phrases fixes, montants du calcul au centime. */
  function lectureClient(p, r) {
    var reserve = "Calcul indicatif, d’après les dates et le montant indiqués. Il ne remplace pas l’étude de votre dossier.";
    if (r.jours === 0) {
      return { titre: "Vous n’avez pas de pénalités à réclamer.",
        paragraphes: ["La facture de " + EA.euros(p.montant) + " a été réglée au plus tard le " + EA.dateTexte(p.echeance) + ", la date prévue.",
          "Les pénalités ne commencent que le lendemain de cette date."],
        verifier: ["La date d’échéance inscrite sur la facture et la date réelle du paiement."], reserve: reserve };
    }
    var contrat = p.mode === "contrat";
    var verifier = ["Le montant réellement impayé, taxes comprises, et la date d’échéance inscrite sur la facture.",
      contrat ? "Le taux écrit dans votre contrat. Il ne peut pas être inférieur à " + EA.c("plancher_multiple_taux_legal").valeur + " fois le taux de l’intérêt légal."
        : "Vos conditions générales de vente" + NNBSP + ": si elles fixent un autre taux, c’est lui qui s’applique.",
      "Vos frais de recouvrement" + NNBSP + ": s’ils dépassent " + EA.euros(r.indemnite) + ", le surplus peut être demandé avec des justificatifs.",
      "La situation de votre client" + NNBSP + ": ces règles valent entre professionnels, et une procédure collective demande un autre examen."];
    var bas = sousPlancher(p, r), saisi = !contrat && r.lignes.some(function (g) { return !g.verifie; });
    if (p.reglee) { verifier[0] = "Le montant payé en retard, taxes comprises, la date d’échéance et la date réelle du paiement."; }
    if (r.surplus) { verifier[2] = "Les justificatifs de vos frais de recouvrement, soit " + EA.euros(p.frais) + " au total."; }
    if (bas) { verifier[1] = "Le taux de votre contrat, inférieur au minimum légal sur au moins une période" + NNBSP + ": le montant ci-dessus est à revoir avant toute demande."; }
    return {
      titre: bas ? "Le taux de votre contrat est à revoir avant de réclamer." : "Vous pouvez réclamer " + EA.euros(r.total) + " en plus de la facture" + (r.arret ? ", au " + EA.dateTexte(r.arret.date) : "") + ".",
      paragraphes: [
        "Votre facture de " + EA.euros(p.montant) + (p.reglee ? " a été payée avec " + joursTexte(r.arret ? r.arret.jours : r.jours) + " de retard" : " a " + joursTexte(r.arret ? r.arret.jours : r.jours) + " de retard" + (r.arret ? " au " + EA.dateTexte(r.arret.demande) : "")) + ". Entre professionnels, ce retard vous donne droit à deux sommes, sans avoir à envoyer de rappel.",
        "La première" + NNBSP + ": " + EA.euros(r.penalites) + " de pénalités, comptées jour par jour au taux annuel de " + tauxTexte(r) + ". " +
          (contrat ? "C’est le taux de votre contrat." : "C’est le taux prévu par la loi quand le contrat n’en fixe pas" + NNBSP + ": celui de la Banque centrale européenne, plus " + majoration() + NBSP + "points.") +
          (saisi ? " Le taux de la Banque centrale européenne a été saisi à la main" + NNBSP + ": il reste à vérifier." : ""),
        "La seconde" + NNBSP + ": " + EA.euros(r.indemnite) + " d’indemnité fixe, due une fois par facture." + (r.surplus ? " S’y ajoutent " + EA.euros(r.surplus) + " de frais de recouvrement, à justifier." : "") +
          (p.reglee ? "" : " Avec la facture, la somme due atteint " + EA.euros(p.montant + r.total) + "."),
        r.arret ? phraseArret(r.arret) : p.reglee ? null : "Chaque jour de retard supplémentaire ajoute environ " + EA.euros(r.parJour) + ", tant que le taux ne change pas."
      ].filter(Boolean),
      verifier: verifier, reserve: reserve
    };
  }

  /* Dernier jour de chaque taux avant le suivant : les écarts de la frise sont alors les jours du tableau.
     Aucun repère s’il y en a trop pour une frise lisible. */
  function changements(r) {
    var liste = r.lignes.filter(function (g, i) { return i < r.lignes.length - 1 && g.taux !== r.lignes[i + 1].taux; }).map(function (g) {
      return { date: finSemestre(g.semestre), nom: "Dernier jour à " + EA.pct(g.taux) };
    });
    return liste.length > 3 ? [] : liste;
  }

  /* La facture n’entre pas dans la figure : elle écraserait les pénalités. Sa part est dite dans la note. */
  function figures(p, r) {
    if (r.erreur || !r.jours) { return null; }
    var parts = [{ nom: "Pénalités de retard", valeur: r.penalites }, { nom: "Indemnité forfaitaire", valeur: r.indemnite }];
    if (r.surplus) { parts.push({ nom: "Frais au-delà de l’indemnité", valeur: r.surplus }); }
    var petite = Math.min.apply(null, parts.map(function (x) { return x.valeur; })) / r.total;
    var somme = { titre: sousPlancher(p, r) ? "Ce que donne le taux du contrat, à revoir" : "Ce que vous pouvez réclamer en plus de la facture", format: EA.euros,
      note: p.reglee ? "La facture de " + EA.euros(p.montant) + " est déjà payée" + NNBSP + ": elle n’est pas comptée ici."
        : "Avec la facture de " + EA.euros(p.montant) + ", la somme due atteint " + EA.euros(p.montant + r.total) + "." };
    /* Sous 1 %, une part ne se voit plus dans une répartition et s’écrirait « 0 % » : des barres séparées restent justes. */
    if (petite < 0.01) { somme.type = "barres"; somme.lignes = parts; } else { somme.type = "repartition"; somme.parts = parts; }
    return [somme, { type: "frise", titre: joursTexte(r.jours) + (r.arret ? " de retard déjà comptés" : " de retard"),
      jalons: [{ date: p.echeance, nom: "Échéance de la facture" }].concat(changements(r), [{ date: p.paiement, nom: r.arret ? "Compte arrêté" + NNBSP + ": taux suivant manquant" : p.reglee ? "Paiement" : "Paiement, ou jour du calcul", cle: true }]) }];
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
      bceUnique: document.getElementById("bce-unique").checked,
      frais: lireNombre("frais-reels"),
      reglee: (document.getElementById("situation-facture") || {}).value === "payee"
    };
  }

  function dateFr(iso, defaut) { return iso ? iso.split("-").reverse().join("/") : defaut; }
  /* La lettre ne porte jamais un montant calculé sous le taux minimum, et ne réclame pas une facture déjà payée. */
  function courrierRelance(p, r) {
    var bas = sousPlancher(p, r), a = r.arret, n = a ? a.jours : r.jours, jours = n + (n > 1 ? " jours" : " jour");
    var ech = dateFr(p.echeance, "[date d’échéance]"), pay = dateFr(a ? a.demande : p.paiement, "[date du jour]");
    var hors = a ? ", hors pénalités dues à partir du " + dateFr(lendemain(a.date)) : "";
    var detail = bas ? ["- pénalités de retard : [montant à calculer]"] : r.lignes.map(function (g) {
      return "- pénalités du " + libelleSemestre(g.semestre) + " (" + joursTexte(g.jours) + " à " + EA.pct(g.taux) + " par an) : " + EA.euros(g.montant);
    });
    if (a) { detail.push("- pénalités dues à partir du " + dateFr(lendemain(a.date)) + " : [montant à calculer]"); }
    detail.push("- indemnité forfaitaire pour frais de recouvrement : " + EA.euros(r.indemnite) + " (non soumise à la TVA)");
    if (r.surplus) { detail.push("- frais de recouvrement au-delà de cette indemnité, justificatifs joints : " + EA.euros(r.surplus)); }
    var sommes = r.surplus ? "Total des pénalités, de l’indemnité et des frais" : "Total des pénalités et de l’indemnité";
    var total = bas ? "Total : [montant à calculer]."
      : p.reglee ? sommes + hors + " : " + EA.euros(r.total) + "."
        : sommes + hors + " : " + EA.euros(r.total) + ", en plus des " + EA.euros(p.montant) + " de la facture, soit " + EA.euros(p.montant + r.total) + " au total.";
    return [
      p.reglee ? "Objet : pénalités de retard, facture n° [RÉFÉRENCE] payée après l’échéance" : "Objet : mise en demeure de payer, facture n° [RÉFÉRENCE]",
      "",
      "Madame, Monsieur,",
      "",
      "Sauf erreur ou omission, la facture n° [RÉFÉRENCE] d’un montant de " + EA.euros(p.montant) + " devait être payée au plus tard le " + ech + ". " +
        (p.reglee ? "Elle a été payée le " + pay + ", avec " + jours + " de retard." : "Elle reste impayée au " + pay + ", soit " + jours + " de retard."),
      "",
      "Selon les articles L441-10 et D441-5 du Code de commerce, ce retard donne droit aux sommes suivantes, sans qu’un rappel soit nécessaire :"
    ].concat(detail, ["", total, "",
      p.reglee ? "Je vous demande de régler cette somme dans un délai de [8] jours à compter de la réception de cette lettre."
        : "Je vous mets en demeure de payer dans un délai de [8] jours à compter de la réception de cette lettre. À défaut, le dossier sera transmis pour recouvrement.",
      "", "Cordialement,", "", "[Votre nom et votre signature]"]).join("\n");
  }

  /* Une somme sous le minimum légal, ou arrêtée en route, ne se compare pas à une somme complète : son nom diffère. */
  function montantCle(p, r) {
    return { nom: sousPlancher(p, r) ? "Somme au taux du contrat, à revoir" : r.arret ? "À réclamer au " + EA.dateTexte(r.arret.date) : "À réclamer en plus de la facture",
      valeur: Math.round((r.total || 0) * 100) / 100, format: EA.euros };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (r.jours === 0) {
      noeuds.push(EA.el("p", { "class": "grand" }, "Aucun retard" + NNBSP + ": rien à réclamer"));
      noeuds.push(EA.el("p", null, "Le paiement est intervenu au plus tard à l’échéance."));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(r.total) + (sousPlancher(p, r) ? " au taux du contrat, inférieur au minimum légal" : r.arret ? " à réclamer, compte arrêté au " + EA.dateTexte(r.arret.date) : " à réclamer pour " + joursTexte(r.jours) + " de retard")));
      if (r.arret) { noeuds.push(EA.el("p", { "class": "alerte" }, phraseArret(r.arret))); }
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Détail par semestre"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Semestre"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Jours"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Pénalités")
        )),
        EA.el("tbody", null, r.lignes.map(function (g) {
          var taux = "à " + EA.pct(g.taux) + (g.bce !== null && g.bce !== undefined ? " (BCE " + EA.pct(g.bce) + (g.verifie ? ", vérifié)" : ", saisi)") : "");
          return EA.el("tr", null,
            EA.el("th", { scope: "row" }, libelleSemestre(g.semestre), " ", EA.el("span", { "class": "aide" }, taux)),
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
      sum.textContent = p.reglee ? "Écrire la demande de pénalités" : "Écrire la mise en demeure";
      var ta = document.createElement("textarea");
      ta.id = "courrier-penalites";
      ta.rows = 12;
      ta.setAttribute("aria-label", "Lettre à compléter");
      ta.value = courrierRelance(p, r);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-copier-cible", "courrier-penalites");
      btn.textContent = "Copier le courrier";
      var note = EA.el("p", { "class": sousPlancher(p, r) ? "alerte" : "note" }, sousPlancher(p, r)
        ? "Le taux de votre contrat est inférieur au minimum légal" + NNBSP + ": les pénalités restent à calculer. Faites vérifier ce taux avant d’envoyer la lettre."
        : "Modèle indicatif" + NNBSP + ": remplacez les mentions entre crochets et adaptez-le à vos conditions générales de vente. Le délai de 8 jours est un usage.");
      det.append(sum, note, ta, btn);
      zone.appendChild(det);
    }
    if (!r.erreur && p && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(p, r), origines: r.jours ? origines(p, r) : null, client: lectureClient(p, r), montant: montantCle(p, r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  /* Le taux BCE n’est demandé que s’il manque, ou si le lecteur veut le remplacer. */
  function basculer() {
    var p = lireParametres(), contrat = p.mode === "contrat", absents = manquants(p), nom = document.getElementById("nom-bce"), remplacer = document.getElementById("bloc-bce-unique");
    document.getElementById("bloc-contrat").hidden = !contrat;
    document.getElementById("bloc-bce").hidden = contrat || !(p.bceUnique || absents.length === 1);
    if (remplacer) { remplacer.hidden = contrat; }
    if (nom) { nom.textContent = p.bceUnique ? "Taux BCE à appliquer à toute la période (%)" : "Taux BCE du " + (absents.length ? libelleSemestre(absents[0]) : "semestre manquant") + " (%)"; }
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* Le calcul sert aussi à facture-impayee.html, qui a son propre formulaire. */
    if (!document.getElementById("table-references")) { return; }
    afficherReferences();
    Array.prototype.forEach.call(document.querySelectorAll("input[name=mode]"), function (el) { el.addEventListener("change", basculer); });
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      basculer();
      var p = lireParametres();
      if (p.mode === "contrat" && !(p.tauxContrat >= 0)) { rendre({ erreur: "Indiquez le taux prévu au contrat." }); return; }
      var partiel = arreter(p);
      if (partiel) { rendre(partiel.r, partiel.p); } else { rendre(calculer(p), p); }
    });
  });
  window.EA_PENALITES = { calculer: calculer, arreter: arreter, manquants: manquants, sousPlancher: sousPlancher, courrierRelance: courrierRelance, origines: origines, lectureClient: lectureClient, figures: figures };
  window.EA_EXEMPLES = [
    { label: "Un mois · 5 k€", valeurs: { montant: "5000", echeance: "2026-09-30", paiement: "2026-10-30" } },
    { label: "Deux taux · 24 k€", valeurs: { montant: "24000", echeance: "2026-05-15", paiement: "2026-09-15" } },
    { label: "Contrat à 5 % · 8 k€", valeurs: { montant: "8000", echeance: "2026-07-31", paiement: "2026-10-31", mode: "contrat", "taux-contrat": "5" } }
  ];
  window.EA_CURSEURS = { "taux-contrat": function () { return [0, 20, 0.5]; } };
})();
