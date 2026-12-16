(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";

  /* Taux indicatifs de cotisations sociales (ordres de grandeur Urssaf 2026 / SSI). */
  var COTIS_MICRO = {
    bic_ventes: 12.3,
    bic_services: 21.2,
    bnc: 25.6
  };
  var TAUX_COTIS_TNS_REEL = 0.45;

  function val(cle, defaut) {
    try {
      return EA.c(cle).valeur;
    } catch (_e) {
      return defaut;
    }
  }

  function centimes(x) {
    return Math.round(x * 100 + 1e-9) / 100;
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

  function irSurQuotient(q) {
    var t1 = val("ir_tranche_1_max", 11600);
    var t2 = val("ir_tranche_2_max", 29579);
    var t3 = val("ir_tranche_3_max", 84577);
    var t4 = val("ir_tranche_4_max", 181917);
    var tranches = [
      [0, t1, 0],
      [t1, t2, 0.11],
      [t2, t3, 0.30],
      [t3, t4, 0.41],
      [t4, Infinity, 0.45]
    ];
    var total = 0;
    tranches.forEach(function (b) {
      var base = Math.max(0, Math.min(q, b[1]) - b[0]);
      total += base * b[2];
    });
    return total;
  }

  function calculIR2026(rni, couple, parts) {
    var revenu = Math.max(0, rni);
    var baseParts = couple ? 2 : 1;
    var partsEff = Math.max(baseParts, parts);
    var impotSansPlafond = irSurQuotient(revenu / partsEff) * partsEff;
    var impotBase = irSurQuotient(revenu / baseParts) * baseParts;
    var demiPartsSupp = Math.max(0, (partsEff - baseParts) * 2);
    var plafondGain = demiPartsSupp * val("ir_plafond_demi_part", 1807);
    var impotBrut = (impotBase - impotSansPlafond) > plafondGain + 1e-6
      ? (impotBase - plafondGain)
      : impotSansPlafond;
    var forfait = couple ? val("ir_decote_couple", 1483) : val("ir_decote_seul", 897);
    var tauxDec = val("ir_decote_taux", 45.25) / 100;
    var decote = Math.max(0, forfait - impotBrut * tauxDec);
    return Math.max(0, Math.round(impotBrut - decote));
  }

  function parametresActivite(activite) {
    if (activite === "bic_ventes") {
      return {
        libelle: "Ventes de marchandises / hébergement (BIC)",
        plafondMicro: val("micro_plafond_ventes", 188700),
        abattementTaux: val("micro_abattement_ventes", 71),
        vlTaux: val("micro_vl_ventes", 1),
        cotisMicroTaux: COTIS_MICRO.bic_ventes,
        seuilTva: val("tva_seuil_ventes", 85000),
        seuilTvaMajore: val("tva_seuil_majore_ventes", 93500)
      };
    }
    if (activite === "bic_services") {
      return {
        libelle: "Prestations de services commerciales / artisanales (BIC)",
        plafondMicro: val("micro_plafond_services", 77700),
        abattementTaux: val("micro_abattement_services", 50),
        vlTaux: val("micro_vl_services", 1.7),
        cotisMicroTaux: COTIS_MICRO.bic_services,
        seuilTva: val("tva_seuil_services", 37500),
        seuilTvaMajore: val("tva_seuil_majore_services", 41250)
      };
    }
    return {
      libelle: "Professions libérales / prestations intellectuelles (BNC)",
      plafondMicro: val("micro_plafond_services", 77700),
      abattementTaux: val("micro_abattement_bnc", 34),
      vlTaux: val("micro_vl_bnc", 2.2),
      cotisMicroTaux: COTIS_MICRO.bnc,
      seuilTva: val("tva_seuil_services", 37500),
      seuilTvaMajore: val("tva_seuil_majore_services", 41250)
    };
  }

  function evaluerScenarios(ca, chargesEuros, cfg, vl, couple, parts) {
    var abMin = val("micro_abattement_min", 305);
    var abattementMicro = ca > 0
      ? Math.min(ca, Math.max(abMin, centimes(ca * cfg.abattementTaux / 100)))
      : 0;
    var baseIrMicro = Math.max(0, centimes(ca - abattementMicro));
    var cotisMicro = centimes(ca * cfg.cotisMicroTaux / 100);
    var irMicro = vl ? centimes(ca * cfg.vlTaux / 100) : calculIR2026(baseIrMicro, couple, parts);
    var netMicro = centimes(ca - chargesEuros - cotisMicro - irMicro);

    var beneficeAvantCotis = Math.max(0, centimes(ca - chargesEuros));
    var baseIrReel = centimes(beneficeAvantCotis / (1 + TAUX_COTIS_TNS_REEL));
    var cotisReel = centimes(beneficeAvantCotis - baseIrReel);
    var irReel = calculIR2026(baseIrReel, couple, parts);
    var netReel = centimes(baseIrReel - irReel);

    return {
      micro: {
        abattement: abattementMicro,
        baseIr: baseIrMicro,
        cotisations: cotisMicro,
        ir: irMicro,
        totalPrelevements: centimes(cotisMicro + irMicro),
        netAnnuel: netMicro,
        netMensuel: centimes(netMicro / 12)
      },
      reel: {
        beneficeAvantCotis: beneficeAvantCotis,
        baseIr: baseIrReel,
        cotisations: cotisReel,
        ir: irReel,
        totalPrelevements: centimes(cotisReel + irReel),
        netAnnuel: netReel,
        netMensuel: centimes(netReel / 12)
      }
    };
  }

  function trouverPointBasculePct(ca, cfg, vl, couple, parts) {
    if (ca <= 0) { return null; }
    function ecart(pct) {
      var res = evaluerScenarios(ca, ca * pct / 100, cfg, vl, couple, parts);
      return res.reel.netAnnuel - res.micro.netAnnuel;
    }
    var e0 = ecart(0);
    var e100 = ecart(100);
    if (e0 >= 0) { return 0; }
    if (e100 < 0) { return null; }
    var lo = 0, hi = 100;
    for (var i = 0; i < 40; i += 1) {
      var mid = (lo + hi) / 2;
      if (ecart(mid) >= 0) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return Math.round(((lo + hi) / 2) * 100) / 100;
  }

  function calculer(p) {
    if (!Number.isFinite(p.ca) || p.ca < 0) {
      return { erreur: "Indiquez un chiffre d’affaires HT annuel positif ou nul." };
    }
    if (!Number.isFinite(p.charges) || p.charges < 0) {
      return { erreur: "Indiquez un montant ou un pourcentage de charges positif ou nul." };
    }
    var modeCharges = p.modeCharges || "euros";
    if (modeCharges === "pct" && p.charges > 100) {
      return { erreur: "Un pourcentage de charges ne peut pas dépasser 100 % du chiffre d’affaires." };
    }
    var parts = Number(p.parts);
    if (!Number.isFinite(parts) || parts < 1) {
      return { erreur: "Indiquez un nombre de parts fiscales valide (au moins 1)." };
    }

    var activite = p.activite || "bnc";
    var cfg = parametresActivite(activite);
    var chargesEuros = modeCharges === "pct" ? centimes(p.ca * p.charges / 100) : centimes(p.charges);
    var tauxChargesPct = p.ca > 0 ? Math.round((chargesEuros / p.ca) * 10000) / 100 : 0;
    var couple = p.situation === "couple";
    var vl = Boolean(p.versementLiberatoire);

    var sc = evaluerScenarios(p.ca, chargesEuros, cfg, vl, couple, parts);
    var ecartNet = centimes(sc.reel.netAnnuel - sc.micro.netAnnuel);
    var avantage = ecartNet > 0.01 ? "reel" : (ecartNet < -0.01 ? "micro" : "egalite");
    var pointBasculeNetPct = trouverPointBasculePct(p.ca, cfg, vl, couple, parts);
    var pointBasculeNetEuros = pointBasculeNetPct !== null ? centimes(p.ca * pointBasculeNetPct / 100) : null;

    var depassePlafondMicro = p.ca > cfg.plafondMicro;
    var statutTva = "franchise";
    if (p.ca > cfg.seuilTvaMajore) {
      statutTva = "depasse_majore";
    } else if (p.ca > cfg.seuilTva) {
      statutTva = "depasse_normal";
    }

    return {
      activite: activite,
      libelleActivite: cfg.libelle,
      ca: centimes(p.ca),
      chargesEuros: chargesEuros,
      tauxChargesPct: tauxChargesPct,
      versementLiberatoire: vl,
      plafondMicro: cfg.plafondMicro,
      abattementTaux: cfg.abattementTaux,
      vlTaux: cfg.vlTaux,
      cotisMicroTaux: cfg.cotisMicroTaux,
      seuilTva: cfg.seuilTva,
      seuilTvaMajore: cfg.seuilTvaMajore,
      depassePlafondMicro: depassePlafondMicro,
      statutTva: statutTva,
      micro: sc.micro,
      reel: sc.reel,
      ecartNet: ecartNet,
      avantage: avantage,
      pointBasculeFiscalPct: cfg.abattementTaux,
      pointBasculeNetPct: pointBasculeNetPct,
      pointBasculeNetEuros: pointBasculeNetEuros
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

    var titre;
    if (r.avantage === "reel") {
      titre = "Le régime réel est plus avantageux de " + EA.euros(Math.abs(r.ecartNet)) + " / an";
    } else if (r.avantage === "micro") {
      titre = "La micro-entreprise est plus avantageuse de " + EA.euros(Math.abs(r.ecartNet)) + " / an";
    } else {
      titre = "Équivalence entre micro-entreprise et régime réel";
    }
    zone.appendChild(el("p", { className: "grand", textContent: titre }));

    var pBascule = "Charges réelles saisies" + NNBSP + ": " + EA.euros(r.chargesEuros) + " (" + EA.pct(r.tauxChargesPct) + " du CA HT). ";
    if (r.pointBasculeNetPct !== null) {
      pBascule += "Point de bascule exact en net disponible" + NNBSP + ": " + EA.pct(r.pointBasculeNetPct) +
        " de charges (" + EA.euros(r.pointBasculeNetEuros) + ") — au-delà, le régime réel l’emporte. " +
        "Seuil d’abattement fiscal forfaitaire" + NNBSP + ": " + EA.pct(r.pointBasculeFiscalPct) + ".";
    } else {
      pBascule += "Seuil d’abattement fiscal forfaitaire" + NNBSP + ": " + EA.pct(r.pointBasculeFiscalPct) + ".";
    }
    zone.appendChild(el("p", { textContent: pBascule }));

    zone.appendChild(el("ul", { className: "chiffres" }, [
      el("li", null, [
        el("strong", { textContent: EA.euros(r.micro.netAnnuel) }),
        "Net disponible annuel en micro (" + EA.euros(r.micro.netMensuel) + " / mois)"
      ]),
      el("li", null, [
        el("strong", { textContent: EA.euros(r.reel.netAnnuel) }),
        "Net disponible annuel au réel (" + EA.euros(r.reel.netMensuel) + " / mois)"
      ]),
      el("li", null, [
        el("strong", { textContent: r.pointBasculeNetPct !== null ? EA.pct(r.pointBasculeNetPct) : "—" }),
        "Point de bascule exact (% de charges sur CA)"
      ])
    ]));

    if (r.depassePlafondMicro) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Alerte plafond micro-entreprise" + NNBSP + ": un CA HT de " + EA.euros(r.ca) + " dépasse le plafond de " +
          EA.eurosEntiers(r.plafondMicro) + ". Le basculement au régime réel devient obligatoire après deux années civiles consécutives de dépassement."
      }));
    }

    if (r.statutTva === "depasse_majore") {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Franchise en base de TVA dépassée (seuil majoré de " + EA.eurosEntiers(r.seuilTvaMajore) + ")" + NNBSP +
          ": la TVA doit être facturée dès le jour du dépassement. Le régime réel permet en contrepartie de récupérer la TVA sur vos charges."
      }));
    } else if (r.statutTva === "depasse_normal") {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Attention au seuil de franchise en base de TVA (" + EA.eurosEntiers(r.seuilTva) + ", seuil majoré" + NNBSP + ": " +
          EA.eurosEntiers(r.seuilTvaMajore) + ")" + NNBSP + ": en cas de dépassement sur l’exercice, la sortie de franchise intervient au 1er janvier suivant."
      }));
    }

    function ligne(lib, vMicro, vReel, vEcart, gras) {
      function cellule(txt) {
        return el("td", { className: "nombre" }, [gras ? el("strong", { textContent: txt }) : txt]);
      }
      return el("tr", null, [
        el("th", { scope: "row" }, [gras ? el("strong", { textContent: lib }) : lib]),
        cellule(vMicro),
        cellule(vReel),
        cellule(vEcart)
      ]);
    }

    function diffEuros(a, b) {
      var d = centimes(b - a);
      return (d > 0 ? "+" : "") + EA.euros(d);
    }

    var tbody = el("tbody", null, [
      ligne("Chiffre d’affaires HT", EA.euros(r.ca), EA.euros(r.ca), EA.euros(0), false),
      ligne("Charges professionnelles réelles décaissées", EA.euros(r.chargesEuros), EA.euros(r.chargesEuros), EA.euros(0), false),
      ligne("Déduction fiscale (abattement " + r.abattementTaux + NBSP + "% vs charges réelles)", EA.euros(r.micro.abattement), EA.euros(r.chargesEuros), diffEuros(r.micro.abattement, r.chargesEuros), false),
      ligne("Cotisations sociales estimées (indicatif)", EA.euros(r.micro.cotisations), EA.euros(r.reel.cotisations), diffEuros(r.micro.cotisations, r.reel.cotisations), false),
      ligne("Base imposable à l’impôt sur le revenu", EA.euros(r.micro.baseIr), EA.euros(r.reel.baseIr), diffEuros(r.micro.baseIr, r.reel.baseIr), false),
      ligne(r.versementLiberatoire ? "Impôt sur le revenu (VL " + EA.pct(r.vlTaux) + " vs barème 2026)" : "Impôt sur le revenu estimé (barème 2026)", EA.euros(r.micro.ir), EA.euros(r.reel.ir), diffEuros(r.micro.ir, r.reel.ir), false),
      ligne("Total prélèvements obligatoires (social + IR)", EA.euros(r.micro.totalPrelevements), EA.euros(r.reel.totalPrelevements), diffEuros(r.micro.totalPrelevements, r.reel.totalPrelevements), false),
      ligne("Revenu net disponible annuel", EA.euros(r.micro.netAnnuel), EA.euros(r.reel.netAnnuel), diffEuros(r.micro.netAnnuel, r.reel.netAnnuel), true),
      ligne("Revenu net disponible mensuel", EA.euros(r.micro.netMensuel), EA.euros(r.reel.netMensuel), diffEuros(r.micro.netMensuel, r.reel.netMensuel), false)
    ]);

    var table = el("table", null, [
      el("caption", { textContent: "Comparaison chiffrée Micro-entreprise vs Régime réel (" + r.libelleActivite + ")" }),
      el("thead", null, [
        el("tr", null, [
          el("th", { scope: "col", textContent: "Poste annuel" }),
          el("th", { scope: "col", className: "nombre", textContent: "Micro-entreprise" }),
          el("th", { scope: "col", className: "nombre", textContent: "Régime réel (EI)" }),
          el("th", { scope: "col", className: "nombre", textContent: "Écart (Réel − Micro)" })
        ])
      ]),
      tbody
    ]);
    zone.appendChild(table);

    zone.appendChild(el("p", {
      className: "aide",
      textContent: "Hypothèses indicatives" + NNBSP + ": cotisations micro de " + EA.pct(r.cotisMicroTaux) +
        " du CA et cotisations TNS au réel d’environ 45" + NBSP + "% du revenu net (soit 31,03" + NBSP + "% du bénéfice avant cotisations), hors frais de comptabilité, CFE et autres revenus du foyer."
    }));

    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    var modeSel = document.getElementById("mode_charges");
    var lblCharges = document.getElementById("label_charges");
    function majLabel() {
      if (!modeSel || !lblCharges) { return; }
      lblCharges.textContent = modeSel.value === "pct"
        ? "Charges professionnelles réelles annuelles (% du CA HT)"
        : "Charges professionnelles réelles annuelles HT (€)";
    }
    if (modeSel) {
      modeSel.addEventListener("change", majLabel);
      majLabel();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        activite: document.getElementById("activite").value,
        ca: Number(String(document.getElementById("ca").value).replace(",", ".")),
        modeCharges: document.getElementById("mode_charges").value,
        charges: Number(String(document.getElementById("charges").value).replace(",", ".")),
        versementLiberatoire: document.getElementById("versement_liberatoire").checked,
        situation: document.getElementById("situation").value,
        parts: Number(String(document.getElementById("parts").value).replace(",", "."))
      }));
    });
  });

  var api = { calculer: calculer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_MICRO_REEL = api;
})();
