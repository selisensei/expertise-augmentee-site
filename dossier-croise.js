/* Page d'un simulateur : volets ouverts quand il le faut, et comparaison de situations à la demande. */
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
  const get = selector => root.querySelector(selector);
  const info = get("[data-info]");
  const save = get("[data-garder]");
  const clear = get("[data-effacer]");
  const key = "ea:simulation:1:" + location.pathname;
  const controls = () => Array.from(form.querySelectorAll("select,input[type=number],input[type=date],input[type=radio],input[type=checkbox],input[type=range]:not([data-curseur-de]),input[type=month]"));
  function capture() {
    return controls().map(el => [el.name, el.id, el.type, el.value, el.checked === true]);
  }
  function restore(item) {
    const fields = controls();
    if (fields.length !== item.params.length || !fields.every((el,i) => {
      const row = item.params[i];
      return Array.isArray(row) && el.name === row[0] && el.id === row[1] && el.type === row[2] &&
        typeof row[3] === "string" && typeof row[4] === "boolean" &&
        (el.tagName !== "SELECT" || Array.from(el.options).some(o => o.value === row[3])) &&
        (!["radio","checkbox"].includes(el.type) || el.value === row[3]);
    })) {
      info.textContent = "Le formulaire a changé. Vérifiez la saisie manuellement.";
      return;
    }
    fields.forEach((el,i) => {
      const row = item.params[i];
      if (["radio","checkbox"].includes(el.type)) el.checked = row[4];
      else el.value = row[3];
    });
    fields.forEach(el => {
      if (el.type !== "radio" || el.checked) el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    if (form.querySelector('[type="submit"]')) form.requestSubmit();
    info.textContent = item.version === root.dataset.version ?
      "Paramètres restaurés. Vérifiez le nouveau résultat." :
      "Les règles ou les données ont changé. Comparez le nouveau calcul au résultat archivé.";
    result.scrollIntoView({block:"start"});
  }
  function action(label, callback) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "secondaire";
    b.textContent = label;
    b.addEventListener("click", callback);
    return b;
  }
  let kept = [], dirty = false;
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "[]");
    if (Array.isArray(data)) kept = data.map(x => typeof x === "string" ? {text:x} : x)
      .filter(x => x && typeof x.text === "string" && (!x.params || (Array.isArray(x.params) && x.params.every(row => Array.isArray(row) && row.length === 5)))).slice(0, 3);
  } catch (_) { /* La comparaison reste disponible en mémoire. */ }

  const review = get("[data-revoir]");
  review.addEventListener("click", () => {
    const field = document.getElementById(review.dataset.revoir);
    const target = field && form.contains(field) && field.offsetWidth && !field.disabled
      ? field : Array.from(form.elements).find(el => el.offsetWidth && !el.disabled && el.matches("input,select,textarea"));
    if (target) {
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"center"});
    }
  });
  function render() {
    const area = get("[data-comparaison]");
    area.replaceChildren();
    clear.hidden = print.hidden = !kept.length;
    kept.forEach((item, i) => {
      const text = item.text;
      const card = document.createElement("div");
      card.className = "ea-scenario";
      const col = document.createElement("details");
      const heading = document.createElement("summary");
      heading.textContent = "Simulation " + (i + 1);
      const verdict = document.createElement("span");
      const first = text.split("\n")[0];
      verdict.textContent = first.length > 180 ? first.slice(0, 177) + "…" : first;
      heading.append(verdict);
      const content = document.createElement("p");
      content.textContent = text;
      col.append(heading, content);
      card.append(col);
      // Seules des entrées numériques de même sens peuvent être soustraites.
      const base = kept[0];
      if (i && item.params && base.params && item.version === base.version &&
          base.params.length === item.params.length && root.dataset.version === item.version) {
        const changes = item.params.filter((row,k) => JSON.stringify(row) !== JSON.stringify(base.params[k]));
        if (changes.length === 1 && Array.isArray(changes[0]) && changes[0][2] === "number") {
          const field = changes[0];
          const k = item.params.indexOf(field);
          const old = base.params[k];
          const input = controls()[k];
          if (input && input.labels.length && Array.isArray(old) && old[0] === field[0] &&
              old[1] === field[1] && input.id === field[1] && old[3] && field[3] &&
              Number.isFinite(Number(old[3])) && Number.isFinite(Number(field[3]))) {
            const diff = document.createElement("p");
            const delta = Number(field[3]) - Number(old[3]);
            diff.textContent = input.labels[0].textContent.trim().split("\n")[0] + " · " +
              delta.toLocaleString("fr-FR", {signDisplay:"always", maximumFractionDigits:6}) + " par rapport à la simulation 1";
            card.append(diff);
          }
        }
      }
      if (item.params) {
        const stamp = document.createElement("small");
        stamp.textContent = "Enregistré le " + new Date(item.time).toLocaleString("fr-FR");
        card.append(stamp, action("Restaurer " + (i+1), () => restore(item)));
      }
      card.append(action("Supprimer " + (i+1), () => {
        kept.splice(i,1);
        persist("Simulation supprimée.");
        if (!save.disabled) save.focus();
      }));
      area.append(card);
    });
  }
  function refresh() {
    const active = !result.hidden && !!details.textContent.trim();
    const warning = !!result.querySelector('[role="alert"]:not([hidden]),[aria-invalid="true"]');
    const invalid = form.matches(":invalid") || dirty || !active || warning;
    root.hidden = !active && !kept.length;
    jump.hidden = root.hidden;
    save.disabled = invalid || kept.length >= 3;
    get("[data-lecture]").textContent = invalid
      ? "Vérifiez la saisie et le résultat avant de poursuivre."
      : kept.length ? "Changez une seule hypothèse, puis gardez le nouveau résultat pour mesurer son effet."
      : "Gardez ce résultat, changez un réglage, puis comparez les deux.";
  }
  function persist(message) {
    try {
      if (kept.length) sessionStorage.setItem(key, JSON.stringify(kept));
      else sessionStorage.removeItem(key);
    } catch (_) { message += " Stockage indisponible. Seule la copie sur cette page a été modifiée."; }
    info.textContent = message;
    render();
    refresh();
  }
  save.addEventListener("click", () => {
    refresh();
    if (save.disabled) return;
    const value = details.innerText.trim();
    if (!value) return;
    const params = capture();
    if (kept.some(item => item.text === value && JSON.stringify(item.params) === JSON.stringify(params))) { info.textContent = "Ce résultat figure déjà dans la comparaison."; return; }
    kept.push({text:value, params, version:root.dataset.version, time:Date.now()});
    persist(kept.length === 3 ? "Trois résultats conservés. Supprimez-en un pour ajouter une variante." : "Simulation conservée.");
  });
  clear.addEventListener("click", () => {
    kept = [];
    persist("Comparaison effacée pour cet outil.");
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
  const jump = action("Comparer ou restaurer", () => {
    root.scrollIntoView({block:"start"});
    const target = root.querySelector("button:not(:disabled):not([hidden])");
    if (target) target.focus({preventScroll:true});
  });
  jump.className = "secondaire ea-saut-comparaison";
  result.insertAdjacentElement("afterend", jump);
  const print = action("Imprimer la comparaison / PDF", () => {
    const closed = Array.from(root.querySelectorAll("details:not([open])"));
    closed.forEach(d => { d.open = true; });
    window.addEventListener("afterprint", () => closed.forEach(d => { d.open = false; }), {once:true});
    window.print();
  });
  get(".ea-actions").append(print);
  render();
  refresh();
})();
