(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";

  function seuils() {
    return {
      ventes: { cle: "tva_seuil_ventes", cleMajore: "tva_seuil_majore_ventes", base: EA.c("tva_seuil_ventes").valeur, majore: EA.c("tva_seuil_majore_ventes").valeur, nom: "ventes" },
      services: { cle: "tva_seuil_services", cleMajore: "tva_seuil_majore_services", base: EA.c("tva_seuil_services").valeur, majore: EA.c("tva_seuil_majore_services").valeur, nom: "services" }
    };
  }

  /* Calcul pur. p = { annee, activite, caPrec, caPrecServices, caCours, caCoursServices } */
  function simuler(p) {
    var S = seuils(), tests = [];
    if (p.activite === "ventes") { tests.push({ s: S.ventes, prec: p.caPrec, cours: p.caCours, quoi: "le chiffre d’affaires total" }); }
    else if (p.activite === "services") { tests.push({ s: S.services, prec: p.caPrec, cours: p.caCours, quoi: "le chiffre d’affaires total" }); }
    else {
      tests.push({ s: S.ventes, prec: p.caPrec, cours: p.caCours, quoi: "le chiffre d’affaires total" });
      tests.push({ s: S.services, prec: p.caPrecServices, cours: p.caCoursServices, quoi: "la part des prestations de services" });
    }
    for (var i = 0; i < tests.length; i++) {
      var t = tests[i];
      if (!(t.prec >= 0) || !(t.cours >= 0)) { return { erreur: "Indiquez des montants positifs ou nuls." }; }
    }
    if (p.activite === "mixte" && (p.caPrecServices > p.caPrec || p.caCoursServices > p.caCours)) {
      return { erreur: "La part des services ne peut pas dépasser le chiffre d’affaires total." };
    }
    var N = p.annee, verdict, code;
    var depassePrec = tests.filter(function (t) { return t.prec > t.s.base; });
    var depasseMajore = tests.filter(function (t) { return t.cours > t.s.majore; });
    var depasseBase = tests.filter(function (t) { return t.cours > t.s.base; });
    if (depassePrec.length) {
      code = "pas-de-franchise";
      verdict = "Pas de franchise en " + N + NNBSP + ": " + depassePrec[0].quoi + " de " + (N - 1) + " dépasse le seuil de " + EA.eurosEntiers(depassePrec[0].s.base) + ". La TVA est due depuis le 1er" + NBSP + "janvier " + N + ".";
    } else if (depasseMajore.length) {
      code = "perte-en-cours";
      verdict = "Franchise perdue en cours d’année" + NNBSP + ": " + depasseMajore[0].quoi + " de " + N + " dépasse le seuil majoré de " + EA.eurosEntiers(depasseMajore[0].s.majore) + ". La TVA est due à compter de la date du dépassement.";
    } else if (depasseBase.length) {
      code = "perte-annee-suivante";
      verdict = "Franchise conservée pour " + N + ", perdue au 1er" + NBSP + "janvier " + (N + 1) + NNBSP + ": " + depasseBase[0].quoi + " de " + N + " dépasse le seuil de " + EA.eurosEntiers(depasseBase[0].s.base) + " sans dépasser le seuil majoré.";
    } else {
      code = "franchise";
      verdict = "Franchise maintenue en " + N + ". Elle le restera en " + (N + 1) + " si le chiffre d’affaires de " + N + " ne dépasse pas le seuil en fin d’année.";
    }
    var marges = tests.map(function (t) {
      return { quoi: t.quoi, avantSeuil: t.s.base - t.cours, avantMajore: t.s.majore - t.cours, s: t.s };
    });
    /* Deux seuils majorés dépassés : la première des deux dates compte. */
    var estimations = code === "perte-en-cours" ? depasseMajore.map(function (t) { return { jour: jourEstime(N, t.cours, t.s.majore), t: t }; })
      .sort(function (a, b) { return a.jour < b.jour ? -1 : 1; }) : [];
    var t0 = depassePrec[0] || depasseMajore[0] || depasseBase[0] || null;
    return {
      code: code, verdict: verdict, marges: marges, alerte2027: N >= 2027, annee: N, saisie: p,
      tests: tests.map(function (t) { return { quoi: t.quoi, prec: t.prec, cours: t.cours, base: t.s.base, majore: t.s.majore, cle: t.s.cle, cleMajore: t.s.cleMajore }; }),
      majoresDepasses: depasseMajore.length,
      estimation: estimations.length ? { jour: estimations[0].jour, montant: estimations[0].t.cours, majore: estimations[0].t.s.majore } : null,
      cause: t0 ? { quoi: t0.quoi, prec: t0.prec, cours: t0.cours, base: t0.s.base, majore: t0.s.majore } : null
    };
  }

  /* Jour où un seuil est franchi si les ventes sont égales tous les jours de l’année. Une estimation, pas une date de droit. */
  function jourEstime(annee, total, seuil) {
    if (!(total > seuil)) { return null; }
    var jours = (Date.UTC(annee + 1, 0, 1) - Date.UTC(annee, 0, 1)) / 86400000;
    return new Date(Date.UTC(annee, 0, 1 + Math.floor(seuil * jours / total))).toISOString().slice(0, 10);
  }

  function premierJanvier(annee) { return "1er\u00a0janvier " + annee; }

  /* La réponse dit d’abord à partir de quand la TVA est due. */
  function reponse(r) {
    var N = r.annee;
    if (r.code === "pas-de-franchise") { return "Pas de franchise\u202f: TVA due dès le " + premierJanvier(N); }
    if (r.code === "perte-en-cours" && r.majoresDepasses > 1) { return "TVA due en " + N + ", dès le premier seuil majoré dépassé"; }
    if (r.code === "perte-en-cours") { return "TVA due en " + N + ", dès le jour où " + EA.eurosEntiers(r.cause.majore) + " sont dépassés"; }
    if (r.code === "perte-annee-suivante") { return "Franchise conservée en " + N + ", TVA due dès le " + premierJanvier(N + 1); }
    return "Franchise maintenue en " + N + "\u202f: pas de TVA à facturer";
  }

  function origines(r) {
    var N = r.annee, lignes = [];
    function compare(montant, seuil, nom) {
      return EA.eurosEntiers(montant) + (montant > seuil ? "\u202f: au-dessus du " : "\u202f: ne dépasse pas le ") + nom + " de " + EA.eurosEntiers(seuil);
    }
    r.tests.forEach(function (t) {
      var quoi = t.quoi.replace(/^(le|la) /, "").replace(/^./, function (x) { return x.toUpperCase(); });
      lignes.push({ libelle: quoi + ", année " + (N - 1), calcul: compare(t.prec, t.base, "seuil"), cle: t.cle });
      lignes.push({ libelle: quoi + ", année " + N + ", premier seuil", calcul: compare(t.cours, t.base, "seuil"), cle: t.cle });
      lignes.push({ libelle: quoi + ", année " + N + ", seuil majoré", calcul: compare(t.cours, t.majore, "seuil majoré"), cle: t.cleMajore });
    });
    if (r.estimation) {
      lignes.push({ libelle: "Date probable du dépassement", calcul: EA.eurosEntiers(r.estimation.majore) + " atteints vers le " + EA.dateTexte(r.estimation.jour) + ", pour " + EA.eurosEntiers(r.estimation.montant) + " sur l’année",
        hypothese: "Hypothèse\u202f: les mêmes ventes chaque jour, du 1er janvier au 31 décembre" });
    }
    return lignes;
  }

  function phraseEstimation(r) {
    return "Avec des ventes régulières toute l’année, ce serait vers le " + EA.dateTexte(r.estimation.jour) + ". C’est une estimation\u202f: suivez votre total réel.";
  }

  /* Explication à remettre au client : la date d’abord, puis ce qui la ferait changer. */
  function lectureClient(r) {
    var N = r.annee, S = r.saisie, k = r.cause, phrases, titre;
    var situation = "Votre chiffre d’affaires hors taxes est de " + EA.eurosEntiers(S.caPrec) + " en " + (N - 1) + " et de " + EA.eurosEntiers(S.caCours) + " en " + N +
      (S.activite === "mixte" ? ", dont " + EA.eurosEntiers(S.caPrecServices) + " puis " + EA.eurosEntiers(S.caCoursServices) + " de prestations de services" : "") + ".";
    var verifier = [];
    if (r.code === "pas-de-franchise") {
      titre = "Vous facturez la TVA dès le " + premierJanvier(N) + ".";
      phrases = [situation, "En " + (N - 1) + ", " + k.quoi + " dépasse " + EA.eurosEntiers(k.base) + ". La dispense de TVA ne s’applique donc pas en " + N + ".",
        "C’est l’année précédente qui compte. Pour " + (N + 1) + ", la réponse dépendra du chiffre d’affaires de " + N + "."];
    } else if (r.code === "perte-en-cours") {
      titre = "Vous facturez la TVA à partir du jour où vous dépassez " + EA.eurosEntiers(k.majore) + ".";
      phrases = [situation, "En " + N + ", " + k.quoi + " dépasse " + EA.eurosEntiers(k.majore) + ". La dispense de TVA s’arrête ce jour-là, sans attendre la fin de l’année.",
        "Entre " + EA.eurosEntiers(k.base) + " et " + EA.eurosEntiers(k.majore) + ", la TVA n’aurait été due qu’à partir du " + premierJanvier(N + 1) + "."];
      if (r.majoresDepasses > 1) {
        titre = "Vous facturez la TVA à partir du jour où un premier seuil est dépassé.";
        phrases[1] = "En " + N + ", " + r.tests.map(function (t) { return t.quoi + " dépasse " + EA.eurosEntiers(t.majore); }).join(" et ") + ". La dispense de TVA s’arrête à la première de ces deux dates.";
        phrases.pop();
      }
      phrases.splice(2, 0, phraseEstimation(r));   // juste après « la dispense s’arrête ce jour-là »
      verifier.push("La date exacte du dépassement\u202f: c’est elle qui fixe le début de la TVA.");
    } else if (r.code === "perte-annee-suivante") {
      var proche = r.tests.reduce(function (a, b) { return b.majore - b.cours < a.majore - a.cours ? b : a; });
      titre = "Pas de TVA à facturer en " + N + ", mais vous la facturez dès le " + premierJanvier(N + 1) + ".";
      phrases = [situation, "En " + N + ", " + k.quoi + " dépasse " + EA.eurosEntiers(k.base) + ", mais pas " + EA.eurosEntiers(k.majore) + ". Vous gardez la dispense jusqu’à la fin de l’année.",
        "Il reste " + EA.eurosEntiers(proche.majore - proche.cours) + " avant " + EA.eurosEntiers(proche.majore) + (r.tests.length > 1 ? ", pour " + proche.quoi : "") + ". Si ce montant est dépassé en " + N + ", la TVA est due tout de suite, dès ce jour."];
    } else {
      var m = r.marges.reduce(function (a, b) { return b.avantSeuil < a.avantSeuil ? b : a; });
      titre = "Vous n’avez pas de TVA à facturer en " + N + ".";
      phrases = [situation, "Vous restez sous les seuils. Il reste " + EA.eurosEntiers(m.avantSeuil) + " avant le premier seuil, " + EA.eurosEntiers(m.s.base) + ", pour " + m.quoi + ".",
        "Si ce seuil est dépassé en " + N + ", la TVA sera due à partir du " + premierJanvier(N + 1) + ". Au-delà de " + EA.eurosEntiers(m.s.majore) + ", elle est due dès le jour du dépassement."];
    }
    verifier.push("Le chiffre d’affaires définitif de chaque année, hors taxes.");
    verifier.push("Les cas particuliers\u202f: activité créée en cours d’année, avocats, auteurs et artistes-interprètes suivent d’autres règles.");
    if (r.alerte2027) { verifier.push("Les seuils de 2027, après la publication de la loi de finances pour 2027."); }
    return { titre: titre, paragraphes: phrases, verifier: verifier, reserve: "Réponse indicative d’après les seuils vérifiés le " + EA.dateTexte(EA.c("tva_seuil_ventes").verifie_le) + ". Elle ne remplace pas l’étude de votre dossier." };
  }

  /* Le montant qui décide, face à ses seuils : l’année précédente si elle suffit à fermer la franchise, sinon l’année en cours. */
  function figures(r) {
    if (r.erreur) { return null; }
    var N = r.annee, fermee = r.code === "pas-de-franchise", mixte = r.saisie.activite === "mixte";
    return r.tests.filter(function (t) { return !fermee || t.prec > t.base; }).map(function (t) {
      var services = mixte && t.cle === "tva_seuil_services";
      return {
        type: "jauge",
        titre: (services ? "Vos services" : "Votre chiffre d’affaires") + " de " + (fermee ? N - 1 : N) + (fermee ? " face au seuil" : " face aux seuils"),
        nom: services ? "Services HT" : "Total HT",
        valeur: fermee ? t.prec : t.cours,
        seuils: fermee ? [{ x: t.base, nom: "Au-delà, TVA due dès le " + premierJanvier(N) }]
          : [{ x: t.base, nom: "Au-delà, TVA due dès le " + premierJanvier(N + 1) }, { x: t.majore, nom: "Au-delà, TVA due le jour du dépassement" }]
      };
    });
  }

  function lire(id) { var v = document.getElementById(id).value.replace(",", "."); return v === "" ? NaN : Number(v); }

  function rendre(r) {
    var noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, reponse(r)));
      noeuds.push(EA.el("p", null, r.verdict + (r.estimation ? " " + phraseEstimation(r) : "")));
      if (r.code !== "pas-de-franchise") {
        /* La jauge montre déjà ces marges : le tableau reste replié, pour l’export et la fiche imprimée. */
        noeuds.push(EA.el("details", { "class": "origines" }, EA.el("summary", null, "Les marges en tableau"), EA.el("table", null,
          EA.el("caption", null, "Marge restante en " + r.annee),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Montant comparé"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Reste avant le seuil"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Reste avant le seuil majoré")
          )),
          EA.el("tbody", null, r.marges.map(function (m) {
            return EA.el("tr", null,
              EA.el("th", { scope: "row" }, m.quoi.replace(/^(le|la) /, "").replace(/^./, function (x) { return x.toUpperCase(); })),
              EA.el("td", { "class": "nombre" }, m.avantSeuil < 0 ? "dépassé" : EA.eurosEntiers(m.avantSeuil)),
              EA.el("td", { "class": "nombre" }, m.avantMajore < 0 ? "dépassé" : EA.eurosEntiers(m.avantMajore))
            );
          }))
        )));
      }
      if (r.alerte2027) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Pour 2027, le simulateur applique les seuils vérifiés le 6" + NBSP + "décembre 2026. Aucune source officielle consultée ne fixe d’autres montants pour 2027" + NNBSP + "; vérifiez-les après la loi de finances pour 2027."));
      }
    }
    var zone = document.getElementById("resultat-contenu");
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  function basculer() {
    var mixte = document.getElementById("activite").value === "mixte";
    Array.prototype.forEach.call(document.querySelectorAll(".bloc-mixte"), function (el) { el.hidden = !mixte; });
  }

  /* Les libellés portent l’année choisie : personne n’a à traduire « année précédente ». */
  function nommerAnnees() {
    var N = Number(document.getElementById("annee").value);
    if (!N) { return; }
    [["ca-prec", "Chiffre d’affaires de " + (N - 1) + ", hors taxes (€)"], ["ca-prec-services", "dont prestations de services en " + (N - 1) + " (€)"],
      ["ca-cours", "Chiffre d’affaires de " + N + ", réalisé ou prévu, hors taxes (€)"], ["ca-cours-services", "dont prestations de services en " + N + " (€)"]].forEach(function (x) {
      var champ = document.getElementById(x[0]), libelle = champ && champ.labels && champ.labels[0];
      if (libelle) { libelle.textContent = x[1]; }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("annee").addEventListener("change", nommerAnnees);
    nommerAnnees();
    document.getElementById("activite").addEventListener("change", basculer);
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var activite = document.getElementById("activite").value;
      rendre(simuler({
        annee: Number(document.getElementById("annee").value),
        activite: activite,
        caPrec: lire("ca-prec"),
        caCours: lire("ca-cours"),
        caPrecServices: activite === "mixte" ? lire("ca-prec-services") : 0,
        caCoursServices: activite === "mixte" ? lire("ca-cours-services") : 0
      }));
    });
  });
  window.EA_EXEMPLES = [
    { label: "Services · 35 k€", valeurs: { activite: "services", "ca-prec": "30000", "ca-cours": "35000" } },
    { label: "Services · 40 k€", valeurs: { activite: "services", "ca-prec": "35000", "ca-cours": "40000" } },
    { label: "Ventes · 100 k€", valeurs: { activite: "ventes", "ca-prec": "80000", "ca-cours": "100000" } }
  ];
  window.EA_FRANCHISE = { simuler: simuler, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  function bornes(id) {
    return function (lire) { var x = Number(lire(id)); return [0, [120000, 300000, 1000000].filter(function (m) { return x <= m; })[0] || Math.ceil(x), 250]; };
  }
  window.EA_CURSEURS = { "ca-prec": bornes("ca-prec"), "ca-cours": bornes("ca-cours") };
})();
