/* Les réponses restent dans l’onglet. La copie ne contient que des identifiants. */
(function () {
  "use strict";
  function lireCopie(texte, missions) {
    const d = JSON.parse(texte);
    if (!d || d.format !== "ea-dossier-1" || !missions.has(d.mission) ||
        !Array.isArray(d.fait) || new Set(d.fait).size !== d.fait.length ||
        !d.fait.every(id => missions.get(d.mission).has(id))) {
      throw new Error("Copie incompatible");
    }
    return d;
  }
  function lirePassage(fragment, missions) {
    if (fragment.length > 1024 || !/^[a-z0-9-]+~[a-f0-9]{16}(?:\.[a-f0-9]{16})*$/.test(fragment)) {
      throw new Error("Étapes incompatibles");
    }
    const [mission, ids] = fragment.split("~");
    return lireCopie(JSON.stringify({format:"ea-dossier-1", mission, fait:ids.split(".")}), missions);
  }
  const questions = {
    factures: ["Qui vérifie la réception et qui peut le remplacer ?", "Comment retrouver une facture rejetée ?", "Quel test confirme le passage en comptabilité ?"],
    impayes: ["Quelles pièces établissent la créance et son échéance ?", "Quels échanges ont déjà eu lieu ?", "Qui décide de la prochaine relance ?"],
    "tva-2027": ["Quels clients déclarent encore la TVA une fois par an (régime simplifié, CA12) avant le 1er janvier 2027 ?", "Quels clients dépassent 1 000 000 € de chiffre d’affaires hors taxes l’année précédente ou 1 100 000 € l’année en cours ? Parmi les autres, lesquels ont intérêt à choisir la CA3 mensuelle ?", "Le nouveau régime de TVA est-il enregistré dans le logiciel comptable et sur la plateforme agréée ?"],
    "ai-act": ["Quels outils d’IA sont utilisés au cabinet et à quel niveau de risque ?", "Quelles mesures avez-vous prises pour développer la maîtrise de l’IA dans l’équipe (article 4) ?", "La charte interne et les lettres de mission encadrent-elles le secret professionnel et le RGPD ?"],
    cloture: ["Quelles pièces manquent encore ?", "Quels comptes demandent une justification ?", "Qui prend les dernières décisions ?"],
    ia: ["À quoi l’équipe utilise-t-elle déjà l’IA ?", "Quelles données doivent rester au cabinet ?", "Qui vérifie les résultats avant leur utilisation ?"],
    "controle-fiscal": ["Le fichier comptable (FEC) contient-il les 18 champs obligatoires ? Est-il prêt pour la première intervention, ou sous 15 jours en examen de comptabilité ?", "Le chiffre d’affaires, la TVA et la liasse fiscale ont-ils été comparés, avec une trace écrite ?", "Quels justificatifs sensibles restent à réunir avant la première intervention ?"],
    "controle-urssaf": ["Les justificatifs des trois années civiles précédentes sont-ils réunis ?", "Les frais professionnels, indemnités kilométriques et avantages en nature sont-ils justifiés ?", "L’effectif a-t-il été recalculé avec le délai propre à chaque obligation, 12 mois pour le CSE et cinq années civiles pour certaines cotisations ?"]
  };
  function ordreDuJour(id, titre, reste) {
    const listeQuestions = questions[id] || [
      "Où en est cette liste ?",
      "Quelles pièces ou validations manquent encore ?",
      "Que faire en premier cette semaine ?"
    ];
    return [
      "L’Expertise Augmentée · " + titre,
      "Rendez-vous de 20 minutes", "",
      "01   Faire le point · 5 min", ...listeQuestions.map(q => "• " + q), "",
      "02   Choisir les priorités · 10 min",
      ...(reste.length ? reste.slice(0, 3).map((t, i) => (i + 1) + ". " + t) :
        ["Toutes les étapes sont cochées. Vérifiez les justificatifs et confirmez que la liste est terminée."]),
      "", "03   Convenir des suites · 5 min",
      "Décision retenue  ___________________________",
      "Responsable  ______________________________",
      "Date de suivi  ______________________________",
      ...(reste.length > 3 ? ["", "À programmer ensuite", ...reste.slice(3).map(t => "• " + t)] : [])
    ].join("\n");
  }
  /* Une étape sortie de la liste garde la condition écrite dessous : un délai sans sa condition ne veut plus dire la même chose. */
  function etapeComplete(intitule, precision) {
    const net = t => String(t || "").replace(/\s+/g, " ").trim();
    const a = net(intitule), b = net(precision);
    return b ? a + (/[.!?…:]$/.test(a) ? " " : ". ") + b : a;
  }
  function calculerBilanGlobal(etats) {
    let faitTotal = 0;
    let totalGlobal = 0;
    const details = etats.map(e => {
      const t = Math.max(0, Number(e.total) || 0);
      const f = Math.max(0, Math.min(Number(e.fait) || 0, t));
      faitTotal += f;
      totalGlobal += t;
      return {
        id: e.id,
        titre: e.titre,
        fait: f,
        total: t,
        pourcentage: t ? Math.round((f / t) * 100) : 0
      };
    });
    const pourcentage = totalGlobal ? Math.round((faitTotal / totalGlobal) * 100) : 0;
    const libelle = faitTotal + (faitTotal > 1 ? " étapes cochées sur " : " étape cochée sur ") + totalGlobal + " (" + pourcentage + " %)";
    return {fait: faitTotal, total: totalGlobal, pourcentage, libelle, details};
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {lireCopie, ordreDuJour, lirePassage, etapeComplete, calculerBilanGlobal, questions};
  }
  if (typeof document === "undefined") return;
  const page = document.querySelector(".dossiers");
  if (!page) return;
  const panneaux = Array.from(page.querySelectorAll(".mission"));
  const cases = p => Array.from(p.querySelectorAll("ol input"));
  const fait = p => cases(p).filter(c => c.checked).map(c => c.value);
  const missions = new Map(panneaux.map(p => [p.id, new Set(cases(p).map(c => c.value))]));
  const actions = page.querySelector("aside");
  const message = actions.querySelector(".message");
  const fichier = actions.querySelector("input");
  const preparation = page.querySelector(".preparation");
  const texte = preparation.querySelector("textarea");
  const composer = preparation.querySelector(".composer");
  const zone = preparation.querySelector("#consigne");
  const retour = preparation.querySelector("[role=status]");
  let actuel;
  const modifications = new Set();

  function construireBilanConformite() {
    let bloc = page.querySelector("[data-bilan-conformite]");
    if (!bloc) {
      bloc = document.createElement("section");
      bloc.className = "preparation bilan-conformite";
      bloc.setAttribute("data-bilan-conformite", "");
      const surtitre = document.createElement("p");
      surtitre.className = "kicker";
      surtitre.textContent = "Toutes vos listes";
      const titre = document.createElement("h2");
      titre.textContent = "Où en êtes-vous ?";
      const synthese = document.createElement("p");
      synthese.className = "bilan-synthese";
      synthese.setAttribute("data-bilan-synthese", "");
      synthese.setAttribute("role", "status");
      const barre = document.createElement("progress");
      barre.setAttribute("data-bilan-progress", "");
      barre.setAttribute("aria-label", "Avancement de toutes les listes");
      const liste = document.createElement("ul");
      liste.className = "bilan-details";
      liste.setAttribute("data-bilan-details", "");
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "imprimer-bilan";
      bouton.setAttribute("data-imprimer-bilan", "");
      bouton.textContent = "Imprimer ce bilan";
      bloc.append(surtitre, titre, synthese, barre, liste, bouton);
      if (preparation && preparation.parentNode) {
        preparation.parentNode.appendChild(bloc);
      } else {
        page.appendChild(bloc);
      }
    }
    bloc.hidden = false;
    page.querySelectorAll("[data-imprimer-bilan]").forEach(btn => {
      btn.hidden = false;
      btn.onclick = () => window.print();
    });
    return bloc;
  }
  const blocBilan = construireBilanConformite();

  function actualiserBilanGlobal() {
    const etats = panneaux.map(p => ({
      id: p.id,
      titre: p.querySelector("h2") ? p.querySelector("h2").textContent.trim() : p.id,
      fait: fait(p).length,
      total: missions.get(p.id).size
    }));
    const bilan = calculerBilanGlobal(etats);
    const synthese = blocBilan.querySelector("[data-bilan-synthese]");
    if (synthese) synthese.textContent = bilan.libelle;
    const barre = blocBilan.querySelector("[data-bilan-progress]");
    if (barre) {
      barre.max = Math.max(1, bilan.total);
      barre.value = bilan.fait;
    }
    const liste = blocBilan.querySelector("[data-bilan-details]");
    if (liste) {
      const items = bilan.details.map(d => {
        const li = document.createElement("li");
        const fort = document.createElement("strong");
        fort.textContent = d.titre + "\u00a0: ";
        const val = document.createTextNode(d.fait + " / " + d.total + " (" + d.pourcentage + " %)");
        li.append(fort, val);
        return li;
      });
      liste.replaceChildren(...items);
    }
  }

  function prevenir(e) {
    e.preventDefault();
    e.returnValue = true;
  }
  function modifier(id, modifie) {
    if (modifie) modifications.add(id);
    else modifications.delete(id);
    if (modifications.size) window.addEventListener("beforeunload", prevenir);
    else window.removeEventListener("beforeunload", prevenir);
  }
  const texteEtape = c => etapeComplete(c.parentNode.textContent, (c.closest("li").querySelector(".aide") || {}).textContent);
  function actualiserConsigne() {
    const reste = cases(actuel).filter(c => !c.checked).map(texteEtape);
    texte.value = ordreDuJour(actuel.id, actuel.querySelector("h2").textContent, reste);
    texte.setSelectionRange(0, 0);
    texte.scrollTop = 0;
    retour.textContent = "";
  }
  preparation.hidden = false;
  composer.onclick = () => {
    zone.hidden = !zone.hidden;
    composer.setAttribute("aria-expanded", String(!zone.hidden));
    composer.textContent = zone.hidden ? "Préparer le rendez-vous" : "Masquer l’ordre du jour";
    if (!zone.hidden) {
      actualiserConsigne();
      texte.focus();
    }
  };
  preparation.querySelector(".exporter").onclick = () => {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(new Blob(["\uFEFF", texte.value], {type:"text/plain;charset=utf-8"}));
    lien.download = "EA-rendez-vous-" + actuel.id + ".txt";
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
    retour.textContent = "Vérifiez vos téléchargements pour retrouver l’ordre du jour.";
  };
  preparation.querySelector(".copier").onclick = async () => {
    try {
      await navigator.clipboard.writeText(texte.value);
      retour.textContent = "Texte copié. Relisez-le avant de le partager.";
    } catch {
      texte.focus();
      texte.select();
      retour.textContent = "Texte sélectionné. Utilisez la commande Copier de votre appareil.";
    }
  };

  function afficher() {
    if (!zone.hidden) actualiserConsigne();
    const liste = cases(actuel);
    const masquer = actuel.querySelector(".suivi input").checked;
    const reste = liste.filter(c => !c.checked);
    const n = liste.length - reste.length;
    for (const c of liste) c.closest("li").hidden = masquer && c.checked;
    actions.querySelector("strong").textContent = n + " sur " + liste.length;
    const barre = actions.querySelector("progress");
    barre.max = liste.length;
    barre.value = n;
    actions.querySelector("h3").textContent = reste.length ? "Prochaine étape" : "Liste terminée";
    actions.querySelector(".prochaine").textContent = reste.length ?
      texteEtape(reste[0]) : "Toutes les étapes sont cochées. Pensez à enregistrer votre copie.";
    actions.querySelector(".imprimer").disabled = !reste.length;
    page.querySelectorAll("nav a").forEach(a => {
      const p = document.getElementById(a.hash.slice(1));
      if (!p) return;
      const nb = fait(p).length, total = missions.get(p.id).size;
      a.querySelector("small").textContent = nb ? nb + " / " + total : total + " étapes";
      if (p === actuel) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    actualiserBilanGlobal();
  }
  function choisir(id) {
    actuel = panneaux.find(p => p.id === id) || panneaux[0];
    panneaux.forEach(p => { p.hidden = p !== actuel; });
    message.textContent = "";
    afficher();
  }
  panneaux.forEach(p => {
    p.querySelector(".suivi").hidden = false;
    p.addEventListener("change", e => {
      const cible = e.target;
      const position = cases(p).indexOf(cible);
      if (position >= 0) modifier(p.id, true);
      message.textContent = "";
      afficher();
      if (position >= 0 && cible.closest("li").hidden) {
        const autres = cases(p);
        (autres.slice(position + 1).find(c => !c.checked) ||
          autres.find(c => !c.checked) || p.querySelector(".suivi input")).focus();
      }
    });
  });
  page.querySelectorAll("nav a").forEach(a => a.addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    choisir(a.hash.slice(1));
    history.replaceState(null, "", a.hash);
  }));
  window.addEventListener("hashchange", () => choisir(location.hash.slice(1)));
  const fragment = location.hash.slice(1);
  if (fragment.includes("~")) {
    const cle = fragment.split("~")[0];
    choisir(cle);
    try {
      history.replaceState(null, "", "#" + actuel.id);
    } catch {
      location.replace("#" + actuel.id);
    }
    try {
      const d = lirePassage(fragment, missions);
      cases(actuel).forEach(c => { c.checked = d.fait.includes(c.value); });
      modifier(actuel.id, true);
      afficher();
      message.textContent = "Étapes reprises depuis la fiche. Vérifiez les coches et enregistrez une copie.";
    } catch {
      message.textContent = "Étapes non reconnues. Revenez à la fiche pour vérifier vos choix.";
    }
  } else {
    choisir(fragment);
  }
  const petit = window.matchMedia("(max-width: 49rem)");
  const commandes = actions.querySelector(".commandes");
  commandes.open = !petit.matches;
  if (petit.addEventListener) petit.addEventListener("change", () => { commandes.open = !petit.matches; });
  actions.hidden = false;
  if (missions.has(location.hash.slice(1))) {
    requestAnimationFrame(() => page.querySelector("nav").scrollIntoView({block:"start"}));
  }
  actions.querySelector(".imprimer").onclick = () => window.print();
  actions.querySelector(".sauver").onclick = () => {
    const data = JSON.stringify({format:"ea-dossier-1", mission:actuel.id, fait:fait(actuel)});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], {type:"application/json"}));
    a.download = "EA-" + actuel.id + ".json";
    document.body.appendChild(a);
    a.click();
    modifier(actuel.id, false);
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    message.textContent = "Copie demandée pour cette liste. Vérifiez vos téléchargements.";
  };
  actions.querySelector(".ouvrir").onclick = () => fichier.click();
  fichier.onchange = async () => {
    const f = fichier.files[0];
    if (!f) return;
    fichier.value = "";
    try {
      if (f.size > 16384) throw new Error();
      const d = lireCopie(await f.text(), missions);
      const p = document.getElementById(d.mission);
      if (fait(p).length && !window.confirm("Remplacer les coches de la liste « " +
          p.querySelector("h2").textContent + " » par celles du fichier ?")) return;
      cases(p).forEach(c => { c.checked = d.fait.includes(c.value); });
      p.querySelector(".suivi input").checked = false;
      modifier(d.mission, false);
      choisir(d.mission);
      history.replaceState(null, "", "#" + d.mission);
      message.textContent = "Liste reprise · " + p.querySelector("h2").textContent;
    } catch {
      message.textContent = "Fichier illisible. Choisissez une copie enregistrée depuis cette page.";
    }
  };
})();
