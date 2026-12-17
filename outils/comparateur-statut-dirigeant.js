/* Comparateur Micro-entreprise vs EURL (TNS) vs SASU (Assimilé salarié). Pure DOM, 0 cookie. */
(function () {
  "use strict";

  var MICRO_PARAMS = {
    bnc: { plafond: 77700, abattement: 0.34, cotis: 0.246 },
    services: { plafond: 77700, abattement: 0.50, cotis: 0.212 },
    ventes: { plafond: 188700, abattement: 0.71, cotis: 0.123 }
  };

  function irBareme2026(revenuImposable, parts) {
    var r = Math.max(0, Number(revenuImposable) || 0);
    var p = Math.max(1, Number(parts) || 1);
    var q = r / p;
    var tranches = [
      [11600, 0],
      [29579, 0.11],
      [84577, 0.30],
      [181917, 0.41],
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
    var mp = MICRO_PARAMS[activite] || MICRO_PARAMS.bnc;
    var beneficeAvantRemu = Math.max(0, ca - ch);

    // 1. Micro-entreprise
    var tauxMicro = acre ? mp.cotis * 0.5 : mp.cotis;
    var cotisMicro = Math.round(ca * tauxMicro);
    var imposableMicro = Math.round(ca * (1 - mp.abattement));
    var irMicro = irBareme2026(imposableMicro, p);
    var netMicro = Math.round(ca - ch - cotisMicro - irMicro);

    // 2. EURL à l'IS (TNS : ~45 % sur net, abattement 10 % IR)
    var tauxTns = 0.45;
    var netAvantIrEurl = Math.round(beneficeAvantRemu / (1 + tauxTns));
    var cotisEurl = beneficeAvantRemu - netAvantIrEurl;
    var irEurl = irBareme2026(netAvantIrEurl * 0.9, p);
    var netEurl = netAvantIrEurl - irEurl;

    // 3. SASU à l'IS (Assimilé salarié : ~82 % sur net avant impôt, abattement 10 % IR)
    var tauxSasu = 0.82;
    var netAvantIrSasu = Math.round(beneficeAvantRemu / (1 + tauxSasu));
    var cotisSasu = beneficeAvantRemu - netAvantIrSasu;
    var irSasu = irBareme2026(netAvantIrSasu * 0.9, p);
    var netSasu = netAvantIrSasu - irSasu;

    return {
      beneficeAvantRemu: beneficeAvantRemu,
      micro: {
        eligible: ca <= mp.plafond,
        plafond: mp.plafond,
        cotisations: cotisMicro,
        ir: irMicro,
        netDisponible: netMicro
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

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ca = document.getElementById("ca_ht").value;
    var ch = document.getElementById("charges").value;
    var act = document.getElementById("activite").value;
    var parts = document.getElementById("parts").value;
    var acre = Boolean(document.getElementById("acre").checked);

    var r = comparerStatuts(ca, ch, act, parts, acre);
    contenu.replaceChildren();
    if (!r) {
      var err = document.createElement("p");
      err.setAttribute("role", "alert");
      err.textContent = "Saisissez un chiffre d’affaires positif.";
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

    if (!r.micro.eligible) {
      var note = document.createElement("p");
      note.className = "carte";
      note.textContent = "Votre chiffre d’affaires dépasse le plafond de la micro-entreprise (" + eur(r.micro.plafond) + ") : la comparaison opérationnelle porte sur l’EURL et la SASU.";
      contenu.appendChild(note);
    }
    zone.hidden = false;
  });
})();
