/* Un résultat à la fois, sans identifiant de client. Reprise soumise à confirmation. */
(function () {
  "use strict";
  if (window.self !== window.top || document.body.classList.contains("vue-client") ||
      document.documentElement.classList.contains("mode-embed")) return;
  const form = document.getElementById("formulaire");
  const result = document.getElementById("resultat");
  if (!form || !result || !window.EA || document.querySelector("#alerte-calcul:not([hidden])")) return;

  const page = location.pathname.split("/").pop().replace(/\.html$/, "");
  const routes = [
    {source:"salaire-brut-net-employeur", cible:"seuil-rentabilite-bfr", guides:"Inès et Hugo",
      titre:"Cette embauche change-t-elle votre seuil de rentabilité ?",
      action:"Tester cette embauche", champ:"charges_fixes",
      valide:n => !EA.limiteSaisie(n) && n > 0,
      libelle:n => "Coût annuel estimé du poste · " + EA.euros(n),
      conseil:"Vérifiez les charges fixes avant embauche. Les chiffres préremplis sont des exemples. N’ajoutez pas un salaire déjà inclus.",
      accepter:"Ajouter le coût annuel une fois"},
    {source:"delai-paiement", cible:"penalites-retard", guides:"Hugo et Claire",
      titre:"La facture reste impayée ?",
      action:"Reprendre la date dans les pénalités", champ:"echeance",
      valide:s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && s.slice(0,4) !== "0000" &&
        Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s,
      libelle:s => "Échéance du " + EA.dateTexte(s),
      conseil:"Vérifiez cette date sur votre facture. Le montant et la date de règlement donnés en exemple seront effacés.",
      accepter:"Utiliser cette échéance"}
  ];
  const cle = "ea:transmission:1";
  const delai = 10 * 60 * 1000;
  function element(tag, texte) {
    const n = document.createElement(tag);
    n.textContent = texte;
    return n;
  }
  function panneau(route, titre) {
    const bloc = document.createElement("section");
    bloc.className = "ea-passage";
    bloc.tabIndex = -1;
    const h = element("h2",titre);
    h.id = "titre-passage";
    bloc.setAttribute("aria-labelledby",h.id);
    bloc.append(element("p",route.guides),h);
    return bloc;
  }
  function bouton(texte, action) {
    const b = element("button",texte);
    b.type = "button";
    b.addEventListener("click",action);
    return b;
  }

  function proposer(route) {
    const bloc = panneau(route, route.titre);
    const valeur = element("p","");
    const etat = element("p","");
    etat.setAttribute("role","status");
    let courant;
    const cacher = () => { bloc.hidden = true; courant = null; };
    const envoyer = bouton(route.action, () => {
      if (result.hidden || !route.valide(courant)) return cacher();
      try {
        sessionStorage.setItem(cle, JSON.stringify({cible:route.cible, valeur:courant, date:Date.now()}));
        location.assign(route.cible + ".html#reprendre");
      } catch (_) {
        try { sessionStorage.removeItem(cle); } catch (_) {}
        etat.textContent = "Reprise indisponible. Notez la valeur indiquée et ouvrez l’outil sans transfert.";
      }
    });
    const direct = element("a","Ouvrir sans transfert");
    direct.href = route.cible + ".html";
    bloc.append(valeur,element("p","Seule cette valeur passe à l’outil suivant, dans cet onglet. Vous pourrez la vérifier avant de l’utiliser."),envoyer,direct,etat);
    cacher();
    result.insertAdjacentElement("afterend",bloc);
    // Chaque moteur fournit le résultat réellement affiché, y compris les réglages facultatifs.
    window.EA_PASSAGE = {proposer(v) {
      if (!route.valide(v)) return cacher();
      courant = typeof v === "number" ? Math.round(v * 100) / 100 : v;
      if (!route.valide(courant)) return cacher();
      valeur.textContent = route.libelle(courant);
      etat.textContent = "";
      bloc.hidden = false;
      const lien = document.querySelector('#resultat-contenu a[href="penalites-retard.html"]');
      if (lien) lien.href = "#titre-passage";
    }};
    form.addEventListener("input",cacher,true);
    form.addEventListener("change",cacher,true);
    new MutationObserver(() => { if (result.hidden) cacher(); }).observe(result,{attributes:true,attributeFilter:["hidden"]});
  }

  function reprendre(route) {
    const champ = document.getElementById(route.champ);
    if (!champ) return;
    let recu;
    try {
      const brut = sessionStorage.getItem(cle);
      sessionStorage.removeItem(cle);
      recu = JSON.parse(brut);
    } catch (_) { recu = null; }
    try { history.replaceState(history.state,"",location.pathname + location.search); } catch (_) {}
    const bloc = panneau(route,route.champ === "charges_fixes" ? "Ajouter le poste aux charges ?" : "Reprendre cette échéance ?");
    form.insertAdjacentElement("beforebegin",bloc);
    window.addEventListener("load", () => { if (bloc.isConnected) bloc.focus(); }, {once:true});
    const valide = () => recu && recu.cible === page && route.valide(recu.valeur) &&
      Number.isFinite(recu.date) && Date.now() >= recu.date && Date.now() - recu.date < delai;
    let minuterie;
    function oublier() {
      clearTimeout(minuterie);
      document.removeEventListener("visibilitychange",verifier);
      window.removeEventListener("pageshow",verifier);
      form.removeEventListener("input",actualiser);
      form.removeEventListener("submit",actualiser);
      recu = null;
    }
    function terminer() { oublier(); bloc.remove(); champ.focus(); }
    function verifier() {
      if (!valide()) expire();
    }
    function expire() {
      oublier();
      const actif = bloc.contains(document.activeElement);
      bloc.replaceChildren(element("p","Reprise expirée ou indisponible. Vérifiez les valeurs d’exemple avant de calculer."),bouton("Saisir mes valeurs",terminer));
      bloc.removeAttribute("aria-labelledby");
      if (actif) bloc.querySelector("button").focus();
    }
    if (!valide()) return expire();
    minuterie = setTimeout(expire, recu.date + delai - Date.now());
    // Un onglet masqué peut suspendre le minuteur, y compris au retour par le bouton Précédent.
    document.addEventListener("visibilitychange",verifier);
    window.addEventListener("pageshow",verifier);

    const montant = route.champ === "charges_fixes";
    const valeur = element("strong",route.libelle(recu.valeur));
    const apercu = element("div","");
    apercu.setAttribute("role","status");
    let applique = false;
    const touches = new Set();
    function actualiser(e) {
      if (!montant && !applique && e && e.type === "input") touches.add(e.target.id);
      if (!montant || !bloc.isConnected || applique) return;
      const somme = total();
      const limite = Number.isFinite(somme) && EA.limiteSaisie(somme);
      accepter.disabled = !champ.validity.valid || !Number.isFinite(somme) || !!limite;
      apercu.textContent = limite || (accepter.disabled ? "Vérifiez vos charges fixes." :
        EA.euros(champ.valueAsNumber) + " + " + EA.euros(recu.valeur) + " = " + EA.euros(somme));
    }
    function total() { return Math.round((champ.valueAsNumber + recu.valeur) * 100) / 100; }
    function recalculer() {
      champ.dispatchEvent(new Event("input",{bubbles:true}));
      if (form.checkValidity()) form.requestSubmit();
      else result.hidden = true;
      champ.focus();
    }
    const accepter = bouton(route.accepter, () => {
      if (applique) return;
      if (!valide()) return expire();
      actualiser();
      if (accepter.disabled) return;
      applique = true;
      const avant = champ.value;
      champ.value = montant ? String(total()) : recu.valeur;
      const apres = champ.value;
      oublier();
      bloc.removeAttribute("aria-labelledby");
      bloc.replaceChildren(valeur,apercu);
      if (!montant) {
        for (const id of ["montant","paiement"]) {
          const field = document.getElementById(id);
          if (!touches.has(id) && field.value === field.defaultValue) field.value = "";
        }
        apercu.textContent = "Vérifiez le montant et la date de règlement avant de calculer.";
        result.hidden = true;
        champ.dispatchEvent(new Event("input",{bubbles:true}));
        champ.addEventListener("input", () => bloc.remove(),{once:true});
        form.addEventListener("submit", () => { if (champ.value !== apres) bloc.remove(); });
        document.getElementById("montant").focus();
        return;
      }
      bloc.append(bouton("Annuler l’ajout", () => {
        if (champ.value !== apres) return;
        champ.value = avant;
        bloc.remove();
        recalculer();
      }));
      function ligne(liste, nom, chiffre) {
        liste.append(element("dt",nom),element("dd",EA.euros(chiffre)));
      }
      function comparer() {
        if (!bloc.isConnected) return;
        if (champ.value !== apres) return bloc.remove();
        apercu.textContent = "Charges fixes après ajout · " + EA.euros(Number(apres));
        if (!form.checkValidity() || Array.from(form.querySelectorAll('input[type="number"]')).some(
          n => !n.disabled && n.value && n.getClientRects().length && EA.limiteSaisie(n.valueAsNumber))) return;
        const moteur = window.EA_SR_BFR;
        const params = moteur.lireParametres();
        const avec = moteur.calculer(params);
        const sans = moteur.calculer({...params,chargesFixes:Number(avant)});
        if (!avec.erreur && !sans.erreur) {
          const comparaison = element("dl","");
          ligne(comparaison,"Avant",sans.seuilRentabilite);
          ligne(comparaison,"Après",avec.seuilRentabilite);
          ligne(comparaison,"Écart",avec.seuilRentabilite - sans.seuilRentabilite);
          apercu.replaceChildren(element("p","Ventes annuelles HT nécessaires à l’équilibre, à taux de marge inchangé"),comparaison);
        }
      }
      form.addEventListener("input",comparer);
      form.addEventListener("submit",comparer);
      recalculer();
    });
    bloc.append(valeur,element("p",route.conseil + " Vous avez dix minutes pour confirmer."),apercu,accepter,bouton("Continuer sans reprise",terminer));
    form.addEventListener("input",actualiser);
    form.addEventListener("submit",actualiser);
    actualiser();
  }
  for (const route of routes) {
    if (page === route.source) proposer(route);
    if (page === route.cible && location.hash === "#reprendre") reprendre(route);
  }
})();
