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
    lignes.push("Recevoir des factures électroniques : obligatoire depuis le 1er septembre 2026 pour toutes les entreprises assujetties à la TVA.");
    lignes.push(estPme
      ? "Envoyer des factures électroniques aux entreprises françaises, avec les 4 nouvelles mentions : obligatoire à partir du 1er septembre 2027."
      : "Envoyer des factures électroniques aux entreprises françaises, avec les 4 nouvelles mentions : déjà obligatoire depuis le 1er septembre 2026.");

    if (pa === "non") {
      actions.push("Choisissez vite une plateforme agréée : il vous en faut une pour recevoir vos factures, ce qui est obligatoire depuis le 1er septembre 2026. " +
        (estPme ? "Elle servira aussi à envoyer les vôtres et à transmettre vos données (e-reporting) à partir du 1er septembre 2027." :
          "Il vous en faut une aussi pour envoyer les vôtres et transmettre vos données (e-reporting) : c’est déjà obligatoire pour vous."));
    } else if (pa === "encours") {
      actions.push("Terminez le raccordement à votre plateforme agréée. Vérifiez ensuite que votre entreprise figure dans l’annuaire central.");
    } else {
      actions.push("Sur votre plateforme agréée, testez la réception et la validation d’une facture au format Factur-X. " +
        (estPme ? "Préparez aussi l’envoi de vos factures." : "Vérifiez aussi que vos factures partent bien par ce canal."));
    }

    if (tva === "rsi") {
      lignes.push("TVA : le régime simplifié est supprimé au 1er janvier 2027 (loi de finances pour 2025, article 38), ou après la clôture si votre exercice ne finit pas le 31 décembre. Vous passez alors à une déclaration par mois ou par trimestre.");
      actions.push("Vérifiez votre nouveau rythme de déclaration de TVA (CA3) dans votre espace sur impots.gouv.fr, dès janvier 2027 ou après votre clôture. Donnez-le ensuite à votre plateforme agréée.");
    } else if (tva === "mensuel") {
      lignes.push("Données à transmettre (e-reporting), si vous êtes concerné : les données de transaction tous les 10 jours, les données de paiement une fois par mois.");
    } else if (tva === "trimestriel") {
      lignes.push("Données à transmettre (e-reporting), si vous êtes concerné : les données de transaction et de paiement une fois par mois.");
    } else if (tva === "franchise") {
      lignes.push("Franchise en base de TVA : la réforme s’applique aussi à vous. La réception est obligatoire depuis le 1er septembre 2026, l’envoi le sera au 1er septembre 2027 pour les PME et les micro-entreprises.");
      lignes.push("Données à transmettre (e-reporting), si vous êtes concerné : les données de transaction et de paiement tous les deux mois civils.");
    }

    if (clients === "b2c" || clients === "mixte") {
      actions.push("Listez vos ventes aux particuliers et aux clients étrangers : leurs données se transmettent par votre plateforme agréée (e-reporting)" +
        (estPme ? " à partir du 1er septembre 2027." : ". C’est déjà obligatoire pour vous."));
    } else {
      actions.push("Si vous vendez des prestations de services, vérifiez si vous devez aussi transmettre les données de paiement (e-reporting).");
    }

    if (siren !== "oui") {
      actions.push("Complétez votre fichier clients : numéro SIREN, obligatoire sur chaque facture entre entreprises, adresse de livraison si elle est différente et catégorie d’opération. " +
        (estPme ? "Faites-le avant la date d’envoi." : "Vos factures doivent déjà porter ces mentions."));
    }
    actions.push("Gardez une trace écrite de vos démarches. Amendes prévues par le code général des impôts (CGI) : 50 € par facture non électronique (article 1737) et 500 € par transmission de données manquante (article 1788 D). Chacune est plafonnée à 15 000 € par année civile.");

    contenu.textContent = "";
    var hCal = document.createElement("h3");
    hCal.textContent = "Vos dates";
    contenu.appendChild(hCal);
    var ul = document.createElement("ul");
    lignes.forEach(function (l) {
      var li = document.createElement("li");
      li.textContent = l;
      ul.appendChild(li);
    });
    contenu.appendChild(ul);
    var hAct = document.createElement("h3");
    hAct.textContent = "Vos démarches";
    contenu.appendChild(hAct);
    var ol = document.createElement("ol");
    actions.forEach(function (a) {
      var li = document.createElement("li");
      li.textContent = a;
      ol.appendChild(li);
    });
    contenu.appendChild(ol);

    if (copie) {
      copie.value = "Facture électronique 2027 : vos dates et vos démarches (L’Expertise Augmentée)\n" +
        lignes.map(function (l) { return "- " + l; }).join("\n") +
        "\nDémarches :\n" +
        actions.map(function (a, i) { return (i + 1) + ". " + a; }).join("\n") +
        "\nSources officielles : CGI art. 289 bis, 1737 et 1788 D, impots.gouv.fr, entreprendre.service-public.gouv.fr.\n" +
        "Résultat indicatif : https://expertise-augmentee.fr/reperes/diagnostic-facture-2027.html";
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
