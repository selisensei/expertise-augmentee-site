/* La rédaction à visiter (24/12/2026, ea_media/redaction_accueil.py) : ouvre et ferme les cinq bureaux déjà écrits dans la page,
   note l'avis du lecteur sur chaque réponse d'IA, et charge le décor 3D s'il peut l'être. Rien n'est enregistré ni envoyé. */
(function () {
  "use strict";
  var scene = document.querySelector("[data-redaction]");
  if (!scene) { return; }
  var un = function (s, p) { return (p || scene).querySelector(s); };
  var tous = function (s, p) { return Array.prototype.slice.call((p || scene).querySelectorAll(s)); };
  var portes = tous(".rd-portes a"), bureaux = tous(".rd-bureau"), retour = un("[data-retour]"), voix = un("[data-voix]");
  var rangee = un(".rd-portes"), annonce = un("[data-annonce]"), total = Number(un(".rd-bureaux").getAttribute("data-total"));
  var ouvert = -1, decor = null, pret = null, perdu = false, son = null, avis = {}, enRetour = false;

  function calme() {
    return document.documentElement.classList.contains("sans-mouvement") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function taire() { if (son) { son.pause(); son = null; } if (decor) { decor.parler(-1); } }
  function dire(i, n) {
    taire();
    if (voix.getAttribute("aria-pressed") !== "true") { return; }
    son = new Audio("redaction/" + bureaux[i].getAttribute("data-bureau") + "-" + n + ".mp3");
    son.addEventListener("playing", function () { if (decor) { decor.parler(i); } });
    son.addEventListener("ended", function () { if (decor) { decor.parler(-1); } });
    son.play().catch(function () {});
  }
  function enDefi(b) { var d = un(".rd-defi", b); return !!d && !d.hidden; }

  /* Sans décor, la fiche remplace la liste des sujets, plus haut dans la page : si son début n'est pas à l'écran, on y ramène
     le lecteur, d'un coup. Avec le décor, elle est presque toujours déjà en vue et rien ne bouge. */
  function horsVue(e) { var haut = e.getBoundingClientRect().top; return haut < 0 || haut > window.innerHeight - 120; }
  function ramener(fiche) {
    [scene, fiche].forEach(function (c) { if (horsVue(fiche)) { c.scrollIntoView({ block: "start", behavior: "instant" }); } });
  }

  function montrer(i) {
    var avant = ouvert;
    taire();
    ouvert = i;
    scene.classList.toggle("est-ouvert", i >= 0);
    retour.hidden = i < 0;
    bureaux.forEach(function (b, n) { b.hidden = n !== i; });
    portes.forEach(function (p, n) { if (n === i) { p.setAttribute("aria-current", "true"); } else { p.removeAttribute("aria-current"); } });
    if (decor) { decor.aller(i); if (i < 0) { suivreRangee(); } }
    if (i >= 0) {
      bureaux[i].scrollTop = 0;
      bureaux[i].focus({ preventScroll: true });
      ramener(bureaux[i]);
      if (enDefi(bureaux[i])) { dire(i, avis[i] === undefined ? 1 : 2); }
    } else if (avant >= 0) {
      portes[avant].focus({ preventScroll: true });
      if (horsVue(portes[avant])) { portes[avant].scrollIntoView({ block: "center", behavior: "instant" }); }
    }
  }

  /* Un bureau ouvert a son adresse (#bureau-claire) : le bouton « retour » du navigateur le referme au lieu de quitter l'accueil. */
  function choisir(i) {
    if (i === ouvert || enRetour) { return; }
    if (i < 0) {
      /* Un second appui avant la fin du retour ne doit pas quitter l'accueil. */
      if (history.state && history.state.bureau) { enRetour = true; history.back(); return; }
      history.replaceState(null, "", location.pathname + location.search);
    } else {
      history[ouvert < 0 ? "pushState" : "replaceState"]({ bureau: true }, "", "#" + bureaux[i].id);
    }
    montrer(i);
  }
  function selonAdresse() {
    enRetour = false;
    var i = bureaux.map(function (b) { return "#" + b.id; }).indexOf(location.hash);
    if (i !== ouvert) { montrer(i); }
  }

  /* Sur téléphone, le décor suit la rangée des sujets : le bureau montré est celui de la première carte entière. */
  function suivreRangee() {
    if (!decor || ouvert >= 0) { return; }
    var bord = rangee.getBoundingClientRect().left, meilleur = 0, ecart = Infinity;
    portes.forEach(function (p, i) {
      var e = Math.abs(p.getBoundingClientRect().left - bord - 18);
      if (e < ecart) { ecart = e; meilleur = i; }
    });
    if (rangee.scrollWidth - rangee.clientWidth - rangee.scrollLeft < 8 && rangee.scrollLeft > 0) { meilleur = portes.length - 1; }
    decor.regarder(meilleur);
  }

  function tester(i) {
    var b = bureaux[i], d = un(".rd-defi", b);
    un(".rd-decrypte", b).hidden = true;
    un("[data-tester]", b).hidden = true;
    un(".rd-actions", b).hidden = true;
    d.hidden = false;
    b.scrollTop = 0;
    un("h2", d).focus({ preventScroll: true });
    ramener(b);
    dire(i, 1);
  }

  function repondre(i, choix) {
    var b = bureaux[i], d = un(".rd-defi", b), juste = d.getAttribute("data-juste"), v = un(".rd-verdict", d);
    var bon = choix === juste;
    avis[i] = bon;
    un("[data-resultat]", v).textContent = bon ? "Bien vu." : "Pas cette fois.";
    un(".rd-choix", d).hidden = true;
    un("blockquote", d).hidden = true;
    v.hidden = false;
    var faits = Object.keys(avis).length, bons = Object.keys(avis).filter(function (n) { return avis[n]; }).length;
    var porte = un(".rd-note", portes[i]) || portes[i].appendChild(document.createElement("span"));
    porte.className = "rd-note";
    porte.textContent = bon ? "Bien vu" : "Vu";
    var suivant = un("[data-suivant]", b);
    suivant.hidden = faits >= total;
    un(".rd-actions", b).hidden = false;
    if (faits >= total) {
      var fin = document.createElement("p");
      fin.className = "rd-score";
      fin.textContent = "Votre score : " + bons + " sur " + total;
      v.appendChild(fin);
    }
    b.scrollTop = 0;
    v.focus({ preventScroll: true });
    ramener(b);
    if (decor) { decor.juger(i, juste === "oui"); }
    annonce.textContent = faits >= total ? "Votre score : " + bons + " sur " + total : "";
    dire(i, 2);
  }

  function suivant(i) {
    for (var n = 1; n < bureaux.length; n += 1) {
      var j = (i + n) % bureaux.length;
      if (avis[j] === undefined && un(".rd-defi", bureaux[j])) { return j; }
    }
    return -1;
  }

  portes.forEach(function (p, i) {
    p.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
      e.preventDefault();
      choisir(i === ouvert ? -1 : i);
    });
  });
  scene.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) { return; }
    if (b.hasAttribute("data-retour")) { choisir(-1); }
    if (b.hasAttribute("data-tester")) { tester(ouvert); }
    if (b.hasAttribute("data-avis")) { repondre(ouvert, b.getAttribute("data-avis")); }
    if (b.hasAttribute("data-suivant")) { var j = suivant(ouvert); choisir(j); if (j >= 0) { tester(j); } }
    if (b === voix) {
      var actif = voix.getAttribute("aria-pressed") !== "true";
      voix.setAttribute("aria-pressed", String(actif));
      voix.textContent = actif ? "Couper les voix" : "Écouter les voix (IA)";
      if (actif && ouvert >= 0 && enDefi(bureaux[ouvert])) { dire(ouvert, avis[ouvert] === undefined ? 1 : 2); } else { taire(); }
    }
  });
  scene.addEventListener("keydown", function (e) { if (e.key === "Escape" && ouvert >= 0) { choisir(-1); } });
  window.addEventListener("popstate", selonAdresse);
  selonAdresse();
  voix.hidden = total === 0;
  rangee.addEventListener("scroll", suivreRangee, { passive: true });

  /* Le décor : après la première image de la page. Sans lui, les portraits et les cinq bureaux suffisent. */
  function sansDecor() {
    if (decor) { decor.parler(-1); }
    decor = null;
    scene.classList.remove("avec-3d");
    scene.classList.add("sans-3d");
    scene.setAttribute("data-etat", "sans");
  }
  function avecDecor() {
    decor = pret;
    scene.classList.remove("sans-3d");
    scene.classList.add("avec-3d");
    scene.setAttribute("data-etat", "avec");
    Object.keys(avis).forEach(function (n) { decor.juger(Number(n), un(".rd-defi", bureaux[n]).getAttribute("data-juste") === "oui"); });
    decor.aller(ouvert);
    if (ouvert < 0) { suivreRangee(); }
  }
  function charger() {
    var lien = document.querySelector("[data-scene-3d]"), eco = navigator.connection && navigator.connection.saveData;
    if (eco || !lien || !window.WebGL2RenderingContext) { sansDecor(); return; }
    import(lien.href).then(function (m) {
      return m.creer(un(".rd-scene"), {
        sujets: portes.map(function (p, i) { return { cle: bureaux[i].getAttribute("data-bureau"), titre: un("strong", p).textContent }; }),
        fil: scene.getAttribute("data-fil"), calme: calme, choisir: choisir,
        /* La puce graphique peut reprendre sa mémoire à tout moment : les portraits reviennent, puis le décor s'il est rendu. */
        perdre: function () { perdu = true; sansDecor(); },
        rendre: function () { perdu = false; if (pret) { avecDecor(); } }
      });
    }).then(function (d) {
      pret = d;
      if (!perdu) { avecDecor(); }
    }).catch(sansDecor);
  }
  if (document.readyState === "complete") { charger(); } else { window.addEventListener("load", charger); }
}());
