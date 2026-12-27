(function () {
  "use strict";
  const form = document.getElementById("formulaire");
  const box = document.getElementById("paie-modele");
  const attente = document.getElementById("alerte-calcul");
  if (!form || !box || window.top !== window || !window.EA_SALAIRE || (attente && !attente.hidden)) return;
  // Règles embarquées : modele-social 12.0.0, situation au 01/12/2026 (moteur-local.js).
  // Passé cette date, le contre-calcul reste masqué tant que le modèle n'est pas mis à jour.
  const VALABLE_JUSQU_AU = "2026-12-31";
  const now = new Date();
  const today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" +
    String(now.getDate()).padStart(2, "0");
  if (today > VALABLE_JUSQU_AU) return;
  const launch = box.querySelector("button");
  const status = box.querySelector('[role="status"]');
  const view = box.querySelector("[data-estimations]");
  let worker, timer;
  function reset() {
    clearTimeout(timer);
    if (worker) worker.terminate();
    worker = null;
    launch.disabled = false;
    view.replaceChildren();
    status.textContent = "";
  }
  function error() {
    reset();
    status.textContent = "Le second modèle est indisponible. Le calcul EA reste accessible.";
  }
  function read() {
    const data = Object.fromEntries(new FormData(form));
    data.montant = Number(data.montant);
    if (!form.checkValidity() || !["cadre","non_cadre"].includes(data.statut) ||
        !["brut_annuel","brut_mensuel"].includes(data.sens)) return;
    const ea = window.EA_SALAIRE.calculer(data);
    if (!ea.erreur) return {brut:ea.brutMensuel, cadre:data.statut === "cadre", net:ea.netAvantIrMensuel};
  }
  function update() {
    reset();
    box.hidden = !read();
    document.getElementById("vers-modele").hidden = box.hidden;
  }
  function line(label, value, delta = false) {
    const row = document.createElement("p");
    const amount = document.createElement("strong");
    amount.textContent = value.toLocaleString("fr-FR", {style:"currency",currency:"EUR",signDisplay:delta ? "exceptZero" : "auto"});
    row.append(label,amount);
    view.append(row);
  }
  launch.addEventListener("click", () => {
    reset();
    const input = read();
    if (!input) return update();
    launch.disabled = true;
    status.textContent = "Calcul sur cet appareil…";
    try {
      const current = new Worker("../paie/moteur-local.js", {type:"module"});
      worker = current;
      timer = setTimeout(error, 20000);
      current.onerror = () => { if (worker === current) error(); };
      current.onmessage = ({data}) => {
        if (worker !== current) return;
        reset();
        if (JSON.stringify(input) !== JSON.stringify(read())) return update();
        if (!Number.isFinite(data.net)) return error();
        status.textContent = "Net mensuel avant impôt pour un brut mensuel de " + window.EA.euros(input.brut) + ".";
        line("EA · taux forfaitaires", input.net);
        line("Publicodes · modèle social", data.net);
        line("Écart du modèle par rapport à EA", data.net - input.net, true);
        const more = document.createElement("details");
        const label = document.createElement("summary");
        label.textContent = data.manquants.length + " paramètres non précisés dans le modèle";
        const list = document.createElement("ul");
        data.manquants.forEach(key => {
          const item = document.createElement("li");
          item.textContent = key.replaceAll(" . ", " › ");
          list.append(item);
        });
        more.append(label, list);
        view.append(more);
      };
      current.postMessage({brut:input.brut, cadre:input.cadre});
    } catch (_) { error(); }
  });
  form.addEventListener("input", update);
  form.addEventListener("change", update);

  window.addEventListener("pagehide", reset);
  update();
})();
