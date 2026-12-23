(function () {
  "use strict";
  var EA = window.EA;
  var CATEGORIES = [
    ["micro", "micro-entreprise"], ["petite", "petite entreprise"], ["moyenne", "moyenne entreprise"]
  ];

  function v(cle) { return EA.c(cle).valeur; }
  /* Nombre de seuils dépassés parmi les trois. */
  function depasses(p, bilan, ca, salaries) {
    return (p.bilan > bilan ? 1 : 0) + (p.ca > ca ? 1 : 0) + (p.salaries > salaries ? 1 : 0);
  }

  /* Calcul pur, exposé pour les tests : p = { bilan, ca, salaries }.
     Une société relève d’une catégorie si elle ne dépasse pas deux des trois seuils (article D230-1 du Code de commerce). */
  function calculer(p) {
    if (!(p.bilan >= 0) || !(p.ca >= 0) || !(p.salaries >= 0)) { return { erreur: "Indiquez le total du bilan, le chiffre d’affaires et l’effectif (0 ou plus)." }; }
    var categorie = "grande", libelle = "grande entreprise";
    for (var i = 0; i < CATEGORIES.length; i += 1) {
      var k = CATEGORIES[i][0];
      if (depasses(p, v("taille_" + k + "_bilan"), v("taille_" + k + "_ca"), v("taille_" + k + "_salaries")) < 2) {
        categorie = k; libelle = CATEGORIES[i][1]; break;
      }
    }
    var cac = depasses(p, v("cac_seuil_bilan"), v("cac_seuil_ca"), v("cac_seuil_salaries")) >= 2;
    /* Plafonds à comparer : ceux de la catégorie retenue ; pour une grande entreprise, ceux qu’elle dépasse. */
    var ref = categorie === "grande" ? "moyenne" : categorie;
    return {
      categorie: categorie, libelle: libelle, cac: cac, saisie: p, reference: ref,
      plafonds: { bilan: v("taille_" + ref + "_bilan"), ca: v("taille_" + ref + "_ca"), salaries: v("taille_" + ref + "_salaries") },
      seuilsCac: { bilan: v("cac_seuil_bilan"), ca: v("cac_seuil_ca"), salaries: v("cac_seuil_salaries") },
      depassesCac: depasses(p, v("cac_seuil_bilan"), v("cac_seuil_ca"), v("cac_seuil_salaries"))
    };
  }

  var CRITERES = [["bilan", "Total du bilan"], ["ca", "Chiffre d’affaires"], ["salaries", "Salariés"]];
  var PLURIEL = { micro: "micro-entreprises", petite: "petites entreprises", moyenne: "moyennes entreprises" };
  function majuscule(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function valeur(cle, x) { return cle === "salaries" ? EA.nombre(x, x % 1 ? 1 : 0) : EA.eurosEntiers(x); }
  function salaries(x) { return valeur("salaries", x) + (x >= 2 ? " salariés" : " salarié"); }
  function trois(s) { return EA.eurosEntiers(s.bilan) + " de bilan, " + EA.eurosEntiers(s.ca) + " de chiffre d’affaires, " + salaries(s.salaries); }

  function phraseReponse(r) {
    return majuscule(r.libelle) + "\u202f: commissaire aux comptes " + (r.cac ? "obligatoire" : "non obligatoire");
  }

  function tableau(titre, colonne, r, seuils) {
    return EA.el("table", null,
      EA.el("caption", null, titre),
      EA.el("thead", null, EA.el("tr", null,
        EA.el("th", { scope: "col" }, "Critère"),
        EA.el("th", { scope: "col", "class": "nombre" }, "Vous"),
        EA.el("th", { scope: "col", "class": "nombre" }, colonne),
        EA.el("th", { scope: "col", "class": "nombre" }, "Écart"))),
      EA.el("tbody", null, CRITERES.map(function (c) {
        var x = r.saisie[c[0]], s = seuils[c[0]], d = x - s;
        return EA.el("tr", null,
          EA.el("th", { scope: "row" }, c[1] + (d > 0 ? " (dépassé)" : "")),
          EA.el("td", { "class": "nombre" }, d > 0 ? EA.el("strong", null, valeur(c[0], x)) : valeur(c[0], x)),
          EA.el("td", { "class": "nombre" }, valeur(c[0], s)),
          EA.el("td", { "class": "nombre" }, (d > 0 ? "+" : "") + valeur(c[0], d)));
      })));
  }

  function origines(r) {
    function lignes(titre, famille, seuils) {
      return CRITERES.map(function (c) {
        var x = r.saisie[c[0]], s = seuils[c[0]];
        return { libelle: titre + c[1].toLowerCase(), calcul: valeur(c[0], x) + (x > s ? " > " : " ≤ ") + valeur(c[0], s) + "\u202f: " + (x > s ? "dépassé" : "non dépassé"), cle: famille.concat(c[0]).join("_") };
      });
    }
    return lignes("Plafond des " + PLURIEL[r.reference] + ", ", ["taille", r.reference], r.plafonds)
      .concat(lignes("Seuil du commissaire aux comptes, ", ["cac", "seuil"], r.seuilsCac));
  }

  function lectureClient(r) {
    var nb = ["Vous n’en dépassez aucun", "Vous n’en dépassez qu’un", "Vous en dépassez deux", "Vous en dépassez trois"][r.depassesCac];
    var phrases = ["Votre dernier exercice donne " + trois(r.saisie) + "."];
    phrases.push(r.categorie === "grande"
      ? "Vous dépassez au moins deux des trois plafonds des moyennes entreprises\u202f: " + trois(r.plafonds) + "."
      : "Vous restez dans cette catégorie tant que vous ne dépassez pas deux de ces trois plafonds\u202f: " + trois(r.plafonds) + ".");
    phrases.push((r.cac ? "Un commissaire aux comptes est obligatoire si votre société est une SA, une SAS, une SARL ou une SNC" : "Votre taille n’impose pas de commissaire aux comptes") +
      ". L’obligation commence quand deux de ces trois seuils sont dépassés\u202f: " + trois(r.seuilsCac) + ". " + nb + ".");
    phrases.push({
      micro: "Cette catégorie vous permet de demander que vos comptes annuels ne soient pas rendus publics.",
      petite: "Cette catégorie vous permet de demander que votre compte de résultat ne soit pas rendu public."
    }[r.categorie] || "Cette catégorie joue sur la présentation de vos comptes, leur publicité et le rapport de gestion.");
    return {
      titre: "Votre société est une " + r.libelle + ".",
      paragraphes: phrases,
      verifier: ["Vos deux derniers bilans\u202f: la catégorie ne change qu’après deux exercices de suite au-dessus ou au-dessous des seuils.",
        r.cac ? "La forme de votre société\u202f: les sociétés civiles et les groupes suivent d’autres seuils."
          : "Vos statuts, un groupe ou une demande d’associés\u202f: ils peuvent imposer un commissaire aux comptes malgré tout."],
      reserve: "Résultat indicatif d’après les seuils du Code de commerce, pour une société prise seule."
    };
  }

  /* Trois unités différentes : chaque chiffre est montré en part de son plafond. */
  function partTexte(x) {
    var signe = Math.round(x) !== 100 || x === 100 ? "" : (x > 100 ? ">\u00a0" : "<\u00a0");
    return signe + EA.nombre(x, 0) + "\u00a0%";
  }
  function figures(r) {
    if (r.erreur) { return null; }
    function face(titre, plafond, seuils, note) {
      return { type: "barres", titre: titre, note: note, format: partTexte, lignes: CRITERES.map(function (c) {
        var x = r.saisie[c[0]], s = seuils[c[0]];
        return { nom: c[1] + (x > s ? " (dépassé)" : ""), valeur: x / s * 100, cle: x > s };
      }).concat([{ nom: plafond, valeur: 100 }]) };
    }
    var nb = ["Aucun seuil n’est dépassé", "Un seul seuil est dépassé", "Deux seuils sont dépassés", "Les trois seuils sont dépassés"][r.depassesCac];
    return [
      face("Vos chiffres face aux plafonds des " + PLURIEL[r.reference], "Plafond", r.plafonds,
        r.categorie === "grande" ? "Au moins deux plafonds sont dépassés\u202f: c’est une grande entreprise." : "Il faut en dépasser deux pour passer dans la catégorie supérieure."),
      face("Vos chiffres face aux seuils du commissaire aux comptes", "Seuil", r.seuilsCac, nb + "\u202f: l’obligation commence à deux.")
    ];
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      if (r.cac) {
        noeuds.push(EA.el("p", { "class": "alerte" },
          "Commissaire aux comptes\u202f: ",
          EA.el("strong", null, "obligatoire"),
          " pour une SA, une SAS, une SARL ou une SNC, puisque deux des trois seuils sont dépassés."
        ));
      } else {
        noeuds.push(EA.el("p", null,
          "Commissaire aux comptes\u202f: ",
          EA.el("strong", null, "pas obligatoire"),
          " au titre des seuils (moins de deux seuils dépassés). Les statuts, un groupe ou une demande d’associés peuvent l’imposer."
        ));
      }
      noeuds.push(EA.el("details", { "class": "origines detail-calcul" }, EA.el("summary", null, "Les montants et les écarts"),
        tableau("Plafonds des " + PLURIEL[r.reference], "Plafond", r, r.plafonds), tableau("Seuils du commissaire aux comptes", "Seuil", r, r.seuilsCac)));
      noeuds.push(EA.el("p", { "class": "aide" }, "Une catégorie ne change que si les seuils sont franchis à la clôture de deux exercices consécutifs. Vérifiez vos deux derniers bilans."));
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      rendre(calculer({ bilan: parseFloat(f.bilan.value), ca: parseFloat(f.ca.value), salaries: parseFloat(f.salaries.value) }));
    });
  });
  window.EA_TAILLE = { calculer: calculer, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
  function borne(champ, max, pas) {
    return function (lire) { return [0, Math.max(max, Math.ceil((Number(lire(champ)) || 0) / pas) * pas), pas]; };
  }
  window.EA_CURSEURS = { bilan: borne("bilan", 30000000, 100000), ca: borne("ca", 60000000, 100000), salaries: borne("salaries", 300, 1) };
})();
