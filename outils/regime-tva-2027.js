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
      resume = "Votre chiffre d’affaires reste sous les seuils de franchise (" + EA.euros(seuilFranchise) + " en N-1 et " + EA.euros(seuilFranchiseMaj) + " en N). La suppression du régime simplifié au 1er janvier 2027 ne vous fait pas basculer en CA3 tant que vous restez en franchise.";
      actions = [
        "Conservez la mention « TVA non applicable, art. 293 B du CGI » sur vos factures.",
        "Surveillez le franchissement du seuil majoré (" + EA.euros(seuilFranchiseMaj) + ") en cours d’année : au-delà, vous basculez en CA3 trimestrielle dès le jour du dépassement.",
        "Vérifiez votre plateforme agréée pour la réception de factures électroniques (obligatoire depuis septembre 2026) et l’émission PME (1er septembre 2027)."
      ];
    } else if (p.caN1 <= seuilTrimN1 && p.caN <= seuilTrimN) {
      regime = "ca3_trimestriel";
      titre = "Régime réel normal — Déclaration CA3 trimestrielle";
      resume = "Avec un CA HT inférieur ou égal à " + EA.euros(seuilTrimN1) + " en N-1 (et " + EA.euros(seuilTrimN) + " en N), vous basculez automatiquement au 1er janvier 2027 sur la déclaration CA3 trimestrielle (l’ancien critère des 4 000 € de TVA due est abrogé).";
      actions = [
        "Aucune démarche pour la bascule initiale : la DGFiP passe automatiquement les anciens dossiers RSI en CA3 trimestrielle au 1er janvier 2027.",
        "Adaptez votre rythme de tenue comptable : 4 déclarations CA3 par an (avril, juillet, octobre, janvier) au lieu de la CA12 annuelle.",
        p.creditTva
          ? "Conseil trésorerie : puisque vous êtes régulièrement en crédit de TVA, demandez l’option pour la CA3 mensuelle via votre messagerie sécurisée impots.gouv.fr afin d’accélérer vos remboursements."
          : "Si vous préférez lisser votre trésorerie chaque mois, l’option pour la CA3 mensuelle reste ouverte sur simple demande dans l’espace professionnel impots.gouv.fr."
      ];
    } else {
      regime = "ca3_mensuel";
      titre = "Régime réel normal — Déclaration CA3 mensuelle obligatoire";
      resume = "Votre chiffre d’affaires dépasse le plafond du régime trimestriel (" + EA.euros(seuilTrimN1) + " en N-1 ou " + EA.euros(seuilTrimN) + " en N) : la déclaration CA3 mensuelle est obligatoire.";
      actions = [
        "Planifiez la clôture mensuelle de TVA entre le 15 et le 24 du mois suivant dans votre agenda (voir le calendrier fiscal 2027).",
        "Contrôlez la piste d’audit fiable et la conformité de votre plateforme agréée pour la facturation électronique et l’e-reporting."
      ];
    }

    return { regime: regime, titre: titre, resume: resume, actions: actions };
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
        EA.el("p", { "class": "grand" }, r.titre),
        EA.el("p", null, r.resume),
        EA.el("h3", null, "Actions à engager"),
        EA.el("ul", null, r.actions.map(function (a) { return EA.el("li", null, a); }))
      ]);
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

  window.EA_TVA_2027 = { calculer: calculer };
})();
