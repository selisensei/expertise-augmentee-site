/* Grille à remplir : plateformes agréées et outils d’IA. L’utilisateur note, la page ne contrôle aucun produit. Pure DOM, 0 cookie, 0 réseau. */
(function () {
  "use strict";
  var GRILLES = {
    pdp: {
      titre: "Grille d’évaluation — Plateformes Agréées (PA / PDP)",
      fichier: "comparateur-pdp-expertise-augmentee.csv",
      criteres: [
        { id: "immat", libelle: "Immatriculation active à l’annuaire officiel DGFiP (PA / ex-PDP)", ref: "Art. 290 B CGI · DGFiP", poids: 15 },
        { id: "iso", libelle: "Certification ISO 27001 couvrant le périmètre de facturation", ref: "Critère de choix de la rédaction", poids: 12 },
        { id: "normes", libelle: "Prise en charge native Factur-X, UBL, CII et norme AFNOR XP Z12-012", ref: "Norme AFNOR XP Z12-012", poids: 12 },
        { id: "secnum", libelle: "Hébergement Union européenne et qualification SecNumCloud / équivalent", ref: "Exigence sécurité DGFiP / ANSSI", poids: 10 },
        { id: "erep", libelle: "Gestion complète du e-reporting (B2C, international, encaissements)", ref: "Réforme 2026–2027 · DGFiP", poids: 10 },
        { id: "erp", libelle: "Connecteurs natifs avec l’outil de production comptable et l’ERP client", ref: "Intégration flux cabinet", poids: 12 },
        { id: "archivage", libelle: "Archivage à valeur probante (10 ans) et réversibilité contractuelle", ref: "Art. L.123-22 C. com.", poids: 10 },
        { id: "paf", libelle: "Traçabilité des statuts de cycle de vie et piste d’audit fiable (PAF)", ref: "Art. 289 VII CGI", poids: 8 },
        { id: "sla", libelle: "Engagements de disponibilité (SLA) et support dédié aux cabinets", ref: "Continuité de service", poids: 6 },
        { id: "tarif", libelle: "Lisibilité tarifaire (volume factures, multi-dossiers, sans surcoût caché)", ref: "Transparence contractuelle", poids: 5 }
      ]
    },
    ia: {
      titre: "Grille d’évaluation : outils d’IA pour un cabinet",
      fichier: "comparateur-outils-ia-expertise-augmentee.csv",
      criteres: [
        { id: "no_train", libelle: "Engagement contractuel de zéro réentraînement sur les données clients", ref: "Secret professionnel · RGPD", poids: 16 },
        { id: "ue_dpa", libelle: "Hébergement dans l’UE et accord de sous-traitance RGPD (DPA) signé", ref: "Art. 28 RGPD · CNIL", poids: 14 },
        { id: "ai_act", libelle: "Documentation compatible AI Act (transparence art. 50, maîtrise art. 4)", ref: "Règlement (UE) 2024/1689, modifié par (UE) 2026/1744", poids: 12 },
        { id: "deonto", libelle: "Compatibilité avec le secret professionnel (OEC / CNB) et cloisonnement dossiers", ref: "Ordonnance 1945 · RIN avocats", poids: 14 },
        { id: "sources", libelle: "Traçabilité systématique des sources et vérification exacte des citations", ref: "Maîtrise du risque d’erreur", poids: 12 },
        { id: "secu", libelle: "Chiffrement en transit/au repos et certification ISO 27001 / SecNumCloud", ref: "Recommandations ANSSI / CNIL", poids: 10 },
        { id: "sso", libelle: "Gestion fine des droits, authentification forte (SSO/MFA) et journaux d’audit", ref: "Gouvernance cabinet", poids: 7 },
        { id: "retention", libelle: "Durée de conservation nulle ou paramétrable avec purge immédiate", ref: "Principe de minimisation RGPD", poids: 6 },
        { id: "humain", libelle: "Revue humaine facilitée (export modifiable, suivi des validations)", ref: "Responsabilité professionnelle", poids: 5 },
        { id: "sortie", libelle: "Réversibilité, export standard et absence de verrouillage propriétaire", ref: "Indépendance du cabinet", poids: 4 }
      ]
    }
  };
  var LIBELLES_NOTE = { "0": "Non conforme (0)", "1": "Partiel / À confirmer (1)", "2": "Conforme et justifié (2)" };

  function calculerScores(criteres, matriceNotes) {
    var totalMax = criteres.reduce(function (acc, c) { return acc + c.poids * 2; }, 0);
    return [0, 1, 2].map(function (col) {
      var pts = 0;
      criteres.forEach(function (c, rowIdx) {
        var note = Number((matriceNotes[rowIdx] && matriceNotes[rowIdx][col]) || 0);
        if (note < 0) { note = 0; }
        if (note > 2) { note = 2; }
        pts += note * c.poids;
      });
      return totalMax > 0 ? Math.round((pts / totalMax) * 100) : 0;
    });
  }

  /* Points à lever avant de regarder le score. Pour l’IA, c’est un choix de la rédaction, pas une liste officielle. */
  var INDISPENSABLES = { pdp: ["immat"], ia: ["ue_dpa", "no_train", "deonto"] };
  function niveau(mode, matriceNotes, col, score) {
    var criteres = (GRILLES[mode] || GRILLES.pdp).criteres;
    function note(i) { return Number((matriceNotes[i] && matriceNotes[i][col]) || 0); }
    if (!criteres.some(function (c, i) { return note(i) > 0; })) { return "À remplir"; }
    if (criteres.some(function (c, i) { return INDISPENSABLES[mode === "ia" ? "ia" : "pdp"].indexOf(c.id) !== -1 && note(i) !== 2; })) {
      return mode === "ia" ? "Point à confirmer avant d’y mettre des dossiers clients"
        : "Immatriculation à confirmer sur la liste officielle. Sans elle, cette solution doit passer par une plateforme agréée.";
    }
    return score >= 80 ? "Score élevé\u202f: relisez les points encore à confirmer" : (score >= 50 ? "Plusieurs points à éclaircir" : "Grille incomplète ou score faible");
  }

  function echapperCsv(val) {
    var s = String(val == null ? "" : val).replace(/\r\n|\r|\n/g, " ").trim();
    if (/[;"\r\n]/.test(s)) { return '"' + s.replace(/"/g, '""') + '"'; }
    return s;
  }

  function genererCsvComparateur(mode, noms, matriceNotes) {
    var g = GRILLES[mode] || GRILLES.pdp;
    var scores = calculerScores(g.criteres, matriceNotes);
    var lignes = [
      ["Critère", "Référence", "Poids", noms[0], noms[1], noms[2]].map(echapperCsv).join(";")
    ];
    g.criteres.forEach(function (c, idx) {
      var nRow = matriceNotes[idx] || [0, 0, 0];
      lignes.push([
        c.libelle,
        c.ref,
        String(c.poids),
        LIBELLES_NOTE[String(nRow[0])] || "0",
        LIBELLES_NOTE[String(nRow[1])] || "0",
        LIBELLES_NOTE[String(nRow[2])] || "0"
      ].map(echapperCsv).join(";"));
    });
    lignes.push(["Score pondéré (/ 100)", "", "100", scores[0] + " / 100", scores[1] + " / 100", scores[2] + " / 100"].map(echapperCsv).join(";"));
    return "\uFEFF" + lignes.join("\r\n") + "\r\n";
  }

  var api = { GRILLES: GRILLES, calculerScores: calculerScores, niveau: niveau, genererCsvComparateur: genererCsvComparateur };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_COMPARATEUR = api; }
  if (typeof document === "undefined") { return; }

  var tbody = document.getElementById("comp-tbody");
  var caption = document.getElementById("comp-caption");
  var scoresBox = document.getElementById("comp-scores");
  var inputsNoms = [0, 1, 2].map(function (i) { return document.getElementById("cand-" + i); });
  var thNoms = [0, 1, 2].map(function (i) { return document.getElementById("th-cand-" + i); });
  var modeBtns = Array.prototype.slice.call(document.querySelectorAll("button[data-comp-mode]"));
  var btnImpr = document.getElementById("comp-imprimer");
  var btnCsv = document.getElementById("comp-csv");
  var btnReset = document.getElementById("comp-reset");
  if (!tbody || !scoresBox) { return; }

  var modeActif = "pdp";
  var etat = {
    pdp: GRILLES.pdp.criteres.map(function () { return [0, 0, 0]; }),
    ia: GRILLES.ia.criteres.map(function () { return [0, 0, 0]; })
  };

  function lireNoms() {
    return inputsNoms.map(function (inp, i) {
      var v = inp && inp.value ? inp.value.trim() : "";
      return v || ("Solution " + String.fromCharCode(65 + i));
    });
  }

  function majSynthese() {
    var g = GRILLES[modeActif];
    var noms = lireNoms();
    thNoms.forEach(function (th, i) { if (th) { th.textContent = noms[i]; } });
    var scores = calculerScores(g.criteres, etat[modeActif]);
    scoresBox.replaceChildren();
    noms.forEach(function (nom, i) {
      var carte = document.createElement("div");
      carte.className = "comp-score-carte";
      var titre = document.createElement("span");
      titre.textContent = nom;
      var val = document.createElement("strong");
      val.textContent = scores[i] + " / 100";
      var niv = document.createElement("span");
      niv.className = "note";
      niv.textContent = niveau(modeActif, etat[modeActif], i, scores[i]);
      carte.append(titre, val, niv);
      scoresBox.appendChild(carte);
    });
  }

  function construireTableau() {
    var g = GRILLES[modeActif];
    if (caption) { caption.textContent = g.titre; }
    tbody.replaceChildren();
    g.criteres.forEach(function (c, rowIdx) {
      var tr = document.createElement("tr");
      var tdLib = document.createElement("td");
      var strong = document.createElement("strong");
      strong.textContent = c.libelle;
      var br = document.createElement("br");
      var ref = document.createElement("span");
      ref.className = "note";
      ref.textContent = c.ref;
      tdLib.append(strong, br, ref);
      var tdPoids = document.createElement("td");
      tdPoids.className = "val";
      tdPoids.textContent = String(c.poids);
      tr.append(tdLib, tdPoids);

      [0, 1, 2].forEach(function (colIdx) {
        var td = document.createElement("td");
        var sel = document.createElement("select");
        sel.setAttribute("aria-label", c.libelle + " — colonne " + (colIdx + 1));
        ["0", "1", "2"].forEach(function (val) {
          var opt = document.createElement("option");
          opt.value = val;
          opt.textContent = LIBELLES_NOTE[val];
          if (String(etat[modeActif][rowIdx][colIdx]) === val) { opt.selected = true; }
          sel.appendChild(opt);
        });
        sel.addEventListener("change", function () {
          etat[modeActif][rowIdx][colIdx] = Number(sel.value);
          majSynthese();
        });
        td.appendChild(sel);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    majSynthese();
  }

  modeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      modeActif = btn.getAttribute("data-comp-mode") || "pdp";
      modeBtns.forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      construireTableau();
    });
  });
  inputsNoms.forEach(function (inp) {
    if (inp) { inp.addEventListener("input", majSynthese); }
  });
  if (btnImpr) { btnImpr.addEventListener("click", function () { window.print(); }); }
  if (btnReset) {
    btnReset.addEventListener("click", function () {
      etat[modeActif] = GRILLES[modeActif].criteres.map(function () { return [0, 0, 0]; });
      construireTableau();
    });
  }
  if (btnCsv) {
    btnCsv.addEventListener("click", function () {
      var csv = genererCsvComparateur(modeActif, lireNoms(), etat[modeActif]);
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = GRILLES[modeActif].fichier;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }
  construireTableau();
})();
