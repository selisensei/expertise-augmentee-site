/* Utilitaires partagés par les outils. Aucune requête réseau : les données viennent de donnees.js. */
(function () {
  "use strict";
  var D = typeof window !== "undefined" ? window.EA_DONNEES : null;
  var NBSP = " ";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  function c(cle) {
    var v = D && D.constantes[cle];
    if (!v) { throw new Error("Constante absente de donnees.json : " + cle); }
    return v;
  }
  /* Borne technique commune, sans rapport avec un plafond fiscal. Laisser de la
     marge aux produits et aux conversions en centimes des simulateurs. */
  function limiteSaisie(x) {
    return Number.isFinite(x) && Math.abs(x) < 1e12 ? "" : "Limite du calcul. Saisissez au plus 12 chiffres avant la virgule.";
  }
  function nombre(x, decimales) {
    return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(x);
  }
  function euros(x) { return nombre(x, 2) + NBSP + "€"; }
  function eurosEntiers(x) { return nombre(Math.abs(x) < 0.5 ? 0 : x, 0) + NBSP + "€"; }
  function pct(x) { return nombre(x, 2) + NBSP + "%"; }
  function dateIso(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dateTexte(d) {
    if (typeof d === "string") { d = dateIso(d); }
    var j = d.getDate();
    return (j === 1 ? "1er" : String(j)) + NBSP + MOIS[d.getMonth()] + " " + d.getFullYear();
  }
  /* « ( » ne reste jamais seul en fin de ligne : les libellés des données sont écrits avec des espaces simples. */
  function coller(s) { return String(s).replace(/« /g, "«" + NBSP).replace(/ »/g, NBSP + "»"); }
  function echapper(s) {
    return coller(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch]; });
  }
  function vider(noeud) {
    if (!noeud) { return noeud; }
    if (typeof noeud.textContent !== "undefined") { noeud.textContent = ""; }
    while (noeud.firstChild) { noeud.removeChild(noeud.firstChild); }
    return noeud;
  }
  function ajouterEnfant(parent, enfant) {
    if (enfant === null || enfant === undefined || enfant === false) { return; }
    if (Array.isArray(enfant)) {
      enfant.forEach(function (x) { ajouterEnfant(parent, x); });
      return;
    }
    if (typeof enfant === "string" || typeof enfant === "number") {
      parent.appendChild(document.createTextNode(coller(enfant)));
    } else {
      parent.appendChild(enfant);
    }
  }
  function el(tag, attrs) {
    var noeud = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) { return; }
        if (k === "class" || k === "className") { noeud.className = String(v); }
        else { noeud.setAttribute(k, v === true ? "" : String(v)); }
      });
    }
    if (arguments.length === 3 && (typeof arguments[2] === "string" || typeof arguments[2] === "number")) {
      noeud.textContent = coller(arguments[2]);
    } else {
      for (var i = 2; i < arguments.length; i += 1) {
        ajouterEnfant(noeud, arguments[i]);
      }
    }
    return noeud;
  }
  function remplacer(zone) {
    vider(zone);
    for (var i = 1; i < arguments.length; i += 1) {
      ajouterEnfant(zone, arguments[i]);
    }
    return zone;
  }
  function citation(cle) {
    var v = c(cle);
    return "Source" + NBSP + ": <a href=\"" + echapper(v.source_url) + "\">" + echapper(v.source_titre) + "</a>, vérifié le " + dateTexte(v.verifie_le) + ".";
  }
  function noeudsCitation(cle) {
    var v = c(cle);
    return [
      "Source" + NBSP + ": ",
      el("a", { href: v.source_url }, v.source_titre),
      ", vérifié le " + dateTexte(v.verifie_le) + "."
    ];
  }
  function valeurTexte(cle) {
    var v = c(cle);
    /* Barème ou fraction : la constante porte elle-même le texte de sa valeur. */
    if (typeof v.texte === "string") { return v.texte; }
    if (v.unite === "%") { return pct(v.valeur); }
    if (v.unite === "€") { return v.valeur % 1 !== 0 ? nombre(v.valeur, 2) + NBSP + "€" : v.valeur >= 1000 ? eurosEntiers(v.valeur) : nombre(v.valeur, 0) + NBSP + "€"; }   /* 12,51 € reste 12,51 € */
    if (v.unite === "date") { return dateTexte(v.valeur); }
    if (v.unite === "points") { return nombre(v.valeur, 0) + NBSP + "points"; }
    if (typeof v.valeur === "boolean") { return v.valeur ? "oui" : "non"; }
    return String(v.valeur);
  }
  /* Remplit les éléments marqués data-valeur="cle" et data-source="cle", puis la liste des sources. */
  function remplir() {
    if ((!D || !D.constantes) && document.getElementById("alerte-calcul")) { return; }
    Array.prototype.forEach.call(document.querySelectorAll("[data-valeur]"), function (noeud) { noeud.textContent = valeurTexte(noeud.getAttribute("data-valeur")); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-source]"), function (noeud) {
      if (typeof document.createElement === "function" && typeof noeud.appendChild === "function") {
        remplacer(noeud, noeudsCitation(noeud.getAttribute("data-source")));
      }
    });
    var liste = document.getElementById("liste-sources");
    if (liste) {
      var cles = liste.getAttribute("data-cles").split(/\s+/);
      var series = liste.getAttribute("data-semestres");
      if (series) {
        series.split(" ").forEach(function (type) {
          var references = tauxParSemestre(type);
          Object.keys(references).forEach(function (s) {
            if (cles.indexOf(references[s]) === -1) { cles.push(references[s]); }
          });
        });
      }
      var bilan = verification(cles, aujourdhui());
      var titre = document.getElementById("titre-sources");
      if (titre && bilan.verifie_le) { titre.textContent = "Sources vérifiées " + datesVerification(bilan); }
      if (typeof document.createElement === "function" && typeof liste.appendChild === "function") {
        var parDocument = liste.getAttribute("data-par-document") !== null, groupes = {};
        cles.forEach(function (k) { var g = c(k).source_url + " " + c(k).verifie_le; (groupes[g] = groupes[g] || []).push(k); });
        /* « data-par-document » : le document une fois, puis chaque valeur qu’il donne. */
        remplacer(liste, parDocument ? Object.keys(groupes).map(function (g) {
          return el("li", null, noeudsCitation(groupes[g][0]).slice(1), el("ul", null, groupes[g].map(function (k) {
            return el("li", null, c(k).libelle + NBSP + ": ", el("strong", null, valeurTexte(k)));
          })));
        }) : cles.map(function (k) {
          var v = c(k);
          return el("li", null, el("strong", null, v.libelle), NBSP + ": " + valeurTexte(k) + ". ", noeudsCitation(k));
        }));
      }
      afficherVerification(bilan);
    }
  }
  function aujourdhui() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  /* Ce que la page dit de ses valeurs : la vérification la plus ancienne et, pour chaque série datée dans donnees.json
     (valable_du, valable_jusqu_au), sa période la plus récente. Au-delà de cette période, la page le dit. */
  function verification(cles, jour) {
    var verifie = null, derniere = null, series = {};
    cles.forEach(function (k) {
      var v = c(k);
      if (/^\d{4}-\d{2}-\d{2}$/.test(v.verifie_le || "")) {
        if (!verifie || v.verifie_le < verifie) { verifie = v.verifie_le; }
        if (!derniere || v.verifie_le > derniere) { derniere = v.verifie_le; }
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.valable_jusqu_au || "")) { return; }
      var serie = k.replace(/_\d{4}(_.*)?$/, "");
      if (!series[serie] || v.valable_jusqu_au > c(series[serie]).valable_jusqu_au) { series[serie] = k; }
    });
    var periodes = Object.keys(series).sort().map(function (s) {
      var v = c(series[s]);
      return { cle: series[s], libelle: v.libelle, fin: v.valable_jusqu_au, depassee: jour > v.valable_jusqu_au };
    });
    return { verifie_le: verifie, derniere: derniere, periodes: periodes, depassee: periodes.some(function (p) { return p.depassee; }) };
  }
  function datesVerification(r) {
    if (!r.derniere || r.derniere === r.verifie_le) { return "le " + dateTexte(r.verifie_le); }
    return "entre le " + dateTexte(r.verifie_le) + " et le " + dateTexte(r.derniere);
  }
  function texteVerification(r) {
    var h = r.verifie_le ? "<p class=\"aide\">Valeurs vérifiées " + datesVerification(r) + ".</p>" : "";
    r.periodes.forEach(function (p) {
      if (p.depassee) {
        h += "<p class=\"alerte\" role=\"alert\"><strong>Valeur peut-être dépassée" + NBSP + ":</strong> " + echapper(p.libelle) +
          ", valable jusqu’au " + dateTexte(p.fin) + ". La valeur suivante n’est pas encore dans les données de cet outil" + NBSP +
          ": pour une date postérieure au " + dateTexte(p.fin) + ", ne vous fiez pas au résultat et vérifiez la valeur en vigueur sur la source officielle.</p>";
      } else {
        h += "<p class=\"aide\">" + echapper(p.libelle) + NBSP + ": valable jusqu’au " + dateTexte(p.fin) + ".</p>";
      }
    });
    return h;
  }
  function noeudsVerification(r) {
    var noeuds = [];
    if (r.verifie_le) {
      noeuds.push(el("p", { "class": "aide" }, "Valeurs vérifiées " + datesVerification(r) + "."));
    }
    r.periodes.forEach(function (p) {
      if (p.depassee) {
        noeuds.push(el("p", { "class": "alerte", role: "alert" },
          el("strong", null, "Valeur peut-être dépassée" + NBSP + ":"),
          " " + p.libelle + ", valable jusqu’au " + dateTexte(p.fin) +
          ". La valeur suivante n’est pas encore dans les données de cet outil" + NBSP +
          ": pour une date postérieure au " + dateTexte(p.fin) +
          ", ne vous fiez pas au résultat et vérifiez la valeur en vigueur sur la source officielle."
        ));
      } else {
        noeuds.push(el("p", { "class": "aide" }, p.libelle + NBSP + ": valable jusqu’au " + dateTexte(p.fin) + "."));
      }
    });
    return noeuds;
  }
  function afficherVerification(r) {
    var zone = document.getElementById("verification");
    if (!zone) { return; }
    if (typeof document.createElement === "function" && typeof zone.appendChild === "function") {
      remplacer(zone, noeudsVerification(r));
    } else {
      zone.innerHTML = texteVerification(r);
    }
    var contenu = document.getElementById("resultat-contenu");
    /* Période dépassée : l'avertissement passe avant le résultat. */
    if (r.depassee && contenu && contenu.parentNode === zone.parentNode) { zone.parentNode.insertBefore(zone, contenu); }
  }
  function tauxParSemestre(prefixe) {
    var refs = {};
    Object.keys(D.constantes).sort().forEach(function (cle) {
      var m = /^(taux_legal_pro|taux_legal_part|bce_refi)_(\d{4})_s([12])$/.exec(cle);
      if (!m || m[1].split("_").pop() !== prefixe) { return; }
      var v = D.constantes[cle];
      if (!v || !Number.isFinite(v.valeur) || v.unite !== "%" || !/^https:\/\/\S+$/.test(v.source_url) ||
          !v.source_titre || !/^\d{4}-\d{2}-\d{2}$/.test(v.verifie_le) ||
          !Number.isFinite(Date.parse(v.verifie_le)) || new Date(v.verifie_le).toISOString().slice(0, 10) !== v.verifie_le) { return; }
      refs[m[2] + "-" + m[3]] = cle;
    });
    return refs;
  }
  /* Les pages construites gardent les deux colonnes fermées tant que le calcul
     ne peut pas démarrer. Les compléments (images, export) restent facultatifs. */
  function attendreCalcul() {
    var alerte = document.getElementById("alerte-calcul");
    if (!alerte) { return; }
    var atelier = alerte.parentElement;
    var principal = atelier.getAttribute("data-outil") + ".js";
    var requis = alerte.getAttribute("data-moteurs").split(" ");
    function verifier(e) {
      if (e.target.tagName !== "SCRIPT" || (e.target.getAttribute("src") || "").split("?")[0] !== principal) { return; }
      document.removeEventListener("load", verifier, true);
      document.removeEventListener("error", verifier, true);
      if (e.type === "error" || !D || !D.constantes || !requis.every(function (nom) { return !!window[nom]; })) {
        atelier.style.minHeight = "0";   // la place gardée pour le formulaire ne sert plus
        alerte.textContent = "Le calcul n’a pas pu démarrer. Rechargez la page pour réessayer. La méthode reste accessible plus bas.";
        return;
      }
      alerte.hidden = true;
      atelier.querySelector(".atelier-col-saisie").hidden = false;
      atelier.querySelector(".atelier-col-resultat").hidden = false;
    }
    document.addEventListener("load", verifier, true);
    document.addEventListener("error", verifier, true);
  }
  if (typeof document !== "undefined" && document.currentScript) { attendreCalcul(); }
  var EA = { limiteSaisie: limiteSaisie, tauxParSemestre: tauxParSemestre, c: c, nombre: nombre, euros: euros, eurosEntiers: eurosEntiers, pct: pct, dateIso: dateIso, dateTexte: dateTexte, echapper: echapper, vider: vider, el: el, remplacer: remplacer, citation: citation, valeurTexte: valeurTexte, remplir: remplir, verification: verification, texteVerification: texteVerification };
  if (typeof window !== "undefined") { window.EA = EA; }
  if (typeof module !== "undefined" && module.exports) { module.exports = EA; }
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") { document.addEventListener("DOMContentLoaded", remplir); }
})();
