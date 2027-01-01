/* « Garder l'image » (23/12/2026) : la réponse d'un simulateur en image, avec la question, un dessin, l'année, la source et l'adresse.
   Trois temps : preparer() écrit les textes (et masque les sommes), composer() place chaque élément dans le cadre, peindre() dessine.
   Les deux premiers sont des fonctions pures, essayées avec Node. Aucune requête d'envoi, rien d'enregistré sur le site. */
(function () {
  "use strict";
  var enNode = typeof module !== "undefined" && module.exports;
  var F = enNode ? require("./figures-simulateur.js") : window.EA_FIGURES;
  var L = enNode ? require("./lecture-simulateur.js") : window.EA_LECTURE;
  var EA = enNode ? require("./commun.js") : window.EA;

  var FORMATS = {
    carre: { l: 1080, h: 1080, marge: 72, min: 25, nom: "Carré" },
    large: { l: 1200, h: 627, marge: 48, min: 20, nom: "Large" }
  };
  /* Ces outils peuvent contenir le nom ou le numéro d'un tiers, ou un document entier : jamais d'image. */
  var EXCLUS = ["controle-fec", "numero-tva-siren", "facture-impayee", "generateur-clause-ia", "mentions-tva-2027"];
  /* La source la plus proche de la réponse, quand ce n'est pas la première de la liste de l'outil. */
  var SOURCES = {   /* même table que CLE_PRINCIPALE (ea_media/site_public.py) : la page et l’image citent la même source */
    "cession-titres-plus-value": "cession_abattement_2_ans",
    "comparateur-statut-dirigeant": "micro_cotisations_services",
    "controleur-mentions-facture": "facture_amende_commerciale_pm",
    "diagnostic-csrd": "csrd_omnibus_salaries",
    "indemnite-licenciement": "licenciement_diviseur_10_ans",
    "micro-vs-reel": "micro_abattement_ventes",
    "remuneration-dividendes": "pfu_taux_global",
    "rupture-conventionnelle": "rupture_delai_retractation_jours",
    "revision-loyer-commercial": "loyer_commercial_revision_triennale_ans",
    "salaire-brut-net-employeur": "ir_tranche_1_max",
    "taille-entreprise": "cac_seuil_bilan"
  };
  /* Ce seuil se calcule avec les seuls chiffres saisis : citer un texte officiel serait trompeur. */
  var SANS_TEXTE = { "seuil-rentabilite-bfr": "calcul fait avec les seuls chiffres saisis, sans taux officiel" };
  var SITE = "expertise-augmentee.fr", CACHE = "•••\u00a0€";

  function plat(t) { return String(t === undefined || t === null ? "" : t).replace(/[ \t\r\n]+/g, " ").trim(); }

  /* Toute somme en euros devient « ••• € » : signe, espaces de milliers, centimes, k€, M€, « millions d’euros ». Les pourcentages et les dates restent. */
  var NOMBRE = "[-−–+]?[ \\u00a0\\u202f]?\\d(?:[ \\u00a0\\u202f.,]?\\d)*";
  var SOMME = new RegExp(NOMBRE + "[ \\u00a0\\u202f]*(?:k|K|M|Md|Mds|milliers?|millions?|milliards?)?[ \\u00a0\\u202f]*(?:d[’'])?(?:€|euros?\\b|EUR\\b)", "g");
  var AVANT = new RegExp("(" + NOMBRE + ")([ \\u00a0\\u202f]+(?:et|à|ou|sur)[ \\u00a0\\u202f]+|[ \\u00a0\\u202f]*[–-][ \\u00a0\\u202f]*)(?=•••)", "g");
  function masquer(texte) {
    return plat(texte)
      .replace(SOMME, function (m) { return (/^[ \u00a0\u202f]/.test(m) ? m.charAt(0) : /^[-−–+]/.test(m) ? m.charAt(0) : "") + CACHE; })
      /* « de 1 000 à 2 000 € » : la première borne n'a pas de signe euro. Une année (quatre chiffres collés) reste. */
      .replace(AVANT, function (m, n, mot) { return /^\s*(19|20)\d\d$/.test(n) ? m : (/^\s/.test(n) ? n.charAt(0) : "") + CACHE + mot; });
  }
  function enEuros(texte) { return /(?:€|euros?)\s*$/.test(plat(texte)); }

  function ecriture(spec) { return spec.format || function (x) { return EA.eurosEntiers(Math.round(x)); }; }

  /* Une somme publique (tranche, forfait, plafond) à côté d'une somme cachée la ferait deviner par simple proportion. */
  function voisinPublic(valeurs, publics) {
    return publics === true || valeurs.some(function (v) { return (publics || []).some(function (p) { return Math.abs(p - v) < 0.5; }); });
  }

  /* Bénéfice au-dessus du plafond : la part d'impôt à taux réduit est la même pour toutes les sociétés, sa proportion donnerait le bénéfice. */
  function partFixe(outil, spec) {
    var f = [].concat(spec.figure || []).filter(Boolean)[0];
    return outil === "impot-societes" && Boolean(f && f.parts) && f.parts.filter(function (p) { return p.valeur > 0; }).length > 2;
  }

  /* Une figure de simulateur, tous ses textes écrits ; null si elle n'a rien à montrer. */
  function lireFigure(spec, masque, publics) {
    if (!spec) { return null; }
    var f = ecriture(spec), dire = masque ? masquer : plat, sortie = { type: spec.type, titre: dire(spec.titre) };
    if (spec.type === "repartition") {
      var parts = F.repartir(spec.parts);
      if (!parts) { return null; }
      var cachees = masque && enEuros(f(parts[0].valeur)) && voisinPublic(parts.map(function (p) { return p.valeur; }), publics);
      sortie.sansEchelle = Boolean(cachees);
      sortie.lignes = parts.map(function (p) {
        return { nom: dire(p.nom), montant: dire(f(p.valeur)), part: p.part, pct: cachees ? "" : (p.part < 1 ? "<\u00a01" : EA.nombre(p.part, 0)) + "\u00a0%" };
      });
      return sortie;
    }
    if (spec.type === "barres") {
      var max = Math.max.apply(null, spec.lignes.map(function (l) { return l.valeur; }));
      if (!(max > 0)) { return null; }
      sortie.sansEchelle = Boolean(masque && enEuros(f(max)) && voisinPublic(spec.lignes.map(function (l) { return l.valeur; }), publics));
      sortie.lignes = spec.lignes.map(function (l) { return { nom: dire(l.nom), montant: dire(f(l.valeur)), part: Math.min(100, Math.max(0, l.valeur / max * 100)), cle: Boolean(l.cle) }; });
      return sortie;
    }
    if (spec.type === "jauge") {
      var seuils = spec.seuils || [];
      if (!isFinite(spec.valeur)) { return null; }
      if (!spec.format && spec.valeur % 1 && seuils.some(function (s) { return Math.abs(s.x - spec.valeur) < 1; })) { f = EA.euros; }
      var haut = spec.max || 1.15 * Math.max.apply(null, [spec.valeur].concat(seuils.map(function (s) { return s.x; })));
      if (!(haut > 0)) { return null; }
      /* Un seuil est public : la longueur de la jauge suffirait à retrouver la somme cachée. */
      sortie.sansEchelle = Boolean(masque && enEuros(f(spec.valeur)));
      sortie.nom = dire(spec.nom || "Votre situation");
      sortie.montant = dire(f(spec.valeur));
      sortie.part = Math.min(100, Math.max(0, spec.valeur / haut * 100));
      sortie.lignes = seuils.map(function (s) {
        return { nom: dire(s.nom), montant: dire(f(s.x)), part: Math.min(100, Math.max(0, s.x / haut * 100)), passe: spec.valeur > s.x,
          etat: spec.valeur > s.x ? "dépassé" : spec.valeur === s.x ? "atteint" : sortie.sansEchelle ? "non atteint" : "encore " + dire(f(s.x - spec.valeur)) };
      });
      return sortie;
    }
    if (spec.type === "frise") {
      var jalons = F.placer(spec.jalons);
      if (!jalons) { return null; }
      sortie.lignes = jalons.map(function (j) { return { nom: dire(j.nom), montant: EA.dateTexte(j.date), part: j.x, cle: j.cle }; });
      return sortie;
    }
    if (spec.type === "colonnes") {
      var sommes = spec.colonnes.map(function (c) { return c.parts.reduce(function (s, x) { return s + x; }, 0); }), sommet = Math.max.apply(null, sommes);
      if (!(sommet > 0) || spec.colonnes.length > 40) { return null; }
      sortie.noms = spec.noms.map(dire);
      sortie.colonnes = spec.colonnes.map(function (c) {
        return { nom: dire(c.nom), parts: c.parts.map(function (x) { return { part: Math.min(100, Math.max(0, x / sommet * 100)), montant: masque && enEuros(f(x)) ? "" : dire(f(x)) }; }) };
      });
      return sortie;
    }
    if (spec.type === "parcours") {
      sortie.lignes = spec.etapes.map(function (e) { return { nom: dire(e.nom), montant: { fait: "Fait", ici: "Vous êtes ici", attente: "À venir" }[e.etat], cle: e.etat === "ici", fait: e.etat === "fait" }; });
      return sortie;
    }
    return null;
  }

  function court(x) { return Math.abs(x) >= 1000 ? EA.nombre(x / 1000, x % 1000 ? 1 : 0) + "\u00a0k€" : EA.nombre(x, 0) + "\u00a0€"; }
  function lireCourbe(c, masque) {
    if (!c || !c.series || !c.series[0] || c.series[0].points.length < 2) { return null; }
    var dire = masque ? masquer : plat, xs = c.series[0].points, ecrireX = c.formatX || court;
    var ys = [].concat.apply([], c.series.map(function (s) { return s.points.map(function (p) { return p[1]; }); }));
    var gy = L.graduations(Math.min.apply(null, ys), Math.max.apply(null, ys), 4), x0 = xs[0][0], x1 = xs[xs.length - 1][0];
    var gx = L.graduations(x0, x1, 4).filter(function (x) { return x >= x0 && x <= x1; });
    var px = Math.min(x1, Math.max(x0, c.x)), part = function (x) { return (x - x0) / (x1 - x0 || 1) * 100; };
    var haut = function (y) { return (y - gy[0]) / (gy[gy.length - 1] - gy[0] || 1) * 100; };
    return { type: "courbe", titre: dire(c.titre), axe: dire(c.axe),
      /* Montants masqués : ni graduation ni position, qui suffiraient à les retrouver. */
      gy: masque ? [] : gy.map(function (y) { return { part: haut(y), texte: court(y) }; }),
      gx: masque ? [] : gx.map(function (x) { return { part: part(x), texte: plat(ecrireX(x)) }; }),
      position: masque ? null : part(px),
      series: c.series.map(function (s) {
        var y = L.interpoler(s.points, px);
        return { nom: dire(s.nom), montant: dire(EA.eurosEntiers(Math.round(y))), y: haut(y), points: s.points.map(function (p) { return [part(p[0]), haut(p[1])]; }) };
      }) };
  }

  /* UN dessin : la première figure qui a quelque chose à montrer, sinon la courbe, sinon aucun. */
  function choisirDessin(spec, masque, publics) {
    var figures = [].concat(spec.figure || []).filter(Boolean);
    for (var i = 0; i < figures.length; i += 1) {
      var lue = lireFigure(figures[i], masque, publics);
      if (lue) { return lue; }
    }
    return lireCourbe(spec.courbe, masque);
  }

  /* L'année des règles : celle que l'outil écrit lui-même, sinon la date de la dernière vérification. Jamais devinée. */
  function regles(question, client, reponse, verifieLe) {
    var ecrit = /(?:règles|[Bb]arème(?: d’impôt)?)\s+(?:de\s+|des revenus de\s+)?(20\d\d)\b/.exec(plat(client && client.reserve) + " " + plat(reponse));
    if (ecrit) { return (ecrit[0].indexOf("des revenus de") > 0 ? "barème des revenus de " : "règles de ") + ecrit[1]; }
    var annees = (plat(question).match(/\b20\d\d\b/g) || []).filter(function (a, i, t) { return t.indexOf(a) === i; });
    if (annees.length) { return "règles de " + annees.join(" et "); }
    return verifieLe ? "règles vérifiées le " + EA.dateTexte(verifieLe) : "";
  }

  /* e : { outil, question, reponse, spec, exemple, jour, source, verifieLe, depassee, publics, masque } → les six éléments, en texte. */
  function preparer(e) {
    var dire = e.masque ? masquer : plat, euros = /€|euro/.test(e.reponse), etat = [];
    if (e.exemple) { etat.push("Exemple"); }
    etat.push(euros ? "Estimation" : "Résultat indicatif");
    etat.push(e.depassee ? "valeurs à revérifier, valables jusqu’au " + EA.dateTexte(e.depassee) : regles(e.question, e.spec.client, e.reponse, e.verifieLe));
    etat.push((euros ? "calculée le " : "établi le ") + EA.dateTexte(e.jour));
    var phrase = dire(e.spec.client && e.spec.client.titre);
    var c = { question: plat(e.question), reponse: dire(e.reponse), dessin: choisirDessin(e.spec, e.masque, partFixe(e.outil, e.spec) || e.publics),
      /* Chaque morceau reste entier : la ligne se coupe entre deux, jamais au milieu d'une date. */
      phrase: phrase, mention: etat.filter(Boolean).map(function (t) { return t.length < 48 ? t.replace(/ /g, "\u00a0") : t; }).join("\u00a0· "), source: "Source\u202f: " + plat(e.source).replace(/ (?=[:;?!»])/g, "\u00a0"), adresse: SITE };
    c.page = SITE + "/outils/" + e.outil + ".html";
    return c;
  }

  function lignesDessin(d) {
    if (!d) { return []; }
    if (d.type === "colonnes") {
      return d.colonnes.map(function (c) { return c.nom + "\u202f: " + c.parts.map(function (p, i) { return d.noms[i] + (p.montant ? " " + p.montant : ""); }).join(", "); })
        .filter(function (_t, i, t) { return t.length <= 8 || i === 0 || i === t.length - 1; });
    }
    if (d.type === "courbe") { return d.series.map(function (s) { return s.nom + "\u202f: " + s.montant; }); }
    var tete = d.type === "jauge" ? [d.nom + "\u202f: " + d.montant] : [];
    return tete.concat(d.lignes.map(function (l) {
      return d.type === "frise" ? l.montant + "\u202f: " + l.nom : l.nom + "\u202f: " + l.montant + (l.pct ? " (" + l.pct + ")" : l.etat ? ", " + l.etat : "");
    }));
  }
  function texteCopie(c) {
    return [c.question, c.reponse, c.phrase, c.dessin ? [c.dessin.titre + "\u202f:"].concat(lignesDessin(c.dessin).map(function (t) { return "– " + t; })).join("\n") : "",
      c.mention, c.source, "Le calcul\u202f: https://" + c.page].filter(Boolean).join("\n\n");
  }
  function texteRemplacement(c) {
    return [c.question, c.reponse, c.phrase, c.dessin ? c.dessin.titre + "\u202f: " + lignesDessin(c.dessin).join(" ; ") : "", c.mention, c.source, c.adresse]
      .filter(Boolean).map(function (t) { return /[.?!]$/.test(t) ? t : t + "."; }).join(" ");
  }
  function nomFichier(outil) { return "ea-" + String(outil).toLowerCase().replace(/[^a-z0-9-]/g, "") + ".png"; }

  /* ---- Placement ---- */

  /* Coupe un texte à la largeur donnée. Les espaces insécables tiennent ; un mot plus large que la ligne est coupé lettre à lettre. */
  function couper(texte, taille, graisse, largeur, mesurer) {
    var lignes = [], ligne = "";
    texte.split(" ").forEach(function (mot) {
      var essai = ligne ? ligne + " " + mot : mot;
      if (mesurer(essai, taille, graisse) <= largeur) { ligne = essai; return; }
      if (ligne) { lignes.push(ligne); ligne = ""; }
      while (mot.length > 1 && mesurer(mot, taille, graisse) > largeur) {
        var n = mot.length - 1;
        while (n > 1 && mesurer(mot.slice(0, n), taille, graisse) > largeur) { n -= 1; }
        lignes.push(mot.slice(0, n)); mot = mot.slice(n);
      }
      ligne = mot;
    });
    if (ligne) { lignes.push(ligne); }
    return lignes;
  }
  /* Lignes de longueur voisine, pour un titre : pas un mot seul en bas. */
  function equilibrer(texte, taille, graisse, largeur, mesurer) {
    var base = couper(texte, taille, graisse, largeur, mesurer), n = base.length, bas = largeur * 0.5, haut = largeur;
    if (n < 2) { return base; }
    for (var i = 0; i < 8; i += 1) {
      var milieu = (bas + haut) / 2;
      if (couper(texte, taille, graisse, milieu, mesurer).length <= n) { haut = milieu; } else { bas = milieu; }
    }
    return couper(texte, taille, graisse, haut, mesurer);
  }
  /* Trop de lignes : la dernière gardée finit par « … », la coupure se voit. */
  function limiter(lignes, max, taille, graisse, largeur, mesurer) {
    if (lignes.length <= max) { return lignes; }
    var garde = lignes.slice(0, max), fin = garde[max - 1];
    while (fin.length > 1 && mesurer(fin + "…", taille, graisse) > largeur) { fin = fin.slice(0, -1); }
    garde[max - 1] = fin.replace(/[\s,;:.]+$/, "") + "…";
    return garde;
  }

  function Bloc(mesurer) {
    var ops = [];
    return {
      ops: ops, h: 0,
      texte: function (t, x, y, taille, graisse, couleur, ancre) {
        var l = mesurer(t, taille, graisse);
        ops.push({ t: "texte", texte: t, x: ancre === "fin" ? x - l : ancre === "milieu" ? x - l / 2 : x, y: y, l: l, h: taille, taille: taille, graisse: graisse, couleur: couleur || "nuit" });
        return l;
      },
      /* Empile des lignes à partir du haut `y` ; rend la hauteur prise. */
      lignes: function (liste, x, y, taille, graisse, interligne, couleur) {
        var pas = taille * interligne, moi = this;
        liste.forEach(function (t, i) { moi.texte(t, x, y + i * pas + taille * 0.86, taille, graisse, couleur); });
        return liste.length ? (liste.length - 1) * pas + taille * 1.12 : 0;
      },
      rect: function (x, y, l, h, r, couleur, contour) { ops.push({ t: "rect", x: x, y: y, l: Math.max(0, l), h: Math.max(0, h), r: r, couleur: couleur, contour: contour }); },
      ligne: function (points, couleur, ep, tirets) { ops.push({ t: "ligne", points: points, couleur: couleur, ep: ep, tirets: tirets }); },
      rond: function (x, y, r, couleur, contour) { ops.push({ t: "rond", x: x, y: y, r: r, couleur: couleur, contour: contour }); }
    };
  }
  function decaler(ops, dx, dy) {
    return ops.map(function (o) {
      var c = {};
      Object.keys(o).forEach(function (k) { c[k] = o[k]; });
      if (c.points) { c.points = c.points.map(function (p) { return [p[0] + dx, p[1] + dy]; }); } else { c.x += dx; c.y += dy; }
      return c;
    });
  }

  var TONS = ["trajectoire", "nuit", "signal", "blanc"];
  var PLURIEL = { frise: ["autre date", "autres dates"] };

  /* Le dessin, dans une largeur donnée. k : échelle ; max : nombre de lignes gardées. */
  function dessiner(d, largeur, k, min, max, mesurer) {
    var b = Bloc(mesurer), y = 0, T = function (n) { return Math.max(min, Math.round(n * k)); };
    var tTitre = T(30), tNom = T(27), tMontant = T(28), tPetit = T(24), g = Math.round(18 * k), pastille = Math.round(tNom * 0.72);
    y += b.lignes(equilibrer(d.titre, tTitre, 750, largeur, mesurer), 0, 0, tTitre, 750, 1.22) + Math.round(20 * k);
    var lignes = (d.lignes || []).slice(0, max), reste = (d.lignes || []).length - lignes.length;

    /* Nom à gauche, montant à droite ; `retrait` laisse la place d'une pastille. */
    function rangee(nom, montant, retrait, gras, pct, lPct) {
      var lM = mesurer(montant, tMontant, 750), droite = largeur - (lPct || 0);
      var noms = couper(nom, tNom, gras ? 700 : 500, droite - lM - retrait - 20, mesurer);
      b.texte(montant, droite, y + tMontant * 0.86, tMontant, 750, "nuit", "fin");
      if (pct) { b.texte(pct, largeur, y + tMontant * 0.86, tPetit, 500, "nuit", "fin"); }
      return b.lignes(noms, retrait, y, tNom, gras ? 700 : 500, 1.2);
    }

    if (d.type === "repartition") {
      if (!d.sansEchelle) {
        var hb = Math.round(64 * k), x = 0, jeu = 5, utile = largeur - jeu * (d.lignes.length - 1);
        d.lignes.forEach(function (p, i) { var l = Math.max(5, utile * p.part / 100); l = Math.min(l, largeur - x); b.rect(x, y, l, hb, 6, TONS[i], TONS[i] === "blanc" ? "nuit" : null); x += l + jeu; });
        y += hb + g;
      }
      var lPct = Math.max.apply(null, d.lignes.map(function (p) { return p.pct ? mesurer(p.pct, tPetit, 500) + 22 : 0; }));
      lignes.forEach(function (p, i) {
        b.rect(0, y + tNom * 0.16, pastille, pastille, 3, TONS[i], TONS[i] === "blanc" ? "nuit" : null);
        y += Math.max(tMontant * 1.12, rangee(p.nom, p.montant, pastille + 16, false, p.pct, lPct)) + g * 0.8;
      });
      y -= g * 0.8;
    } else if (d.type === "barres") {
      var ep = Math.round(24 * k);
      lignes.forEach(function (p) {
        y += Math.max(tMontant * 1.12, rangee(p.nom, p.montant, 0, p.cle));
        if (!d.sansEchelle) { y += 8 * k; b.rect(0, y, largeur, ep, 6, "blanc"); b.rect(0, y, Math.max(4, largeur * p.part / 100), ep, 6, p.cle ? "trajectoire" : "nuit"); y += ep; }
        y += g;
      });
      y -= g;
    } else if (d.type === "jauge") {
      y += rangee(d.nom, d.montant, 0, true) + g * 0.7;
      if (!d.sansEchelle) {
        var hj = Math.round(38 * k);
        b.rect(0, y + 7, largeur, hj, 8, "blanc");
        b.rect(0, y + 7, Math.max(4, largeur * d.part / 100), hj, 8, "trajectoire");
        lignes.forEach(function (s) { b.rect(Math.min(largeur - 5, largeur * s.part / 100 - 2.5), y, 5, hj + 14, 0, "nuit"); });
        y += hj + 14 + g;
      }
      lignes.forEach(function (s) {
        b.rect(0, y, 5, tNom * 1.1, 0, "nuit");
        /* L'état sous le montant, à droite : le nom du seuil peut alors prendre deux lignes sans allonger le dessin. */
        var lE = mesurer(s.etat, tPetit, s.passe ? 750 : 500), droite = Math.max(lE, mesurer(s.montant, tMontant, 750));
        var hNom = b.lignes(couper(s.nom, tNom, 500, largeur - droite - 42, mesurer), 22, y, tNom, 500, 1.2);
        b.texte(s.montant, largeur, y + tMontant * 0.86, tMontant, 750, "nuit", "fin");
        b.texte(s.etat, largeur, y + tMontant * 1.2 + tPetit * 0.86, tPetit, s.passe ? 750 : 500, "nuit", "fin");
        y += Math.max(hNom, tMontant * 1.2 + tPetit * 1.12) + g * 0.8;
      });
      y -= g * 0.8;
    } else if (d.type === "frise" || d.type === "parcours") {
      var r = Math.round(12 * k);
      if (d.type === "frise") {
        b.rect(r, y + r - 2.5, largeur - 2 * r, 5, 0, "nuit");
        /* Le repère bleu passe devant ses voisins quand deux dates se touchent. */
        d.lignes.slice().sort(function (p, q) { return p.cle - q.cle; }).forEach(function (j) { b.rond(r + (largeur - 2 * r) * j.part / 100, y + r, j.cle ? r : r - 2, j.cle ? "trajectoire" : "blanc", j.cle ? null : "nuit"); });
        y += 2 * r + g * 1.4;
      }
      var lDate = Math.max.apply(null, lignes.map(function (j) { return mesurer(j.montant, tNom, 750); })), dessous = lDate > largeur * 0.42;
      lignes.forEach(function (j) {
        b.rond(9 * k, y + tNom * 0.52, 8 * k, j.cle ? "trajectoire" : j.fait ? "nuit" : "blanc", j.cle || j.fait ? null : "nuit");
        b.texte(j.montant, 34 * k, y + tNom * 0.86, tNom, 750);
        if (dessous) { y += tNom * 1.22; y += b.lignes(couper(j.nom, tNom, 500, largeur - 34 * k, mesurer), 34 * k, y, tNom, 500, 1.2); }
        else { y += b.lignes(couper(j.nom, tNom, 500, largeur - 34 * k - lDate - 26, mesurer), 34 * k + lDate + 26, y, tNom, 500, 1.2); }
        y += g * 0.85;
      });
      y -= g * 0.85;
    } else if (d.type === "colonnes") {
      var lx = 0;
      d.noms.forEach(function (n, i) {
        var l = pastille + 14 + mesurer(n, tNom, 500);
        if (lx && lx + l > largeur) { lx = 0; y += tNom * 1.35; }
        b.rect(lx, y + tNom * 0.16, pastille, pastille, 3, TONS[i]);
        b.texte(n, lx + pastille + 14, y + tNom * 0.86, tNom, 500);
        lx += l + 36;
      });
      y += tNom * 1.2 + g;
      var hc = Math.round(270 * k), nc = d.colonnes.length, trou = nc > 12 ? 5 : 14, lc = (largeur - trou * (nc - 1)) / nc;
      d.colonnes.forEach(function (c, i) {
        var bas = y + hc, cx = i * (lc + trou);
        c.parts.forEach(function (p, j) {
          var h = hc * p.part / 100;
          if (h < 0.5) { return; }
          bas -= h;
          b.rect(cx, bas, lc, Math.max(2, h - (j < c.parts.length - 1 ? 3 : 0)), 4, TONS[j]);
          if (p.montant && h > min * 1.7 && mesurer(p.montant, min, 700) < lc - 8 && nc <= 10) { b.texte(p.montant, cx + lc / 2, bas + h / 2 + min * 0.3, min, 700, "blanc", "milieu"); }
        });
        /* Colonnes serrées : seuls le premier et le dernier noms tiennent. */
        if (nc <= 10 && mesurer(c.nom, min, 500) <= lc + trou - 4) { b.texte(c.nom, cx + lc / 2, y + hc + min * 1.3, min, 500, "nuit", "milieu"); }
        else if (i === 0 && nc > 1) { b.texte(c.nom, 0, y + hc + min * 1.3, min, 500); }
        else if (i === nc - 1) { b.texte(c.nom, largeur, y + hc + min * 1.3, min, 500, "nuit", "fin"); }
      });
      y += hc + min * 1.7;
    } else if (d.type === "courbe") {
      d.series.forEach(function (s, i) {
        b.ligne([[0, y + tNom * 0.5], [34, y + tNom * 0.5]], i ? "trajectoire" : "nuit", 5, i ? null : [11, 7]);
        y += Math.max(tMontant * 1.12, rangee(s.nom, s.montant, 50, false)) + 8 * k;
      });
      y += g * 0.6;
      var gauche = d.gy.length ? Math.max.apply(null, d.gy.map(function (v) { return mesurer(v.texte, min, 500); })) + 14 : 0;
      var hg = Math.round(270 * k), lg = largeur - gauche, PX = function (v) { return gauche + lg * v / 100; }, PY = function (v) { return y + 10 + hg * (1 - v / 100); };
      if (!d.gy.length) { b.ligne([[0, PY(0)], [largeur, PY(0)]], "signal", 3); }
      d.gy.forEach(function (v) { b.ligne([[gauche, PY(v.part)], [largeur, PY(v.part)]], "blanc", 3); b.texte(v.texte, gauche - 14, PY(v.part) + min * 0.32, min, 500, "nuit", "fin"); });
      var fin = -1;
      d.gx.forEach(function (v) {
        var l = mesurer(v.texte, min, 500), xg = Math.min(largeur - l, Math.max(gauche, PX(v.part) - l / 2));
        if (xg < fin + 16) { return; }
        b.texte(v.texte, xg, y + 10 + hg + min * 1.4, min, 500); fin = xg + l;
      });
      if (d.position !== null) { b.ligne([[PX(d.position), PY(100)], [PX(d.position), PY(0)]], "nuit", 2); }
      d.series.forEach(function (s, i) { b.ligne(s.points.map(function (p) { return [PX(p[0]), PY(p[1])]; }), i ? "trajectoire" : "nuit", 5, i ? null : [14, 9]); });
      if (d.position !== null) { d.series.forEach(function (s, i) { b.rond(PX(d.position), PY(s.y), 10, i ? "trajectoire" : "nuit", "blanc"); }); }
      y += 10 + hg + (d.gx.length ? min * 1.9 : 6);
    }
    if (reste > 0) {
      var mots = PLURIEL[d.type] || ["autre ligne", "autres lignes"];
      y += g * 0.8;
      y += b.lignes(couper("et " + reste + " " + mots[reste > 1 ? 1 : 0] + ", sur la page du calcul", tPetit, 600, largeur, mesurer), 0, y, tPetit, 600, 1.2);
    }
    b.h = y;
    return b;
  }

  /* Logo, mention, source et adresse, au bas du cadre. */
  function pied(c, f, mesurer) {
    var b = Bloc(mesurer), l = f.l - 2 * f.marge, grand = f.h > 800, hl = grand ? 104 : 76, x = hl + (grand ? 28 : 24), t = f.min, y = grand ? 28 : 20;
    b.rect(0, 0, l, 3, 0, "brume");
    b.ops.push({ t: "logo", x: 0, y: y, l: Math.round(hl * 199 / 192), h: hl });
    var large = l - x, haut = y;
    var tAdresse = grand ? 32 : 26, lAdresse = mesurer(c.adresse, tAdresse, 800);
    if (!grand) { large -= lAdresse + 40; }
    haut += b.lignes(limiter(equilibrer(c.mention, t, 700, large, mesurer), 2, t, 700, large, mesurer), x, haut, t, 700, 1.25) + 6;
    haut += b.lignes(limiter(equilibrer(c.source, t, 500, large, mesurer), 2, t, 500, large, mesurer), x, haut, t, 500, 1.25);
    if (grand) { haut += 14; haut += b.lignes([c.adresse], x, haut, tAdresse, 800, 1.2, "trajectoire"); }
    else { b.texte(c.adresse, l, y + hl / 2 + tAdresse * 0.34, tAdresse, 800, "trajectoire", "fin"); }
    b.h = Math.max(haut, y + hl);
    return b;
  }

  /* Question, réponse et phrase, empilées. */
  function textes(c, largeur, k, tailles, min, mesurer) {
    var b = Bloc(mesurer), T = function (n) { return Math.max(min, Math.round(n * k)); };
    var tq = T(tailles[0]), tr = Math.max(tailles[3], Math.round(tailles[1] * k)), tp = T(tailles[2]);
    var q = limiter(equilibrer(c.question, tq, 600, largeur, mesurer), 4, tq, 600, largeur, mesurer);
    var r = equilibrer(c.reponse, tr, 800, largeur, mesurer), p = c.phrase ? equilibrer(c.phrase, tp, 500, largeur, mesurer) : [];
    if (k <= 0.7) { r = limiter(r, 5, tr, 800, largeur, mesurer); p = limiter(p, 4, tp, 500, largeur, mesurer); }
    var hq = b.lignes(q, 0, 0, tq, 600, 1.25), ecart = Math.round(tr * 0.36);
    var hr = b.lignes(r, 0, hq + ecart, tr, 800, 1.12);
    b.h = hq + ecart + hr;
    var phrase = Bloc(mesurer);
    phrase.h = phrase.lignes(p, 0, 0, tp, 500, 1.35);
    return { tete: b, phrase: phrase };
  }

  /* Place les six éléments dans le cadre. On part grand, puis on réduit jusqu'à ce que tout tienne ; en dernier recours, on retire
     des lignes du dessin en le disant. mesurer(texte, taille, graisse) rend une largeur en pixels. */
  function composer(c, nom, mesurer) {
    var f = FORMATS[nom], M = f.marge, l = f.l - 2 * M, bas = pied(c, f, mesurer), dispo = f.h - 2 * M - bas.h;
    var ops = [{ t: "rect", x: 0, y: 0, l: f.l, h: f.h, r: 0, couleur: "blanc" }], k, n, t, fig, p, total;
    var nLignes = c.dessin && c.dessin.lignes ? c.dessin.lignes.length : 0, tout = Math.max(1, nLignes);
    function poser(b, x, y) { ops = ops.concat(decaler(b.ops, x, y)); }
    if (nom === "carre" || !c.dessin) {
      var P = 40, tailles = nom === "carre" ? [36, 74, 34, 42] : [32, 66, 30, 32], E = nom === "carre" ? 34 : 24, trouve = false;
      dispo -= E;
      for (n = tout; n >= 1 && !trouve; n -= 1) {
        for (k = c.dessin ? 1.24 : 1.35; k >= 0.66 && !trouve; k -= 0.04) {
          t = textes(c, l, k, tailles, f.min, mesurer);
          fig = c.dessin ? dessiner(c.dessin, l - 2 * P, Math.max(0.66, k), f.min, n, mesurer) : null;
          p = t.phrase.h ? t.phrase.h + E : 0;
          total = t.tete.h + (fig ? E + fig.h + 2 * P : 0) + p;
          trouve = total <= dispo;
        }
      }
      /* Cas extrême, une réponse de plusieurs centaines de lettres : elle passe avant le dessin. */
      if (!trouve && fig) { return composer({ question: c.question, reponse: c.reponse, phrase: c.phrase, dessin: null, mention: c.mention, source: c.source, adresse: c.adresse }, nom, mesurer); }
      var jeu = Math.max(0, dispo - total), pas = Math.min(fig ? 26 : 60, jeu / (fig ? 3 : 2)), y = M + (jeu - pas * (fig ? 2 : 1)) * (fig ? 0.35 : 0.4);
      poser(t.tete, M, y); y += t.tete.h;
      if (fig) { y += E + pas; ops.push({ t: "rect", x: M, y: y, l: l, h: fig.h + 2 * P, r: 16, couleur: "brume" }); poser(fig, M + P, y + P); y += fig.h + 2 * P; }
      if (p) { poser(t.phrase, M, y + E + pas); }
    } else {
      var lg = Math.round(l * 0.48), ld = l - lg - 48, Q = 30, dedans = dispo - 26, ok = false;
      for (k = 1.2; k >= 0.6; k -= 0.04) {
        t = textes(c, lg, k, [28, 56, 28, 32], f.min, mesurer);
        if (t.tete.h + 24 + t.phrase.h <= dedans) { break; }
      }
      for (n = tout; n >= 1 && !ok; n -= 1) {
        for (k = 1.1; k >= 0.48 && !ok; k -= 0.04) { fig = dessiner(c.dessin, ld - 2 * Q, k, f.min, n, mesurer); ok = fig.h + 2 * Q <= dedans; }
      }
      var yg = M + Math.max(0, dedans - t.tete.h - 24 - t.phrase.h) * 0.4;
      poser(t.tete, M, yg);
      poser(t.phrase, M, yg + t.tete.h + 24 + Math.min(20, Math.max(0, dedans - t.tete.h - 24 - t.phrase.h) * 0.3));
      if (ok) { ops.push({ t: "rect", x: M + lg + 48, y: M, l: ld, h: dedans, r: 16, couleur: "brume" }); poser(fig, M + lg + 48 + Q, M + (dedans - fig.h) / 2); }
    }
    poser(bas, M, f.h - M - bas.h);
    return { l: f.l, h: f.h, ops: ops };
  }

  /* ---- Dessin ---- */
  function police(taille, graisse) { return graisse + " " + taille + "px Inter, Arial, sans-serif"; }
  function arrondi(x, o) {
    var r = Math.min(o.r || 0, o.l / 2, o.h / 2);
    x.beginPath();
    x.moveTo(o.x + r, o.y);
    x.arcTo(o.x + o.l, o.y, o.x + o.l, o.y + o.h, r);
    x.arcTo(o.x + o.l, o.y + o.h, o.x, o.y + o.h, r);
    x.arcTo(o.x, o.y + o.h, o.x, o.y, r);
    x.arcTo(o.x, o.y, o.x + o.l, o.y, r);
    x.closePath();
  }
  function peindre(x, plan, couleurs, logo) {
    x.textBaseline = "alphabetic";
    x.lineJoin = x.lineCap = "round";
    plan.ops.forEach(function (o) {
      if (o.t === "texte") { x.font = police(o.taille, o.graisse); x.fillStyle = couleurs[o.couleur]; x.fillText(o.texte, o.x, o.y); return; }
      if (o.t === "logo") { if (logo) { x.drawImage(logo, o.x, o.y, o.l, o.h); } return; }
      if (o.t === "ligne") {
        x.beginPath();
        o.points.forEach(function (p, i) { if (i) { x.lineTo(p[0], p[1]); } else { x.moveTo(p[0], p[1]); } });
        x.setLineDash(o.tirets || []); x.lineWidth = o.ep; x.strokeStyle = couleurs[o.couleur]; x.stroke(); x.setLineDash([]);
        return;
      }
      if (o.t === "rond") { x.beginPath(); x.arc(o.x, o.y, o.r, 0, 2 * Math.PI); } else { arrondi(x, o); }
      x.fillStyle = couleurs[o.couleur]; x.fill();
      if (o.contour) { x.save(); x.clip(); x.lineWidth = o.t === "rond" ? 7 : 6; x.strokeStyle = couleurs[o.contour]; x.stroke(); x.restore(); }
    });
  }

  var api = { FORMATS: FORMATS, EXCLUS: EXCLUS, SOURCES: SOURCES, SANS_TEXTE: SANS_TEXTE, masquer: masquer, choisirDessin: choisirDessin, regles: regles, preparer: preparer,
    composer: composer, texteCopie: texteCopie, texteRemplacement: texteRemplacement, nomFichier: nomFichier, couper: couper };
  if (enNode) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_IMAGE = api; }
  if (typeof document === "undefined") { return; }

  /* ---- Page ---- */
  function demarrer() {
    /* L’explication et son dessin peuvent manquer si le chargement est interrompu. Le calcul reste disponible. */
    if (!EA || !L || !F || document.querySelector("#alerte-calcul:not([hidden])")) { return; }
    var atelier = document.querySelector(".atelier-simulateur"), form = document.getElementById("formulaire");
    var resultat = document.getElementById("resultat"), details = document.getElementById("resultat-contenu");
    var actions = document.querySelector(".actions-calcul"), titre = document.querySelector("main h1"), outil = atelier && atelier.getAttribute("data-outil");
    if (!outil || !form || !resultat || !details || !actions || !titre || EXCLUS.indexOf(outil) >= 0) { return; }
    if (/[?&]embed=1(?:&|$)/.test(window.location.search) || document.body.classList.contains("mode-embed") || window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return; }

    var el = EA.el, lecteur = false, bouton = el("button", { type: "button", "class": "secondaire", "data-garder-image": "", "aria-haspopup": "dialog" }, "Garder l’image");
    actions.insertBefore(bouton, actions.querySelector("[data-imprimer]"));

    /* Écoute dès la capture : un curseur arrête son événement avant le formulaire. */
    ["input", "change"].forEach(function (n) { form.addEventListener(n, function (e) { if (e.isTrusted) { lecteur = true; } }, true); });
    /* Toucher la courbe règle aussi un champ. */
    details.addEventListener("click", function (e) { if (e.isTrusted && e.target.closest(".est-reglable")) { lecteur = true; } }, true);
    form.addEventListener("reset", function () { lecteur = false; });
    /* Exemple : rien n'a été saisi ni reçu par un lien. Les montants repris de l'accueil sont ceux du lecteur, sauf « scénario type » choisi. */
    function exemple() {
      if (lecteur || /[#&]s=/.test(window.location.hash)) { return false; }
      return Boolean(form.querySelector('.atelier-scenarios [aria-pressed="true"]')) ||
        !Array.prototype.some.call(form.querySelectorAll('input[type="number"]'), function (c) { return c.value !== c.defaultValue; });
    }
    function reponse() {
      var grand = details.querySelector(".grand");
      return !resultat.hidden && grand && L.derniere && !details.querySelector('[role="alert"]') && plat(grand.textContent) === plat(L.derniere.verdict) ? plat(grand.textContent) : "";
    }
    function suivre() { bouton.disabled = !reponse(); }
    new MutationObserver(suivre).observe(details, { childList: true, subtree: true });
    new MutationObserver(suivre).observe(resultat, { attributes: true, attributeFilter: ["hidden"] });
    suivre();

    function lire(masque) {
      var liste = document.getElementById("liste-sources"), cles = liste ? (liste.getAttribute("data-cles") || "").split(/\s+/).filter(Boolean) : [];
      var jour = new Date(), iso = jour.getFullYear() + "-" + ("0" + (jour.getMonth() + 1)).slice(-2) + "-" + ("0" + jour.getDate()).slice(-2);
      var bilan = EA.verification(cles, iso), finie = bilan.periodes.filter(function (p) { return p.depassee; })[0], toutes = window.EA_DONNEES.constantes;
      return preparer({ outil: outil, question: titre.textContent, reponse: L.derniere.verdict, spec: L.derniere.spec, exemple: exemple(), jour: jour, masque: masque,
        source: SANS_TEXTE[outil] || EA.c(SOURCES[outil] || cles[0]).source_titre, verifieLe: bilan.verifie_le, depassee: finie ? finie.fin : "",
        publics: Object.keys(toutes).filter(function (k) { return toutes[k].unite === "€"; }).map(function (k) { return toutes[k].valeur; }) });
    }

    var boite = null, courant = null, tour = 0, logo = null;
    function construire() {
      var radio = function (v, t, coche) { return el("label", { "class": "ir-choix" }, el("input", { type: "radio", name: "ir-format", value: v, checked: coche }), " " + t); };
      var b = { tete: el("h2", { id: "ir-titre", tabindex: "-1" }, "Votre image"), fermer: el("button", { type: "button", "class": "secondaire" }, "Fermer"),
        image: el("img", { "class": "ir-apercu", alt: "" }), attente: el("p", { "class": "ir-attente" }, "Préparation de l’image…"), alerte: el("p", { "class": "ir-alerte" }),
        masque: el("input", { type: "checkbox" }), note: el("p", { "class": "note" }, "Seules les sommes en euros sont masquées. Les pourcentages, les dates, les distances et les proportions restent visibles\u202f: ils peuvent permettre de retrouver un montant."),
        enregistrer: el("button", { type: "button" }, "Enregistrer l’image"), copier: el("button", { type: "button", "class": "secondaire" }, "Copier l’image"),
        partager: el("button", { type: "button", "class": "secondaire" }, "Partager"), texte: el("button", { type: "button", "class": "secondaire" }, "Copier le texte"), statut: el("p", { "class": "note", role: "status" }) };
      b.formats = el("fieldset", { "class": "ir-formats" }, el("legend", null, "Format"), radio("carre", "Carré", true), radio("large", "Large", false));
      b.note.hidden = true;
      b.cadre = el("div", { "class": "ir-cadre" }, b.attente, b.image);
      b.dialogue = el("dialog", { "class": "ir-dialogue", "aria-labelledby": "ir-titre" },
        el("div", { "class": "ir-tete" }, b.tete, b.fermer),
        el("div", { "class": "ir-corps" }, b.cadre, el("div", { "class": "ir-reglages" }, b.formats,
          el("label", { "class": "ir-choix ir-masque" }, b.masque, " Masquer mes montants"), b.note, b.alerte,
          el("div", { "class": "ir-boutons" }, b.enregistrer, b.copier, b.partager, b.texte), b.statut)));
      document.body.appendChild(b.dialogue);
      b.fermer.addEventListener("click", fermer);
      b.dialogue.addEventListener("click", function (e) { if (e.target === b.dialogue) { fermer(); } });
      b.dialogue.addEventListener("close", function () { bouton.focus(); });
      b.formats.addEventListener("change", fabriquer);
      b.masque.addEventListener("change", fabriquer);
      b.enregistrer.addEventListener("click", function () {
        if (!courant || !courant.blob) { return; }
        var a = el("a", { href: courant.url, download: nomFichier(outil) });
        document.body.appendChild(a); a.click(); a.remove();
        b.statut.textContent = "Image enregistrée sous le nom " + nomFichier(outil) + ".";
      });
      b.copier.addEventListener("click", function () {
        navigator.clipboard.write([new window.ClipboardItem({ "image/png": courant.blob })]).then(function () { b.statut.textContent = "Image copiée."; }, function () { b.statut.textContent = "Copie impossible ici\u202f: enregistrez l’image."; });
      });
      b.partager.addEventListener("click", function () { navigator.share({ files: [courant.fichier] }).catch(function () { /* Partage annulé. */ }); });
      b.texte.addEventListener("click", function () { copierTexte(texteCopie(courant.contenu)); });
      return b;
    }
    function fermer() { if (boite.dialogue.close) { boite.dialogue.close(); } else { boite.dialogue.removeAttribute("open"); bouton.focus(); } }
    function copierTexte(t) {
      var dire = function (ok) { boite.statut.textContent = ok ? "Texte copié." : "Copie impossible ici."; };
      function secours() {
        var zone = el("textarea", { readonly: true, "class": "sr-only", "aria-label": "Texte à copier" }), ok = false;
        zone.value = t; boite.dialogue.appendChild(zone); zone.select();
        try { ok = document.execCommand("copy"); } catch (_e) { /* Presse-papiers refusé. */ }
        zone.remove(); boite.texte.focus(); dire(ok);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { dire(true); }, secours); } else { secours(); }
    }
    function chargerLogo() {
      return logo ? Promise.resolve(logo) : new Promise(function (fini, echec) {
        var i = new Image();
        i.onload = function () { logo = i; fini(i); };
        i.onerror = echec;
        i.src = "../logo-expertise-augmentee.png";
      });
    }
    function polices() {
      if (!document.fonts) { return Promise.resolve(); }
      return Promise.all([500, 600, 700, 750, 800].map(function (g) { return document.fonts.load(police(40, g), "Aé€"); })).then(function () { return document.fonts.ready; });
    }
    /* L'aperçu montre le fichier lui-même : ce que vous voyez est ce que vous enregistrez. */
    function fabriquer() {
      var moi = tour += 1, contenu = lire(boite.masque.checked), format = boite.formats.querySelector(":checked").value, f = FORMATS[format];
      var toile = document.createElement("canvas"), x = toile.getContext && toile.getContext("2d"), possible = Boolean(x && toile.toBlob);
      if (courant && courant.url) { URL.revokeObjectURL(courant.url); }
      courant = { contenu: contenu };
      boite.statut.textContent = "";
      boite.note.hidden = !boite.masque.checked;
      boite.alerte.textContent = exemple() ? "Exemple\u202f: ces chiffres ne sont pas les vôtres."
        : boite.masque.checked ? "Relisez cette image avant de l’envoyer." : "Cette image contient les montants que vous avez saisis. Relisez-la avant de l’envoyer.";
      boite.cadre.setAttribute("data-format", format);
      boite.image.alt = texteRemplacement(contenu);
      function sansImage() {
        courant.blob = null;
        [boite.image, boite.formats, boite.enregistrer, boite.copier, boite.partager].forEach(function (n) { n.hidden = true; });
        boite.attente.hidden = false;
        boite.attente.textContent = "L’image ne peut pas être fabriquée dans ce navigateur. Vous pouvez copier le texte.";
      }
      [boite.enregistrer, boite.copier, boite.partager].forEach(function (n) { n.disabled = true; });
      if (!possible) { sansImage(); return Promise.resolve(); }
      return Promise.all([chargerLogo(), polices()]).then(function (r) {
        if (moi !== tour) { return null; }
        var style = window.getComputedStyle(document.documentElement), couleurs = {};
        ["nuit", "trajectoire", "signal", "brume", "blanc"].forEach(function (n) { couleurs[n] = style.getPropertyValue("--" + n).trim(); });
        toile.width = f.l; toile.height = f.h;
        var plan = composer(contenu, format, function (t, taille, graisse) { x.font = police(taille, graisse); return x.measureText(t).width; });
        peindre(x, plan, couleurs, r[0]);
        return new Promise(function (fini, echec) { toile.toBlob(function (b) { if (b) { fini(b); } else { echec(new Error("image vide")); } }, "image/png"); });
      }).then(function (blob) {
        if (!blob || moi !== tour) { return; }
        courant.blob = blob;
        courant.url = URL.createObjectURL(blob);
        courant.fichier = window.File ? new File([blob], nomFichier(outil), { type: "image/png" }) : null;
        boite.image.src = courant.url;
        boite.image.width = f.l; boite.image.height = f.h;
        boite.attente.hidden = true; boite.image.hidden = false;
        [boite.enregistrer, boite.copier, boite.partager].forEach(function (n) { n.disabled = false; });
        boite.copier.hidden = !(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write);
        var partage = false;
        try { partage = Boolean(courant.fichier && navigator.share && navigator.canShare && navigator.canShare({ files: [courant.fichier] })); } catch (_e) { /* Partage de fichier inconnu. */ }
        boite.partager.hidden = !partage;
      }).catch(function () { if (moi === tour) { sansImage(); } });
    }
    bouton.addEventListener("click", function () {
      if (!reponse()) { return; }
      if (!boite) { boite = construire(); boite.image.hidden = true; }
      if (boite.dialogue.showModal) { boite.dialogue.showModal(); } else { boite.dialogue.setAttribute("open", ""); }
      boite.tete.focus();
      fabriquer();
    });
    /* Pour les essais : la même préparation que le bouton. */
    api.contenu = function (masque) { return reponse() ? lire(masque) : null; };
  }
  document.addEventListener("DOMContentLoaded", demarrer);
}());
