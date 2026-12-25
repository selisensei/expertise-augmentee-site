/* Diagnostic interactif Facture Électronique 2027 (15/12/2026) : 100 % navigateur, sans cookie, sources officielles. */
(function () {
  var form = document.getElementById("diag-facture-form");
  var zone = document.getElementById("diag-facture-resultat");
  var contenu = document.getElementById("diag-facture-contenu");
  var copie = document.getElementById("diag-facture-resume");
  if (!form || !zone || !contenu) return;

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  function construire() {
    var taille = val("df-taille");
    var tva = val("df-tva");
    var clients = val("df-clients");
    var pa = val("df-pa");
    var siren = val("df-siren");

    var actions = [];
    var lignes = [];

    var estPme = taille === "pme";
    var echeanceEmission = estPme ? "1er septembre 2027" : "déjà en vigueur depuis le 1er septembre 2026";
    lignes.push("Réception obligatoire : déjà en vigueur depuis le 1er septembre 2026 pour toutes les entreprises assujetties à la TVA.");
    lignes.push("Émission électronique & 4 nouvelles mentions : " + echeanceEmission + ".");

    if (pa === "non") {
      actions.push("Choisir et raccorder rapidement une Plateforme Agréée (PA, ex-PDP) pour sécuriser votre canal de réception (obligatoire depuis le 1er septembre 2026) et " + (estPme ? "préparer l’émission." : "émettre vos factures : l’émission est déjà obligatoire pour vous."));
    } else if (pa === "encours") {
      actions.push("Finaliser le raccordement à votre Plateforme Agréée et vérifier votre inscription dans l’annuaire central des entreprises.");
    } else {
      actions.push("Tester la réception et la validation d’une facture Factur-X sur votre Plateforme Agréée" + (estPme ? " et préparer le basculement en émission." : ", puis vérifier que vos factures partent bien par ce canal."));
    }

    if (tva === "rsi") {
      lignes.push("Régime TVA : le régime simplifié de TVA est supprimé au 1er janvier 2027 (LF 2025, art. 38), ou après la clôture si votre exercice ne finit pas le 31 décembre. Vous passez alors à une déclaration par mois ou par trimestre.");
      actions.push("Vérifier votre nouvelle périodicité de déclaration CA3 dans votre espace impots.gouv.fr, dès janvier 2027 ou après votre clôture, et la déclarer à votre Plateforme Agréée.");
    } else if (tva === "mensuel") {
      lignes.push("Rythme d’e-reporting (si concerné, réel normal mensuel) : données de transaction tous les 10 jours, données de paiement une fois par mois.");
    } else if (tva === "trimestriel") {
      lignes.push("Rythme d’e-reporting (si concerné, réel normal trimestriel) : données de transaction et de paiement une fois par mois.");
    } else if (tva === "franchise") {
      lignes.push("Franchise en base de TVA : vous restez soumis à la réforme (réception obligatoire depuis le 1er sept. 2026 ; émission au 1er sept. 2027 pour les PME/micro).");
      lignes.push("Rythme d’e-reporting (si concerné, franchise en base) : données de transaction et de paiement tous les deux mois civils.");
    }

    if (clients === "b2c" || clients === "mixte") {
      actions.push("Cartographier vos ventes aux particuliers (B2C) et clients étrangers : elles relèvent de l’e-reporting via votre Plateforme Agréée.");
    } else {
      actions.push("Vérifier si vous facturez des prestations de services soumises à l’e-reporting des données de paiement.");
    }

    if (siren !== "oui") {
      actions.push("Fiabiliser votre base clients (numéro SIREN obligatoire sur chaque facture B2B, adresse de livraison si distincte, catégorie d’opération)" + (estPme ? " avant l’échéance d’émission." : " : vos factures doivent déjà porter ces mentions."));
    }
    actions.push("Garder une trace écrite de vos démarches de mise en conformité. Amendes prévues : 50 € par facture non électronique (article 1737 du CGI) et 500 € par transmission d’e-reporting manquante (article 1788 D du CGI), chacune plafonnée à 15 000 € par année civile.");

    contenu.textContent = "";
    var hCal = document.createElement("h3");
    hCal.textContent = "Votre calendrier applicable";
    contenu.appendChild(hCal);
    var ul = document.createElement("ul");
    lignes.forEach(function (l) {
      var li = document.createElement("li");
      li.textContent = l;
      ul.appendChild(li);
    });
    contenu.appendChild(ul);
    var hAct = document.createElement("h3");
    hAct.textContent = "Vos priorités d’action";
    contenu.appendChild(hAct);
    var ol = document.createElement("ol");
    actions.forEach(function (a) {
      var li = document.createElement("li");
      li.textContent = a;
      ol.appendChild(li);
    });
    contenu.appendChild(ol);

    if (copie) {
      copie.value = "Feuille de route Facture électronique 2027 (L’Expertise Augmentée)\n" +
        lignes.map(function (l) { return "- " + l; }).join("\n") +
        "\nPriorités :\n" +
        actions.map(function (a, i) { return (i + 1) + ". " + a; }).join("\n") +
        "\nSources officielles : CGI art. 289 bis, 1737 et 1788 D, impots.gouv.fr, entreprendre.service-public.gouv.fr.\n" +
        "Outil indicatif : https://expertise-augmentee.fr/reperes/diagnostic-facture-2027.html";
    }
    zone.hidden = false;
    zone.focus();
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    construire();
  });

  var btnImprimer = document.getElementById("diag-facture-imprimer");
  if (btnImprimer) {
    btnImprimer.addEventListener("click", function () {
      construire();
      window.print();
    });
  }
})();
