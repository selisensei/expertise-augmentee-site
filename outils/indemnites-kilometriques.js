(function () {
  "use strict";
  if (!window.EA || !window.EA_DONNEES) { return; }
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  /* Type de véhicule : clé du barème dans donnees.json et libellé. */
  var BAREMES = {
    voiture: { cle: "ik_bareme_voitures", titre: "Voitures" },
    moto: { cle: "ik_bareme_motos", titre: "Motos et scooters de plus de 50 cm³" },
    cyclo: { cle: "ik_bareme_cyclomoteurs", titre: "Cyclomoteurs (50 cm³ ou moins)" }
  };

  function bareme(type) { return EA.c(BAREMES[type].cle).valeur; }
  function km(x) { return EA.nombre(x, 0) + NBSP + "km"; }
  function coef(x) { return EA.nombre(x, 3); }
  function libelleTranche(seuils, i) {
    if (i === 0) { return "Jusqu’à " + km(seuils[0]); }
    if (i === 1) { return "De " + km(seuils[0] + 1) + " à " + km(seuils[1]); }
    return "Au-delà de " + km(seuils[1]);
  }
  function formule(t) {
    return "d × " + coef(t[0]) + (t[1] ? " + " + EA.nombre(t[1], 0) + NBSP + "€" : "");
  }
  /* Tranche de distance : 0 jusqu’au premier seuil inclus, 1 jusqu’au second inclus, 2 au-delà. */
  function tranche(seuils, d) { return d <= seuils[0] ? 0 : (d <= seuils[1] ? 1 : 2); }

  /* Calcul pur, exposé pour les tests : p = { type, ligne (index), distance, electrique, frais, rembourse }.
     Les frais sur justificatifs s’ajoutent au barème ; ce que l’employeur a déjà remboursé se retire à la fin. */
  function calculer(p) {
    if (!BAREMES[p.type]) { return { erreur: "Choisissez un type de véhicule." }; }
    var b = bareme(p.type), ligne = b.lignes[p.ligne];
    if (!ligne) { return { erreur: "Choisissez la puissance du véhicule." }; }
    if (!(p.distance > 0)) { return { erreur: "Indiquez une distance positive." }; }
    var frais = p.frais || 0, rembourse = p.rembourse || 0;
    if (!(frais >= 0) || !(rembourse >= 0)) { return { erreur: "Indiquez des frais et un remboursement positifs ou nuls." }; }
    var i = tranche(b.seuils, p.distance), t = ligne.tranches[i];
    var base = p.distance * t[0] + t[1];
    var majoration = p.electrique ? base * EA.c("ik_majoration_electrique").valeur / 100 : 0;
    return { tranche: i, coefficient: t[0], fixe: t[1], libelle: ligne.libelle, seuils: b.seuils, base: base, majoration: majoration, total: base + majoration, frais: frais, rembourse: rembourse, avecFrais: base + majoration + frais, reste: base + majoration + frais - rembourse, saisie: p, cle: BAREMES[p.type].cle };
  }

  function majorationTexte() { return EA.nombre(EA.c("ik_majoration_electrique").valeur, 0) + NBSP + "%"; }
  function vehicule(r) {
    var nom = { voiture: "voiture", moto: "moto", cyclo: "cyclomoteur" }[r.saisie.type];
    return nom + (r.saisie.electrique ? " électrique" : "") + (r.saisie.type === "cyclo" ? "" : " de " + r.libelle.replace(/^P/, "p").replace(/ (CV)/, "\u00a0$1"));
  }

  function reponse(r) { return EA.euros(r.avecFrais) + " pour " + km(r.saisie.distance) + ", " + vehicule(r) + (r.frais > 0 ? ", frais compris" : ""); }

  function phraseReste(r) {
    return "Après " + EA.euros(r.rembourse) + " déjà remboursés, " + (r.reste > 0 ? "il reste " + EA.euros(r.reste) + " à rembourser" : r.reste < 0 ? "le remboursement dépasse ce montant de " + EA.euros(-r.reste) : "il ne reste rien à rembourser") + ".";
  }

  function origines(r) {
    var lignes = [{ libelle: "Montant du barème", calcul: EA.nombre(r.saisie.distance, 0) + " × " + coef(r.coefficient) + (r.fixe ? " + " + EA.euros(r.fixe) : "") + " = " + EA.euros(r.base), cle: r.cle }];
    if (r.saisie.electrique) {
      lignes.push({ libelle: "Majoration véhicule électrique", calcul: EA.euros(r.base) + " × " + majorationTexte() + " = " + EA.euros(r.majoration), cle: "ik_majoration_electrique" });
      lignes.push({ libelle: "Indemnité", calcul: EA.euros(r.base) + " + " + EA.euros(r.majoration) + " = " + EA.euros(r.total) });
    }
    lignes.push({ libelle: "Moyenne par kilomètre", calcul: EA.euros(r.total) + " ÷ " + EA.nombre(r.saisie.distance, 0) + " = " + EA.euros(r.total / r.saisie.distance) });
    if (r.frais > 0) { lignes.push({ libelle: "Total avec les autres frais", calcul: EA.euros(r.total) + " + " + EA.euros(r.frais) + " = " + EA.euros(r.avecFrais), hypothese: "Frais saisis par vous, à justifier" }); }
    if (r.rembourse > 0) { lignes.push({ libelle: "Après remboursement", calcul: EA.euros(r.avecFrais) + " − " + EA.euros(r.rembourse) + " = " + EA.euros(r.reste), hypothese: "Remboursement saisi par vous" }); }
    return lignes;
  }

  /* Explication à remettre au client : montants exacts du barème. */
  function lectureClient(r) {
    var p = r.saisie;
    var plus = calculer({ type: p.type, ligne: p.ligne, distance: p.distance + 1000, electrique: p.electrique });
    var phrases = [(p.type === "cyclo" ? "Pour un " : "Pour une ") + vehicule(r) + ", cela fait en moyenne " + EA.euros(r.total / p.distance) + " par kilomètre."];
    phrases.push("Ce montant couvre notamment l’usure du véhicule, l’entretien, les réparations, le carburant et l’assurance." + (r.frais > 0 ? " Avec " + EA.euros(r.frais) + " d’autres frais, le total est de " + EA.euros(r.avecFrais) + "." : "") + (r.rembourse > 0 ? " " + phraseReste(r) : ""));
    phrases.push("Avec " + km(1000) + " de plus dans l’année, l’indemnité serait de " + EA.euros(plus.total) + ", soit " + EA.euros(plus.total - r.total) + " de plus.");
    if (p.electrique) { phrases.push("Le véhicule est électrique\u202f: le montant comprend une majoration de " + majorationTexte() + ", soit " + EA.euros(r.majoration) + "."); }
    var verifier = ["Le nombre de kilomètres\u202f: seuls les trajets professionnels de l’année comptent."];
    if (p.type !== "cyclo") { verifier.push("La puissance du véhicule, inscrite à la case P.6 de la carte grise."); }
    verifier.push("Les péages, le stationnement et les intérêts d’emprunt\u202f: " + (r.frais > 0 ? "gardez les justificatifs des " + EA.euros(r.frais) + " ajoutés." : "ils peuvent s’ajouter, avec des justificatifs."));
    verifier.push("L’année concernée\u202f: ce barème est celui des revenus de 2025. Les règles sociales de l’Urssaf, pour un salarié remboursé, ne sont pas calculées ici.");
    return { titre: "Pour " + km(p.distance) + ", l’indemnité est de " + EA.euros(r.total) + ".", paragraphes: phrases, verifier: verifier,
      reserve: "Calcul d’après le barème vérifié le " + EA.dateTexte(EA.c(r.cle).verifie_le) + ". Il ne remplace pas l’étude de votre dossier." };
  }

  /* Votre montant à côté des autres puissances, puis la tranche de distance qui fixe la formule. */
  function figures(r) {
    if (r.erreur) { return null; }
    var p = r.saisie, lignes = bareme(p.type).lignes, liste = [];
    if (lignes.length > 1) {
      liste.push({ type: "barres", titre: "Pour " + km(p.distance) + ", selon la puissance", format: EA.euros, lignes: lignes.map(function (l, i) {
        return { nom: l.libelle + (i === p.ligne ? " (votre véhicule)" : ""), valeur: calculer({ type: p.type, ligne: i, distance: p.distance, electrique: p.electrique }).total, cle: i === p.ligne };
      }) });
    }
    liste.push({ type: "jauge", titre: "Votre tranche du barème", nom: "Distance de l’année", valeur: p.distance, format: km,
      seuils: [{ x: r.seuils[0], nom: "1re tranche, jusqu’à" }, { x: r.seuils[1], nom: "2e tranche, jusqu’à" }] });
    return liste;
  }

  function afficherBaremes() {
    var noeuds = Object.keys(BAREMES).map(function (type) {
      var b = bareme(type);
      return EA.el("div", { "class": "table-defilante", role: "region", tabindex: "0", "aria-label": "Barème " + BAREMES[type].titre },
        EA.el("table", null,
          EA.el("caption", null, BAREMES[type].titre + " (d" + NBSP + "= distance annuelle en km)"),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Puissance"),
            [0, 1, 2].map(function (i) { return EA.el("th", { scope: "col", "class": "nombre" }, libelleTranche(b.seuils, i)); })
          )),
          EA.el("tbody", null, b.lignes.map(function (l) {
            return EA.el("tr", null,
              EA.el("th", { scope: "row" }, l.libelle),
              l.tranches.map(function (t) { return EA.el("td", { "class": "nombre" }, formule(t)); })
            );
          }))
        )
      );
    });
    EA.remplacer(document.getElementById("tables-baremes"), noeuds);
  }

  function remplirPuissances() {
    var type = document.getElementById("type").value, sel = document.getElementById("puissance");
    if (!BAREMES[type]) { return; }   /* choix illisible : le calcul le dit au lecteur */
    var b = bareme(type);
    EA.remplacer(sel, b.lignes.map(function (l, i) { return EA.el("option", { value: String(i), selected: type === "voiture" && i === 2 }, l.libelle); }));
    /* `selected` dans la page : « revenir à l’exemple » retrouve 5 CV, et non la première ligne. */
    if (type === "voiture") { sel.value = "2"; }
    document.getElementById("bloc-puissance").hidden = b.lignes.length < 2;
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, reponse(r)));
      /* L’année du barème se lit avec la réponse. */
      noeuds.push(EA.el("p", { "class": "aide" }, "Barème des revenus de 2025 (déclaration de 2026). Vérifiez le barème de l’année concernée avant de déclarer."));
      noeuds.push(EA.el("p", null, "Tranche «" + NNBSP + libelleTranche(r.seuils, r.tranche).toLowerCase() + NNBSP + "»" + NNBSP + ": " + km(p.distance) + " × " + coef(r.coefficient) + NBSP + "€" + (r.fixe ? " + " + EA.nombre(r.fixe, 0) + NBSP + "€" : "") + " = " + EA.euros(r.base) + "."));
      if (p.electrique) {
        noeuds.push(EA.el("p", null, "Majoration véhicule électrique de " + EA.valeurTexte("ik_majoration_electrique") + NNBSP + ": + " + EA.euros(r.majoration) + "."));
      }
      if (r.frais > 0) { noeuds.push(EA.el("p", null, "Autres frais ajoutés" + NNBSP + ": " + EA.euros(r.frais) + ". Total" + NNBSP + ": " + EA.euros(r.avecFrais) + ".")); }
      if (r.rembourse > 0) { noeuds.push(EA.el("p", null, phraseReste(r))); }
    }
    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter && !r.erreur) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), montant: { nom: "Total de l’année", valeur: r.avecFrais, format: EA.euros }, origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  function lireParametres() {
    var v = document.getElementById("distance").value.replace(",", ".");
    function facultatif(id) { var champ = document.getElementById(id); return champ ? Number(String(champ.value).replace(",", ".")) || 0 : 0; }
    return {
      type: document.getElementById("type").value,
      ligne: Number(document.getElementById("puissance").value || 0),
      distance: v === "" ? NaN : Number(v),
      electrique: document.getElementById("electrique").checked,
      frais: facultatif("autres_frais"),
      rembourse: facultatif("rembourse")
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    afficherBaremes();
    remplirPuissances();
    document.getElementById("type").addEventListener("change", remplirPuissances);
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      rendre(calculer(p), p);
    });
  });
  window.EA_EXEMPLES = [
    { label: "Voiture 4 CV · 8 000 km", valeurs: { type: "voiture", puissance: "1", distance: "8000" } },
    { label: "Électrique 7 CV · 12 000 km", valeurs: { type: "voiture", puissance: "4", distance: "12000", electrique: "1" } },
    { label: "Moto · 3 500 km", valeurs: { type: "moto", puissance: "1", distance: "3500" } }
  ];
  window.EA_IK = { calculer: calculer, tranche: tranche, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  window.EA_CURSEURS = {
    distance: function (lire) {
      var x = Number(lire("distance"));
      return [100, (lire("type") === "voiture" ? [30000, 60000, 150000] : [10000, 30000, 150000]).filter(function (m) { return x <= m; })[0] || Math.ceil(x), 100];
    }
  };
})();
