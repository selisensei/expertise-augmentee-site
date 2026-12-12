/* Les liens restent des accès directs au PNG en l’absence de boîte de dialogue. */
(function () {
  "use strict";
  const pages = Array.from(document.querySelectorAll(".carrousel a"));
  const boite = document.createElement("dialog");
  if (!pages.length || !boite.showModal) return;
  boite.className = "visionneuse";
  boite.setAttribute("aria-label", "Lecture des visuels");
  function ajouter(parent, tag, texte, classe) {
    const el = document.createElement(tag);
    if (texte) el.textContent = texte;
    if (classe) el.className = classe;
    parent.appendChild(el);
    return el;
  }
  const outils = ajouter(boite, "div", "", "commandes-image");
  const fermer = ajouter(outils, "button", "Fermer");
  const zoom = ajouter(outils, "button", "Agrandir");
  const cadre = ajouter(boite, "div", "", "cadre-image");
  const bas = ajouter(boite, "div", "", "commandes-image");
  const precedent = ajouter(bas, "button", "←");
  precedent.setAttribute("aria-label", "Visuel précédent");
  const numero = ajouter(bas, "span");
  numero.setAttribute("role", "status");
  const suivant = ajouter(bas, "button", "→");
  suivant.setAttribute("aria-label", "Visuel suivant");
  document.body.appendChild(boite);
  let index, origine, depart;
  function agrandir(actif) {
    cadre.classList.toggle("zoom", actif);
    cadre.tabIndex = actif ? 0 : -1;
    zoom.textContent = actif ? "Ajuster" : "Agrandir";
    cadre.scrollTo(0, 0);
  }
  function montrer(n) {
    index = (n + pages.length) % pages.length;
    const source = pages[index].querySelector("img");
    const image = new Image();
    image.alt = source.alt;
    image.src = source.currentSrc || source.src;
    cadre.replaceChildren(image);
    numero.textContent = (index + 1) + " sur " + pages.length;
    agrandir(false);
  }
  function ouvrir(lien, n) {
    lien.setAttribute("aria-haspopup", "dialog");
    lien.addEventListener("click", e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      origine = lien;
      montrer(n);
      boite.showModal();
      fermer.focus();
    });
  }
  pages.forEach(ouvrir);
  const couverture = document.querySelector(".couverture");
  if (couverture) ouvrir(couverture, 0);
  precedent.hidden = suivant.hidden = pages.length === 1;
  precedent.onclick = () => montrer(index - 1);
  suivant.onclick = () => montrer(index + 1);
  fermer.onclick = () => boite.close();
  boite.onclose = () => origine.focus({preventScroll:true});
  zoom.onclick = () => agrandir(!cadre.classList.contains("zoom"));
  boite.addEventListener("keydown", e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || cadre.classList.contains("zoom")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      montrer(index + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  cadre.addEventListener("touchstart", e => {
    depart = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  cadre.addEventListener("touchend", e => {
    if (!depart || cadre.classList.contains("zoom")) return;
    const dx = e.changedTouches[0].clientX - depart.clientX;
    const dy = e.changedTouches[0].clientY - depart.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) montrer(index + (dx > 0 ? -1 : 1));
    depart = null;
  }, {passive:true});
})();
