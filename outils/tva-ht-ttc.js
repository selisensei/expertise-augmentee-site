(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";
  var TAUX = { normal: "tva_taux_normal", intermediaire: "tva_taux_intermediaire", reduit: "tva_taux_reduit", particulier: "tva_taux_particulier" };

  /* Les montants restent en centimes entiers. Scinder le produit en quotient et
     reste évite de dépasser les entiers exacts et de perdre un demi-centime. */
  function proportion(cents, num, den) {
    return Math.floor(cents / den) * num + Math.round((cents % den) * num / den);
  }

  function calculer(p) {
    if (!Number.isFinite(p.montant) || p.montant <= 0) { return { erreur: "Indiquez un montant positif." }; }
    var limite = EA.limiteSaisie(p.montant);
    if (limite) { return { erreur: limite }; }
    var brut = Math.round(p.montant * 100);
    if (brut / 100 !== p.montant) { return { erreur: "Deux chiffres après la virgule au maximum." }; }
    if (!Object.prototype.hasOwnProperty.call(TAUX, p.taux)) { return { erreur: "Choisissez un taux." }; }
    if (p.sens !== "ht" && p.sens !== "ttc") { return { erreur: "Précisez si le prix est HT ou TTC." }; }
    var remise = p.remise == null ? 0 : p.remise, reduction = Math.round(remise * 100);
    if (!Number.isFinite(remise) || remise < 0 || remise >= 100 || reduction / 100 !== remise) {
      return { erreur: "Indiquez une remise entre 0 et 99,99 %, avec deux décimales au maximum." };
    }
    var cle = TAUX[p.taux], t = EA.c(cle).valeur, tauxPoints = Math.round(t * 100);
    if (!Number.isFinite(t) || t < 0 || tauxPoints / 100 !== t) { return { erreur: "Taux de TVA à vérifier." }; }
    var net = proportion(brut, 10000 - reduction, 10000);
    var ht = p.sens === "ttc" ? proportion(net, 10000, 10000 + tauxPoints) : net;
    var tva = p.sens === "ttc" ? net - ht : proportion(ht, tauxPoints, 10000);
    return { taux: t, ht: ht / 100, tva: tva / 100, ttc: (ht + tva) / 100, remise: remise, saisie: p, cle: cle };
  }

  function taux(t) { return EA.nombre(t, t % 1 ? 1 : 0) + "\u00a0%"; }
  function diviseur(t) { return EA.nombre(1 + t / 100, 3).replace(/0+$/, ""); }

  function pourcent(x) { return EA.nombre(x, 2).replace(/,?0+$/, "") + "\u00a0%"; }

  /* La question porte sur la TVA : elle ouvre la réponse. */
  function reponse(r) {
    return EA.euros(r.tva) + (r.saisie.sens === "ttc" ? " de TVA dans " + EA.euros(r.ttc) + " TTC, soit " + EA.euros(r.ht) + " HT"
      : " de TVA, soit " + EA.euros(r.ttc) + " TTC pour " + EA.euros(r.ht) + " HT");
  }

  /* Ce que contient le prix payé. La TVA y pèse moins que son taux : on le dit. */
  function figure(r) {
    if (!(r.tva > 0)) { return null; }
    return {
      type: "repartition",
      titre: "Ce que contient le prix TTC",
      parts: [{ nom: "Hors taxes", valeur: r.ht }, { nom: "TVA à " + taux(r.taux), valeur: r.tva }],
      format: EA.euros,
      note: "Le taux de " + taux(r.taux) + " se calcule sur le prix hors taxes, pas sur le total de " + EA.euros(r.ttc) + "."
    };
  }

  function origines(r) {
    var avant = r.remise ? [{ libelle: "Prix après remise", calcul: EA.euros(r.saisie.montant) + " moins " + pourcent(r.remise) + " = " + EA.euros(r.saisie.sens === "ttc" ? r.ttc : r.ht),
      hypothese: "Remise saisie par vous, retirée avant le calcul de la TVA" }] : [];
    if (r.saisie.sens === "ttc") {
      return avant.concat([
        { libelle: "Montant hors taxes", calcul: EA.euros(r.ttc) + " ÷ " + diviseur(r.taux) + " = " + EA.euros(r.ht), cle: r.cle },
        { libelle: "TVA", calcul: EA.euros(r.ttc) + " − " + EA.euros(r.ht) + " = " + EA.euros(r.tva) }
      ]);
    }
    return avant.concat([
      { libelle: "TVA", calcul: EA.euros(r.ht) + " × " + taux(r.taux) + " = " + EA.euros(r.tva), cle: r.cle },
      { libelle: "Montant toutes taxes comprises", calcul: EA.euros(r.ht) + " + " + EA.euros(r.tva) + " = " + EA.euros(r.ttc) }
    ]);
  }

  /* Explication à remettre au client : phrases fixes, montants exacts du calcul. */
  function lectureClient(r) {
    var ttc = r.saisie.sens === "ttc";
    var autre = calculer({ montant: r.saisie.montant, sens: r.saisie.sens, taux: r.saisie.taux === "normal" ? "intermediaire" : "normal", remise: r.remise });
    return {
      titre: ttc ? "Dans " + EA.euros(r.ttc) + " toutes taxes comprises, il y a " + EA.euros(r.tva) + " de TVA."
        : "Sur " + EA.euros(r.ht) + " hors taxes, la TVA est de " + EA.euros(r.tva) + ".",
      paragraphes: [
        ttc ? "Le prix hors taxes est de " + EA.euros(r.ht) + ", au taux de " + taux(r.taux) + "."
          : "Le total à payer est de " + EA.euros(r.ttc) + ", au taux de " + taux(r.taux) + ".",
        ttc ? "La TVA est déjà dans le prix. Pour la retrouver, il faut diviser le total par " + diviseur(r.taux) + ", et non lui retirer " + taux(r.taux) + "."
          : "La TVA se calcule sur le prix hors taxes, puis elle s’ajoute à ce prix.",
        ttc ? "Le taux change le résultat. À " + taux(autre.taux) + ", le même total contiendrait " + EA.euros(autre.tva) + " de TVA."
          : "Le taux change le résultat. À " + taux(autre.taux) + ", le total serait de " + EA.euros(autre.ttc) + "."
      ].concat(r.remise ? ["Une remise de " + pourcent(r.remise) + " a d’abord été retirée du prix de départ, " + EA.euros(r.saisie.montant) + "."] : []),
      verifier: [
        "Le taux\u202f: il dépend de chaque vente ou prestation, pas de l’entreprise.",
        "Le lieu\u202f: les départements d’outre-mer appliquent d’autres taux.",
        "La franchise en base\u202f: une entreprise qui en bénéficie ne facture pas de TVA."
      ],
      reserve: "Calcul arrondi au centime. Sur une facture de plusieurs lignes, l’arrondi peut différer de quelques centimes."
    };
  }

  /* La figure a déjà répondu : le détail se déplie, et le reste au recalcul. La vue client a déjà son volet. */
  var detailOuvert = false;
  function plier(noeuds) {
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return noeuds; }
    var volet = window.EA.el("details", { "class": "origines" }, window.EA.el("summary", null, "Le détail du calcul"), noeuds);
    volet.open = detailOuvert;
    volet.addEventListener("toggle", function () { if (volet.isConnected) { detailOuvert = volet.open; } });
    return volet;
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, reponse(r)));
      if (r.remise) { noeuds.push(EA.el("p", null, "Remise de " + pourcent(r.remise) + " déjà retirée de " + EA.euros(r.saisie.montant) + (r.saisie.sens === "ttc" ? " TTC." : " HT."))); }
      noeuds.push(EA.el("p", { "class": "aide" }, "Arrondi au centime. Sur une facture, la TVA se calcule en principe sur le total hors taxes de chaque taux" + NBSP + ": ligne par ligne, les arrondis peuvent différer de quelques centimes."));
      noeuds.push(plier(EA.el("table", null,
        EA.el("caption", null, "Détail"),
        EA.el("tbody", null,
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Montant hors taxes"), EA.el("td", { "class": "nombre" }, EA.euros(r.ht))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "TVA à " + taux(r.taux)), EA.el("td", { "class": "nombre" }, EA.euros(r.tva))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Montant toutes taxes comprises"), EA.el("td", { "class": "nombre" }, EA.euros(r.ttc)))
        )
      )));
    }
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figure(r), montant: { nom: "TVA", valeur: r.tva, format: EA.euros }, origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { montant: parseFloat(f.montant.value), sens: f.sens.value, taux: f.taux.value, remise: f.remise ? parseFloat(f.remise.value) || 0 : 0 };
      rendre(calculer(p));
    });
  });
  window.EA_EXEMPLES = [
    { label: "12 500 € HT · 20 %", valeurs: { sens: "ht", montant: "12500", taux: "normal" } },
    { label: "1 200 € TTC · 20 %", valeurs: { sens: "ttc", montant: "1200", taux: "normal" } },
    { label: "211 € TTC · 5,5 %", valeurs: { sens: "ttc", montant: "211", taux: "reduit" } }
  ];
  window.EA_TVA = { calculer: calculer, reponse: reponse, figure: figure, origines: origines, lectureClient: lectureClient };
})();
