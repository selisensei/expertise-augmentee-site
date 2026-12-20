/* Comparaison à la demande. Les conseils sont livrés avec le HTML de chaque outil. */
(function () {
  "use strict";
  const root = document.querySelector(".ea-croise");
  const result = document.getElementById("resultat");
  const details = document.getElementById("resultat-contenu");
  const form = document.getElementById("formulaire");
  if (!root || !result || !details || !form || window.top !== window) return;
  const get = selector => root.querySelector(selector);
  const info = get("[data-info]");
  const save = get("[data-garder]");
  const clear = get("[data-effacer]");
  const choice = get("[data-choix]");
  const key = "ea:simulation:1:" + location.pathname;
  let kept = [], dirty = false, manual = false;
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "[]");
    if (Array.isArray(data)) kept = data.filter(x => typeof x === "string").slice(0, 3);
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
  function showNext() {
    root.querySelectorAll("[data-suite]").forEach(node => {
      node.hidden = node.dataset.suite !== choice.value;
    });
  }
  choice.addEventListener("change", () => { manual = true; showNext(); });
  function render() {
    const area = get("[data-comparaison]");
    area.replaceChildren();
    clear.hidden = !kept.length;
    kept.forEach((text, i) => {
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
      area.append(col);
    });
  }
  function refresh() {
    const active = !result.hidden && !!details.textContent.trim();
    const warning = !!result.querySelector('[role="alert"]:not([hidden]),[aria-invalid="true"]');
    const invalid = form.matches(":invalid") || dirty || !active || warning;
    root.hidden = !active && !kept.length;
    save.disabled = invalid || kept.length >= 3;
    const altered = kept.length && active && !kept.includes(details.innerText.trim());
    if (!manual || invalid) choice.value = !invalid && altered ? "comparer" : "verifier";
    get("[data-lecture]").textContent = invalid
      ? "Vérifiez la saisie et le résultat avant de poursuivre."
      : kept.length ? "Changez une seule hypothèse, puis gardez le nouveau résultat pour mesurer son effet."
      : "Gardez ce résultat comme point de départ pour le comparer à une variante.";
    showNext();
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
    if (kept.includes(value)) { info.textContent = "Ce résultat figure déjà dans la comparaison."; return; }
    kept.push(value);
    manual = false;
    persist(kept.length === 3 ? "Trois résultats conservés. Effacez-les pour recommencer." : "Simulation conservée.");
  });
  clear.addEventListener("click", () => {
    kept = [];
    manual = false;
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
  render();
  refresh();
})();
