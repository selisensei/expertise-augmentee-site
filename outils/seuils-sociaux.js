(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";

  function val(cle, defaut) {
    try {
      return EA.c(cle).valeur;
    } catch (_e) {
      return defaut;
    }
  }

  function el(tag, attrs, enfants) {
    var noeud = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "className") {
          noeud.className = attrs[k];
        } else if (k === "textContent") {
          noeud.textContent = attrs[k];
        } else {
          noeud.setAttribute(k, attrs[k]);
        }
      });
    }
    if (enfants) {
      enfants.forEach(function (enfant) {
        if (enfant == null) { return; }
        if (typeof enfant === "string") {
          noeud.appendChild(document.createTextNode(enfant));
        } else {
          noeud.appendChild(enfant);
        }
      });
    }
    return noeud;
  }

  function catalogueObligations(statut) {
    var s11 = val("seuil_social_11", 11);
    var s20 = val("seuil_social_20", 20);
    var s50 = val("seuil_social_50", 50);
    var s250 = val("seuil_social_250", 250);
    var gel = val("seuil_social_gel_annees", 5);
    var estAssociation = statut === "association";
    var estEI = statut === "entreprise_individuelle";

    var liste = [
      {
        seuil: s11,
        nom: "Comité social et économique (CSE — attributions restreintes)",
        categorie: "Représentation du personnel",
        regle: "12_mois",
        regleTexte: "12 mois consécutifs (hors gel PACTE)",
        reference: "Art. L.2311-2 C. trav."
      },
      {
        seuil: s11,
        nom: "Forfait social à 8" + NBSP + "% sur la prévoyance complémentaire",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.137-15 et L.130-1 CSS"
      },
      {
        seuil: s11,
        nom: "Contribution formation professionnelle à 1" + NBSP + "% (au lieu de 0,55" + NBSP + "%)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.6331-3 C. trav."
      },
      {
        seuil: s11,
        nom: "Versement mobilité (si zone couverte par une autorité organisatrice)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.2333-64 CGCT"
      },
      {
        seuil: s20,
        nom: "Obligation d’emploi des travailleurs handicapés (OETH — taux de 6" + NBSP + "%)",
        categorie: "Emploi & RH",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.5212-2 C. trav."
      },
      {
        seuil: s50,
        nom: "FNAL à 0,50" + NBSP + "% sur la totalité des rémunérations (au lieu de 0,10" + NBSP + "% plafonné)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.813-4 CCH / L.130-1 CSS"
      },
      {
        seuil: s50,
        nom: "PEEC / Action Logement (0,45" + NBSP + "% de la masse salariale)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.313-1 CCH"
      },
      {
        seuil: s50,
        nom: "Règlement intérieur obligatoire",
        categorie: "Droit du travail",
        regle: "12_mois",
        regleTexte: "12 mois consécutifs (hors gel PACTE)",
        reference: "Art. L.1311-2 C. trav."
      },
      {
        seuil: s50,
        nom: "CSE à attributions étendues et BDESE obligatoire",
        categorie: "Représentation du personnel",
        regle: "12_mois",
        regleTexte: "12 mois consécutifs (hors gel PACTE)",
        reference: "Art. L.2312-2 et L.2312-18 C. trav."
      },
      {
        seuil: s50,
        nom: "Index de l’égalité professionnelle femmes-hommes (publication annuelle au 1er mars)",
        categorie: "Emploi & RH",
        regle: "immediat_annuel",
        regleTexte: "Applicable dès 50 salariés (délai de 3 ans pour les corrections)",
        reference: "Art. L.1142-8 C. trav."
      }
    ];

    if (!estAssociation) {
      liste.push({
        seuil: s50,
        nom: "Participation obligatoire aux résultats de l’entreprise",
        categorie: "Épargne salariale",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.3322-2 C. trav."
      });
    }

    liste.push(
      {
        seuil: s250,
        nom: "Référent harcèlement sexuel et agissements sexistes (côté employeur)",
        categorie: "Emploi & RH",
        regle: "immediat_annuel",
        regleTexte: "Applicable dès franchissement du seuil",
        reference: "Art. L.1153-5-1 C. trav."
      },
      {
        seuil: s250,
        nom: "Contribution supplémentaire à l’apprentissage (CSA, si moins de 5" + NBSP + "% d’alternants)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. 1609 quinvicies CGI"
      },
      {
        seuil: s250,
        nom: estAssociation
          ? "Bilan des émissions de gaz à effet de serre (BEGES) — seuil 250 pour personnes morales de droit public / 500 secteur privé"
          : "Seuil d’effectif « grande entreprise » (CSRD si bilan > 25 M€ ou CA > 50 M€) et préparation Bilan GES (obligatoire à 500 salariés privé)",
        categorie: "Extra-financier & conformité",
        regle: "immediat_annuel",
        regleTexte: estEI ? "Conditionné aux autres critères de taille" : "Apprécié avec le bilan et le CA (art. D.230-1 C. com.)",
        reference: "Art. D.230-1 C. com. / L.229-25 C. env."
      }
    );

    return liste;
  }

  function calculer(p) {
    if (!Number.isFinite(p.effectifActuel) || p.effectifActuel < 0) {
      return { erreur: "Indiquez un effectif actuel positif ou nul." };
    }
    if (!Number.isFinite(p.effectifCible) || p.effectifCible < 0) {
      return { erreur: "Indiquez un effectif cible positif ou nul." };
    }
    if (!Number.isFinite(p.anneesFranchissement) || p.anneesFranchissement < 0 || p.anneesFranchissement > 20) {
      return { erreur: "Indiquez un nombre d’années consécutives valide (0 à 6 ans)." };
    }

    var gelAnnees = val("seuil_social_gel_annees", 5);
    var seuilsCles = [
      val("seuil_social_11", 11),
      val("seuil_social_20", 20),
      val("seuil_social_50", 50),
      val("seuil_social_250", 250)
    ];
    var statut = p.statut || "societe_privee";
    var obligations = catalogueObligations(statut);

    var nouveauxSeuils = seuilsCles.filter(function (s) {
      return p.effectifActuel < s && p.effectifCible >= s;
    });
    var seuilsAtteints = seuilsCles.filter(function (s) {
      return p.effectifCible >= s;
    });

    var nbDeclenchees = 0;
    var nbNeutralisees = 0;
    var nb12Mois = 0;
    var nbNonConcernees = 0;

    var lignes = obligations.map(function (ob) {
      var atteintAvant = p.effectifActuel >= ob.seuil;
      var atteintApres = p.effectifCible >= ob.seuil;
      var nouvellementFranchi = !atteintAvant && atteintApres;
      var etat, etatLibelle, anneesRestantes = 0;

      if (!atteintApres) {
        etat = "non_concerne";
        etatLibelle = "Non applicable (< " + ob.seuil + " salariés)";
        nbNonConcernees += 1;
      } else if (ob.regle === "pacte_5ans") {
        var anneesEffectives = nouvellementFranchi ? 0 : p.anneesFranchissement;
        if (anneesEffectives >= gelAnnees) {
          etat = "declenchee";
          etatLibelle = "Déclenchée (gel de " + gelAnnees + " ans expiré)";
          nbDeclenchees += 1;
        } else {
          etat = "neutralisee_gel";
          anneesRestantes = Math.max(1, gelAnnees - anneesEffectives);
          etatLibelle = "Neutralisée (gel L.130-1 : encore " + anneesRestantes + " an" + (anneesRestantes > 1 ? "s" : "") + ")";
          nbNeutralisees += 1;
        }
      } else if (ob.regle === "12_mois") {
        if (!nouvellementFranchi && p.anneesFranchissement >= 1) {
          etat = "declenchee";
          etatLibelle = "Active (seuil atteint sur 12 mois consécutifs)";
          nbDeclenchees += 1;
        } else {
          etat = "delai_12_mois";
          etatLibelle = "À préparer (déclenchée après 12 mois consécutifs)";
          nb12Mois += 1;
        }
      } else {
        etat = "declenchee";
        etatLibelle = nouvellementFranchi ? "Déclenchée dès franchissement" : "Active";
        nbDeclenchees += 1;
      }

      var impact = nouvellementFranchi
        ? "Franchi par le recrutement"
        : (atteintAvant && !atteintApres ? "Sortie sous le seuil" : (atteintApres ? "Déjà atteint" : "Hors périmètre"));

      return {
        seuil: ob.seuil,
        nom: ob.nom,
        categorie: ob.categorie,
        regle: ob.regle,
        regleTexte: ob.regleTexte,
        reference: ob.reference,
        etat: etat,
        etatLibelle: etatLibelle,
        anneesRestantes: anneesRestantes,
        nouvellementFranchi: nouvellementFranchi,
        impact: impact
      };
    });

    var prochainSeuil = null;
    for (var i = 0; i < seuilsCles.length; i += 1) {
      if (p.effectifCible < seuilsCles[i]) {
        prochainSeuil = seuilsCles[i];
        break;
      }
    }

    return {
      effectifActuel: p.effectifActuel,
      effectifCible: p.effectifCible,
      variation: p.effectifCible - p.effectifActuel,
      anneesFranchissement: p.anneesFranchissement,
      gelAnnees: gelAnnees,
      statut: statut,
      seuilsAtteints: seuilsAtteints,
      nouveauxSeuils: nouveauxSeuils,
      prochainSeuil: prochainSeuil,
      margeProchainSeuil: prochainSeuil !== null ? Math.round((prochainSeuil - p.effectifCible) * 10) / 10 : null,
      compteurs: {
        declenchees: nbDeclenchees,
        neutralisees: nbNeutralisees,
        delai12Mois: nb12Mois,
        nonConcernees: nbNonConcernees
      },
      obligations: lignes
    };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu");
    var res = document.getElementById("resultat");
    zone.replaceChildren();

    if (r.erreur) {
      zone.appendChild(el("p", { className: "alerte", role: "alert", textContent: r.erreur }));
      res.hidden = false;
      res.focus();
      return;
    }

    var titrePrincipal = r.seuilsAtteints.length > 0
      ? "Seuil atteint" + NNBSP + ": " + r.seuilsAtteints[r.seuilsAtteints.length - 1] + NBSP + "salariés"
      : "Aucun seuil franchi (< 11 salariés)";
    zone.appendChild(el("p", { className: "grand", textContent: titrePrincipal }));

    var synthese = "Effectif actuel" + NNBSP + ": " + EA.nombre(r.effectifActuel, 1) + " ETP · Effectif cible" + NNBSP + ": " + EA.nombre(r.effectifCible, 1) + " ETP";
    if (r.prochainSeuil !== null) {
      synthese += " · Prochain seuil" + NNBSP + ": " + r.prochainSeuil + " salariés (marge de " + EA.nombre(r.margeProchainSeuil, 1) + ").";
    } else {
      synthese += " · Tous les grands paliers sociaux (11, 20, 50, 250) sont atteints.";
    }
    zone.appendChild(el("p", { textContent: synthese }));

    var cartes = el("ul", { className: "chiffres" }, [
      el("li", null, [
        el("strong", { textContent: String(r.compteurs.declenchees) }),
        "Obligation(s) active(s) ou immédiate(s)"
      ]),
      el("li", null, [
        el("strong", { textContent: String(r.compteurs.neutralisees) }),
        "Neutralisée(s) par le gel 5 ans (L.130-1 CSS)"
      ]),
      el("li", null, [
        el("strong", { textContent: String(r.compteurs.delai12Mois) }),
        "À préparer sur 12 mois consécutifs (CSE, RI, BDESE)"
      ])
    ]);
    zone.appendChild(cartes);

    if (r.nouveauxSeuils.length > 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Alerte recrutement" + NNBSP + ": le passage de " + EA.nombre(r.effectifActuel, 1) + " à " + EA.nombre(r.effectifCible, 1) +
          " salariés franchit le(s) seuil(s) de " + r.nouveauxSeuils.join(", ") + " salariés. Les cotisations sociales soumises à l’article L.130-1 du CSS bénéficient du gel de " +
          r.gelAnnees + " années civiles consécutives, mais le CSE, le règlement intérieur et la BDESE obéissent au délai distinct de 12 mois consécutifs."
      }));
    } else if (r.compteurs.neutralisees > 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Règle de gel PACTE (art. L.130-1 CSS)" + NNBSP + ": avec " + r.anneesFranchissement + " année(s) consécutive(s) au-dessus du seuil, " +
          r.compteurs.neutralisees + " obligation(s) de cotisations restent neutralisées. Un seul exercice en dessous du seuil remet le compteur de " + r.gelAnnees + " ans à zéro."
      }));
    }

    var thead = el("thead", null, [
      el("tr", null, [
        el("th", { scope: "col", textContent: "Seuil" }),
        el("th", { scope: "col", textContent: "Obligation légale ou sociale" }),
        el("th", { scope: "col", textContent: "Règle de déclenchement" }),
        el("th", { scope: "col", textContent: "Statut projeté" }),
        el("th", { scope: "col", textContent: "Impact du recrutement" })
      ])
    ]);

    var tbody = el("tbody");
    r.obligations.forEach(function (ob) {
      tbody.appendChild(el("tr", null, [
        el("th", { scope: "row", textContent: ob.seuil + NBSP + "sal." }),
        el("td", null, [
          el("strong", { textContent: ob.nom }),
          " (" + ob.reference + ")"
        ]),
        el("td", { textContent: ob.regleTexte }),
        el("td", { textContent: ob.etatLibelle }),
        el("td", { textContent: ob.impact })
      ]));
    });

    var table = el("table", null, [
      el("caption", { textContent: "Cartographie des obligations sociales aux seuils 11, 20, 50 et 250 salariés" }),
      thead,
      tbody
    ]);
    zone.appendChild(table);

    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        effectifActuel: Number(String(document.getElementById("effectif_actuel").value).replace(",", ".")),
        effectifCible: Number(String(document.getElementById("effectif_cible").value).replace(",", ".")),
        anneesFranchissement: Number(document.getElementById("annees_franchissement").value),
        statut: document.getElementById("statut").value
      }));
    });
  });

  var api = { calculer: calculer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_SEUILS_SOCIAUX = api;
})();
