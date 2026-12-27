/* Les coulisses (27/12/2026) : une même matière, des milliers de points, prend la forme de chaque étape. Le défilement reste celui
   du navigateur. Rien n'est chargé d'ailleurs ni enregistré. Sans WebGL, la page se lit sans la scène et ses réglages marchent. */
(function () {
  "use strict";

  /* Combien de jours, au plus, avec n prolongations au plafond. */
  function total(n) { return 31 + 62 * n; }

  /* Où en est la lecture : l'étape du dessus et la part du chemin vers la suivante. `centres` : milieux des étapes, `y` : milieu de l'écran.
     La figure tient en place pendant un tiers du trajet de chaque côté, pour qu'on ait le temps de la lire. */
  function position(centres, y) {
    var i = 0, f, t;
    if (y <= centres[0]) { return { i: 0, t: 0 }; }
    if (y >= centres[centres.length - 1]) { return { i: centres.length - 1, t: 0 }; }
    while (y > centres[i + 1]) { i += 1; }
    f = (y - centres[i]) / (centres[i + 1] - centres[i]);
    t = Math.min(1, Math.max(0, (f - 0.33) / 0.34));
    return { i: i, t: t * t * (3 - 2 * t) };
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { total: total, position: position }; }
  if (typeof document === "undefined") { return; }

  var film = document.querySelector("[data-film]");
  if (!film) { return; }
  var un = function (s) { return film.querySelector(s); };
  var tous = function (s) { return Array.prototype.slice.call(film.querySelectorAll(s)); };
  var etapes = tous(".cl-etape"), noms = etapes.map(function (e) { return e.getAttribute("data-forme"); });
  var enveloppe = film.getAttribute("data-voix").split(" ").map(Number);
  var reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  var scene = null, prolongations = 1, son = null;

  // --- Les réglages de la page, avec ou sans scène ------------------------------------------------------------------
  var curseur = un("#cl-n");
  un("[data-reglage]").hidden = false;
  function compter() {
    prolongations = Number(curseur.value);
    var jours = total(prolongations) + " jours";
    un("[data-total]").textContent = jours;
    un("[data-detail]").textContent = prolongations ? "31 jours, puis " + prolongations + " fois 62 jours" : "un premier arrêt, sans prolongation";
    curseur.setAttribute("aria-valuetext", prolongations + " prolongation" + (prolongations > 1 ? "s" : "") + ", " + jours);
    if (scene) { scene.changer("calcul"); }
  }
  curseur.addEventListener("input", compter);
  curseur.value = "1";
  compter();

  var verdict = un("[data-verdict]"), avis = un("[data-avis]"), trouve = false;
  verdict.firstElementChild.hidden = true;     // la zone annoncée reste en place, seul son contenu apparaît
  verdict.setAttribute("aria-live", "polite");
  var phrases = tous("[data-phrase]").map(function (li) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = li.textContent;
    b.setAttribute("aria-pressed", "false");
    li.textContent = "";
    li.appendChild(b);
    b.addEventListener("click", function () {
      phrases.forEach(function (p) { p.setAttribute("aria-pressed", String(p === b)); });
      trouve = true;
      avis.textContent = li.getAttribute("data-phrase") === "faux" ? "Bien vu, cette phrase est fausse." : "Celle-ci est juste. C’est la deuxième qui est fausse.";
      verdict.firstElementChild.hidden = false;
      verdict.scrollIntoView({ block: "nearest", behavior: reduit.matches ? "auto" : "smooth" });
      if (scene) { scene.changer("doute"); }
    });
    return b;
  });

  var ecouter = un("[data-ecouter]");
  ecouter.hidden = false;
  function taire() {
    if (son) { son.pause(); son = null; }
    ecouter.textContent = "Écouter Inès";
    if (scene) { scene.reveiller(); }
  }
  ecouter.addEventListener("click", function () {
    if (son) { taire(); return; }
    son = new Audio("redaction/ines-1.mp3");
    son.addEventListener("ended", taire);
    ecouter.textContent = "Arrêter";
    son.play().catch(taire);
    if (scene) { scene.reveiller(); }
  });
  // Le bouton « Arrêter » hors de vue, la voix se tait.
  document.addEventListener("visibilitychange", function () { if (document.hidden && son) { taire(); } });
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(function (e) { if (son && !e[e.length - 1].isIntersecting) { taire(); } }).observe(un("#parler"));
  }

  var plans = un("#cl-plans"), bureau = un("[data-bureau]");
  un("[data-plans]").hidden = false;
  function ecarter() { bureau.style.setProperty("--ecart", String(plans.value / 100)); }
  plans.addEventListener("input", ecarter);
  plans.value = "60";
  ecarter();

  // --- Les figures, dessinées avec la police du site puis changées en points ----------------------------------------
  var L = 1000, H = 800, GRIS = "#f00", CLAIR = "#0f0", BLEU = "#00f";
  function police(c, taille, graisse) { c.font = graisse + " " + taille + "px Inter, Arial, sans-serif"; }
  /* Un texte à la ligne ; les morceaux entre deux barres sont en clair. */
  function texte(c, phrase, x, y, large, pas) {
    var cx = x, clair = false;
    phrase.split("|").forEach(function (bout) {
      c.fillStyle = clair ? CLAIR : GRIS;
      bout.split(" ").forEach(function (mot) {
        if (!mot) { return; }
        var w = c.measureText(mot + " ").width;
        if (cx + w > x + large) { cx = x; y += pas; }
        c.fillText(mot, cx, y);
        cx += w;
      });
      clair = !clair;
    });
    return y + pas;
  }
  function feuille(c) {
    c.strokeStyle = GRIS; c.lineWidth = 3;
    c.strokeRect(150, 20, 700, 760);
  }
  var FORMES = {
    page: function (c) {
      feuille(c);
      police(c, 40, 750); c.fillStyle = CLAIR;
      c.fillText("La durée des arrêts de travail", 195, 95); c.fillText("plafonnée", 195, 143);
      police(c, 34, 600);
      var y = texte(c, "Un décret du |12 juin 2026| plafonne la durée des arrêts de travail prescrits à compter du |1er septembre 2026| :", 195, 215, 610, 46);
      y = texte(c, "la durée d’un arrêt maladie ne pourra plus dépasser |31 jours| (pour la première prescription) ;", 195, y + 24, 610, 46);
      texte(c, "chaque prolongation d’arrêt ne pourra pas dépasser |62 jours|.", 195, y + 24, 610, 46);
    },
    faits: function (c) {
      c.fillStyle = CLAIR;
      police(c, 190, 750); c.fillText("31 jours", 60, 220); c.fillText("62 jours", 60, 440);
      police(c, 78, 600); c.fillStyle = GRIS;
      c.fillText("12 juin 2026", 68, 590); c.fillText("1er septembre 2026", 68, 710);
    },
    calcul: function (c) {
      var n = total(prolongations), i, col, pas = 44, large;
      police(c, 170, 750); c.fillStyle = CLAIR; c.fillText(String(n), 60, 170); large = c.measureText(String(n)).width;
      police(c, 60, 600); c.fillStyle = GRIS; c.fillText("jours", 82 + large, 170);
      for (i = 0; i < n; i += 1) {
        col = i < 31 ? CLAIR : Math.floor((i - 31) / 62) % 2 ? GRIS : BLEU;
        c.fillStyle = col;
        c.fillRect(65 + (i % 20) * pas, 240 + Math.floor(i / 20) * pas, 32, 32);
      }
    },
    doute: function (c) {
      if (!trouve) { police(c, 760, 750); c.fillStyle = CLAIR; c.fillText("?", 270, 680); return; }
      police(c, 88, 750); c.fillStyle = CLAIR;
      c.fillText("Une autre", 60, 200); c.fillText("prolongation", 60, 300); c.fillText("reste possible", 60, 400);
      police(c, 52, 500); c.fillStyle = GRIS;
      c.fillText("si l’état de santé du", 63, 520); c.fillText("salarié le nécessite", 63, 590);
    },
    voix: function (c) {
      var pas = 940 / enveloppe.length;
      enveloppe.forEach(function (v, i) {
        var h = 10 + v * 5.4;
        c.fillStyle = CLAIR;
        c.fillRect(30 + i * pas, 400 - h / 2, pas * 0.62, h);
      });
    },
    article: function (c) {
      feuille(c);
      c.fillStyle = CLAIR; police(c, 62, 750);
      c.fillText("Arrêt maladie", 195, 125);
      police(c, 48, 750);
      c.fillText("31 jours au départ,", 195, 205); c.fillText("62 par prolongation", 195, 262);
      police(c, 34, 600);
      var y = texte(c, "Notez la date de prescription et le type d’arrêt, premier arrêt ou prolongation. Ce sont les deux informations qui disent quel plafond s’applique.", 195, 345, 610, 46);
      c.strokeStyle = BLEU; c.lineWidth = 22; c.lineCap = "round"; c.lineJoin = "round";
      c.beginPath(); c.moveTo(215, y + 90); c.lineTo(255, y + 130); c.lineTo(330, y + 40); c.stroke();
      police(c, 36, 600); c.fillStyle = CLAIR; c.fillText("Source officielle jointe", 370, y + 102);
    }
  };

  /* Tire `n` points dans l'encre d'une figure : x, y, z et teinte (0 gris, 1 clair, 2 bleu). Le clair attire plus de points. */
  function points(nom, n) {
    var out = new Float32Array(n * 4), i, k;
    if (nom === "sol") {
      for (i = 0; i < n; i += 1) {
        var rang = i % 2, a = Math.round(Math.random() * 18) / 9 - 1, b = Math.random() * 2 - 1;
        out[i * 4] = (rang ? a : b) * 1.9; out[i * 4 + 1] = -0.72; out[i * 4 + 2] = (rang ? b : a) * 1.6; out[i * 4 + 3] = 0;
      }
      return out;
    }
    var toile = document.createElement("canvas"), entree = nom === "entree";
    toile.width = L; toile.height = H;
    var c = toile.getContext("2d", { willReadFrequently: true });
    FORMES[entree ? "page" : nom](c);
    var d = c.getImageData(0, 0, L, H).data, encre = [];
    for (i = 0; i < L * H; i += 1) {
      if (d[i * 4 + 3] < 120) { continue; }
      k = d[i * 4 + 1] > 120 ? 1 : d[i * 4 + 2] > 120 ? 2 : 0;
      encre.push(i * 3 + k);
      if (k === 1) { encre.push(i * 3 + k); }
    }
    for (i = 0; i < n; i += 1) {
      var v = encre[Math.floor(Math.random() * encre.length)], p = Math.floor(v / 3);
      var x = (p % L + Math.random() * 0.8 - L / 2) / (H / 2), y = -(Math.floor(p / L) + Math.random() - H / 2) / (H / 2), z = 0;
      if (entree) {   // la feuille est couchée, et un point sur trois s'en détache
        z = -y * 1.15; y = y * 0.34 - 0.35;
        if (i % 3 === 0) { var saut = Math.pow(Math.random(), 2.2); y += saut * 1.7; x += (Math.random() - 0.5) * saut * 1.6; z += (Math.random() - 0.5) * saut; }
      }
      out[i * 4] = x; out[i * 4 + 1] = y; out[i * 4 + 2] = z; out[i * 4 + 3] = v % 3;
    }
    return out;
  }

  var SOMMETS = "attribute vec4 a;attribute vec4 b;attribute vec3 h;uniform float t,s,dpr,tete,son,temps,calme;uniform vec2 deca,vue,angle;varying vec3 teinte;varying float voile;" +
    "vec3 couleur(float k){return k<.5?vec3(.72,.77,.84):k<1.5?vec3(1.):vec3(.012,.361,.941);}" +
    "void main(){float r=clamp((t-h.x*.35)/.65,0.,1.);r=r*r*(3.-2.*r);vec3 p=mix(a.xyz,b.xyz,r);float m=sin(r*3.14159);" +
    "p+=m*vec3((h.y-.5)*1.1,(h.z-.5)*.9,(h.x-.3)*1.5);p.y*=1.+son*.35;" +
    "p+=calme*.003*vec3(sin(temps*.9+h.x*40.),cos(temps*.8+h.y*40.),0.);" +
    "float ca=cos(angle.x),sa=sin(angle.x),cb=cos(angle.y),sb=sin(angle.y);p=vec3(p.x*ca+p.z*sa,p.y,p.z*ca-p.x*sa);p=vec3(p.x,p.y*cb-p.z*sb,p.y*sb+p.z*cb);" +
    "float w=3.6-p.z;vec3 col=mix(couleur(a.w),couleur(b.w),r);if(tete>-5.&&p.x>tete)col=vec3(.573,.635,.714);teinte=col;voile=clamp(1.45-w*.12,.35,1.);" +
    "gl_Position=vec4(p.xy*s*3.6/vue+deca*w,0.,w);gl_PointSize=max(1.,(.95+h.y*.75)*dpr*3.6/w*(1.+m*.8));}";
  var FRAGMENTS = "precision mediump float;varying vec3 teinte;varying float voile;void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25)discard;gl_FragColor=vec4(teinte*voile,1.);}";

  function monter() {
    var boite = un("[data-scene]"), toile = boite.querySelector("canvas");
    var gl = toile.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) { return null; }
    function nuancier(genre, code) { var o = gl.createShader(genre); gl.shaderSource(o, code); gl.compileShader(o); return o; }
    var prog = gl.createProgram();
    gl.attachShader(prog, nuancier(gl.VERTEX_SHADER, SOMMETS));
    gl.attachShader(prog, nuancier(gl.FRAGMENT_SHADER, FRAGMENTS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { return null; }
    gl.useProgram(prog);
    var N = window.innerWidth < 960 ? 16000 : 36000, u = {}, tampons = {}, i;
    ["t", "s", "dpr", "tete", "son", "temps", "calme", "deca", "vue", "angle"].forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });
    var lieu = { a: gl.getAttribLocation(prog, "a"), b: gl.getAttribLocation(prog, "b"), h: gl.getAttribLocation(prog, "h") };
    function tampon(donnees) { var o = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o); gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW); return o; }
    function brancher(ou, quoi, taille) { gl.bindBuffer(gl.ARRAY_BUFFER, quoi); gl.enableVertexAttribArray(ou); gl.vertexAttribPointer(ou, taille, gl.FLOAT, false, 0, 0); }
    var hasard = new Float32Array(N * 3);
    for (i = 0; i < hasard.length; i += 1) { hasard[i] = Math.random(); }
    noms.forEach(function (n) { tampons[n] = tampon(points(n, N)); });
    brancher(lieu.h, tampon(hasard), 3);
    gl.clearColor(2 / 255, 33 / 255, 80 / 255, 1);

    var centres = [], larg = 0, haut = 0, dpr = 1, etroit = false, cible = { x: 0, y: 0 }, angle = { x: 0, y: 0 };
    var p = 0, demande = 0, enVue = true, perdu = false, sommet = 0, change = null, debut = performance.now();
    function mesurer() {
      var r = film.getBoundingClientRect().top;
      centres = etapes.map(function (e) { var b = e.getBoundingClientRect(); return b.top - r + b.height / 2; });
      if (boite.clientWidth !== larg || Math.abs(boite.clientHeight - haut) > 1) {
        larg = boite.clientWidth; haut = boite.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
        toile.width = Math.round(larg * dpr); toile.height = Math.round(haut * dpr);
        gl.viewport(0, 0, toile.width, toile.height);
      }
      etroit = window.innerWidth <= 960;
      var tete = document.querySelector("header.entete");
      sommet = tete && getComputedStyle(tete).position === "sticky" ? tete.offsetHeight : 0;
    }
    function lieuDeLecture() {
      var o = position(centres, window.innerHeight / 2 - film.getBoundingClientRect().top);
      return o.i + o.t;
    }
    function dessiner(quand) {
      demande = 0;
      if (perdu || !enVue || document.hidden) { return; }
      var calme = reduit.matches, but = lieuDeLecture(), ecart = but - p;
      if (calme) { p = Math.round(but); } else { p = Math.abs(ecart) > 2 ? but : p + ecart * 0.16; }
      var i0 = Math.min(noms.length - 1, Math.floor(p + 0.0005)), i1 = Math.min(noms.length - 1, i0 + 1), t = Math.max(0, p - i0);
      var de = tampons[noms[i0]], vers = tampons[noms[i1]];
      if (change) {
        var c = calme ? 1 : Math.min(1, (quand - change.debut) / 900);
        if (c >= 1) { gl.deleteBuffer(change.de); change = null; }
        else if (noms[i0] === change.nom && t < 0.02) { de = change.de; vers = tampons[change.nom]; t = c; }
      }
      brancher(lieu.a, de, 4); brancher(lieu.b, vers, 4);
      angle.x += (cible.x - angle.x) * 0.06; angle.y += (cible.y - angle.y) * 0.06;
      var voix = noms[Math.round(p)] === "voix", tete = -9, fort = 0, avance;
      if (voix && son && son.duration) {
        avance = son.currentTime / son.duration;
        tete = (30 + avance * 940 - L / 2) / (H / 2);
        fort = calme ? 0 : (enveloppe[Math.min(enveloppe.length - 1, Math.floor(avance * enveloppe.length))] || 0) / 100;
      }
      var tour = calme ? 0 : Math.sin((quand - debut) / 5200) * 0.07;
      gl.clear(gl.COLOR_BUFFER_BIT);
      // La figure garde sa place à droite du texte, ou en haut d'un écran étroit.
      var taille = etroit ? Math.min(larg * 0.37, (haut * 0.54 - sommet) * 0.46) : Math.min(larg * 0.21, haut * 0.4);
      gl.uniform1f(u.t, t); gl.uniform1f(u.s, taille); gl.uniform1f(u.dpr, dpr * (etroit ? 0.8 : 1)); gl.uniform1f(u.tete, tete);
      gl.uniform1f(u.son, fort); gl.uniform1f(u.temps, (quand - debut) / 1000); gl.uniform1f(u.calme, calme ? 0 : 1);
      gl.uniform2f(u.vue, larg / 2, haut / 2);
      gl.uniform2f(u.deca, etroit ? 0 : 0.42, etroit ? 1 - (sommet + haut * 0.54) / haut : -sommet / haut);
      gl.uniform2f(u.angle, tour + angle.x - (etroit ? 0 : 0.1), angle.y);
      gl.drawArrays(gl.POINTS, 0, N);
      if (!calme || change || son) { reveiller(); }
    }
    function reveiller() { if (!demande && !perdu) { demande = requestAnimationFrame(dessiner); } }
    window.addEventListener("scroll", reveiller, { passive: true });
    window.addEventListener("resize", function () { mesurer(); reveiller(); });
    if (typeof ResizeObserver !== "undefined") { new ResizeObserver(function () { mesurer(); reveiller(); }).observe(film); }
    document.addEventListener("visibilitychange", reveiller);
    reduit.addEventListener("change", reveiller);
    if (window.matchMedia("(pointer: fine)").matches) {
      film.addEventListener("pointermove", function (e) {
        if (reduit.matches) { cible.x = 0; cible.y = 0; return; }
        cible.x = (e.clientX / window.innerWidth - 0.5) * 0.35; cible.y = (e.clientY / window.innerHeight - 0.5) * 0.18;
      }, { passive: true });
    }
    new IntersectionObserver(function (e) {
      enVue = e[e.length - 1].isIntersecting;
      if (enVue) { reveiller(); }
    }).observe(film);
    toile.addEventListener("webglcontextlost", function (e) { perdu = true; toile.style.visibility = "hidden"; });   // la mise en page ne bouge pas : le lecteur garde sa place
    return {
      mesurer: mesurer, reveiller: reveiller,
      changer: function (nom) {
        if (perdu) { return; }
        if (change) { gl.deleteBuffer(change.de); }
        change = { nom: nom, de: tampons[nom], debut: performance.now() };
        tampons[nom] = tampon(points(nom, N));
        reveiller();
      }
    };
  }

  function lancer() {
    un("[data-scene]").hidden = false;
    film.classList.add("cl-vivant");
    try { scene = monter(); } catch (e) { scene = null; }
    if (!scene) { un("[data-scene]").hidden = true; film.classList.remove("cl-vivant"); return; }
    scene.mesurer();
    scene.reveiller();
  }
  // Les figures sont dessinées avec la police du site : on l'attend, sans jamais bloquer la page.
  if (document.fonts && document.fonts.load) { document.fonts.load("750 40px Inter").then(lancer, lancer); } else { lancer(); }
}());
