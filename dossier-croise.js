/* Page d'un simulateur : volets ouverts quand il le faut, et jusqu'à trois variantes comparées côte à côte.
   Les variantes vivent dans la page seulement : elles s'effacent quand on la ferme. */
(function () {
  "use strict";
  // Un lien vers un titre rangé dans un volet fermé ouvre ce volet. « #s=… » porte des réglages, pas un endroit.
  function ouvrirCible() {
    let nom = "";
    try { nom = decodeURIComponent(location.hash.slice(1)); } catch (_) { /* Ancre illisible : la page reste comme elle est. */ }
    const cible = nom && !nom.includes("=") && document.getElementById(nom);
    const volets = [];
    for (let v = cible && cible.closest("details"); v; v = v.parentElement.closest("details")) {
      if (!v.open) { v.open = true; volets.push(v); }
    }
    if (volets.length) cible.scrollIntoView();
  }
  window.addEventListener("hashchange", ouvrirCible);
  document.addEventListener("click", e => {
    const lien = e.target instanceof Element && e.target.closest('a[href^="#"]');
    if (lien && lien.hash === location.hash) ouvrirCible(); // même ancre : le navigateur n'émet pas hashchange
  });
  ouvrirCible();
  // Impression : l'explication sort dépliée, même là où le style des volets n'est pas compris.
  const explication = document.querySelector(".comprendre-calcul:not([open])");
  if (explication) {
    window.addEventListener("beforeprint", () => {
      if (explication.open) return;
      explication.open = true;
      window.addEventListener("afterprint", () => { explication.open = false; }, {once:true});
    });
  }
  const root = document.querySelector(".ea-croise");
  const result = document.getElementById("resultat");
  const details = document.getElementById("resultat-contenu");
  const form = document.getElementById("formulaire");
  if (!root || !result || !details || !form || window.top !== window) return;
  // La comparaison sert au professionnel. Sur la page reçue par son client et dans le cadre d'un cabinet, le bloc reste masqué.
  // lien-client.js et justificatif.js peuvent se charger après ce script : on lit l'adresse, avec leurs règles.
  const ancre = location.hash;
  if (ancre.startsWith("#s=") && new URLSearchParams(ancre.slice(3)).has("ea-client")) return;
  if (/[?&]embed=1(?:&|$)/i.test(location.search) || /^#embed(?:$|&|=1)/i.test(ancre)) return;
  const get = selector => root.querySelector(selector);
  const info = get("[data-info]");
  const save = get("[data-garder]");
  const clear = get("[data-effacer]");
  const LETTRES = ["A", "B", "C"];
  // Sous le calcul, pas en bas de page : on change un réglage en voyant ses variantes.
  const atelier = form.closest(".atelier-simulateur");
  if (atelier) atelier.after(root);
  root.classList.add("ea-variantes");
  function noeud(tag, texte, classe) {
    const n = document.createElement(tag);
    if (texte) n.textContent = texte;
    if (classe) n.className = classe;
    return n;
  }
  function action(label, callback) {
    const b = noeud("button", label, "secondaire");
    b.type = "button";
    b.addEventListener("click", callback);
    return b;
  }
  let kept = [], dirty = false;

  const review = get("[data-revoir]");   // absent des simulateurs au nouveau gabarit
  if (review) review.addEventListener("click", () => {
    const field = document.getElementById(review.dataset.revoir);
    const target = field && form.contains(field) && field.offsetWidth && !field.disabled
      ? field : Array.from(form.elements).find(el => el.offsetWidth && !el.disabled && el.matches("input,select,textarea"));
    if (target) {
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"center"});
    }
  });
  function reponse() {
    const grand = details.querySelector(".grand");
    return (grand || details).textContent.trim().split("\n")[0].slice(0, 180);
  }
  function rouvrir(item, i) {
    window.EA_JUSTIFICATIF.restaurer("#s=" + item.scenario);
    info.textContent = "Variante " + LETTRES[i] + " remise dans le formulaire.";
    result.scrollIntoView({block:"nearest"});
  }
  // Une colonne par variante. Seuls les réglages qui changent d'une variante à l'autre sont écrits.
  function tableau() {
    const table = noeud("table"), tete = noeud("tr"), corps = noeud("tbody");
    const coin = noeud("td");
    tete.append(coin);
    kept.forEach((_, i) => { const th = noeud("th", "Variante " + LETTRES[i]); th.scope = "col"; tete.append(th); });
    const thead = noeud("thead");
    thead.append(tete);
    function ligne(titre, cases, classe) {
      const tr = noeud("tr", "", classe), th = noeud("th", titre);
      th.scope = "row";
      tr.append(th);
      cases.forEach((c, i) => {
        const td = noeud("td", c.texte, c.change ? "est-change" : "");
        td.dataset.nom = LETTRES[i];
        if (c.note) td.append(noeud("small", c.note));
        tr.append(td);
      });
      corps.append(tr);
    }
    ligne("Réponse", kept.map(k => ({texte:k.reponse})), "variante-reponse");
    // L'écart n'a de sens que si les variantes répondent à la même question, par la même grandeur.
    const m = kept.map(k => k.montant);
    if (m.every(x => x && x.cle === m[0].cle)) {
      ligne(m[0].nom, m.map((x, i) => {
        const d = x.valeur - m[0].valeur;
        return {texte:x.format(x.valeur), note:!i ? "" : Math.abs(d) < 1e-9 ? "comme la variante A" : x.format(Math.abs(d)) + (d > 0 ? " de plus" : " de moins") + " que la variante A"};
      }), "variante-montant");
    }
    const cles = [];
    kept.forEach(k => k.champs.forEach(c => { if (!cles.includes(c.cle)) cles.push(c.cle); }));
    let memes = 0;
    cles.forEach(cle => {
      const champs = kept.map(k => k.champs.find(c => c.cle === cle));
      const valeurs = champs.map(c => c ? c.valeur || c.nom : "—");
      if (valeurs.every(v => v === valeurs[0])) { memes += 1; return; }
      // Un champ peut changer de nom avec un autre réglage (« Chiffre d'affaires de 2026 », puis « de 2027 ») : chaque case dit le sien.
      const titre = champs.find(Boolean).groupe;
      ligne(titre, valeurs.map((v, i) => ({texte:v, change:v !== valeurs[0], note:champs[i] && champs[i].groupe !== titre ? champs[i].groupe : ""})));
    });
    const gestes = noeud("tr", "", "variante-gestes");
    gestes.append(noeud("td"));
    kept.forEach((item, i) => {
      const td = noeud("td");
      td.dataset.nom = LETTRES[i];
      td.append(action("Reprendre " + LETTRES[i], () => rouvrir(item, i)), action("Retirer " + LETTRES[i], () => {
        kept.splice(i, 1);
        dire("Variante retirée.");
        if (!save.disabled) save.focus();
      }));
      gestes.append(td);
    });
    corps.append(gestes);
    table.append(thead, corps);
    table.setAttribute("aria-label", "Vos variantes côte à côte");
    const boite = noeud("div", "", "ea-scenario");
    boite.append(table);
    if (kept.length > 1 && memes) boite.append(noeud("p", memes > 1 ? memes + " réglages identiques ne sont pas répétés." : "Un réglage identique n’est pas répété.", "note"));
    return boite;
  }
  function render() {
    get("[data-comparaison]").replaceChildren(...(kept.length ? [tableau()] : []));
    root.classList.toggle("est-sans-variante", !kept.length);
    clear.hidden = print.hidden = !kept.length;
    if (voir) { voir.hidden = !kept.length; voir.textContent = kept.length > 1 ? "Comparer mes " + kept.length + " variantes" : "Voir ma variante"; }
  }
  function refresh() {
    const active = !result.hidden && !!details.textContent.trim();
    const warning = !!result.querySelector('[role="alert"]:not([hidden]),[aria-invalid="true"]');
    const invalid = form.matches(":invalid") || dirty || !active || warning;
    root.hidden = !active && !kept.length;
    jump.hidden = root.hidden;
    save.disabled = invalid || kept.length >= 3;
    if (raccourci) raccourci.disabled = save.disabled;
    get("[data-lecture]").textContent = invalid
      ? "Vérifiez la saisie et le résultat avant de poursuivre."
      : kept.length === 3 ? "Trois variantes au plus : retirez-en une pour en ajouter une autre."
      : kept.length ? "Changez un réglage, puis gardez la nouvelle variante : l’écart s’affiche."
      : "Gardez ce résultat, changez un réglage, puis comparez les deux.";
  }
  function dire(message) {
    info.textContent = message;
    render();
    refresh();
  }
  function garder() {
    refresh();
    if (save.disabled) return;
    const J = window.EA_JUSTIFICATIF, L = window.EA_LECTURE, scenario = J.scenario();
    if (kept.some(item => item.scenario === scenario)) { info.textContent = "Cette variante est déjà gardée."; return; }
    kept.push({scenario, champs:J.champsSaisis(), reponse:reponse(), montant:L && L.montant ? L.montant() : null});
    dire("Variante " + LETTRES[kept.length - 1] + " gardée.");
  }
  save.addEventListener("click", garder);
  clear.addEventListener("click", () => {
    kept = [];
    dire("Variantes effacées.");
    if (!save.disabled) save.focus();
  });
  function mark() { dirty = true; refresh(); }
  form.addEventListener("input", mark, true);
  form.addEventListener("change", event => {
    if (event.target.matches("select, [type=checkbox], [type=radio]")) mark();
  }, true);
  new MutationObserver(() => { dirty = false; refresh(); }).observe(details,
    {childList:true, characterData:true, subtree:true});
  new MutationObserver(refresh).observe(result, {attributes:true, attributeFilter:["hidden"]});
  const jump = action("Comparer des variantes", () => {
    root.scrollIntoView({block:"start"});
    const target = root.querySelector("button:not(:disabled):not([hidden])");
    if (target) target.focus({preventScroll:true});
  });
  jump.className = "secondaire ea-saut-comparaison";
  result.insertAdjacentElement("afterend", jump);
  const print = action("Imprimer la comparaison / PDF", () => window.print());
  get(".ea-actions").append(print);
  // Les deux gestes sont aussi dans la barre « Adapter » (adapter-simulateur.js), chargée après ce script.
  let raccourci = null, voir = null;
  document.addEventListener("ea:adapter", () => {
    raccourci = action("Garder cette variante", garder);
    raccourci.setAttribute("data-raccourci", "");   // sur téléphone, le même geste est juste dessous
    voir = action("Voir ma variante", () => root.scrollIntoView({block:"start"}));
    window.EA_ADAPTER.barre.append(raccourci, voir);
    render();
    refresh();
  });
  render();
  refresh();
})();
