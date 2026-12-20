/* Comparateur Micro-entreprise vs EURL (TNS) vs SASU (Assimilé salarié). Pure DOM, 0 cookie. */
(function () {
  "use strict";

  var donnees = typeof module !== "undefined" && module.exports
    ? require("../donnees.json") : window.EA_DONNEES;
  var constantes = donnees.constantes;

  function valeur(cle) {
    var v = constantes[cle].valeur;
    if (!Number.isFinite(v)) { throw new Error("Barème indisponible : " + cle); }
    return v;
  }

  function situationAcre(iso, activite) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) { return null; }
    var debut = new Date(iso + "T00:00:00Z");
    if (!Number.isFinite(debut.getTime()) || debut.toISOString().slice(0, 10) !== iso) { return null; }
    var fin = new Date(Date.UTC(debut.getUTCFullYear(), (Math.floor(debut.getUTCMonth() / 3) + 4) * 3, 0));
    var cle = "acre_taux_exoneration_micro";
    var bascule = constantes[cle].valable_du;
    var annee = constantes["micro_cotisations_" + activite].valable_du.slice(0, 4);
    if (!bascule || iso.slice(0, 4) > annee || String(fin.getUTCFullYear()) < annee) { return null; }
    var reduction = valeur(iso < bascule ? cle + "_anterieur" : cle);
    // Calcul en dixièmes de point pour éviter un arrondi supérieur parasite en virgule flottante.
    var dixiemes = Math.round(valeur("micro_cotisations_" + activite) * 10);
    var taux = Math.ceil(dixiemes * (100 - reduction) / 100) / 10;
    return { fin: fin.toISOString().slice(0, 10), reduction: reduction, taux: taux };
  }

  function irBareme2026(revenuImposable, parts) {
    var r = Math.max(0, Number(revenuImposable) || 0);
    var p = Math.max(1, Number(parts) || 1);
    var q = r / p;
    var tranches = [
      [valeur("ir_tranche_1_max"), 0],
      [valeur("ir_tranche_2_max"), 0.11],
      [valeur("ir_tranche_3_max"), 0.30],
      [valeur("ir_tranche_4_max"), 0.41],
      [Infinity, 0.45]
    ];
    var impPart = 0;
    var prec = 0;
    tranches.forEach(function (t) {
      if (q > prec) {
        impPart += (Math.min(q, t[0]) - prec) * t[1];
      }
      prec = t[0];
    });
    return Math.round(impPart * p);
  }

  function comparerStatuts(caHt, charges, activite, parts, acre) {
    var ca = Number(caHt);
    var ch = Math.max(0, Number(charges) || 0);
    var p = Number(parts || 1);
    if (!Number.isFinite(ca) || ca <= 0) { return null; }
    if (["ventes", "services", "bnc"].indexOf(activite) < 0 || !Number.isFinite(ch) || !Number.isFinite(p) || p <= 0) { return null; }
    var mp = {
      plafond: valeur(activite === "ventes" ? "micro_plafond_ventes" : "micro_plafond_services"),
      cotis: valeur("micro_cotisations_" + activite) / 100,
      abattement: valeur("micro_abattement_" + activite) / 100
    };
    var beneficeAvantRemu = Math.max(0, ca - ch);

    // 1. Micro-entreprise
    var aide = acre ? situationAcre(acre.date, activite) : null;
    var assiette = acre ? acre.montant : 0;
    var erreur = "";
    if (acre && !aide) {
      erreur = "Indiquez une création ou reprise dont la période d’ACRE couvre une partie de l’année simulée.";
    } else if (!Number.isFinite(assiette) || assiette < 0 || assiette > ca) {
      erreur = "Indiquez la part encaissée pendant l’ACRE, entre zéro et votre chiffre d’affaires annuel.";
    }
    var cotisMicro = erreur ? null : Math.round((ca - assiette) * mp.cotis + (aide ? assiette * aide.taux / 100 : 0));
    var imposableMicro = Math.round(ca * (1 - mp.abattement));
    var irMicro = irBareme2026(imposableMicro, p);
    var netMicro = Math.round(ca - ch - cotisMicro - irMicro);

    // 2. EURL à l'IS (TNS : ~45 % sur net, abattement 10 % IR)
    var tauxTns = valeur("statut_tns_cotisations_taux_indicatif") / 100;
    var netAvantIrEurl = Math.round(beneficeAvantRemu / (1 + tauxTns));
    var cotisEurl = beneficeAvantRemu - netAvantIrEurl;
    var irEurl = irBareme2026(netAvantIrEurl * 0.9, p);
    var netEurl = netAvantIrEurl - irEurl;

    // 3. SASU à l'IS (Assimilé salarié : ~82 % sur net avant impôt, abattement 10 % IR)
    var tauxSasu = valeur("statut_sasu_cotisations_sur_net_indicatif") / 100;
    var netAvantIrSasu = Math.round(beneficeAvantRemu / (1 + tauxSasu));
    var cotisSasu = beneficeAvantRemu - netAvantIrSasu;
    var irSasu = irBareme2026(netAvantIrSasu * 0.9, p);
    var netSasu = netAvantIrSasu - irSasu;

    return {
      erreur: erreur,
      acre: aide,
      beneficeAvantRemu: beneficeAvantRemu,
      micro: {
        eligible: ca <= mp.plafond,
        plafond: mp.plafond,
        cotisations: cotisMicro,
        ir: irMicro,
        netDisponible: erreur ? null : netMicro
      },
      eurl: {
        cotisations: cotisEurl,
        ir: irEurl,
        netDisponible: netEurl
      },
      sasu: {
        cotisations: cotisSasu,
        ir: irSasu,
        netDisponible: netSasu
      }
    };
  }

  var api = { comparerStatuts: comparerStatuts, irBareme2026: irBareme2026 };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_STATUTS = api; }
  if (typeof document === "undefined") { return; }

  var form = document.getElementById("formulaire");
  var zone = document.getElementById("resultat");
  var contenu = document.getElementById("resultat-contenu");
  if (!form || !zone || !contenu) { return; }

  function eur(n) {
    return Math.round(n).toLocaleString("fr-FR") + "\u202f€";
  }

  function row(lib, c1, c2, c3) {
    var tr = document.createElement("tr");
    var th = document.createElement("th");
    th.scope = "row";
    th.textContent = lib;
    [c1, c2, c3].forEach(function (v) {
      var td = document.createElement("td");
      td.textContent = v;
      tr.appendChild(td);
    });
    tr.prepend(th);
    return tr;
  }

  var caseAcre = document.getElementById("acre");
  var dateAcre = document.getElementById("date-acre");
  var montantAcre = document.getElementById("ca-acre");
  var activite = document.getElementById("activite");

  function resumeAcre(a) {
    return "Fin de l’ACRE le " + a.fin.split("-").reverse().join("/") +
      ". Exonération de " + a.reduction + " %. Taux de cotisations réduit à " +
      a.taux.toLocaleString("fr-FR") + " %.";
  }

  function montrerAcre() {
    var actif = caseAcre.checked;
    document.getElementById("periode-acre").hidden = !actif;
    dateAcre.disabled = montantAcre.disabled = !actif;
    var aide = actif && situationAcre(dateAcre.value, activite.value);
    document.getElementById("fin-acre").textContent = aide ? resumeAcre(aide) :
      "La date détermine le taux et la fin de l’exonération.";
  }
  montrerAcre();
  form.addEventListener("input", function () { zone.hidden = true; montrerAcre(); });
  form.addEventListener("change", montrerAcre);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ca = document.getElementById("ca_ht").value;
    var ch = document.getElementById("charges").value;
    var act = document.getElementById("activite").value;
    var parts = document.getElementById("parts").value;
    var acre = caseAcre.checked ? { date: dateAcre.value, montant: montantAcre.valueAsNumber } : null;

    var r = comparerStatuts(ca, ch, act, parts, acre);
    contenu.replaceChildren();
    if (!r || r.erreur || !form.checkValidity()) {
      var err = document.createElement("p");
      err.setAttribute("role", "alert");
      err.textContent = (r && r.erreur) || "Vérifiez les montants. Le chiffre d’affaires doit être positif et les charges positives ou nulles.";
      contenu.appendChild(err);
      zone.hidden = false;
      return;
    }

    var candidats = [
      { nom: "EURL (IS · TNS)", net: r.eurl.netDisponible },
      { nom: "SASU (IS · Assimilé salarié)", net: r.sasu.netDisponible }
    ];
    if (r.micro.eligible) {
      candidats.unshift({ nom: "Micro-entreprise", net: r.micro.netDisponible });
    }
    candidats.sort(function (a, b) { return b.net - a.net; });

    var pTop = document.createElement("p");
    pTop.className = "chiffre-fort";
    pTop.textContent = "Revenu net estimé le plus élevé : " + candidats[0].nom + " (" + eur(candidats[0].net) + "/an)";

    var table = document.createElement("table");
    var cap = document.createElement("caption");
    cap.textContent = "Comparatif annuel indicatif (enveloppe avant rémunération : " + eur(r.beneficeAvantRemu) + ")";
    var thead = document.createElement("thead");
    var trh = document.createElement("tr");
    ["Indicateur", "Micro-entreprise", "EURL (IS · TNS)", "SASU (IS · Salarié)"].forEach(function (h) {
      var th = document.createElement("th");
      th.textContent = h;
      trh.appendChild(th);
    });
    thead.appendChild(trh);

    var tbody = document.createElement("tbody");
    tbody.append(
      row("Éligibilité au plafond CA", r.micro.eligible ? "Oui (≤ " + eur(r.micro.plafond) + ")" : "Hors plafond (> " + eur(r.micro.plafond) + ")", "Sans plafond", "Sans plafond"),
      row("Cotisations sociales estimées", eur(r.micro.cotisations), eur(r.eurl.cotisations), eur(r.sasu.cotisations)),
      row("Impôt sur le revenu 2026 estimé", eur(r.micro.ir), eur(r.eurl.ir), eur(r.sasu.ir)),
      row("Revenu net annuel après IR", eur(r.micro.netDisponible), eur(r.eurl.netDisponible), eur(r.sasu.netDisponible)),
      row("Revenu net mensuel moyen", eur(r.micro.netDisponible / 12), eur(r.eurl.netDisponible / 12), eur(r.sasu.netDisponible / 12)),
      row("Régime social dirigeant", "TNS micro-social", "TNS (gérant majoritaire)", "Assimilé salarié (régime général)")
    );
    table.append(cap, thead, tbody);
    contenu.append(pTop, table);
    if (r.acre) {
      var periode = document.createElement("p");
      periode.textContent = resumeAcre(r.acre) + " Montant éligible retenu en micro-entreprise : " + eur(acre.montant) + ".";
      contenu.appendChild(periode);
    }

    if (!r.micro.eligible) {
      var note = document.createElement("p");
      note.className = "carte";
      note.textContent = "Votre chiffre d’affaires dépasse le plafond de la micro-entreprise (" + eur(r.micro.plafond) + ") : la comparaison opérationnelle porte sur l’EURL et la SASU.";
      contenu.appendChild(note);
    }
    zone.hidden = false;
  });
})();
