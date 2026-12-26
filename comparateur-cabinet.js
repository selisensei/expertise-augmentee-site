/* Grille à remplir : plateformes agréées et outils d’IA. L’utilisateur note, la page ne contrôle aucun produit. Pure DOM, 0 cookie, 0 réseau. */
(function () {
  "use strict";
  var GRILLES = {
    pdp: {
      titre: "Plateformes agréées (PA, ex-PDP) de facturation électronique",
      fichier: "comparateur-pdp-expertise-augmentee.csv",
      criteres: [
        { id: "immat", libelle: "La plateforme est-elle immatriculée sur la liste officielle de la DGFiP (plateforme agréée, ex-PDP) ?", ref: "Art. 290 B CGI · DGFiP", poids: 15 },
        { id: "iso", libelle: "Sa certification de sécurité ISO 27001 couvre-t-elle la facturation ?", ref: "Critère de choix de la rédaction", poids: 12 },
        { id: "normes", libelle: "Reçoit-elle et émet-elle directement les formats Factur-X, UBL et CII, selon la norme AFNOR XP Z12-012 ?", ref: "Norme AFNOR XP Z12-012", poids: 12 },
        { id: "secnum", libelle: "Les données restent-elles dans l’Union européenne, chez un hébergeur qualifié SecNumCloud ou équivalent ?", ref: "Exigence de sécurité DGFiP / ANSSI", poids: 10 },
        { id: "erep", libelle: "Transmet-elle toutes les données de vente à l’administration (e-reporting : particuliers, international, encaissements) ?", ref: "Réforme 2026–2027 · DGFiP", poids: 10 },
        { id: "erp", libelle: "Se connecte-t-elle directement à votre logiciel comptable et au logiciel de gestion du client ?", ref: "Intégration des flux du cabinet", poids: 12 },
        { id: "archivage", libelle: "Garde-t-elle les factures 10 ans avec valeur de preuve, et pouvez-vous les récupérer en partant ?", ref: "Art. L.123-22 C. com.", poids: 10 },
        { id: "paf", libelle: "Suit-elle chaque étape de la facture, pour la piste d’audit fiable ?", ref: "Art. 289 VII CGI", poids: 8 },
        { id: "sla", libelle: "S’engage-t-elle sur sa disponibilité, avec une assistance dédiée aux cabinets ?", ref: "Continuité de service", poids: 6 },
        { id: "tarif", libelle: "Le prix est-il clair : nombre de factures, plusieurs dossiers, aucun surcoût caché ?", ref: "Transparence contractuelle", poids: 5 }
      ]
    },
    ia: {
      titre: "Outils d’IA pour un cabinet",
      fichier: "comparateur-outils-ia-expertise-augmentee.csv",
      criteres: [
        { id: "no_train", libelle: "Le contrat interdit-il d’entraîner l’outil avec les données de vos clients ?", ref: "Secret professionnel · RGPD", poids: 16 },
        { id: "ue_dpa", libelle: "Les données restent-elles dans l’Union européenne, avec un accord de sous-traitance RGPD signé ?", ref: "Art. 28 RGPD · CNIL", poids: 14 },
        { id: "ai_act", libelle: "Sa documentation répond-elle au règlement européen sur l’IA (transparence, article 50 ; maîtrise, article 4) ?", ref: "Règlement (UE) 2024/1689, modifié par (UE) 2026/1744", poids: 12 },
        { id: "deonto", libelle: "Respecte-t-il le secret professionnel des experts-comptables et des avocats, avec des dossiers séparés ?", ref: "Ordonnance 1945 · RIN avocats", poids: 14 },
        { id: "sources", libelle: "Montre-t-il ses sources à chaque fois, avec des citations que vous pouvez vérifier ?", ref: "Maîtrise du risque d’erreur", poids: 12 },
        { id: "secu", libelle: "Chiffre-t-il les données envoyées et stockées, avec une certification ISO 27001 ou SecNumCloud ?", ref: "Recommandations ANSSI / CNIL", poids: 10 },
        { id: "sso", libelle: "Gère-t-il les droits de chacun, la connexion renforcée et le journal des accès ?", ref: "Gouvernance cabinet", poids: 7 },
        { id: "retention", libelle: "Pouvez-vous réduire à zéro ou régler la durée de conservation, et tout effacer aussitôt ?", ref: "Principe de minimisation RGPD", poids: 6 },
        { id: "humain", libelle: "Est-il facile de relire, de modifier et de valider ce qu’il produit ?", ref: "Responsabilité professionnelle", poids: 5 },
        { id: "sortie", libelle: "Pouvez-vous partir avec vos données, dans un format courant et sans blocage ?", ref: "Indépendance du cabinet", poids: 4 }
      ]
    }
  };
  var LIBELLES_NOTE = { "0": "Non, ou à vérifier (0)", "1": "En partie (1)", "2": "Prouvé (2)" };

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
    return score >= 80 ? "Score élevé\u202f: relisez les points encore à vérifier" : (score >= 50 ? "Plusieurs points à éclaircir" : "Score faible, ou grille à compléter");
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
        sel.setAttribute("aria-label", c.libelle + " Solution " + String.fromCharCode(65 + colIdx));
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
