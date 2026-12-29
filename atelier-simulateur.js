/* Atelier Simulateurs V7 : scénarios cabinet en 1 clic, recalcul réactif, état d’attente, FAQ accordéon. Pure DOM, 0 cookie. */
(function () {
  "use strict";

  var SCENARIOS = {
    "impot-societes": [
      { label: "TPE · 35 k€", valeurs: { benefice: "35000", mois: "12", ca: "420000" } },
      { label: "PME · 100 k€", valeurs: { benefice: "100000", mois: "12", ca: "2000000" } },
      { label: "ETI · 3,5 M€", valeurs: { benefice: "3500000", mois: "12", ca: "15000000" } }
    ],
    "salaire-brut-net-employeur": [
      { label: "Non-cadre · 30 k€", valeurs: { sens: "brut_annuel", montant: "30000", statut: "non_cadre", parts: "1", avantages: "140" } },
      { label: "Cadre · 48 k€", valeurs: { sens: "brut_annuel", montant: "48000", statut: "cadre", parts: "1", avantages: "200" } },
      { label: "Proche SMIC · 23 k€", valeurs: { sens: "brut_annuel", montant: "23000", statut: "smic", parts: "1", avantages: "100" } }
    ],
    "impot-revenu": [
      { label: "Célibataire · 38 k€", valeurs: { situation: "seul", revenu2: "0", revenu: "38000", parts: "1", supplement: "0" } },
      { label: "Couple · 78 k€ (2 parts)", valeurs: { situation: "couple", revenu2: "0", revenu: "78000", parts: "2", supplement: "0" } },
      { label: "Prime +10 k€ · 65 k€", valeurs: { situation: "seul", revenu2: "0", revenu: "65000", parts: "1", supplement: "10000" } }
    ],
    "comparateur-statut-dirigeant": [
      { label: "Consultant · 60 k€", valeurs: { activite: "bnc", ca_ht: "60000", charges: "8000", parts: "1" } },
      { label: "Indépendant · 95 k€", valeurs: { activite: "bnc", ca_ht: "95000", charges: "18000", parts: "1" } },
      { label: "Commerce · 150 k€", valeurs: { activite: "ventes", ca_ht: "150000", charges: "85000", parts: "2" } }
    ]
  };

  function scenariosPour(slug) {
    /* Un simulateur peut déclarer ses propres exemples dans son script (window.EA_EXEMPLES) : ils passent avant cette table. */
    var propres = typeof window !== "undefined" && window.EA_EXEMPLES;
    return propres && propres.length ? propres : SCENARIOS[String(slug || "").trim()] || [];
  }

  function declencher(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Un groupe de boutons radio arrive en RadioNodeList (form.elements[nom]) : on coche celui dont la valeur correspond.
  function appliquerRadio(groupe, val) {
    var cible = null;
    Array.prototype.forEach.call(groupe, function (r) {
      if (r && r.type === "radio" && r.value === val) { cible = r; }
    });
    if (!cible) { return false; }
    Array.prototype.forEach.call(groupe, function (r) { if (r && r.type === "radio") { r.checked = r === cible; } });
    declencher(cible);
    return true;
  }

  function appliquerValeurs(form, valeurs) {
    if (!form || !valeurs) { return false; }
    var modifie = false;
    Object.keys(valeurs).forEach(function (cle) {
      var val = String(valeurs[cle]);
      var groupe = form.elements ? form.elements[cle] : null;
      if (groupe && typeof groupe.length === "number" && groupe.tagName !== "SELECT") {
        if (appliquerRadio(groupe, val)) { modifie = true; }
        return;
      }
      var el = document.getElementById(cle) || groupe;
      if (!el) { return; }
      if (el.type === "checkbox") {
        el.checked = val === "1" || val === "true";
        declencher(el);
        modifie = true;
        return;
      }
      if (el.type === "radio") {
        if (appliquerRadio([el], val)) { modifie = true; }
        return;
      }
      if (el.tagName === "SELECT") {
        var existe = Array.prototype.some.call(el.options, function (o) { return o.value === val; });
        if (!existe) { return; }
      }
      el.value = val;
      declencher(el);
      modifie = true;
    });
    return modifie;
  }

  /* « Préciser ma situation » : une valeur qui n’est plus celle de l’exemple ne reste jamais dans un volet fermé. */
  function champModifie(champ) {
    if (champ.type === "checkbox" || champ.type === "radio") { return champ.checked !== champ.defaultChecked; }
    if (champ.tagName === "SELECT") {
      var origine = Array.prototype.filter.call(champ.options, function (o) { return o.defaultSelected; })[0] || champ.options[0];
      return Boolean(origine) && champ.value !== origine.value;
    }
    return champ.type !== "range" && champ.value !== champ.defaultValue;
  }
  /* Chaque champ reprend la valeur écrite dans la page, sauf ceux que l'exemple choisi va remplir. */
  function remettre(form, sauf) {
    Array.prototype.slice.call(form.querySelectorAll("input, select, textarea")).forEach(function (champ) {
      if (champ.hasAttribute("data-curseur-de") || champ.type === "file" || !champModifie(champ)) { return; }
      if (sauf && (Object.prototype.hasOwnProperty.call(sauf, champ.id) || Object.prototype.hasOwnProperty.call(sauf, champ.name))) { return; }
      if (champ.type === "checkbox" || champ.type === "radio") { champ.checked = champ.defaultChecked; }
      else if (champ.tagName === "SELECT") {
        champ.value = (Array.prototype.filter.call(champ.options, function (o) { return o.defaultSelected; })[0] || champ.options[0]).value;
      } else { champ.value = champ.defaultValue; }
      if (champ.type !== "radio" || champ.checked) { declencher(champ); }
    });
  }
  /* Aucun exemple n'est choisi : les chiffres sont ceux de la page, ou ceux du lecteur. */
  function relacherExemples(form) {
    form.querySelectorAll('.atelier-scenarios button[aria-pressed="true"]').forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  }
  function revenirExemple(form) {
    remettre(form);
    relacherExemples(form);
    if (form.querySelector('button[type="submit"]')) { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }
  }
  function ouvrirPrecisions(volet) {
    var champs = Array.prototype.slice.call(volet.querySelectorAll("input, select, textarea"));
    if (champs.some(function (c) { return champModifie(c) || Boolean(c.validity && !c.validity.valid); })) { volet.open = true; }
  }

  /* Ce qu’un champ accepte, d’après son pas : « 0.1 » veut dire un chiffre après la virgule. */
  function motifPas(pas) {
    var n = Number(pas) || 1, decimales = (String(n).split(".")[1] || "").length;
    if (n === 1) { return "Saisissez un nombre entier."; }
    if (n === 0.5) { return "Par demi : 1, 1,5, 2…"; }
    if (decimales && /^0\.0*1$/.test(String(n))) { return (["Un chiffre", "Deux chiffres", "Trois chiffres"][decimales - 1] || decimales + " chiffres") + " après la virgule au maximum."; }
    return "Valeur attendue par pas de " + String(n).replace(".", ",") + ".";
  }

  var api = { motifPas: motifPas, SCENARIOS: SCENARIOS, champModifie: champModifie, ouvrirPrecisions: ouvrirPrecisions, remettre: remettre, revenirExemple: revenirExemple, scenariosPour: scenariosPour, appliquerValeurs: appliquerValeurs };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_ATELIER = api; }
  if (typeof document === "undefined") { return; }

  function initialiserAtelier() {
    var atelier = document.querySelector(".atelier-simulateur");
    var form = document.getElementById("formulaire");
    var result = document.getElementById("resultat");
    var details = document.getElementById("resultat-contenu");
    if (!form || !result || !details) { return; }

    var slug = atelier ? atelier.getAttribute("data-outil") : "";
    var listeScenarios = scenariosPour(slug);
    var submitBtn = form.querySelector('button[type="submit"]');

    var volet = form.querySelector("details.precisions");
    if (volet) {
      var surveiller = function () { ouvrirPrecisions(volet); };
      volet.addEventListener("input", surveiller);
      volet.addEventListener("change", surveiller);
      surveiller();
    }

    // 1. Scénarios types cabinet en 1 clic au-dessus du formulaire
    if (listeScenarios.length && !form.querySelector(".atelier-scenarios")) {
      var barre = document.createElement("div");
      barre.className = "atelier-scenarios";
      barre.setAttribute("role", "group");
      barre.setAttribute("aria-label", "Cas à essayer");
      var leg = document.createElement("span");
      leg.className = "atelier-scenarios-titre";
      leg.textContent = "Cas à essayer";
      barre.appendChild(leg);
      listeScenarios.forEach(function (sc) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "atelier-puce";
        b.textContent = sc.label;
        b.addEventListener("click", function () {
          relacherExemples(form);
          b.setAttribute("aria-pressed", "true");
          remettre(form, sc.valeurs);
          if (appliquerValeurs(form, sc.valeurs) && submitBtn) {
            form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
          }
        });
        barre.appendChild(b);
      });
      form.prepend(barre);
    }

    // 2. Mascotte expressive & état d'attente sobre dans la colonne résultat
    var VOIX_CALC = {
      "antoine": {
        "reflechit": "Gardez la période de calcul sous les yeux.",
        "attention": "Quel seuil s’applique à votre situation ?",
        "approuve": "Reprenez la base de calcul avant de comparer les montants.",
        "explique": "Modifiez un seul montant pour isoler son effet.",
        "sourire": "Notez les hypothèses avec le chiffre retenu."
      },
      "ines": {
        "reflechit": "Pour qui faites-vous cette estimation ?",
        "attention": "Vérifiez les dates et la convention collective applicable.",
        "approuve": "Quel point faudra-t-il expliquer au salarié ?",
        "explique": "Pour l’expliquer simplement, partez de la situation du salarié.",
        "sourire": "Gardez la période et le profil du salarié avec le résultat."
      },
      "claire": {
        "reflechit": "Quel texte s’applique à votre dossier ?",
        "attention": "Relisez la condition signalée et les exceptions prévues.",
        "approuve": "Vérifiez le champ d’application du texte.",
        "explique": "Distinguez la règle générale des exceptions liées au dossier.",
        "sourire": "Conservez la date et la référence du texte consulté."
      },
      "hugo": {
        "reflechit": "Quelle décision voulez-vous prendre ?",
        "attention": "Quelle hypothèse fragilise le plus votre scénario ?",
        "approuve": "Comparez avec une hypothèse plus prudente.",
        "explique": "Testez une variante et mesurez l’écart avec votre point de départ.",
        "sourire": "Présentez les deux scénarios avec leurs hypothèses."
      }
    };
    /* Outils sans montant à faire varier : une phrase juste pour chacun. */
    var VOIX_OUTIL = {
      "controle-fec": "Corrigez dans le logiciel comptable, puis exportez de nouveau le fichier.",
      "facture-impayee": "Joignez toujours la copie de la facture à votre courrier.",
      "mentions-tva-2027": "Pensez aussi à vos devis et à vos factures récurrentes.",
      "jours-ouvres": "Un jour férié travaillé ou une fermeture change le compte : réglez-les dans « Préciser ma situation ».",
      "seuils-sociaux": "Un seuil franchi n’oblige pas toujours tout de suite : regardez la date de chaque obligation.",
      "numero-tva-siren": "Un numéro cohérent peut désigner une autre entreprise. Vérifiez le nom."
    };
    var carteMascotte = document.getElementById("mascotte-calcul");
    var imgMascotte = carteMascotte ? carteMascotte.querySelector(".mascotte-calcul-img") : null;
    var bulleMascotte = document.getElementById("mascotte-calcul-bulle");
    var slugMascotte = carteMascotte ? (carteMascotte.getAttribute("data-mascotte") || "antoine") : "antoine";
    /* « À décider » est écrit dans la page : le visage réagit, la phrase ne change pas. */
    var decision = carteMascotte && carteMascotte.classList.contains("decider");
    var dernierEtat = "";
    /* La réponse, puis la décision : la carte suit la phrase de réponse, avant les courbes et les tableaux. Sans réponse, elle reprend sa place. */
    if (decision) { carteMascotte.setAttribute("data-hors-impression", ""); }
    function placerDecision() {
      if (!decision) { return; }
      var ancre = details.querySelector(".ir-ecart") || details.querySelector(".grand") || result;
      if (ancre.nextElementSibling !== carteMascotte) { ancre.insertAdjacentElement("afterend", carteMascotte); }
    }
    function reagirMascotte(etat) {
      if (!carteMascotte || !imgMascotte || !bulleMascotte) { return; }
      var voix = VOIX_CALC[slugMascotte] || VOIX_CALC.antoine;
      if (VOIX_OUTIL[slug]) { voix = { attention: VOIX_OUTIL[slug], approuve: VOIX_OUTIL[slug], reflechit: VOIX_OUTIL[slug], explique: VOIX_OUTIL[slug], sourire: VOIX_OUTIL[slug] }; }
      var cible = "../mascottes/expr/" + slugMascotte + "-" + etat + ".webp";
      carteMascotte.classList.remove("est-alerte", "est-approuve", "est-reflechit");
      if (etat === "attention") { carteMascotte.classList.add("est-alerte"); }
      if (etat === "approuve" || etat === "sourire") { carteMascotte.classList.add("est-approuve"); }
      if (etat === "reflechit") { carteMascotte.classList.add("est-reflechit"); }
      if (imgMascotte.getAttribute("src") !== cible) {
        imgMascotte.src = cible;
        imgMascotte.classList.remove("ea-pop-actif");
        void imgMascotte.offsetWidth;
        imgMascotte.classList.add("ea-pop-actif");
      }
      if (!decision && dernierEtat !== etat && voix[etat]) {
        bulleMascotte.textContent = voix[etat];
        bulleMascotte.classList.remove("ea-bulle-actif");
        void bulleMascotte.offsetWidth;
        bulleMascotte.classList.add("ea-bulle-actif");
      }
      dernierEtat = etat;
    }

    /* Une liste dont un choix ne tient pas dans sa case prend toute la ligne. S'il dépasse encore, il s'écrit en entier dessous. */
    var regle = document.createElement("canvas").getContext("2d");
    var listes = Array.prototype.slice.call(form.querySelectorAll(".champ select"));
    function plusLong(liste, textes) {
      var st = window.getComputedStyle(liste);
      regle.font = st.fontWeight + " " + st.fontSize + " " + st.fontFamily;
      return Math.max.apply(null, textes.map(function (t) { return regle.measureText(t).width; })) + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight) + 26;
    }
    function ecrireChoix(liste) {
      var champ = liste.closest(".champ"), note = champ.querySelector(".choix-entier"), o = liste.selectedOptions[0];
      var depasse = Boolean(o) && liste.clientWidth > 0 && plusLong(liste, [o.textContent]) > liste.offsetWidth;
      if (depasse && !note) {
        note = document.createElement("p");
        note.className = "choix-entier";
        note.setAttribute("aria-hidden", "true");   /* la liste dit déjà son choix en entier au lecteur d'écran */
        liste.after(note);
      }
      if (note) { note.hidden = !depasse; note.textContent = depasse ? o.textContent : ""; }
    }
    function mesurerListes() {
      if (!regle) { return; }
      listes.forEach(function (liste) {
        var champ = liste.closest(".champ");
        champ.classList.remove("est-long");
        if (liste.clientWidth && plusLong(liste, Array.prototype.map.call(liste.options, function (o) { return o.textContent; })) > liste.offsetWidth) { champ.classList.add("est-long"); }
        ecrireChoix(liste);
      });
    }
    mesurerListes();
    form.addEventListener("change", function (e) { if (regle && listes.indexOf(e.target) !== -1) { ecrireChoix(e.target); } });
    if ("ResizeObserver" in window && listes.length) {
      var largeurVue = 0;
      new ResizeObserver(function (e) { var l = Math.round(e[0].contentRect.width); if (l !== largeurVue) { largeurVue = l; mesurerListes(); } }).observe(form);
    }

    var attente = document.querySelector(".atelier-attente"), texteAttente = attente && attente.firstElementChild ? attente.firstElementChild.textContent : "";
    var dejaCalcule = !result.hidden && Boolean(details.textContent.trim());
    /* L’avis « exemple » reste tant que le lecteur n’a rien saisi. Un lien partagé apporte déjà ses propres chiffres. */
    var chiffresDuLecteur = /[#&]s=/.test(location.hash);
    form.addEventListener("input", function (e) {
      if (e.isTrusted) { chiffresDuLecteur = true; relacherExemples(form); syncEtat(); }
    }, true);   /* en capture : le curseur arrête son propre événement avant le formulaire */
    /* Un clic sur la courbe change aussi un montant, sans événement de saisie du navigateur. */
    details.addEventListener("click", function (e) {
      if (e.isTrusted && e.target.closest(".est-reglable")) { chiffresDuLecteur = true; relacherExemples(form); syncEtat(); }
    }, true);
    form.addEventListener("ea:valeurs", function () { chiffresDuLecteur = true; relacherExemples(form); syncEtat(); }); // lien, favori ou variante rouverte
    function syncEtat() {
      placerDecision();
      var texteRes = details.textContent.trim();
      var actif = !result.hidden && Boolean(texteRes);
      /* Un champ vidé ou refusé retire le résultat : la colonne dit alors quoi faire, au lieu de rester blanche. */
      var aCompleter = dejaCalcule && !actif;
      if (attente) {
        attente.hidden = !aCompleter && (chiffresDuLecteur || !actif);
        if (attente.classList.contains("est-a-completer") !== aCompleter) {
          attente.classList.toggle("est-a-completer", aCompleter);
          attente.firstElementChild.textContent = aCompleter ? "Complétez le champ signalé pour revoir le résultat." : texteAttente;
        }
      }
      /* Sans résultat (champ vide ou refusé), le bouton revient : lui seul fait dire au navigateur ce qui manque. */
      if (atelier) { atelier.classList.toggle("est-direct", actif); }
      if (actif) {
        /* L’entrée ne se joue qu’au premier calcul : pendant la saisie, le résultat ne clignote pas. */
        if (!dejaCalcule) { result.classList.add("atelier-maj"); }
        dejaCalcule = true;
        var alerte = result.querySelector('[role="alert"]:not([hidden]), [aria-invalid="true"]');
        reagirMascotte(alerte ? "attention" : "explique");
      }
    }
    new MutationObserver(syncEtat).observe(details, { childList: true, subtree: true, characterData: true });
    new MutationObserver(syncEtat).observe(result, { attributes: true, attributeFilter: ["hidden"] });
    if (atelier) {
      atelier.addEventListener("click", function (e) {
        var b = e.target && typeof e.target.closest === "function" ? e.target.closest(".actions-calcul button, [data-copier-cible]") : null;
        if (b && dejaCalcule) { reagirMascotte("sourire"); }
      });
    }
    syncEtat();

    /* Champ vide ou hors limites : le motif s’écrit sous le champ, et aucun calcul ne part avec un zéro que personne n’a saisi. */
    function motif(champ) {
      var v = champ.validity;
      if (v.badInput) { return "Saisissez un nombre, par exemple 12500,50."; }
      if (v.valueMissing) { return champ.type !== "number" ? "Complétez ce champ." : champ.min === "0" ? "Indiquez une valeur, 0 si elle est nulle." : "Indiquez une valeur."; }
      if (v.rangeUnderflow) { return "Valeur trop petite : minimum " + String(champ.min).replace(".", ",") + "."; }
      if (v.rangeOverflow) { return "Valeur trop grande : maximum " + String(champ.max).replace(".", ",") + "."; }
      if (v.stepMismatch) { return motifPas(champ.step); }
      return "Vérifiez cette valeur.";
    }
    function signaler() {
      var fautes = [];
      /* Un champ refusé dans un volet fermé ne se verrait pas : le volet s’ouvre d’abord. */
      if (volet && !volet.open && volet.querySelector(":invalid")) { volet.open = true; }
      Array.prototype.slice.call(form.querySelectorAll("input, select, textarea")).forEach(function (champ) {
        if (!champ.id || !champ.validity || champ.type === "range") { return; }
        var visible = champ.getClientRects().length > 0 && !champ.disabled;
        var note = document.getElementById("motif-" + champ.id);
        var limite = visible && champ.type === "number" && champ.value && champ.validity.valid
          ? window.EA.limiteSaisie(champ.valueAsNumber) : "";
        if (visible && (!champ.validity.valid || limite)) {
          fautes.push(champ);
          if (!note) {
            note = document.createElement("p");
            note.id = "motif-" + champ.id;
            note.className = "champ-motif";
            note.setAttribute("role", "alert");
            (champ.closest(".champ") || champ.parentNode).appendChild(note);
            champ.setAttribute("aria-describedby", ((champ.getAttribute("aria-describedby") || "") + " " + note.id).trim());
          }
          var texte = limite || motif(champ);
          if (note.textContent !== texte) { note.textContent = texte; }
          champ.setAttribute("aria-invalid", "true");
        } else if (note) {
          note.parentNode.removeChild(note);
          champ.removeAttribute("aria-invalid");
          var reste = (champ.getAttribute("aria-describedby") || "").replace("motif-" + champ.id, "").trim();
          if (reste) { champ.setAttribute("aria-describedby", reste); } else { champ.removeAttribute("aria-describedby"); }
        }
      });
      return fautes;
    }
    document.addEventListener("submit", function (e) {
      if (e.target !== form) { return; }
      var fautes = signaler();
      if (!fautes.length) { return; }
      e.preventDefault();
      e.stopImmediatePropagation();
      result.hidden = true;
      if (e.isTrusted) { fautes[0].focus(); }
    }, true);

    // 3. Recalcul réactif doux (debounce 240 ms) + calcul initial sans voler le focus ni faire scroller
    if (submitBtn) {
      function soumettreSilencieusement(estInitial) {
        if (signaler().length) { result.hidden = true; return; }
        var actifAvant = document.activeElement;
        var sx = window.scrollX || 0;
        var sy = window.scrollY || 0;
        var selStart = null;
        var selEnd = null;
        if (actifAvant && (actifAvant.tagName === "INPUT" || actifAvant.tagName === "TEXTAREA")) {
          try {
            selStart = actifAvant.selectionStart;
            selEnd = actifAvant.selectionEnd;
          } catch (_e) {}
        }
        /* Au premier calcul, le résultat ne prend pas le focus : la première tabulation reste sur « Aller au contenu ». */
        if (estInitial) { result.focus = function () {}; }
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        if (estInitial) { delete result.focus; }
        /* Personne n’était dans un champ (lien ouvert) : le résultat ne prend pas le focus. */
        var sansFocus = estInitial || !actifAvant || actifAvant === document.body;
        var restaurer = function () {
          if (sansFocus) {
            if (document.activeElement && (document.activeElement === result || result.contains(document.activeElement))) {
              document.activeElement.blur();
            }
          } else if (actifAvant && actifAvant !== document.body && document.activeElement !== actifAvant) {
            try { actifAvant.focus({ preventScroll: true }); } catch (_e) {}
            if (selStart !== null && typeof actifAvant.setSelectionRange === "function") {
              try { actifAvant.setSelectionRange(selStart, selEnd); } catch (_e) {}
            }
          }
          window.scrollTo(sx, sy);
        };
        restaurer();
        window.requestAnimationFrame(restaurer);
      }
      var chrono = null;
      var glisse = 0;
      var planifierRecalcul = function () {
        /* Curseur : le résultat suit le geste. Clavier : on attend la fin de la frappe. */
        if (form.hasAttribute("data-glisse")) {
          if (glisse) { return; }
          glisse = window.requestAnimationFrame(function () { glisse = 0; soumettreSilencieusement(false); });
          return;
        }
        window.clearTimeout(chrono);
        chrono = window.setTimeout(function () { soumettreSilencieusement(false); }, 240);
      };
      form.addEventListener("change", planifierRecalcul);
      form.addEventListener("input", planifierRecalcul);
      if (!dejaCalcule) {
        /* Les moteurs s’abonnent au formulaire sur DOMContentLoaded : calculer avant laisserait la page sans résultat. */
        var premierCalcul = function () {
          window.setTimeout(function () { if (!dejaCalcule) { soumettreSilencieusement(true); } }, 0);
        };
        var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
        if (document.readyState === "complete" || (nav && nav.domContentLoadedEventEnd > 0)) { premierCalcul(); }
        else { document.addEventListener("DOMContentLoaded", premierCalcul); }
      }
    }
  }

  // 4. Amélioration progressive des FAQ en accordéon éditorial minimaliste (HTML statique intact pour SEO/FAQPage)
  function initialiserFaqAccordeon() {
    var sec = document.querySelector('section[aria-labelledby="titre-faq"]');
    if (!sec || sec.classList.contains("faq-accordeon-pret")) { return; }
    var titres = Array.prototype.slice.call(sec.querySelectorAll("h3"));
    if (!titres.length) { return; }
    sec.classList.add("faq-accordeon-pret");
    titres.forEach(function (h3, idx) {
      var reponse = h3.nextElementSibling;
      if (!reponse || reponse.tagName !== "P") { return; }
      var idRep = "faq-rep-" + idx;
      reponse.id = idRep;
      reponse.classList.add("faq-reponse");
      var ouvert = idx === 0;
      reponse.hidden = !ouvert;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-declencheur";
      btn.setAttribute("aria-expanded", ouvert ? "true" : "false");
      btn.setAttribute("aria-controls", idRep);
      var txt = document.createElement("span");
      Array.prototype.forEach.call(h3.childNodes, function (n) { txt.appendChild(n.cloneNode(true)); });   /* « puis-je » reste d’un seul tenant */
      var signe = document.createElement("span");
      signe.className = "faq-signe";
      signe.setAttribute("aria-hidden", "true");
      signe.textContent = ouvert ? "−" : "+";
      btn.append(txt, signe);

      btn.addEventListener("click", function () {
        var prochain = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", prochain ? "true" : "false");
        reponse.hidden = !prochain;
        signe.textContent = prochain ? "−" : "+";
      });

      h3.classList.add("faq-question");
      h3.replaceChildren(btn);
    });
  }

  function boot() {
    if (document.querySelector("#alerte-calcul:not([hidden])")) { initialiserFaqAccordeon(); return; }
    try {
      var demo = JSON.parse(sessionStorage.getItem("ea:apercu") || "null");
      var fields = {
        "outils/salaire-brut-net-employeur.html": ["sens","montant","statut","parts","avantages"],
        "outils/remuneration-dividendes.html": ["benefice","partRemuneration","tmi"],
        "outils/comparateur-statut-dirigeant.html": ["ca_ht","charges","activite","parts"]
      };
      if (demo && Object.prototype.hasOwnProperty.call(fields, demo.page) &&
          location.pathname.endsWith("/" + demo.page)) {
        sessionStorage.removeItem("ea:apercu");
        if (!location.hash && !location.search && Date.now() - demo.at < 60000) {
          fields[demo.page].forEach(function (id) {
            document.getElementById(id).value = String(demo.params[id]);
          });
        }
      }
    } catch (_) { /* Le formulaire reste utilisable sans stockage. */ }
    initialiserAtelier();
    initialiserFaqAccordeon();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
