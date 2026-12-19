(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";

  function seuils() {
    return {
      ventes: { base: EA.c("tva_seuil_ventes").valeur, majore: EA.c("tva_seuil_majore_ventes").valeur, nom: "ventes" },
      services: { base: EA.c("tva_seuil_services").valeur, majore: EA.c("tva_seuil_majore_services").valeur, nom: "services" }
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
    return { code: code, verdict: verdict, marges: marges, alerte2027: N >= 2027 };
  }

  function lire(id) { var v = document.getElementById(id).value.replace(",", "."); return v === "" ? NaN : Number(v); }

  function rendre(r) {
    var noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand", style: "font-size:1.25rem;font-weight:700" }, r.verdict));
      if (r.code !== "pas-de-franchise") {
        noeuds.push(EA.el("table", null,
          EA.el("caption", null, "Marge restante sur l’année en cours"),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Assiette"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Avant le seuil"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Avant le seuil majoré")
          )),
          EA.el("tbody", null, r.marges.map(function (m) {
            return EA.el("tr", null,
              EA.el("th", { scope: "row" }, m.quoi.replace(/^(le|la) /, "").replace(/^./, function (x) { return x.toUpperCase(); })),
              EA.el("td", { "class": "nombre" }, EA.eurosEntiers(Math.max(0, m.avantSeuil))),
              EA.el("td", { "class": "nombre" }, EA.eurosEntiers(Math.max(0, m.avantMajore)))
            );
          }))
        ));
      }
      if (r.alerte2027) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Pour 2027, le simulateur applique les seuils vérifiés le 6" + NBSP + "décembre 2026. Aucune source officielle consultée ne fixe d’autres montants pour 2027" + NNBSP + "; vérifiez-les après la loi de finances pour 2027."));
      }
    }
    EA.remplacer(document.getElementById("resultat-contenu"), noeuds);
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  function basculer() {
    var mixte = document.getElementById("activite").value === "mixte";
    Array.prototype.forEach.call(document.querySelectorAll(".bloc-mixte"), function (el) { el.hidden = !mixte; });
  }

  document.addEventListener("DOMContentLoaded", function () {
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
  window.EA_FRANCHISE = { simuler: simuler };
})();
