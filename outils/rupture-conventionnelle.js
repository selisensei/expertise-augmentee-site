(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";
  var JOUR = 86400000;

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function v(cle) { return EA.c(cle).valeur; }

  function utc(isoDate) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");
    if (!m) { return NaN; }
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return iso(t) === isoDate ? t : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }

  /* Dimanche de Pâques (algorithme de Meeus, Jones et Butcher). */
  function paques(a) {
    var b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4;
    var g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3);
    var i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4;
    var m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451);
    var mois = Math.floor((i + m - 7 * n + 114) / 31), jour = ((i + m - 7 * n + 114) % 31) + 1;
    return Date.UTC(a, mois - 1, jour);
  }

  function feries(a, alsace) {
    var p = paques(a);
    var liste = [
      [Date.UTC(a, 0, 1), "Jour de l’An"], [p + JOUR, "Lundi de Pâques"], [Date.UTC(a, 4, 1), "Fête du Travail"],
      [Date.UTC(a, 4, 8), "Victoire 1945"], [p + 39 * JOUR, "Ascension"], [p + 50 * JOUR, "Lundi de Pentecôte"],
      [Date.UTC(a, 6, 14), "Fête nationale"], [Date.UTC(a, 7, 15), "Assomption"], [Date.UTC(a, 10, 1), "Toussaint"],
      [Date.UTC(a, 10, 11), "Armistice 1918"], [Date.UTC(a, 11, 25), "Noël"]
    ];
    if (alsace) { liste.push([p - 2 * JOUR, "Vendredi saint"], [Date.UTC(a, 11, 26), "Saint-Étienne"]); }
    return liste;
  }

  function estFerie(t, alsace, cache) {
    var a = new Date(t).getUTCFullYear();
    if (!cache[a]) {
      cache[a] = {};
      feries(a, alsace).forEach(function (f) { cache[a][f[0]] = f[1]; });
    }
    return cache[a][t] || null;
  }

  /* Article R1231-1 du Code du travail : un délai expirant un samedi, un dimanche ou un jour férié est prorogé au premier jour ouvrable suivant. */
  function proroger(t, alsace, cache) {
    var cur = t;
    while (true) {
      var j = new Date(cur).getUTCDay();
      if (j !== 0 && j !== 6 && !estFerie(cur, alsace, cache)) { return cur; }
      cur += JOUR;
    }
  }

  function dureeTexte(annees, mois) {
    var parts = [];
    if (annees > 0) { parts.push(annees + " an" + (annees > 1 ? "s" : "")); }
    if (mois > 0 || annees === 0) { parts.push(mois + " mois"); }
    return parts.join(" et ");
  }

  /* Calcul pur, exposé pour les tests :
     p = { salaire, annees, mois, dateSignature (ISO), exoneree (number), negocie (number|null|NaN), alsace (bool) }. */
  function calculer(p) {
    if (!(p.salaire > 0)) { return { erreur: "Indiquez un salaire brut de référence strictement positif." }; }
    if (!(p.annees >= 0) || p.annees !== Math.floor(p.annees) || p.annees > 60) {
      return { erreur: "Indiquez un nombre entier d’années d’ancienneté (0 à 60)." };
    }
    if (!(p.mois >= 0 && p.mois <= 11) || p.mois !== Math.floor(p.mois)) {
      return { erreur: "Indiquez un nombre entier de mois supplémentaires compris entre 0 et 11." };
    }
    var tSig = utc(p.dateSignature);
    if (isNaN(tSig)) { return { erreur: "Indiquez une date de signature valide." }; }

    var negocieSaisi = p.negocie !== null && p.negocie !== undefined && p.negocie !== "" && !isNaN(p.negocie);
    if (negocieSaisi && p.negocie < 0) { return { erreur: "Le montant négocié ne peut pas être négatif." }; }

    var anneesTotales = p.annees + p.mois / v("licenciement_mois_incomplets");
    var seuil = v("licenciement_seuil_annees");
    var avant = Math.min(anneesTotales, seuil);
    var apres = Math.max(anneesTotales - seuil, 0);
    var part1 = p.salaire / v("licenciement_diviseur_10_ans") * avant;
    var part2 = p.salaire / v("licenciement_diviseur_au_dela") * apres;
    var indemniteMin = centimes(part1 + part2);

    var montantRetenu = negocieSaisi ? centimes(p.negocie) : indemniteMin;
    var sousPlancher = negocieSaisi && (montantRetenu + 1e-9 < indemniteMin);
    var supraLegale = Math.max(0, centimes(montantRetenu - indemniteMin));

    var tauxContrib = v("rupture_contribution_patronale");
    if (!Number.isFinite(p.exoneree) || p.exoneree < 0 || p.exoneree > montantRetenu) {
      return { erreur: "Indiquez la fraction exonérée, comprise entre zéro et l’indemnité retenue." };
    }
    var contributionPatronale = centimes(p.exoneree * tauxContrib / 100);
    var coutTotal = centimes(montantRetenu + contributionPatronale);

    var alsace = !!p.alsace;
    var cache = {};
    var jRetract = v("rupture_delai_retractation_jours");
    var debutRetractation = tSig + JOUR;
    var finRetractBrute = tSig + jRetract * JOUR;
    var finRetractation = proroger(finRetractBrute, alsace, cache);
    var retractationProrogee = finRetractation !== finRetractBrute;

    var envoiHomologation = finRetractation + JOUR;
    var nHomolog = v("rupture_delai_homologation_jours");
    var compte = 0, t = envoiHomologation, feriesEcartes = [];
    while (compte < nHomolog) {
      t += JOUR;
      var jourSem = new Date(t).getUTCDay();
      var nomF = estFerie(t, alsace, cache);
      if (nomF && jourSem !== 0) { feriesEcartes.push([iso(t), nomF]); }
      if (jourSem !== 0 && !nomF) { compte += 1; }
    }
    var finHomologBrute = t;
    var finHomologation = proroger(finHomologBrute, alsace, cache);
    var homologationProrogee = finHomologation !== finHomologBrute;
    var dateRupture = finHomologation + JOUR;
    var dureeCalendaires = Math.round((dateRupture - tSig) / JOUR);

    return {
      indemniteMin: indemniteMin,
      part1: centimes(part1),
      part2: centimes(part2),
      anneesAvant: avant,
      anneesApres: apres,
      montantRetenu: montantRetenu,
      sousPlancher: sousPlancher,
      supraLegale: supraLegale,
      tauxContribution: tauxContrib,
      contributionPatronale: contributionPatronale,
      coutTotal: coutTotal,
      calendrier: {
        signature: iso(tSig),
        debutRetractation: iso(debutRetractation),
        finRetractation: iso(finRetractation),
        retractationProrogee: retractationProrogee,
        envoiHomologation: iso(envoiHomologation),
        finHomologation: iso(finHomologation),
        homologationProrogee: homologationProrogee,
        dateRupture: iso(dateRupture),
        dureeCalendaires: dureeCalendaires,
        feriesEcartes: feriesEcartes
      }
    };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), h = "";
    if (r.erreur) {
      h = "<p class=\"alerte\" role=\"alert\">" + r.erreur + "</p>";
    } else {
      h += "<p class=\"grand\">" + EA.euros(r.coutTotal) + "</p>";
      h += "<p>pour l’indemnité et la contribution seules pour une ancienneté de " + dureeTexte(p.annees, p.mois) + ", avec une date de rupture au plus tôt le <strong>" + EA.dateTexte(r.calendrier.dateRupture) + "</strong> (" + r.calendrier.dureeCalendaires + " jours calendaires après signature).</p>";
      if (r.sousPlancher) {
        h += "<p class=\"alerte\" role=\"alert\">Montant inférieur au plancher légal" + NNBSP + ": la DREETS refuse l’homologation si l’indemnité est inférieure à " + EA.euros(r.indemniteMin) + " (écart de " + EA.euros(centimes(r.indemniteMin - r.montantRetenu)) + ").</p>";
      }

      h += "<table><caption>Chiffrage indemnité et coût employeur</caption><tbody>";
      h += "<tr><th scope=\"row\">Indemnité minimale légale (" + EA.nombre(r.anneesAvant, 2) + " an(s) × 1/4" + (r.anneesApres > 0 ? " + " + EA.nombre(r.anneesApres, 2) + " an(s) × 1/3" : "") + ")</th><td class=\"nombre\">" + EA.euros(r.indemniteMin) + "</td></tr>";
      h += "<tr><th scope=\"row\">Indemnité spécifique retenue</th><td class=\"nombre\"><strong>" + EA.euros(r.montantRetenu) + "</strong></td></tr>";
      if (r.supraLegale > 0) {
        h += "<tr><th scope=\"row\">Dont part supra-légale négociée</th><td class=\"nombre\">" + EA.euros(r.supraLegale) + "</td></tr>";
      }
      h += "<tr><th scope=\"row\">Contribution patronale unique (" + EA.pct(r.tauxContribution) + ", art. L137-12 CSS)</th><td class=\"nombre\">" + EA.euros(r.contributionPatronale) + "</td></tr>";
      h += "<tr><th scope=\"row\"><strong>Indemnité et contribution seules</strong></th><td class=\"nombre\"><strong>" + EA.euros(r.coutTotal) + "</strong></td></tr>";
      h += "</tbody></table>";

      var cal = r.calendrier;
      h += "<table><caption>Calendrier indicatif si réception le jour du dépôt</caption><tbody>";
      h += "<tr><th scope=\"row\">Signature de la convention</th><td>" + EA.dateTexte(cal.signature) + "</td></tr>";
      h += "<tr><th scope=\"row\">Fin du délai de rétractation (15 jours calendaires" + (cal.retractationProrogee ? ", prorogé art. R1231-1" : "") + ")</th><td>" + EA.dateTexte(cal.finRetractation) + "</td></tr>";
      h += "<tr><th scope=\"row\">Dépôt TéléRC / envoi DREETS au plus tôt</th><td>" + EA.dateTexte(cal.envoiHomologation) + "</td></tr>";
      h += "<tr><th scope=\"row\">Fin du délai d’homologation DREETS (15 jours ouvrables" + (cal.homologationProrogee ? ", prorogé art. R1231-1" : "") + ")</th><td>" + EA.dateTexte(cal.finHomologation) + "</td></tr>";
      h += "<tr><th scope=\"row\"><strong>Date de rupture du contrat au plus tôt</strong></th><td><strong>" + EA.dateTexte(cal.dateRupture) + "</strong></td></tr>";
      h += "</tbody></table>";

      if (cal.feriesEcartes.length) {
        h += "<p>Jours fériés écartés pendant l’instruction DREETS" + NNBSP + ":</p><ul>" + cal.feriesEcartes.map(function (f) { return "<li>" + EA.dateTexte(f[0]) + ", " + f[1] + "</li>"; }).join("") + "</ul>";
      }
      h += "<p class=\"aide\">Vérifiez votre convention collective" + NNBSP + ": si son indemnité de licenciement dépasse " + EA.euros(r.indemniteMin) + ", ce montant conventionnel devient le plancher obligatoire.</p>";
    }
    zone.innerHTML = h;
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var negStr = f.negocie.value.replace(",", ".").trim();
      var p = {
        exoneree: f.exoneree.valueAsNumber,
        salaire: parseFloat(f.salaire.value),
        annees: f.annees.valueAsNumber,
        mois: f.mois.valueAsNumber,
        dateSignature: f.dateSignature.value,
        negocie: negStr === "" ? null : parseFloat(negStr),
        alsace: f.alsace.checked
      };
      rendre(calculer(p), p);
    });
  });

  window.EA_RUPTURE = { calculer: calculer };
})();
