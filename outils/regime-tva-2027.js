(function () {
  "use strict";
  var EA = window.EA, NNBSP = "\u202f";

  function c(cle, defaut) {
    try { return EA.c(cle).valeur; } catch (_e) { return defaut; }
  }

  function calculer(p) {
    if (!Number.isFinite(p.caN1) || p.caN1 < 0 || !Number.isFinite(p.caN) || p.caN < 0) {
      return { erreur: "Indiquez des chiffres d’affaires HT positifs ou nuls." };
    }
    var ventes = p.activite === "ventes";
    var seuilFranchise = ventes ? c("tva_seuil_ventes", 85000) : c("tva_seuil_services", 37500);
    var seuilFranchiseMaj = ventes ? c("tva_seuil_majore_ventes", 93500) : c("tva_seuil_majore_services", 41250);
    var seuilTrimN1 = c("tva_ca3_trimestriel_seuil_n1", 1000000);
    var seuilTrimN = c("tva_ca3_trimestriel_seuil_n", 1100000);

    var regime, titre, resume, actions;
    if (p.caN1 <= seuilFranchise && p.caN <= seuilFranchiseMaj) {
      regime = "franchise";
      titre = "Franchise en base de TVA (pas de CA3 sauf option)";
      resume = "Votre chiffre d’affaires reste sous les seuils de franchise (" + EA.eurosEntiers(seuilFranchise) + " en N-1 et " + EA.eurosEntiers(seuilFranchiseMaj) + " en N). La suppression du régime simplifié au 1er janvier 2027 ne vous fait pas basculer en CA3 tant que vous restez en franchise.";
      actions = [
        "À partir du 1er janvier 2027, portez sur vos factures la mention «\u202fTVA non applicable, art. L. 233-3 du code des impositions sur les biens et services (CIBS)\u202f». L’ancienne référence à l’article 293 B du CGI reste possible jusqu’au 30 juin 2028.",
        "Surveillez le franchissement du seuil majoré (" + EA.eurosEntiers(seuilFranchiseMaj) + ") en cours d’année\u202f: au-delà, vous basculez en CA3 trimestrielle dès le jour du dépassement.",
        "Vérifiez votre plateforme agréée pour la réception de factures électroniques (obligatoire depuis septembre 2026) et l’émission PME (1er septembre 2027)."
      ];
    } else if (p.caN1 <= seuilTrimN1 && p.caN <= seuilTrimN) {
      regime = "ca3_trimestriel";
      titre = "Régime réel normal, déclaration CA3 trimestrielle";
      resume = "Avec un CA HT inférieur ou égal à " + EA.eurosEntiers(seuilTrimN1) + " en N-1 (et " + EA.eurosEntiers(seuilTrimN) + " en N), vous basculez automatiquement au 1er janvier 2027 sur la déclaration CA3 trimestrielle (l’ancien critère des 4\u202f000\u00a0€ de TVA due est abrogé).";
      actions = [
        "Aucune démarche pour la bascule initiale\u202f: la DGFiP passe automatiquement les anciens dossiers au régime simplifié en CA3 trimestrielle au 1er janvier 2027.",
        "Adaptez votre rythme de tenue comptable\u202f: 4 déclarations CA3 par an (avril, juillet, octobre, janvier) au lieu de la CA12 annuelle.",
        p.creditTva
          ? "Conseil trésorerie\u202f: puisque vous êtes régulièrement en crédit de TVA, demandez l’option pour la CA3 mensuelle via votre messagerie sécurisée impots.gouv.fr afin d’accélérer vos remboursements."
          : "Si vous préférez lisser votre trésorerie chaque mois, l’option pour la CA3 mensuelle reste ouverte sur simple demande dans l’espace professionnel impots.gouv.fr."
      ];
    } else {
      regime = "ca3_mensuel";
      titre = "Régime réel normal, déclaration CA3 mensuelle obligatoire";
      resume = "Votre chiffre d’affaires dépasse le plafond du régime trimestriel (" + EA.eurosEntiers(seuilTrimN1) + " en N-1 ou " + EA.eurosEntiers(seuilTrimN) + " en N)\u202f: la déclaration CA3 mensuelle est obligatoire.";
      actions = [
        "Planifiez la clôture mensuelle de TVA entre le 15 et le 24 du mois suivant dans votre agenda (voir le calendrier fiscal 2027).",
        "Contrôlez la piste d’audit fiable et la conformité de votre plateforme agréée pour la facturation électronique et l’e-reporting."
      ];
    }

    return {
      regime: regime, titre: titre, resume: resume, actions: actions, saisie: p,
      seuils: { franchise: seuilFranchise, franchiseMajore: seuilFranchiseMaj, trimestreN1: seuilTrimN1, trimestreN: seuilTrimN }
    };
  }

  function reponse(r) {
    if (r.regime === "franchise") { return "TVA en 2027\u202f: franchise en base, pas de déclaration CA3"; }
    return r.regime === "ca3_trimestriel" ? "TVA en 2027\u202f: une déclaration CA3 par trimestre" : "TVA en 2027\u202f: une déclaration CA3 par mois";
  }

  function origines(r) {
    var S = r.seuils, ventes = r.saisie.activite === "ventes";
    function ligne(libelle, montant, seuil, cle) {
      return { libelle: libelle, calcul: EA.eurosEntiers(montant) + (montant > seuil ? "\u202f: au-dessus de " : "\u202f: ne dépasse pas ") + EA.eurosEntiers(seuil), cle: cle };
    }
    var lignes = [
      ligne("Franchise, année précédente", r.saisie.caN1, S.franchise, ventes ? "tva_seuil_ventes" : "tva_seuil_services"),
      ligne("Franchise, année en cours", r.saisie.caN, S.franchiseMajore, ventes ? "tva_seuil_majore_ventes" : "tva_seuil_majore_services")
    ];
    if (r.regime !== "franchise") {
      lignes.push(ligne("Déclaration trimestrielle, année précédente", r.saisie.caN1, S.trimestreN1, "tva_ca3_trimestriel_seuil_n1"));
      lignes.push(ligne("Déclaration trimestrielle, année en cours", r.saisie.caN, S.trimestreN, "tva_ca3_trimestriel_seuil_n"));
    }
    lignes.push({ libelle: "Fin du régime simplifié", calcul: "À partir du " + EA.dateTexte(EA.c("tva_fin_rsi_date").valeur), cle: "tva_fin_rsi_date" });
    return lignes;
  }

  /* Explication à remettre au client : le rythme des déclarations, puis ce qui le ferait changer. */
  function lectureClient(r) {
    var S = r.seuils, p = r.saisie, fin = EA.dateTexte(EA.c("tva_fin_rsi_date").valeur), titre, phrases;
    var situation = "Votre chiffre d’affaires hors taxes est de " + EA.eurosEntiers(p.caN1) + " l’année précédente et de " + EA.eurosEntiers(p.caN) + " l’année en cours.";
    var verifier = ["Le chiffre d’affaires définitif des deux années, hors taxes."];
    if (r.regime === "franchise") {
      titre = "En 2027, vous n’avez toujours pas de TVA à facturer.";
      phrases = [situation + " Vous restez sous les seuils de la franchise.",
        "Le régime simplifié disparaît le " + fin + ". Cela ne change rien pour vous tant que vous restez sous ces seuils.",
        "Il reste " + EA.eurosEntiers(S.franchiseMajore - p.caN) + " avant " + EA.eurosEntiers(S.franchiseMajore) + ". Au-delà, la TVA est due dès le jour du dépassement, avec une déclaration tous les trois mois."];
    } else if (r.regime === "ca3_trimestriel") {
      titre = "En 2027, vous déclarez la TVA tous les trois mois.";
      phrases = [situation,
        "Le régime simplifié, avec sa déclaration annuelle, disparaît le " + fin + ". Il est remplacé par quatre déclarations par an\u202f: en avril, juillet, octobre et janvier.",
        "Si vous étiez à ce régime, le changement est automatique\u202f: vous n’avez aucune démarche à faire.",
        "La déclaration devient mensuelle au-delà de " + EA.eurosEntiers(S.trimestreN1) + " l’année précédente, ou de " + EA.eurosEntiers(S.trimestreN) + " l’année en cours. En cas de dépassement en cours d’année, elle commence au titre du mois du dépassement et reprend les opérations depuis le début du trimestre."];
      verifier.push(p.creditTva ? "L’intérêt d’une déclaration mensuelle, possible sur demande\u202f: elle peut accélérer vos remboursements de TVA."
        : "Le rythme qui vous convient\u202f: une déclaration mensuelle reste possible sur demande.");
    } else {
      titre = "En 2027, vous déclarez la TVA tous les mois.";
      phrases = [situation,
        p.caN1 > S.trimestreN1 ? "L’année précédente, il dépasse " + EA.eurosEntiers(S.trimestreN1) + "\u202f: la déclaration mensuelle est obligatoire."
          : "L’année en cours, il dépasse " + EA.eurosEntiers(S.trimestreN) + "\u202f: la déclaration mensuelle est obligatoire.",
        "La déclaration tous les trois mois est réservée aux entreprises qui ne dépassent pas " + EA.eurosEntiers(S.trimestreN1) + " l’année précédente et " + EA.eurosEntiers(S.trimestreN) + " l’année en cours."];
    }
    verifier.push("La plateforme choisie pour recevoir les factures électroniques.");
    return { titre: titre, paragraphes: phrases, verifier: verifier, reserve: "Réponse indicative d’après les seuils vérifiés le " + EA.dateTexte(EA.c("tva_ca3_trimestriel_seuil_n1").verifie_le) + ". Elle ne remplace pas l’étude de votre dossier." };
  }

  /* Les deux années qui décident du rythme, face à leurs seuils. Le seuil de franchise disparaît quand il ne joue plus. */
  function figures(r) {
    if (r.erreur) { return null; }
    var S = r.seuils, franchise = r.regime === "franchise", mois = r.regime === "ca3_mensuel";
    function jauge(titre, montant, bas, haut) {
      var seuils = mois ? [] : [{ x: bas, nom: "Au-delà, fin de la franchise de TVA" }];
      if (!franchise) { seuils.push({ x: haut, nom: "Au-delà, une déclaration par mois" }); }
      return { type: "jauge", titre: titre, nom: "Chiffre d’affaires HT", valeur: montant, seuils: seuils };
    }
    return [jauge("Votre année précédente face " + (franchise || mois ? "au seuil" : "aux seuils"), r.saisie.caN1, S.franchise, S.trimestreN1),
      jauge("Votre année en cours face " + (franchise || mois ? "au seuil" : "aux seuils"), r.saisie.caN, S.franchiseMajore, S.trimestreN)];
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu");
    if (r.erreur) {
      zone.textContent = "";
      var p = document.createElement("p");
      p.className = "alerte";
      p.setAttribute("role", "alert");
      p.textContent = r.erreur;
      zone.appendChild(p);
    } else {
      EA.remplacer(zone, [
        EA.el("p", { "class": "grand" }, reponse(r)),
        EA.el("p", null, EA.el("strong", null, r.titre + "."), " " + r.resume),
        EA.el("h3", null, "Actions à engager"),
        EA.el("ul", null, r.actions.map(function (a) { return EA.el("li", null, a); }))
      ]);
      if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
        window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
      }
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        activite: document.getElementById("activite").value,
        caN1: Number(document.getElementById("ca_n1").value.replace(",", ".")),
        caN: Number(document.getElementById("ca_n").value.replace(",", ".")),
        creditTva: document.getElementById("credit_tva").value === "oui"
      }));
    });
  });

  window.EA_TVA_2027 = { calculer: calculer, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  function bornes(id) {
    return function (lire) { var x = Number(lire(id)); return [0, [1500000, 5000000].filter(function (m) { return x <= m; })[0] || Math.ceil(x), 5000]; };
  }
  window.EA_CURSEURS = { ca_n1: bornes("ca_n1"), ca_n: bornes("ca_n") };
})();
