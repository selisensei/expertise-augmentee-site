(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  var JOUR = 86400000;
  var OBLIGATIONS = {
    ge: [["Recevoir des factures électroniques", "fe_reception_toutes"], ["Émettre des factures électroniques", "fe_emission_ge_eti"], ["Transmettre les données (e-reporting)", "fe_ereporting_ge_eti"]],
    pme: [["Recevoir des factures électroniques", "fe_reception_toutes"], ["Émettre des factures électroniques", "fe_emission_pme_micro"], ["Transmettre les données (e-reporting)", "fe_ereporting_pme_micro"]]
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
    if (reception.jours > 0) { return "Réception obligatoire à partir du " + EA.dateTexte(reception.date); }
    if (emission.jours > 0) { return "Réception déjà obligatoire, émission à partir du " + EA.dateTexte(emission.date); }
    return emission.date === reception.date
      ? "Réception et émission obligatoires depuis le " + EA.dateTexte(emission.date)
      : "Réception et émission de factures électroniques obligatoires";
  }

  function origines(liste) {
    return liste.map(function (e) {
      return {
        libelle: e.libelle,
        calcul: EA.dateTexte(e.date) + NNBSP + ": " + (e.jours > 0 ? "dans " + pluriel(e.jours) : (e.jours === 0 ? "aujourd’hui" : "en vigueur depuis " + pluriel(-e.jours))),
        cle: e.cle
      };
    });
  }

  /* Explication à remettre au client : phrases fixes, dates de donnees.json. */
  function lectureClient(categorie, liste, aujourdhui) {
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
    phrases.push("Pendant le démarrage, l’administration indique ne pas sanctionner les entreprises engagées dans une démarche sérieuse. Ce n’est pas un report" + NNBSP + ": l’obligation existe.");
    verifier.push("La catégorie de votre entreprise" + NNBSP + ": c’est elle qui fixe la date d’envoi.");
    verifier.push("La plateforme agréée par laquelle passeront vos factures.");
    return {
      titre: reception.jours > 0
        ? "Vous devrez recevoir des factures électroniques à partir du " + EA.dateTexte(reception.date) + "."
        : (emission.jours > 0 ? "Vous devez déjà pouvoir recevoir des factures électroniques. En envoyer viendra ensuite." : "Vous devez déjà recevoir et envoyer des factures électroniques."),
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Dates officielles vérifiées le " + EA.dateTexte(EA.c(emission.cle).verifie_le) + ". Cette explication ne remplace pas l’étude de votre dossier."
    };
  }

  function rendre() {
    var categorie = document.querySelector("input[name=categorie]:checked").value;
    var aujourdhui = new Date();
    var liste = echeances(categorie, aujourdhui);
    var aVenir = liste.filter(function (e) { return e.jours > 0; }).sort(function (a, b) { return a.jours - b.jours; });
    var noeuds = [EA.el("p", { "class": "grand" }, reponse(liste))];
    if (aVenir.length) {
      noeuds.push(EA.el("p", null, "Prochaine échéance" + NBSP + ": " + aVenir[0].libelle.toLowerCase() + ", le " + EA.dateTexte(aVenir[0].date) + "."));
      noeuds.push(EA.el("p", { "class": "compteur" }, "J-" + aVenir[0].jours));
    } else {
      noeuds.push(EA.el("p", { "class": "compteur" }, "En vigueur"));
      noeuds.push(EA.el("p", null, "Toutes vos obligations s’appliquent déjà."));
    }
    noeuds.push(EA.el("ul", null, liste.map(function (e) {
      var etat = e.jours > 0 ? "dans " + pluriel(e.jours) : (e.jours === 0 ? "aujourd’hui" : "en vigueur depuis " + pluriel(-e.jours));
      return EA.el("li", null, EA.el("strong", null, e.libelle), NBSP + ": " + EA.dateTexte(e.date) + ", " + etat + ".");
    })));
    noeuds.push(EA.el("p", { "class": "aide" }, "Calculé à la date de votre appareil (" + EA.dateTexte(new Date()) + ")."));
    var zone = document.getElementById("resultat-contenu");
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { origines: origines(liste), client: lectureClient(categorie, liste, aujourdhui) });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    Array.prototype.forEach.call(document.querySelectorAll("input[name=categorie]"), function (el) { el.addEventListener("change", rendre); });
    rendre();
  });
  window.EA_FACTURE = { echeances: echeances, reponse: reponse, origines: origines, lectureClient: lectureClient };
})();
