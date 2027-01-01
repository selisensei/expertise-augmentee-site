/* « Où va l'argent d'un salaire ? » : 100 fils pour 100 € payés par l'employeur, partagés en trois.
   Le calcul est celui du simulateur de salaire (EA_SALAIRE), jamais recopié ici. Pure DOM, rien n'est envoyé ni gardé.
   La même logique, lancée par `python -m ea_media.argent_salaire`, écrit l'exemple de la page. */
(function () {
  "use strict";
  var NB = "\u00a0", NN = "\u202f", FILS = 100;
  var EXEMPLE = { brut: 36000, statut: "non_cadre" };
  var STATUTS = { non_cadre: "salarié non cadre", cadre: "salarié cadre" };
  var RESERVE = "Estimation. Les taux de cotisations sont des moyennes" + NN + "; un bulletin réel peut différer. Jusqu’à environ 3" + NB + "Smic, " +
    "l’employeur a souvent droit à une réduction de cotisations. Elle n’est pas comptée ici" + NN + ": la part réelle du salarié est alors plus grande.";
  var ADRESSE = "https://expertise-augmentee.fr/simulations/salaire-ou-va-l-argent.html";

  function euro(n) { return Math.round(n).toLocaleString("fr-FR").replace(/\s/g, NN) + NB + "€"; }

  /* Entiers dont la somme vaut `total` : on arrondit en dessous, puis on complète là où le reste est le plus grand. */
  function repartir(montants, total) {
    var somme = montants.reduce(function (a, b) { return a + b; }, 0);
    var exacts = montants.map(function (m) { return m * total / somme; }), entiers = exacts.map(Math.floor);
    var manque = total - entiers.reduce(function (a, b) { return a + b; }, 0);
    exacts.map(function (x, i) { return [x - entiers[i], i]; })
      .sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; })
      .slice(0, manque).forEach(function (r) { entiers[r[1]] += 1; });
    return entiers;
  }

  /* Coût total et net sont arrondis comme dans le simulateur ; les cotisations prennent le reste, la somme est donc exacte.
     Si ce reste s'éloigne de plus de 1 € du calcul, l'impôt en prend sa part : aucun montant n'est faux de plus de 1 €. */
  function calculer(moteur, brut, statut) {
    var r = moteur.calculer({ sens: "brut_annuel", montant: brut, statut: statut, parts: 1, avantages: 0 });
    var exact = { net: r.netApresIrMensuel, impot: r.netAvantIrMensuel - r.netApresIrMensuel, cotisations: (r.cotSalAn + r.cotPatAn) / 12 };
    var total = Math.round(r.coutCompletMensuel), net = Math.round(exact.net), impot = Math.round(exact.impot), cotisations = total - net - impot, ecart = cotisations - exact.cotisations;
    if (Math.abs(ecart) > 1) { impot += ecart > 0 ? 1 : -1; cotisations = total - net - impot; }
    var salarie = Math.round(r.cotSalAn / 12);
    var cent = repartir([exact.net, exact.impot, exact.cotisations], FILS), centCot = repartir([r.cotSalAn, r.cotPatAn], cent[2]);
    return {
      brut: brut, statut: statut, exact: exact, totalExact: r.coutCompletMensuel,
      total: total, net: net, impot: impot, cotisations: cotisations, salarie: salarie, employeur: cotisations - salarie,
      cent: { net: cent[0], impot: cent[1], cotisations: cent[2], salarie: centCot[0], employeur: centCot[1] }
    };
  }

  function centImpot(c) { return c.cent.impot === 0 && c.impot > 0 ? "moins de 1" + NB + "€" : euro(c.cent.impot); }
  /* Les phrases de l'exemple. `annee` : celle du barème de l'impôt, lue dans les données du site. */
  function textes(c, annee) {
    return {
      reponse: "La réponse est " + euro(c.cent.net) + ".",
      phrase: "Sur 100" + NB + "€ payés par l’employeur, " + euro(c.cent.net) + " arrivent au salarié, " + centImpot(c) + (c.cent.impot > 1 ? " partent" : " part") +
        " en impôt sur le revenu et " + euro(c.cent.cotisations) + " partent en cotisations.",
      exemple: "Prenez un " + STATUTS[c.statut] + ", " + euro(c.brut) + " brut par an, une part fiscale, sans avantages.",
      mots: {
        cotisations: ["Les cotisations sociales sont calculées sur le salaire brut. Ici, elles prennent " + euro(c.cent.cotisations) + " sur 100" + NB + "€.",
          "Il y en a deux sortes" + NN + ": " + euro(c.cent.salarie) + " sont retirés du salaire brut du salarié, et " + euro(c.cent.employeur) + " sont payés en plus par l’employeur."],
        impot: ["C’est l’impôt sur le revenu du salarié. Il est retenu chaque mois sur sa paie, avant le versement.",
          "Ici, il prend " + centImpot(c) + " sur 100" + NB + "€, avec le barème des revenus de " + annee + ", pour une personne seule qui n’a que ce salaire."],
        net: ["C’est ce qui arrive sur le compte du salarié, une fois les cotisations et l’impôt enlevés" + NN + ": " + euro(c.cent.net) + ".",
          "Avant l’impôt, il y avait " + euro(c.cent.net + c.cent.impot) + ". Quand on parle de «" + NB + "salaire net" + NB + "», demandez toujours" + NN + ": avant ou après impôt" + NN + "?"]
      }
    };
  }
  function phraseReglage(c) {
    return "Pour " + euro(c.total) + " payés chaque mois par l’employeur, le salarié garde " + euro(c.net) + " après impôt.";
  }
  function profil(c) { return STATUTS[c.statut] + ", " + euro(c.brut) + " brut par an"; }
  function estExemple(c) { return c.brut === EXEMPLE.brut && c.statut === EXEMPLE.statut; }
  function texteACopier(c, annee) {
    return ["Où va l’argent d’un salaire" + NN + "?",
      (estExemple(c) ? "Exemple" : "Réglage") + NN + ": " + profil(c) + ", une part fiscale, sans avantages.",
      "Sur 100" + NB + "€ payés par l’employeur" + NN + ": " + euro(c.cent.net) + " pour le salarié après impôt, " + centImpot(c) + " d’impôt sur le revenu, " + euro(c.cent.cotisations) + " de cotisations.",
      phraseReglage(c), RESERVE + " Barème de l’impôt sur les revenus de " + annee + ".", ADRESSE].join("\n");
  }

  /* --- Géométrie, sur une hauteur de 100. Un fil = 1 € sur 100. Chaque groupe garde la place de son étiquette. --- */
  var PAS = 0.76, MINI = 12, ECART = 6, HAUT = (100 - PAS * FILS) / 2;
  function depart(i) { return HAUT + (i + 0.5) * PAS; }
  function disposer(groupes) {
    var places = groupes.map(function (g) { return Math.max(MINI, g.fils * PAS); });
    var y = (100 - places.reduce(function (a, b) { return a + b; }, ECART * (groupes.length - 1))) / 2, rang = 0;
    return groupes.map(function (g, k) {
      var h = g.fils * PAS, haut = y + (places[k] - h) / 2, r = { cle: g.cle, premier: rang, fils: g.fils, haut: haut, hauteur: h, centre: y + places[k] / 2, bouts: [] };
      for (var i = 0; i < g.fils; i += 1) { r.bouts.push(haut + (i + 0.5) * PAS); }
      rang += g.fils;
      y += places[k] + ECART;
      return r;
    });
  }
  function rond(x) { return Math.round(x * 100) / 100; }
  function fil(i, bout) { return "M0 " + rond(depart(i)) + "C50 " + rond(depart(i)) + " 50 " + rond(bout) + " 100 " + rond(bout); }
  function trace(place, bouts) {
    return Array.from({ length: place.fils }, function (_, i) { return fil(place.premier + i, bouts ? bouts[place.premier + i] : place.bouts[i]); }).join("");
  }
  function groupesDe(c) { return ["net", "impot", "cotisations"].map(function (k) { return { cle: k, fils: c.cent[k] }; }); }
  function groupesDevinette(n) { return [{ cle: "net", fils: n }, { cle: "reste", fils: FILS - n }]; }
  var NOMS = { net: "Salarié, après impôt", impot: "Impôt sur le revenu", cotisations: "Cotisations", reste: "Tout le reste" };

  /* Étiquettes, arrivées et repère du dessin, en [balise, classe, attributs, texte] : la page et l'exemple figé s'en servent.
     etiquettes : cle -> [nom, montant, précision] ; repere : [nom, montant, nombre de fils]. */
  function reperesDe(places, etiquettes, repere) {
    var g = [], bas = HAUT + repere[2] * PAS, milieu = rond((HAUT + bas) / 2) + "%";
    places.forEach(function (p) {
      var e = etiquettes[p.cle], y = rond(p.centre) + "%", lignes = e[2] ? [-22, 4, 23] : [-10, 17];
      if (p.fils) { g.push(["rect", "sal-bout sal-" + p.cle, { x: "51%", y: rond(p.haut) + "%", width: 6, height: rond(p.hauteur) + "%" }]); }
      e.forEach(function (t, i) { g.push(["text", ["sal-nom", "sal-montant", "sal-precision"][i] + " sal-" + p.cle, { x: "56%", y: y, dy: lignes[i] }, t]); });
    });
    g.push(["rect", "sal-marque", { x: "16%", y: HAUT + "%", width: 3, height: rond(Math.max(0.6, bas - HAUT)) + "%" }],
      ["text", "sal-nom", { x: 0, y: milieu, dy: -5 }, repere[0]], ["text", "sal-total", { x: 0, y: milieu, dy: 14 }, repere[1]]);
    return g;
  }
  function etiquettesCent(c) { return { net: [NOMS.net, euro(c.cent.net)], impot: [NOMS.impot, centImpot(c)], cotisations: [NOMS.cotisations, euro(c.cent.cotisations)] }; }
  function etiquettesMois(c) {
    return { net: [NOMS.net, euro(c.net), c.cent.net + " sur 100"], impot: [NOMS.impot, euro(c.impot), (c.cent.impot || (c.impot ? "moins de 1" : 0)) + " sur 100"],
      cotisations: [NOMS.cotisations, euro(c.cotisations), c.cent.cotisations + " sur 100"] };
  }
  var ENTIER = ["Total", "100" + NB + "€", FILS];

  /* L'exemple figé, écrit dans la page à la construction : le même dessin et les mêmes phrases, sans script. */
  function figer(c, annee) {
    var places = disposer(groupesDe(c)), t = textes(c, annee);
    return { cent: c.cent, mois: { net: c.net, impot: c.impot, cotisations: c.cotisations, salarie: c.salarie, employeur: c.employeur, total: c.total },
      textes: t, phraseReglage: phraseReglage(c), impotSurCent: centImpot(c), traces: places.map(function (p) { return [p.cle, trace(p)]; }),
      reperes: reperesDe(places, etiquettesCent(c), ENTIER), reperesMois: reperesDe(places, etiquettesMois(c), ["Total", euro(c.total), FILS]) };
  }

  var api = { EXEMPLE: EXEMPLE, NOMS: NOMS, RESERVE: RESERVE, HAUT: HAUT, PAS: PAS, euro: euro, repartir: repartir, calculer: calculer, textes: textes, centImpot: centImpot,
    phraseReglage: phraseReglage, texteACopier: texteACopier, disposer: disposer, trace: trace, groupesDe: groupesDe, groupesDevinette: groupesDevinette, reperesDe: reperesDe, figer: figer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* --- Page --- */
  var racine = document.documentElement, SVG = "http://www.w3.org/2000/svg";
  /* Posé tout de suite, avant l'affichage : la réponse n'apparaît pas une fraction de seconde avant le jeu. */
  racine.classList.add("sal-jeu");
  function $(id) { return document.getElementById(id); }
  function immobile() {
    return racine.classList.contains("sans-mouvement") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function noeud(nom, classe, attributs, texte) {
    var e = document.createElementNS(SVG, nom);
    e.setAttribute("class", classe);
    Object.keys(attributs).forEach(function (k) { e.setAttribute(k, attributs[k]); });
    if (texte !== undefined) { e.textContent = texte; }
    return e;
  }

  /* Un dessin garde la place de ses 100 fils : à chaque changement, ils partent d'où ils étaient. */
  function Dessin(svg) {
    var fils = svg.querySelector(".sal-fils"), reperes = svg.querySelector(".sal-reperes"), bouts = null, image = 0;
    function peindre(places, y) {
      fils.replaceChildren.apply(fils, places.map(function (p) { return noeud("path", "sal-fil sal-" + p.cle, { d: trace(p, y) }); }));
    }
    this.montrer = function (groupes, etiquettes, repere, description, duree) {
      var places = disposer(groupes), cible = [].concat.apply([], places.map(function (p) { return p.bouts; })), origine = bouts;
      cancelAnimationFrame(image);
      reperes.replaceChildren.apply(reperes, reperesDe(places, etiquettes, repere).map(function (e) { return noeud.apply(null, e); }));
      svg.setAttribute("aria-label", description);
      if (!origine || !duree || immobile()) { bouts = cible; peindre(places, cible); return; }
      var debut = performance.now();
      (function avancer(t) {
        var x = Math.min(1, Math.max(0, (t - debut) / duree)), k = immobile() ? 1 : 1 - Math.pow(1 - x, 3);
        bouts = cible.map(function (b, i) { return origine[i] + (b - origine[i]) * k; });
        peindre(places, bouts);
        if (k < 1) { image = requestAnimationFrame(avancer); }
      })(debut);
    };
  }
  /* Sur téléphone, le dessin est sous la réponse : les fils attendent qu'il soit à l'écran pour se séparer. */
  function quandVisible(svg, faire) {
    if (immobile() || !window.IntersectionObserver) { faire(0); return; }
    var fait = false, vue = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { lancer(900); } }, { threshold: 0.5 });
    function lancer(duree) { if (!fait) { fait = true; vue.disconnect(); faire(duree); } }
    vue.observe(svg);
    window.addEventListener("beforeprint", function () { lancer(0); }, { once: true });
  }
  function remplirPart(curseur) { curseur.style.setProperty("--part", (curseur.value - curseur.min) / (curseur.max - curseur.min) * 100 + "%"); }

  /* Le carré à garder, dessiné avec les mêmes fils que la page. */
  function fabriquerImage(c, annee) {
    var toile = document.createElement("canvas"), x = toile.getContext("2d"), style = getComputedStyle(racine);
    var teinte = function (nom) { return style.getPropertyValue("--" + nom).trim(); };
    var blanc = teinte("blanc"), signal = teinte("signal"), brume = teinte("brume");
    var ecrire = function (t, gx, y, taille, graisse, couleur) { x.font = graisse + " " + taille + "px Inter, Arial, sans-serif"; x.fillStyle = couleur; x.fillText(t, gx, y); };
    toile.width = toile.height = 1080;
    x.fillStyle = teinte("nuit"); x.fillRect(0, 0, 1080, 1080);
    ecrire("Où va l’argent d’un salaire" + NN + "?", 70, 132, 62, 800, blanc);
    ecrire("Pour 100" + NB + "€ payés par l’employeur, chaque fil vaut 1" + NB + "€.", 70, 188, 32, 500, blanc);
    var H = 620, Y = 225, couleurs = { net: blanc, impot: brume, cotisations: signal };
    var noms = { net: "Salarié, après impôt", impot: "Impôt sur le revenu", cotisations: "Cotisations" };
    ecrire("100" + NB + "€", 70, Y + H / 2 + 14, 42, 800, blanc);
    disposer(groupesDe(c)).forEach(function (p) {
      x.strokeStyle = couleurs[p.cle]; x.lineWidth = 2.8;
      x.setLineDash(p.cle === "impot" ? [12, 6] : []);
      p.bouts.forEach(function (b, i) {
        var a = Y + depart(p.premier + i) * H / 100, d = Y + b * H / 100;
        x.beginPath(); x.moveTo(205, a); x.bezierCurveTo(380, a, 380, d, 555, d); x.stroke();
      });
      x.setLineDash([]);
      x.fillStyle = couleurs[p.cle];
      if (p.fils) { x.fillRect(560, Y + p.haut * H / 100, 10, p.hauteur * H / 100); }
      var centre = Y + p.centre * H / 100;
      ecrire(noms[p.cle], 600, centre - 14, 34, 650, blanc);
      ecrire(p.cle === "impot" ? centImpot(c) : euro(p.fils), 600, centre + 46, 60, 820, blanc);
    });
    ecrire((estExemple(c) ? "Exemple" : "Votre réglage") + NN + ": " + profil(c) + ".", 70, 895, 30, 700, blanc);
    ecrire("Une part fiscale, sans avantages. Barème de l’impôt sur les revenus de " + annee + ".", 70, 938, 30, 500, blanc);
    ecrire("Estimation" + NN + ": taux moyens, sans les réductions de cotisations.", 70, 981, 30, 500, blanc);
    ecrire("expertise-augmentee.fr", 70, 1036, 30, 750, blanc);
    return toile;
  }

  function demarrer() {
    var scene = $("sal-scene"), moteur = window.EA_SALAIRE;
    if (!scene || !moteur || !window.EA) { racine.classList.remove("sal-jeu"); return; }
    var annee = scene.getAttribute("data-annee"), exemple, dessin = new Dessin($("sal-dessin")), dessin2 = new Dessin($("sal-dessin-2"));
    var curseur = $("sal-devine"), reglage = $("sal-brut"), cadre = $("sal-cadre"), courant, dire = 0;
    try { exemple = calculer(moteur, EXEMPLE.brut, EXEMPLE.statut); } catch (_e) { racine.classList.remove("sal-jeu"); return; }
    var t = textes(exemple, annee), mots = Array.prototype.slice.call(scene.querySelectorAll("[data-mot]"));

    /* 1. Devinez */
    function deviner(duree) {
      var n = Number(curseur.value);
      remplirPart(curseur);
      $("sal-devine-valeur").textContent = euro(n);
      curseur.setAttribute("aria-valuetext", n + " euros sur 100");
      dessin.montrer(groupesDevinette(n), { net: ["Pour le salarié", euro(n)], reste: [NOMS.reste, euro(FILS - n)] }, ENTIER,
        "Votre réponse" + NN + ": " + euro(n) + " pour le salarié, " + euro(FILS - n) + " pour tout le reste.", duree);
    }
    /* 2. La réponse */
    function repondre(n) {
      racine.classList.remove("sal-jeu");
      racine.classList.add("sal-vu");
      $("sal-reponse").textContent = (n === null ? "" : "Vous aviez dit " + euro(n) + ". ") + t.reponse;
      $("sal-phrase").textContent = t.phrase;
      var description = t.phrase + (n === null ? "" : " Votre repère" + NN + ": " + euro(n) + ".");
      var separer = function (duree) { dessin.montrer(groupesDe(exemple), etiquettesCent(exemple), n === null ? ENTIER : ["Vous", euro(n), n], description, duree); };
      $("sal-dessin").setAttribute("aria-label", description);
      /* Sans réponse donnée, le partage 50/50 du départ n'est celui de personne : il disparaît tout de suite. */
      if (n === null) { separer(900); } else { quandVisible($("sal-dessin"), separer); }
      regler(0);
      $("sal-reponse").focus();
    }
    /* 3. Comprendre un mot */
    mots.forEach(function (b) {
      var cle = b.getAttribute("data-mot"), zone = $("sal-mot-" + cle), lignes = zone.querySelectorAll("p");
      t.mots[cle].forEach(function (ligne, i) { lignes[i].textContent = ligne; });
      b.addEventListener("click", function () {
        var ouvrir = b.getAttribute("aria-pressed") !== "true";
        mots.forEach(function (autre) {
          var actif = ouvrir && autre === b;
          autre.setAttribute("aria-pressed", String(actif));
          $("sal-mot-" + autre.getAttribute("data-mot")).classList.toggle("est-ouvert", actif);
        });
        if (ouvrir) { $("sal-dessin").setAttribute("data-vise", cle); } else { $("sal-dessin").removeAttribute("data-vise"); }
      });
    });
    /* 4. Avec votre salaire */
    function regler(duree) {
      var c = courant = calculer(moteur, Number(reglage.value), cadre.checked ? "cadre" : "non_cadre"), phrase = phraseReglage(c);
      remplirPart(reglage);
      $("sal-brut-valeur").textContent = euro(c.brut);
      reglage.setAttribute("aria-valuetext", euro(c.brut) + " brut par an");
      $("sal-phrase-2").textContent = phrase;
      dessin2.montrer(groupesDe(c), etiquettesMois(c), ["Total", euro(c.total), FILS], phrase + " Impôt" + NN + ": " + euro(c.impot) + ". Cotisations" + NN + ": " + euro(c.cotisations) + ".", duree);
      ["net", "impot", "salarie", "employeur", "total"].forEach(function (k) {
        $("sal-t-" + k).textContent = euro(c[k]);
        $("sal-c-" + k).textContent = k === "total" ? euro(FILS) : k === "impot" ? centImpot(c) : euro(c.cent[k]);
      });
      $("sal-suite").href = "../outils/salaire-brut-net-employeur.html#s=" + new URLSearchParams({ sens: "brut_annuel", montant: c.brut, statut: c.statut, parts: 1, avantages: 0 });
      $("sal-profil").textContent = (estExemple(c) ? "Exemple" : "Votre réglage") + NN + ": " + profil(c) + ", une part fiscale, sans avantages. Barème de l’impôt sur les revenus de " + annee + ".";
      $("sal-prevenir").hidden = estExemple(c);
    }
    function changer() {
      regler(250);
      /* Lecteur d'écran : une seule annonce, une fois le geste terminé. */
      clearTimeout(dire);
      dire = setTimeout(function () { $("sal-annonce").textContent = phraseReglage(courant); }, 700);
    }

    /* Garder l'image ou le texte : l'exemple dans la première scène, le réglage affiché dans la seconde. */
    document.querySelectorAll("[data-garder]").forEach(function (zone) {
      var etat = zone.querySelector("[role=status]"), copie = zone.querySelector("textarea");
      var choisi = function () { return zone.getAttribute("data-garder") === "reglage" ? courant : exemple; };
      zone.querySelector("[data-image]").addEventListener("click", function () {
        var c = choisi();
        document.fonts.ready.then(function () { return Promise.all(["500", "700", "800"].map(function (g) { return document.fonts.load(g + " 40px Inter"); })); }).catch(function () { /* Police absente : Arial. */ }).then(function () {
          fabriquerImage(c, annee).toBlob(function (fichier) {
            if (!fichier) { etat.textContent = "L’image n’a pas pu être créée. Copiez le texte à la place."; return; }
            var lien = document.createElement("a");
            lien.href = URL.createObjectURL(fichier);
            lien.download = "ou-va-l-argent-d-un-salaire.png";
            lien.click();
            setTimeout(function () { URL.revokeObjectURL(lien.href); }, 10000);
            etat.textContent = "Image créée. Elle est dans vos téléchargements.";
          }, "image/png");
        });
      });
      zone.querySelector("[data-texte]").addEventListener("click", function () {
        var texte = texteACopier(choisi(), annee), secours = function () {
          copie.hidden = false; copie.value = texte; copie.select();
          etat.textContent = "Copie automatique impossible. Le texte est sélectionné" + NN + ": copiez-le.";
        };
        if (!navigator.clipboard) { secours(); return; }
        navigator.clipboard.writeText(texte).then(function () { copie.hidden = true; etat.textContent = "Texte copié."; }, secours);
      });
    });

    curseur.addEventListener("input", function () { deviner(160); });
    $("sal-voir").addEventListener("click", function () { repondre(Number(curseur.value)); });
    $("sal-passer").addEventListener("click", function () { repondre(null); });
    reglage.addEventListener("input", changer);
    document.querySelectorAll("[name=sal-statut]").forEach(function (r) { r.addEventListener("change", changer); });
    deviner(0);
    /* Imprimer sans avoir répondu : le dessin montre la réponse écrite au-dessus, pas la devinette. */
    if (window.addEventListener) { window.addEventListener("beforeprint", function () { if (racine.classList.contains("sal-jeu")) { dessin.montrer(groupesDe(exemple), etiquettesCent(exemple), ENTIER, t.phrase, 0); } });
      window.addEventListener("afterprint", function () { if (racine.classList.contains("sal-jeu")) { deviner(0); } }); }
    racine.classList.add("sal-pret");
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
})();
