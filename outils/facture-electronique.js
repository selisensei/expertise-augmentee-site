(function () {
  "use strict";
  if (!window.EA || !window.EA_DONNEES) { return; }
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  var JOUR = 86400000;
  var OBLIGATIONS = {
    ge: [["Recevoir des factures électroniques", "fe_reception_toutes"], ["Envoyer des factures électroniques", "fe_emission_ge_eti"], ["Transmettre les données (e-reporting)", "fe_ereporting_ge_eti"]],
    pme: [["Recevoir des factures électroniques", "fe_reception_toutes"], ["Envoyer des factures électroniques", "fe_emission_pme_micro"], ["Transmettre les données (e-reporting)", "fe_ereporting_pme_micro"]]
  };

  function jourUTC(d) { return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  function ecart(iso, aujourdhui) {
    var p = iso.split("-");
    return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - jourUTC(aujourdhui)) / JOUR);
  }
  function echeances(categorie, aujourdhui) {
    return OBLIGATIONS[categorie].map(function (o) {
      var iso = EA.c(o[1]).valeur;
      return { libelle: o[0], cle: o[1], date: iso, jours: ecart(iso, aujourdhui) };
    });
  }
  function pluriel(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }

  /* La réponse en une phrase : ce qui s’applique déjà, puis la prochaine date. */
  function reponse(liste) {
    var reception = liste[0], emission = liste[1];
    if (reception.jours > 0) { return "Recevoir sera obligatoire à partir du " + EA.dateTexte(reception.date); }
    if (emission.jours > 0) { return "Recevoir est déjà obligatoire, envoyer le sera le " + EA.dateTexte(emission.date); }
    return emission.date === reception.date
      ? "Recevoir et envoyer\u202f: obligatoire depuis le " + EA.dateTexte(emission.date)
      : "Vous devez recevoir et envoyer des factures électroniques";
  }

  /* Marge choisie par le lecteur, en semaines entières (52 au plus, comme le champ) avant l’envoi obligatoire. Null sans marge, ou si l’échéance est passée. */
  function preparation(liste, semaines, aujourdhui) {
    var n = Math.min(Math.floor(Number(semaines)), 52), emission = liste[1];
    if (!(n > 0) || emission.jours <= 0) { return null; }
    var iso = new Date(Date.parse(emission.date + "T00:00:00Z") - n * 7 * JOUR).toISOString().slice(0, 10);
    return { semaines: n, texte: n + NBSP + "semaine" + (n > 1 ? "s" : ""), date: iso, jours: ecart(iso, aujourdhui) };
  }

  function origines(liste, marge) {
    var lignes = liste.map(function (e) {
      return {
        libelle: e.libelle,
        calcul: EA.dateTexte(e.date) + NNBSP + ": " + (e.jours > 0 ? "dans " + pluriel(e.jours) : (e.jours === 0 ? "aujourd’hui" : "en vigueur depuis " + pluriel(-e.jours))),
        cle: e.cle
      };
    });
    if (marge) { lignes.push({ libelle: "Votre date de préparation", calcul: EA.dateTexte(liste[1].date) + " moins " + marge.texte + " = " + EA.dateTexte(marge.date), hypothese: "Marge que vous avez choisie, sans valeur officielle" }); }
    return lignes;
  }

  /* Explication à remettre au client : phrases fixes, dates de donnees.json. */
  function lectureClient(categorie, liste, aujourdhui, marge) {
    var reception = liste[0], emission = liste[1], phrases = [], verifier = [];
    phrases.push((reception.jours > 0 ? "À partir du " : "Depuis le ") + EA.dateTexte(reception.date) + ", votre entreprise doit pouvoir recevoir des factures électroniques. Cette règle vaut pour toutes les tailles d’entreprise.");
    if (emission.jours > 0) {
      phrases.push("À partir du " + EA.dateTexte(emission.date) + ", dans " + pluriel(emission.jours) + ", vous devrez aussi envoyer vos factures sous cette forme et transmettre des données de vente à l’administration.");
      if (categorie === "pme") { phrases.push("Vous pouvez commencer plus tôt si vous le souhaitez. Un client ne peut pas vous l’imposer avant cette date au titre de la réforme."); }
    } else {
      phrases.push((emission.date === reception.date ? "Depuis la même date" : "Depuis le " + EA.dateTexte(emission.date)) + ", vous devez aussi envoyer vos factures sous cette forme et transmettre des données de vente à l’administration.");
      var pme = EA.c("fe_emission_pme_micro").valeur;
      if (categorie === "ge" && ecart(pme, aujourdhui) > 0) { phrases.push("Vos fournisseurs PME et micro-entreprises ont jusqu’au " + EA.dateTexte(pme) + " pour envoyer les leurs. Vous ne pouvez pas le leur imposer plus tôt au titre de la réforme."); }
    }
    phrases.push("L’administration indique qu’elle ne sanctionnera pas les manquements de 2026. Ensuite, une difficulté de mise en route n’entraînera pas de sanction automatique. Ce n’est pas un report" + NNBSP + ": l’obligation existe, et les sanctions restent prévues par la loi.");
    verifier.push("La catégorie de votre entreprise" + NNBSP + ": c’est elle qui fixe la date d’envoi.");
    verifier.push("La plateforme agréée par laquelle passeront vos factures.");
    if (marge) { verifier.push("La date retenue pour être prêt" + NNBSP + ": le " + EA.dateTexte(marge.date) + ", soit " + marge.texte + " avant l’échéance."); }
    return {
      titre: reception.jours > 0
        ? "Vous devrez recevoir des factures électroniques à partir du " + EA.dateTexte(reception.date) + "."
        : (emission.jours > 0 ? "Vous devez déjà pouvoir recevoir des factures électroniques. En envoyer viendra ensuite." : "Vous devez déjà recevoir et envoyer des factures électroniques."),
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Dates officielles vérifiées le " + EA.dateTexte(EA.c(emission.cle).verifie_le) + ". Cette explication ne remplace pas l’étude de votre dossier."
    };
  }

  function isoJour(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* Les obligations dans le temps, avec le jour de la visite. Les dates égales font un seul jalon. */
  function figures(categorie, liste, aujourdhui, marge) {
    var courts = ["Recevoir", "envoyer", "transmettre les données de vente"], dates = {};
    liste.forEach(function (e, i) { (dates[e.date] = dates[e.date] || []).push(courts[i]); });
    var jalons = Object.keys(dates).map(function (iso) {
      var noms = dates[iso], texte = noms.slice(0, -1).join(", ") + (noms.length > 1 ? " et " : "") + noms[noms.length - 1];
      return { date: iso, nom: texte.charAt(0).toUpperCase() + texte.slice(1) };
    });
    var pme = EA.c("fe_emission_pme_micro").valeur;
    if (categorie === "ge" && !dates[pme]) { jalons.push({ date: pme, nom: "Vos fournisseurs PME et micro-entreprises émettent à leur tour" }); }
    if (marge) { jalons.push({ date: marge.date, nom: "Être prêt, selon votre marge" }); }
    jalons.push({ date: isoJour(aujourdhui), nom: "Aujourd’hui", cle: true });
    return { type: "frise", titre: "Vos factures électroniques, date par date", jalons: jalons };
  }

  function rendre() {
    var categorie = document.querySelector("input[name=categorie]:checked").value;
    var aujourdhui = new Date();
    var liste = echeances(categorie, aujourdhui);
    var aVenir = liste.filter(function (e) { return e.jours > 0; }).sort(function (a, b) { return a.jours - b.jours; });
    var champMarge = document.getElementById("marge"), marge = preparation(liste, champMarge ? champMarge.value : 0, aujourdhui);
    var noeuds = [EA.el("p", { "class": "grand" }, reponse(liste))];
    if (aVenir.length) {
      noeuds.push(EA.el("p", null, EA.el("strong", null, "Il vous reste " + pluriel(aVenir[0].jours) + " pour " + (aVenir[0].cle === "fe_reception_toutes" ? "pouvoir recevoir des factures électroniques." : "envoyer vos factures par voie électronique."))));
      if (marge) {
        noeuds.push(EA.el("p", null, marge.jours > 0
          ? "Avec votre marge de " + marge.texte + ", soyez prêt le " + EA.dateTexte(marge.date) + ", dans " + pluriel(marge.jours) + "."
          : "Avec votre marge de " + marge.texte + ", la date visée " + (marge.jours < 0 ? "était" : "est") + " le " + EA.dateTexte(marge.date) + ". Commencez dès maintenant."));
      }
    } else {
      noeuds.push(EA.el("p", { "class": "compteur" }, "En vigueur"));
      noeuds.push(EA.el("p", null, "Toutes vos obligations s’appliquent déjà."));
      if (champMarge && Number(champMarge.value) > 0) { noeuds.push(EA.el("p", { "class": "aide" }, "Votre marge de préparation ne change rien ici" + NNBSP + ": la date est passée.")); }
    }
    noeuds.push(EA.el("p", null, EA.el("strong", null, "À faire maintenant" + NNBSP + ":"), " si ce n’est pas fait, choisissez votre plateforme agréée, l’intermédiaire reconnu par l’administration pour recevoir et envoyer vos factures. ",
      EA.el("a", { href: "diagnostic-facture-electronique.html" }, "Voir votre plan d’action"), "."));
    noeuds.push(EA.el("p", { "class": "aide" }, "Calculé à la date de votre appareil (" + EA.dateTexte(new Date()) + ")."));
    var zone = document.getElementById("resultat-contenu");
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(categorie, liste, aujourdhui, marge), origines: origines(liste, marge), client: lectureClient(categorie, liste, aujourdhui, marge) });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    Array.prototype.forEach.call(document.querySelectorAll("input[name=categorie]"), function (el) { el.addEventListener("change", rendre); });
    var champMarge = document.getElementById("marge");
    if (champMarge) { champMarge.addEventListener("input", rendre); champMarge.addEventListener("change", rendre); }
    rendre();
  });
  window.EA_EXEMPLES = [
    { label: "PME · 12 semaines d’avance", valeurs: { categorie: "pme", marge: "12" } },
    { label: "Grande entreprise ou ETI", valeurs: { categorie: "ge" } }
  ];
  window.EA_FACTURE = { preparation: preparation, echeances: echeances, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
})();
