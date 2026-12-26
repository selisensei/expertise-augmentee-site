/* Duel réglable en haut de trois comparatifs. Les montants viennent des moteurs des simulateurs, jamais d'ici.
   La page porte déjà l'exemple de départ : sans script, il reste affiché et le réglage reste caché. Pure DOM, 0 cookie, 0 réseau. */
(function () {
  "use strict";
  var NN = "\u202f";

  function euro(n) { return (n < 0 ? "−" : "") + String(Math.floor(Math.abs(n) + 0.5)).replace(/\B(?=(\d{3})+$)/g, NN) + NN + "€"; }
  function arrondi(n) { return Math.floor(n + 0.5); }

  function cote(cle, phrase, net, parts) { return { cle: cle, phrase: phrase, net: net, parts: parts }; }

  /* Le moteur applique une seule tranche. Si la part imposable des dividendes est plus large que cette tranche, une partie passe
     forcément dans la suivante, quels que soient les autres revenus : renvoie le taux suivant, sinon 0. */
  function suivante(imposable, taux) {
    var c = window.EA_DONNEES.constantes, rang = { 11: 1, 30: 2, 41: 3 }[taux];
    if (!rang) { return 0; }
    var large = c["ir_tranche_" + (rang + 1) + "_max"].valeur - c["ir_tranche_" + rang + "_max"].valeur;
    return imposable > large ? { 11: 30, 30: 41, 41: 45 }[taux] : 0;
  }

  /* valeur : le réglage ; choix : la tranche d'impôt, pour les dividendes seulement. */
  var CALCULS = {
    statuts: function (valeur) {
      var charges = Math.round(valeur * 0.15), r = window.EA_STATUTS.comparerStatuts(valeur, charges, "bnc", 1, null);
      function un(cle, phrase) { return cote(cle, phrase, r[cle].netDisponible, [r[cle].cotisations, r[cle].ir, charges]); }
      return { total: valeur, champs: { ca_ht: valeur, charges: charges }, cotes: [un("sasu", "la SASU"), un("eurl", "l’EURL")] };
    },
    dividendes: function (valeur, choix) {
      function un(option, phrase) {
        var r = window.EA_REM_DIV.calculer({ benefice: valeur, statut: "sasu", partRemuneration: 0, optionFiscale: option, tmi: choix,
          tauxReduitIS: true, capital: 10000 }).choix;
        return cote(option, phrase, r.netDisponible, [r.psDiv, r.irDiv, r.is]);
      }
      var cotes = [un("pfu", "le prélèvement forfaitaire"), un("bareme", "le barème")];
      return { total: valeur, champs: { benefice: valeur, tmi: choix }, cotes: cotes, depasse: suivante(cotes[1].parts[1] / (choix / 100), choix) };
    },
    micro: function (valeur) {
      var r = window.EA_MICRO_REEL.calculer({ activite: "bnc", ca: 65000, modeCharges: "euros", charges: valeur, versementLiberatoire: false,
        situation: "seul", parts: 1 });
      function un(cle, phrase) { return cote(cle, phrase, r[cle].netAnnuel, [r[cle].cotisations, r[cle].ir, r.chargesEuros]); }
      return { total: 65000, champs: { charges: valeur }, bascule: r.pointBasculeNetEuros,
        cotes: [un("micro", "la micro-entreprise"), un("reel", "le régime réel")] };
    }
  };

  /* Le verdict suit le calcul : égalité à moins d'un euro, sinon l'écart des deux montants affichés.
     depasse : au barème, une partie des dividendes serait taxée plus haut que dans le calcul. Le barème ne peut alors pas être donné
     gagnant ; si le prélèvement forfaitaire gagne déjà, son avance réelle est au moins celle du calcul. */
  function juger(cotes, depasse) {
    var a = cotes[0], b = cotes[1];
    if (Math.abs(a.net - b.net) < 1) { return { gagnant: null, texte: "Les deux donnent le même résultat." }; }
    var g = a.net > b.net ? a : b, p = g === a ? b : a;
    if (depasse && g.cle === "bareme") {
      return { gagnant: null, texte: "À ce niveau, impossible de trancher" + NN + ": une partie de vos dividendes passerait dans la tranche à " + depasse + NN
        + "%. Avec le barème, il vous resterait moins que le montant affiché." };
    }
    return { gagnant: g.cle, texte: "À ce niveau, " + g.phrase + " vous laisse " + (depasse ? "au moins " : "") + euro(arrondi(g.net) - arrondi(p.net)) + " de plus par an." };
  }
  function calculer(nom, valeur, choix) {
    var r = CALCULS[nom](Number(valeur), Number(choix)), v = juger(r.cotes, r.depasse);
    r.verdict = v.texte;
    r.gagnant = v.gagnant;
    return r;
  }

  var api = { calculer: calculer, juger: juger, euro: euro };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_DUEL = api; }
  if (typeof document === "undefined") { return; }

  function boot() {
    var duel = document.querySelector("[data-duel]");
    if (!duel) { return; }
    var nom = duel.getAttribute("data-duel"), curseur = duel.querySelector("input[type=range]"), champ = duel.querySelector("input[type=number]");
    var tranches = Array.prototype.slice.call(duel.querySelectorAll("[data-tranche]")), lien = duel.querySelector("a[data-scenario]");
    var verdict = duel.querySelector(".vt-verdict"), annonce = duel.querySelector(".vt-annonce"), erreur = duel.querySelector(".vt-erreur");
    var bascule = duel.querySelector(".vt-bascule"), mini = Number(curseur.min), maxi = Number(curseur.max), courant, dire;

    function part(v) { return (v - mini) / (maxi - mini); }
    function tranche() {
      var t = tranches.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0];
      return t ? Number(t.getAttribute("data-tranche")) : 30;
    }
    function rendre(valeur) {
      courant = valeur;
      var r = calculer(nom, valeur, tranche());
      r.cotes.forEach(function (c) {
        var bloc = duel.querySelector('[data-cote="' + c.cle + '"]'), x = 0;
        bloc.classList.toggle("vt-plus", r.gagnant === c.cle);
        bloc.querySelector(".vt-net").textContent = euro(c.net);
        bloc.querySelector(".vt-mention").hidden = r.gagnant !== c.cle;
        [c.net].concat(c.parts).forEach(function (m, i) {
          var large = r.total > 0 ? Math.max(0, m) / r.total * 100 : 0, rect = bloc.querySelectorAll("rect")[i];
          rect.setAttribute("x", x.toFixed(2));
          rect.setAttribute("width", large.toFixed(2));
          x += large;
          if (i) { bloc.querySelectorAll(".vt-parts b")[i - 1].textContent = euro(m); }
        });
      });
      verdict.textContent = r.verdict;
      curseur.style.setProperty("--part", Math.min(1, Math.max(0, part(valeur))) * 100 + "%");
      curseur.setAttribute("aria-valuetext", euro(valeur));
      if (bascule && r.bascule > mini && r.bascule < maxi) {
        bascule.hidden = false;
        bascule.style.setProperty("--ici", part(r.bascule));
        bascule.querySelector("b").textContent = euro(r.bascule);
      }
      var p = new URLSearchParams(lien.getAttribute("data-scenario"));
      Object.keys(r.champs).forEach(function (k) { p.set(k, String(r.champs[k])); });
      if (nom === "dividendes") { p.set("optionFiscale", r.gagnant || "pfu"); }
      lien.setAttribute("data-scenario", p.toString());
      lien.hash = "s=" + p.toString();
    }
    function regler(valeur) {
      rendre(valeur);
      clearTimeout(dire);
      dire = setTimeout(function () { annonce.textContent = verdict.textContent; }, 700);
    }
    function signaler(ok) { erreur.hidden = ok; champ.setAttribute("aria-invalid", String(!ok)); }
    curseur.addEventListener("input", function () { champ.value = curseur.value; signaler(true); regler(Number(curseur.value)); });
    champ.addEventListener("input", function () {
      var v = champ.value === "" ? NaN : Number(champ.value), ok = v >= mini && v <= maxi;
      signaler(ok);
      if (ok) { curseur.value = v; regler(v); }
    });
    tranches.forEach(function (b) {
      b.addEventListener("click", function () {
        tranches.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        regler(courant);
      });
    });
    /* Le navigateur peut rendre d'anciennes valeurs au retour sur la page : on repart de l'exemple écrit. */
    curseur.value = curseur.getAttribute("value");
    champ.value = curseur.value;
    rendre(Number(curseur.value));
    duel.querySelector("[data-reglage]").hidden = false;
    duel.hidden = false;
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else { boot(); }
})();
