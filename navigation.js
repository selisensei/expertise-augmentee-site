/* Navigation enrichie à la demande. Les liens ordinaires restent disponibles sans script. */
(function () {
  "use strict";
  const up = document.currentScript.dataset.racine;
  const lots = 2;
  function element(tag, texte) {
    const e = document.createElement(tag);
    if (texte) e.textContent = texte;
    return e;
  }
  // Le fragment reste dans le navigateur. La page de recherche le retire dès la lecture.
  // Le formulaire cloné dans le volet mobile utilise le même gestionnaire.
  document.addEventListener("submit", e => {
    const form = e.target;
    if (!form.matches(".menu-recherche, .recherche-404, .rd-question form")) return;
    const saisie = form.querySelector('input[type="search"]');
    if (!saisie) return;
    e.preventDefault();
    const texte = saisie.value.trim().slice(0, 250);
    const volet = form.closest("dialog");
    if (volet) volet.close();
    window.location.assign(up + "recherche.html" + (texte ? "#q=" + encodeURIComponent(texte) : ""));
  });
  document.querySelectorAll(".menu-recherche input").forEach(champ => { champ.disabled = false; });
  // Le montant de l’exemple emprunte le format de partage local du simulateur.
  document.querySelectorAll("a[data-exemple-ca]").forEach(function (lien) {
    const ca = lien.getAttribute("data-exemple-ca");
    if (/^[1-9][0-9]{0,8}$/.test(ca)) lien.hash = "s=ca=" + ca;
  });
  // Répéter les en-têtes dans les tableaux étroits sans dupliquer les valeurs ni les liens.
  function presenter(table) {
    if (!table.tHead || table.tHead.rows.length !== 1 || !table.tBodies.length) return;
    if (table.classList.contains("table-courte")) return;   // deux colonnes de valeurs courtes : le tableau tient en largeur
    const colonnes = Array.from(table.tHead.rows[0].cells, c => c.textContent.trim());
    const corps = Array.from(table.tBodies);
    // Une source écrite une fois pour plusieurs lignes (dernière colonne) revient sur chacune : une fiche se lit seule.
    table.querySelectorAll("td[rowspan]:last-child").forEach(cellule => {
      let ligne = cellule.parentNode;
      const suivantes = cellule.rowSpan - 1;
      cellule.removeAttribute("rowspan");
      for (let n = 0; n < suivantes && (ligne = ligne.nextElementSibling); n++) ligne.append(cellule.cloneNode(true));
    });
    const groupe = l => l.classList.contains("mois-groupe");   // le nom du mois, seul sur sa ligne
    const lignes = corps.flatMap(c => Array.from(c.rows)).filter(l => !groupe(l));
    if (colonnes.length < 3 || lignes.some(l => l.cells.length !== colonnes.length)) return;
    table.classList.add("lecture-table");
    table.setAttribute("role", "table");
    for (const section of [table.tHead, ...corps]) {
      section.setAttribute("role", "rowgroup");
      for (const ligne of section.rows) {
        ligne.setAttribute("role", "row");
        if (groupe(ligne)) { ligne.cells[0].setAttribute("role", "rowheader"); continue; }
        Array.from(ligne.cells).forEach((cellule, i) => {
          if (section === table.tHead) {
            cellule.setAttribute("role", "columnheader");
            return;
          }
          cellule.setAttribute("role", cellule.tagName === "TH" ? "rowheader" : "cell");
          const etiquette = element("span", colonnes[i]);
          etiquette.className = "colonne";
          etiquette.setAttribute("aria-hidden", "true");
          cellule.prepend(etiquette);
        });
      }
    }
    const cadre = table.closest(".table-defilante");
    if (cadre && table.caption) {
      cadre.setAttribute("aria-label", table.caption.textContent.trim());
      if (cadre.scrollWidth <= cadre.clientWidth) cadre.removeAttribute("tabindex");
    }
  }
  // Une zone qui déborde doit pouvoir défiler au clavier, même après un nouveau calcul.
  // Restituer le tabindex initial sur les résultats courts pour conserver la prise de focus du formulaire.
  function defilementClavier(zone) {
    const initial = zone.getAttribute("tabindex");
    function verifier() {
      const actif = zone.clientWidth > 0 && zone.scrollWidth > zone.clientWidth;
      if (actif) zone.tabIndex = 0;
      else if (initial === null) zone.removeAttribute("tabindex");
      else zone.setAttribute("tabindex", initial);
    }
    verifier();
    if (typeof ResizeObserver === "function") new ResizeObserver(verifier).observe(zone);
    else window.addEventListener("resize", verifier);
    if (typeof MutationObserver === "function") {
      new MutationObserver(verifier).observe(zone, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"]
      });
    }
    if (document.fonts) document.fonts.ready.then(verifier);
  }
  // Les barèmes kilométriques sont assemblés lors de DOMContentLoaded.
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("main table").forEach(function (table) {
      if (!table.closest(".resultat, #resultat, .face-a-face") && !table.classList.contains("lecture-table")) presenter(table);
    });
    document.querySelectorAll("main #resultat, main .table-defilante").forEach(defilementClavier);
  });

  const outils = document.querySelector(".trouver-outil");
  if (outils) {
    const champ = outils.querySelector("input");
    const groupes = Array.from(document.querySelectorAll("main ul.outils"));
    const normaliser = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const termes = {"impayes":"retard", "impaye":"retard", "bilan":"comptabilite",
      "vehicule":"kilometriques", "voiture":"kilometriques", "cac":"commissaire",
      "is":"impot", "jours":"ouvres", "facturation":"facture"};
    function filtrerOutils() {
      const mots = normaliser(champ.value).split(" ").map(m => Object.hasOwn(termes, m) ? termes[m] : m);
      let n = 0;
      for (const groupe of groupes) {
        const titre = groupe.previousElementSibling;
        let visibles = 0;
        for (const ligne of groupe.children) {
          const texte = normaliser(ligne.textContent + " " + (mots.includes("facture") ? "" : titre.textContent));
          ligne.hidden = !mots.every(m => texte.includes(m));
          if (!ligne.hidden) visibles++;
        }
        titre.hidden = groupe.hidden = !visibles;
        n += visibles;
      }
      outils.querySelector("[role=status]").textContent = n ?
        n + (n === 1 ? " outil disponible" : " outils disponibles") : "Aucun outil trouvé. Essayez un autre mot ou affichez tous les outils.";
    }
    champ.addEventListener("input", filtrerOutils);
    outils.querySelector("button").onclick = () => { champ.value = ""; filtrerOutils(); champ.focus(); };
    outils.hidden = false;
    window.addEventListener("hashchange", () => { champ.value = ""; filtrerOutils(); });
    filtrerOutils();
  }
  const archives = document.querySelector(".archives");
  if (archives && !document.querySelector(".filtres-rubriques")) {
    const cartes = Array.from(archives.children);
    const rubriques = new Set(cartes.map(c => c.dataset.rubrique));
    const label = element("label", "Rubrique ");
    label.className = "tri-archives";
    const choix = element("select");
    choix.add(new Option("Toutes les rubriques", ""));
    rubriques.forEach(r => choix.add(new Option(r, r)));
    const compteur = element("span");
    compteur.setAttribute("role", "status");
    label.append(choix, compteur);
    archives.before(label);
    function filtrer() {
      let n = 0;
      cartes.forEach(c => {
        c.hidden = Boolean(choix.value && c.dataset.rubrique !== choix.value);
        if (!c.hidden) n++;
      });
      compteur.textContent = n + (n === 1 ? " analyse" : " analyses");
    }
    choix.onchange = filtrer;
    window.addEventListener("hashchange", () => { choix.value = ""; filtrer(); });
    filtrer();
  }
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  const menu = document.querySelector(".menu-mobile");
  const lien = document.querySelector('.menu a[href$="recherche.html"]');
  if (!menu || !lien) return;
  function panneau(titre, classe) {
    const d = element("dialog");
    d.className = "volet " + classe;
    d.setAttribute("aria-label", titre);
    const entete = element("div");
    const fermer = element("button", "Fermer");
    fermer.type = "button";
    fermer.onclick = () => d.close();
    entete.append(element("strong", titre), fermer);
    d.append(entete);
    document.body.append(d);
    return d;
  }
  const mobile = panneau("Menu", "volet-menu");
  const nav = menu.querySelector("nav").cloneNode(true);
  // Le panneau ne répète pas les identifiants du menu sans script.
  nav.querySelectorAll("[id]").forEach(e => { e.id += "-volet"; });
  nav.querySelectorAll("label[for]").forEach(e => { e.htmlFor += "-volet"; });
  mobile.append(nav);
  // Sur téléphone, seule l'entrée de la page reste dépliée (une à la fois) ; sur grand écran, les cinq sont ouvertes.
  const etroit = window.matchMedia("(max-width: 44rem)");
  const entrees = Array.from(nav.querySelectorAll("details.menu-bloc"));
  function deplier() {
    entrees.forEach(d => {
      d.removeAttribute("name");
      d.open = !etroit.matches || d.hasAttribute("data-courant");
      // Sur grand écran, le titre ne replie rien : il sort de l'ordre de tabulation.
      d.querySelector("summary").tabIndex = etroit.matches ? 0 : -1;
    });
    if (etroit.matches) entrees.forEach(d => { d.name = "menu-entrees"; });
  }
  if (etroit.addEventListener) etroit.addEventListener("change", deplier);
  // Sur grand écran, les cinq entrées restent ouvertes : leur titre ne replie rien.
  entrees.forEach(d => d.querySelector("summary").addEventListener("click", e => {
    if (!etroit.matches) e.preventDefault();
  }));
  menu.querySelector("summary").onclick = e => {
    e.preventDefault();
    deplier();
    mobile.showModal();
  };
  const recherche = panneau("Recherche rapide", "volet-recherche");
  const champ = element("input");
  champ.type = "search";
  champ.maxLength = 140;
  champ.autofocus = true;
  champ.placeholder = "Ex. clôture, impayés, TVA…";
  champ.setAttribute("aria-label", "Rechercher sur le site");
  const info = element("p");
  info.setAttribute("role", "status");
  const liste = element("ul");
  const plus = element("a", "Ouvrir la recherche complète →");
  plus.href = up + "recherche.html";
  recherche.append(champ, info, liste, plus);
  const raccourcis = [
    {titre:"Tous les simulateurs", url:"outils/index.html"},
    {titre:"Agenda 2027 : dates limites", url:"reperes/agenda.html"},
    {titre:"Taux, seuils et montants officiels", url:"baremes/index.html"},
    {titre:"Modèles d’e-mails", url:"kits/index.html"}
  ];
  let index, attente;
  function charger(nom) {
    return new Promise((ok, erreur) => {
      const script = element("script");
      script.src = up + nom;
      script.onload = ok;
      script.onerror = erreur;
      document.head.append(script);
    });
  }
  async function preparer() {
    if (!window.EA_RECHERCHE_UI) await charger("recherche-ui.js");
    if (!window.EA_RECHERCHE || !document.querySelector('body > script[src^="recherche.js"]')) {
      await charger("recherche.js");
      for (let i = 1; i <= lots; i++) await charger("recherche-part-" + i + ".js");
    }
    index = window.EA_RECHERCHE_UI.preparer(window.EA_RECHERCHE);
  }
  function autorise(item) {
    return /^[\w/-]+\.html(?:#[\w-]+)?$/.test(item.url) && !item.url.startsWith("/");
  }
  function afficher() {
    liste.replaceChildren();
    const texte = champ.value.trim();
    plus.href = up + "recherche.html" + (texte ? "#q=" + encodeURIComponent(texte) : "");
    if (texte && !index) {
      info.textContent = "Chargement de l’index…";
      if (!attente) attente = preparer().then(afficher).catch(() => {
        attente = null;
        if (champ.value.trim()) info.textContent = "Index indisponible. Essayez la recherche complète.";
      });
      return;
    }
    const resultats = texte ? window.EA_RECHERCHE_UI.rechercher(index, texte, "tout").filter(autorise) : raccourcis;
    const source = texte && window.EA_RECHERCHE_UI.sourceDirecte && window.EA_RECHERCHE_UI.sourceDirecte(texte);
    info.textContent = !texte ? "Accès directs" : source ? "Une source officielle est disponible dans la recherche complète." : !resultats.length ? "Aucune page trouvée avec ces mots. Essayez un seul mot." :
      window.EA_RECHERCHE_UI.rechercher.partiel ? "Aucune page ne contient tous ces mots. Les plus proches :" :
      resultats.length > 6 ? "6 premiers résultats sur " + resultats.length :
      resultats.length + (resultats.length === 1 ? " résultat" : " résultats");
    resultats.slice(0, 6).forEach(item => {
      const a = element("a", item.titre);
      a.href = up + item.url;
      const sorte = texte && window.EA_RECHERCHE_UI.LABELS[item.type];
      if (sorte) a.prepend(element("span", sorte));
      const li = element("li");
      li.append(a);
      liste.append(li);
    });
  }
  plus.addEventListener("click", e => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) recherche.close();
  });
  champ.oninput = afficher;
  champ.onkeydown = e => {
    // Échap ferme la fenêtre du premier coup, au lieu de vider seulement le champ.
    if (e.key === "Escape") { e.preventDefault(); recherche.close(); }
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      if (liste.firstChild) liste.querySelector("a").click();
      else if (champ.value.trim()) plus.click();
    }
  };
  function ouvrir() {
    mobile.close();
    if (recherche.open) return champ.select();
    afficher();
    recherche.showModal();
    champ.select();
  }
  // Une seule fenêtre de recherche : palette-recherche.js ouvre celle-ci quand elle existe.
  window.EA_RECHERCHE_RAPIDE = ouvrir;
  lien.title = "Recherche rapide (Ctrl + K)";
  lien.setAttribute("aria-keyshortcuts", "Control+k Meta+k");
  [lien, nav.querySelector('a[href$="recherche.html"]')].forEach(a => {
    a.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      ouvrir();
    };
  });
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      ouvrir();
    }
  });
})();
