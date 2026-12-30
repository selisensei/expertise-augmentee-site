/* « Le trajet de votre facture » : choisir une situation, suivre le pli étape par étape, trier les clients d'un cabinet.
   Aucune règle n'est écrite ici : le script montre et compte ce que la page contient déjà. Rien n'est envoyé ni gardé. */
(function () {
  "use strict";
  var DUREE = 700, PAUSE = 200;

  /* Les situations d'un choix, la principale en premier. Une fiche convient si ses trois listes portent le choix ou « tous ».
     D'abord celles qui nomment ce client (un acompte de particulier suit le trajet du particulier), puis les plus précises, puis
     `rang` : 1 la situation propre à la personne, 2 l'événement, 3 le client. */
  function convient(liste, valeur) { return liste.indexOf(valeur) >= 0 || liste.indexOf("tous") >= 0; }
  function vague(liste, valeur) { return liste.indexOf(valeur) < 0 ? 1 : 0; }
  function poids(f, c) { return 100 * vague(f.client, c.client) + 10 * (vague(f.qui, c.qui) + vague(f.fait, c.fait)) + f.rang; }
  function choisir(fiches, c) {
    return fiches.filter(function (f) { return convient(f.qui, c.qui) && convient(f.client, c.client) && convient(f.fait, c.fait); })
      .sort(function (a, b) { return poids(a, c) - poids(b, c); }).map(function (f) { return f.cle; });
  }
  /* Le plan d'un cabinet : les groupes qui ont au moins un client, dans l'ordre d'urgence. */
  function nombre(v) { var n = Math.floor(Number(v)); return n > 0 ? Math.min(n, 9999) : 0; }
  function planifier(groupes) {
    return groupes.filter(function (g) { return nombre(g.n) > 0; }).sort(function (a, b) { return a.urgence - b.urgence; });
  }
  function csv(lignes) {
    return "\ufeff" + lignes.map(function (l) {
      return l.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(";");
    }).join("\r\n") + "\r\n";
  }
  if (typeof module === "object" && module.exports) { module.exports = { choisir: choisir, planifier: planifier, csv: csv, nombre: nombre }; }
  if (typeof document === "undefined") { return; }

  var calme = window.matchMedia("(prefers-reduced-motion: reduce)");
  function tous(q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); }

  /* --- le pli suit le trait d'une étape ------------------------------------------------------------------------- */
  function dessinerPli(svg) {
    var g = document.createElementNS(svg.namespaceURI, "g");
    g.setAttribute("class", "tf-pli");
    ["M-9 -12H4L9 -7V12H-9Z", "M-5 -3H5M-5 2H5M-5 7H1"].forEach(function (d) {
      g.appendChild(document.createElementNS(svg.namespaceURI, "path")).setAttribute("d", d);
    });
    return svg.appendChild(g);
  }
  function suivre(fiche) {
    var svg = fiche.querySelector(".tf-dessin"), etapes = tous(".tf-etapes li", fiche), pli = dessinerPli(svg);
    var commandes = document.createElement("div"), bouton = document.createElement("button"), tout = document.createElement("button"), rang = -1, image = 0, minuterie = 0;
    var bouts = etapes.map(function (li, i) { return svg.querySelector('[data-etape="' + i + '"]'); }), noeuds = tous("circle", svg);
    var ici = document.createElement("p"), dit = document.createElement("p");
    ici.className = "tf-ici";
    dit.className = "sr-only";
    dit.setAttribute("role", "status");
    commandes.className = "tf-pas";
    bouton.type = tout.type = "button";
    bouton.textContent = "Voir l’étape suivante";
    tout.className = "secondaire";
    tout.textContent = "Tout revoir";
    commandes.appendChild(bouton);
    commandes.appendChild(tout);
    [ici, commandes, dit].forEach(function (el) { svg.parentNode.appendChild(el); });
    var nommer = function (i) { return "Étape " + (i + 1) + " sur " + etapes.length + "\u202f: " + (etapes[i].firstElementChild || etapes[i]).textContent; };

    function noeudsVus() {
      noeuds.forEach(function (c) { c.classList.remove("est-vu"); });
      bouts.forEach(function (t, i) {
        if (!t || i > rang) { return; }
        [t.getPointAtLength(0), t.getPointAtLength(t.getTotalLength())].forEach(function (p) {
          noeuds.forEach(function (c) {
            if (Math.hypot(c.cx.baseVal.value - p.x, c.cy.baseVal.value - p.y) < 34) { c.classList.add("est-vu"); }
          });
        });
      });
    }
    function placer(t, part) {
      var p = t.getPointAtLength((t.getTotalLength() - 12) * part);   // le pli s'arrête au bord du rond, sans cacher son signe
      pli.setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")");
    }
    function finir(fin) {
      bouts.forEach(function (t, i) { if (t) { t.classList.toggle("est-passe", i <= rang); } });
      noeudsVus();
      if (fin) { fin(); }
    }
    function aller(i, fin) {
      cancelAnimationFrame(image);
      rang = i;
      etapes.forEach(function (li, k) {
        li.classList.toggle("est-ici", k === i);
        if (k === i) { li.setAttribute("aria-current", "step"); } else { li.removeAttribute("aria-current"); }
      });
      ici.textContent = nommer(i);
      var t = bouts[i];
      pli.classList.toggle("est-la", !!t);
      if (!t) { finir(fin); return; }
      if (calme.matches) { placer(t, 1); finir(fin); return; }
      var debut = 0;
      image = requestAnimationFrame(function pas(ms) {
        debut = debut || ms;
        var x = Math.min(1, (ms - debut) / DUREE), doux = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        placer(t, doux);
        if (x < 1) { image = requestAnimationFrame(pas); } else { finir(fin); }
      });
    }
    function arreter() { cancelAnimationFrame(image); clearTimeout(minuterie); }
    function jouer() {
      arreter();
      rang = -1; finir();
      (function enchainer() {
        aller(rang + 1, function () { if (rang < etapes.length - 1) { minuterie = setTimeout(enchainer, calme.matches ? 0 : PAUSE); } });
      }());
    }
    bouton.addEventListener("click", function () {
      arreter();
      var i = rang >= etapes.length - 1 ? 0 : rang + 1;
      if (i === 0) { rang = -1; finir(); }
      aller(i);
      dit.textContent = nommer(i) + (etapes[i].lastElementChild ? ". " + etapes[i].lastElementChild.textContent : "");
    });
    tout.addEventListener("click", jouer);
    return { jouer: jouer, arreter: arreter };
  }

  var fiches = tous(".tf-fiche"), marcheurs = {};
  if (fiches.length) {
    document.documentElement.classList.add("tf-actif");
    fiches.forEach(function (f, i) { marcheurs[f.id || i] = suivre(f); });
  }
  /* Le dessin ne se joue qu'une fois visible : sous l'écran, il attend. */
  function quandVisible(el, faire) {
    if (!("IntersectionObserver" in window)) { faire(); return; }
    var o = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); faire(); } }, { threshold: .35 });
    o.observe(el);
    return o;
  }

  var formulaire = document.getElementById("tf-questions");
  if (formulaire) {
    var annonce = document.getElementById("tf-annonce"), aussi = document.getElementById("tf-aussi"), veille = null;
    var liste = fiches.map(function (f) {
      return { cle: f.id, qui: f.dataset.qui.split(" "), client: f.dataset.client.split(" "), fait: f.dataset.fait.split(" "), rang: Number(f.dataset.rang) };
    });
    var titre = function (cle) { return document.getElementById(cle).querySelector("h3").textContent; };
    var precisions = tous(".tf-precision");
    var preciser = function (c) {
      return precisions.filter(function (p) {
        var garde = !!c && ["qui", "client", "fait"].every(function (n) { return !p.dataset[n] || p.dataset[n].split(" ").indexOf(c[n]) >= 0; });
        p.hidden = !garde;
        return garde;
      }).map(function (p) { return p.textContent; }).join(" ");
    };
    var montrer = function (cles, dire, c) {
      var plus = preciser(c);
      fiches.forEach(function (f) { f.classList.toggle("est-choisie", f.id === cles[0]); });
      Object.keys(marcheurs).forEach(function (k) { marcheurs[k].arreter(); });
      if (veille) { veille.disconnect(); }
      veille = quandVisible(document.getElementById(cles[0]).querySelector(".tf-dessin"), marcheurs[cles[0]].jouer);
      var ul = aussi.querySelector("ul");
      ul.textContent = "";
      cles.slice(1).forEach(function (cle) {
        var li = document.createElement("li"), a = document.createElement("a");
        a.href = document.getElementById(cle).querySelector("a.bouton").getAttribute("href");
        a.textContent = titre(cle);
        li.appendChild(a); ul.appendChild(li);
      });
      aussi.hidden = cles.length < 2;
      /* La fiche affichée ne répond pas à l'événement choisi : les pages qui y répondent passent avant le dessin. */
      var avant = !!c && c.fait !== "vente" && cles[0] !== c.fait;
      fiches[0].parentNode.insertBefore(aussi, avant ? fiches[0] : null);
      document.getElementById("tf-choisi").textContent = titre(cles[0]);
      if (dire) { annonce.textContent = "Trajet affiché\u202f: " + titre(cles[0]) + "." + (plus ? " " + plus : ""); }
    };
    var lire = function () {
      var v = function (n) { return formulaire.querySelector('input[name="' + n + '"]:checked').value; };
      return { qui: v("qui"), client: v("client"), fait: v("fait") };
    };
    var dernier = "";
    var afficher = function (dire) { var c = lire(); dernier = JSON.stringify(c); montrer(choisir(liste, c), dire, c); };
    formulaire.addEventListener("change", function () {
      if (location.hash) { history.replaceState(null, "", location.pathname + location.search); }   // l'ancre ne décrit plus le choix
      afficher(true);
    });
    formulaire.addEventListener("submit", function (e) { e.preventDefault(); });
    var ancre = function () {
      var f = document.getElementById(location.hash.slice(1));
      if (!f || fiches.indexOf(f) < 0) { return false; }
      ["qui", "client", "fait"].forEach(function (n) {
        var voulu = f.dataset[n].split(" ")[0], bouton = formulaire.querySelector('input[name="' + n + '"][value="' + voulu + '"]');
        if (bouton) { bouton.checked = true; }
      });
      dernier = JSON.stringify(lire());
      montrer([f.id], true);
      return true;
    };
    if (!ancre()) { afficher(false); }
    window.addEventListener("hashchange", ancre);
    /* Au retour arrière, le navigateur remet les boutons cochés après ce script : le trajet doit les suivre. */
    window.addEventListener("pageshow", function () { setTimeout(function () { if (JSON.stringify(lire()) !== dernier) { afficher(false); } }, 0); });
  } else if (fiches.length) {
    quandVisible(fiches[0].querySelector(".tf-dessin"), marcheurs[0].jouer);
  }

  /* --- le cabinet trie ses clients ------------------------------------------------------------------------------ */
  var cabinet = document.getElementById("tf-cabinet");
  if (cabinet) {
    document.documentElement.classList.add("tf-actif");
    var total = document.getElementById("tf-total"), depart = total.textContent, plans = {};
    tous(".tf-plan").forEach(function (p) { plans[p.dataset.cle] = p; });
    var groupes = function () {
      return tous(".tf-groupe", cabinet).map(function (g) {
        return { cle: g.dataset.cle, urgence: Number(g.dataset.urgence), nom: g.querySelector("label").textContent, n: nombre(g.querySelector("input").value) };
      });
    };
    var compter = function () {
      var plan = planifier(groupes()), somme = plan.reduce(function (s, g) { return s + g.n; }, 0);
      Object.keys(plans).forEach(function (cle) {
        var g = plan.filter(function (x) { return x.cle === cle; })[0];
        plans[cle].classList.toggle("est-vide", somme > 0 && !g);
        plans[cle].querySelector(".tf-nombre").textContent = g ? "\u202f: " + g.n + (g.n > 1 ? " clients" : " client") : "";
      });
      total.textContent = somme ? somme + (somme > 1 ? " clients répartis" : " client réparti") + " en " + plan.length + (plan.length > 1 ? " groupes. Commencez par le premier." : " groupe.") : depart;
    };
    cabinet.addEventListener("input", compter);
    cabinet.addEventListener("change", function (e) { e.target.value = nombre(e.target.value); });
    window.addEventListener("pageshow", function () { setTimeout(compter, 0); });
    cabinet.addEventListener("submit", function (e) { e.preventDefault(); });
    document.getElementById("tf-imprimer").addEventListener("click", function () { window.print(); });
    document.getElementById("tf-csv").addEventListener("click", function () {
      var plan = planifier(groupes()), choisis = plan.length ? plan : groupes().sort(function (a, b) { return a.urgence - b.urgence; });
      var lignes = [["Ordre", "Groupe", "Clients", "À faire"]].concat(choisis.map(function (g, i) {
        return [i + 1, g.nom, g.n || "", plans[g.cle].querySelector("p").textContent];
      }));
      var a = document.createElement("a"), url = URL.createObjectURL(new Blob([csv(lignes)], { type: "text/csv;charset=utf-8" }));
      a.href = url; a.download = "facture-electronique-plan-clients.csv"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    compter();
  }
}());
