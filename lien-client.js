/* « Envoyer à mon client » : le professionnel copie un lien, son client ouvre le même simulateur en vue client.
   Tout tient dans l'ancre (#s=ea-client=date&cabinet=…&réglages&ea-empreinte=…), que le navigateur n'envoie jamais au serveur.
   DOM pur, rien d'enregistré. */
(function () {
  "use strict";
  var CLE = "ea-client", FIN = "ea-empreinte";

  /* Empreinte courte d'un texte (FNV-1a, 32 bits). Elle repère un changement, elle ne prouve rien. */
  function empreinte(phrase) {
    var s = String(phrase || "").replace(/\s+/g, " ").trim(), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i += 1) { h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); }
    return s ? (h >>> 0).toString(36) : "";
  }
  /* Trois empreintes : les réglages, la phrase de réponse, l'explication. Un compte à rebours (« 254 jours ») change
     chaque jour sans que la règle change : il n'entre pas dans la troisième. */
  function empreintes(scenario, phrase, explication) {
    return [scenario, phrase, String(explication || "").replace(/\d[\d\s]*jours?/g, "")].map(empreinte);
  }
  function jourIso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }

  /* theme : l'ancre de EA_THEME (« #couleur=…&cabinet=… »). La marque vient en tête et l'empreinte à la fin :
     un lien coupé par une messagerie reste une vue client, et son empreinte manque. */
  function construire(base, scenario, theme, jour, phrase, explication) {
    return base + "#s=" + CLE + "=" + jour.replace(/-/g, "") + String(theme || "").replace(/^#/, "&") + "&" + scenario + "&" + FIN + "=" + empreintes(scenario, phrase, explication).join("-");
  }
  /* null si l'ancre n'est pas un lien client. Une date ou une empreinte abîmée est ignorée. */
  function lire(ancre) {
    var h = String(ancre || "");
    if (h.indexOf("#s=") !== 0) { return null; }
    var p = new URLSearchParams(h.slice(3));
    if (!p.has(CLE)) { return null; }
    var m = /^(\d{4})(\d{2})(\d{2})$/.exec(p.get(CLE)), e = /^[0-9a-z]{1,7}(?:-[0-9a-z]{1,7}){2}$/.exec(p.get(FIN) || ""), jour = "";
    if (m) {
      var d = new Date(+m[1], +m[2] - 1, +m[3]), demain = new Date();
      demain.setDate(demain.getDate() + 1); // l'expéditeur peut avoir un jour d'avance, outre-mer
      jour = m[1] + "-" + m[2] + "-" + m[3];
      if (jourIso(d) !== jour || jour < "2026-12-01" || jour > jourIso(demain)) { jour = ""; }
    }
    return { jour: jour, empreintes: e ? e[0].split("-") : null };
  }
  /* « #resultat » mène à un endroit de la page ; « #s=… » ou « #couleur=… » porte des réglages. */
  function estNavigation(ancre) { return /^#[^=]+$/.test(String(ancre || "")); }

  var api = { empreinte: empreinte, empreintes: empreintes, construire: construire, lire: lire, estNavigation: estNavigation, vue: false, lien: function () { return ""; } };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_LIEN_CLIENT = api; }
  if (typeof document === "undefined") { return; }

  var J = window.EA_JUSTIFICATIF, T = window.EA_THEME, EA = window.EA;
  var result = document.getElementById("resultat"), details = document.getElementById("resultat-contenu");
  var actions = document.querySelector(".actions-calcul"), atelier = document.querySelector(".atelier-simulateur");
  if (!J || !J.scenario || !T || !EA || !result || !details || !actions || !atelier) { return; }
  var el = EA.el, integre = /[?&]embed=1(?:&|$)/.test(window.location.search);
  var page = window.location.href.split(/[?#]/)[0];

  /* Pas de réponse en une phrase ou pas de lecture client : pas de lien. */
  function phrase() {
    var grand = details.querySelector(".grand");
    return !result.hidden && grand && details.querySelector(".lecture-client") ? grand.textContent.trim() : "";
  }

  function explication() {
    return Array.prototype.map.call(details.querySelectorAll(".lecture-client > p:not([data-hors-impression]), .lecture-client > ul li"), function (n) { return n.textContent; }).join(" ");
  }

  var recu = lire(window.location.hash);
  api.vue = Boolean(recu);
  if (recu) { vueClient(recu); } else { panneau(); }

  window.addEventListener("hashchange", function () {
    var ancre = window.location.hash;
    if (recu && ancre === recu.ancre) { return; }
    /* Aller à un endroit de la page ne fait pas perdre la vue client, même si la page est ensuite rechargée. */
    if (recu && estNavigation(ancre)) {
      try { window.history.replaceState(null, "", recu.ancre); } catch (_e) { /* La vue reste à l'écran. */ }
      return;
    }
    if (recu || lire(ancre)) { window.location.reload(); }
  });

  /* ---- Côté professionnel ---- */
  function panneau() {
    var nom = el("input", { type: "text", maxlength: "60", autocomplete: "organization", id: "lien-client-nom", "aria-describedby": "lien-client-mention" });
    var adresse = el("input", { type: "text", readonly: true, id: "lien-client-adresse" });
    var copier = el("button", { type: "button" }, "Copier le lien client");
    var apercu = el("a", { "class": "bouton secondaire", target: "_blank", rel: "noopener" }, "Voir la page du client");
    var statut = el("p", { "class": "note", role: "status" });
    var ouvrir = el("button", { type: "button", "aria-expanded": "false", "aria-controls": "lien-client" }, "Envoyer à mon client");
    var boite = el("div", { "class": "lien-client", id: "lien-client", role: "group", "aria-label": "Envoyer à mon client", hidden: true },
      el("label", { "for": "lien-client-nom" }, "Nom de votre cabinet (facultatif)"), nom,
      el("p", { "class": "note", id: "lien-client-mention" }, "Votre client verra ce nom avec la mention «\u00a0Nom indiqué par l’expéditeur, non vérifié par L’Expertise Augmentée\u00a0»."),
      el("p", { "class": "lien-client-alerte" }, el("strong", null, "Les montants saisis sont dans le lien\u202f: toute personne qui l’a peut les lire."),
        " Ils ne sont pas envoyés à ce site. La référence du dossier n’y figure pas."),
      el("label", { "for": "lien-client-adresse" }, "Lien à envoyer"), adresse,
      el("div", { "class": "lien-client-boutons" }, copier, apercu), statut);
    if (integre) { nom.value = T.lire(T.courante).cabinet; }
    var imprimer = actions.querySelector("[data-imprimer]"), options = actions.querySelector(".perso-cabinet");
    actions.prepend(ouvrir);
    actions.insertBefore(boite, options); // sous les trois gestes, qui restent côte à côte

    api.lien = function () {
      var scenario = J.scenario(), reponse = phrase();
      if (!scenario || !reponse) { return ""; }
      var couleur = integre ? T.lire(T.courante).couleur : "";
      return construire(page + (integre ? "?embed=1" : ""), scenario, T.ancre(couleur, nom.value), jourIso(new Date()), reponse, explication());
    };
    /* Un seul bouton plein sous le résultat. Quand l'outil sert à écrire un document (lettre, clause), c'est le premier bouton du
       document ; sinon le lien client, ou l'impression s'il n'y a pas de lien. Les autres boutons du résultat passent en contour. */
    var ecrit = /^(facture-impayee|generateur-clause-ia)$/.test(atelier.getAttribute("data-outil") || "");
    function hierarchiser(lien) {
      var propres = Array.prototype.filter.call(result.querySelectorAll("button"), function (b) { return !actions.contains(b) && !b.classList.contains("secondaire") && !b.hasAttribute("aria-pressed"); });
      var premier = ecrit ? propres[0] : null;
      propres.forEach(function (b) { if (b !== premier) { b.classList.add("secondaire"); } });
      ouvrir.classList.toggle("secondaire", Boolean(premier) || !boite.hidden); // panneau ouvert : « Copier le lien client » prend la suite
      imprimer.classList.toggle("secondaire", Boolean(lien || premier));
    }
    function maj() {
      var lien = api.lien();
      ouvrir.hidden = !lien;
      hierarchiser(lien);
      if (!lien) { boite.hidden = true; ouvrir.setAttribute("aria-expanded", "false"); return; }
      if (boite.hidden || adresse.value === lien) { return; }
      adresse.value = lien;
      apercu.href = lien;
      statut.textContent = "";
    }
    ouvrir.addEventListener("click", function () {
      boite.hidden = !boite.hidden;
      ouvrir.setAttribute("aria-expanded", String(!boite.hidden));
      maj();
      if (!boite.hidden) { nom.focus(); }
    });
    nom.addEventListener("input", maj);
    adresse.addEventListener("focus", function () { adresse.select(); });
    copier.addEventListener("click", function () {
      maj();
      function dire(ok) { statut.textContent = ok ? "Lien copié. Collez-le dans votre message au client." : "Copie impossible ici\u202f: sélectionnez le lien ci-dessus et copiez-le."; }
      function secours() {
        var ok = false;
        adresse.focus();
        adresse.select();
        try { ok = document.execCommand("copy"); } catch (_e) { /* Le lien reste sélectionné. */ }
        if (ok) { copier.focus(); }
        dire(ok);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(adresse.value).then(function () { dire(true); }, secours);
      } else { secours(); }
    });
    new MutationObserver(maj).observe(details, { childList: true, subtree: true });
    new MutationObserver(maj).observe(result, { attributes: true, attributeFilter: ["hidden"] });
    maj();
  }

  /* ---- Côté client ---- */
  function vueClient(r) {
    var cabinet = T.lire(window.location.hash).cabinet, scenario = null, reponse = "", lues = [];
    if (/expertise\s*augment/i.test(cabinet)) { cabinet = ""; } // personne ne signe à la place du site
    var saisie = atelier.querySelector(".atelier-col-saisie"), colonne = atelier.querySelector(".atelier-col-resultat");
    var etat = el("div", { "class": "client-etat", role: "status" });
    var entete = el("section", { "class": "client-entete", "aria-label": "Réponse préparée pour vous" },
      el("p", { "class": "client-cabinet" }, cabinet || "Une réponse préparée pour vous"),
      el("p", { "class": "note" }, (cabinet ? "Nom indiqué par l’expéditeur, non vérifié par L’Expertise Augmentée. " : "") +
        "Les réglages ont été choisis par l’expéditeur. L’Expertise Augmentée ne les a pas vérifiés."),
      el("p", null, r.jour ? "Calcul préparé le " + EA.dateTexte(r.jour) + ", refait à l’ouverture de cette page." : "Calcul refait à l’ouverture de cette page. La date de l’envoi n’est pas lisible dans le lien."),
      etat);
    var revenir = el("button", { type: "button", "class": "secondaire" }, "Revenir à la réponse envoyée");
    r.ancre = window.location.hash;
    try { window.history.scrollRestoration = "manual"; } catch (_e) { /* La page s'ouvre alors où elle était. */ }
    document.body.classList.add("vue-client");
    /* La réponse avant les réglages, à l'écran comme pour le clavier et les lecteurs d'écran. */
    if (saisie && colonne) { atelier.insertBefore(colonne, saisie); }
    result.before(entete);
    Array.prototype.forEach.call(actions.querySelectorAll(".perso-cabinet input"), function (n) { n.value = ""; });
    actions.appendChild(el("a", { "class": "bouton secondaire", href: "#formulaire", "data-vue-client": "" }, "Changer les réglages"));
    actions.after(el("p", { "class": "client-invitation" }, "Vous conseillez des clients\u202f? ",
      el("a", integre ? { href: page, target: "_blank", rel: "noopener" } : { href: page }, "Préparez-leur un lien comme celui-ci.")));
    revenir.addEventListener("click", function () { J.restaurer(r.ancre); suivre(); });

    function alerte(titre, texte) { return el("p", { "class": "alerte" }, el("strong", null, titre), " " + texte); }
    var affiche = "";
    function montrer(cle, noeuds) {
      if (cle === affiche) { return; }
      affiche = cle;
      EA.remplacer(etat, noeuds);
    }
    function suivre() {
      if (scenario === null) { return; }
      if (J.scenario() !== scenario) {
        montrer("modifie", [alerte("Vous avez changé les réglages.", "Cette réponse n’est plus celle qui vous a été envoyée" + (cabinet ? " par " + cabinet : "") + "."), revenir]);
      } else if (!reponse) {
        montrer("vide", alerte("Le calcul n’a pas pu être refait.", "Le lien est incomplet ou abîmé. Demandez-le à nouveau à l’expéditeur."));
      } else if (!r.empreintes) {
        montrer("inconnu", alerte("Le lien est incomplet.", "Rien ne permet de vérifier que cette réponse est celle de l’envoi. Demandez le lien à nouveau à l’expéditeur."));
      } else if (r.empreintes[0] !== lues[0]) {
        montrer("reglages", alerte("Les réglages ne sont pas ceux de l’envoi.", "Le lien a été modifié, ou le simulateur a évolué depuis. Demandez confirmation à l’expéditeur avant de décider."));
      } else if (r.empreintes[1] !== lues[1]) {
        montrer("different", alerte("Cette réponse n’est plus celle de l’envoi.", "Les règles ou les barèmes ont changé depuis, ou le lien a été modifié. Demandez confirmation à l’expéditeur avant de décider."));
      } else if (r.empreintes[2] !== lues[2]) {
        montrer("explication", alerte("La réponse est la même, mais l’explication a changé depuis l’envoi.", "Une règle, un barème ou une échéance a pu évoluer. Relisez-la, et demandez confirmation à l’expéditeur en cas de doute."));
      } else { montrer("", null); }
    }
    /* Appelé par justificatif.js une fois les réglages du lien remis, puis à chaque calcul. */
    api.ouvert = function () {
      scenario = J.scenario();
      reponse = phrase();
      lues = empreintes(scenario, reponse, explication());
      suivre();
      if (document.activeElement && atelier.contains(document.activeElement)) { document.activeElement.blur(); }
      window.scrollTo(0, 0);
    };
    /* Pour la fiche imprimée : nom, mention, date et avertissement, sans bouton. */
    api.entete = function () {
      suivre();
      var copie = entete.cloneNode(true);
      copie.querySelectorAll("button").forEach(function (b) { b.remove(); });
      copie.querySelectorAll("[role]").forEach(function (n) { n.removeAttribute("role"); });
      return copie;
    };
  }
})();
