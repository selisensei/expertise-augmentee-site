/* Barre de progression de lecture et lecture audio locale à la demande.
   DOM pur, zéro stockage, zéro réseau ; seules les voix locales du navigateur sont éligibles. */
(function () {
  "use strict";
  var article = document.querySelector("article.publication");
  if (!article) { return; }

  /* Barre de progression discrète en haut de l'écran pendant la lecture de l'article. */
  var barre = document.createElement("div");
  var curseur = document.createElement("span");
  barre.className = "progression-lecture";
  barre.setAttribute("aria-hidden", "true");
  barre.appendChild(curseur);
  if (document.body.firstChild) {
    document.body.insertBefore(barre, document.body.firstChild);
  } else {
    document.body.appendChild(barre);
  }
  function majProgression() {
    var rect = article.getBoundingClientRect();
    var total = article.offsetHeight - window.innerHeight;
    var ratio = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
    curseur.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
  }
  window.addEventListener("scroll", majProgression, { passive: true });
  window.addEventListener("resize", majProgression, { passive: true });
  majProgression();

  var synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) { return; }
  var controls = document.createElement("div"), play = document.createElement("button");
  var note = document.createElement("span");
  controls.className = "ecoute";
  note.setAttribute("role", "status");
  play.type = "button";
  play.textContent = "Écouter l’article";
  controls.append(play, note);
  controls.hidden = true;
  play.className = "action-rapide";
  var actions = article.querySelector(".rail-actions");
  if (actions) { actions.prepend(controls); }
  var voice, active;
  function detect() {
    voice = synth.getVoices().find(function (v) { return v.localService && /^fr([-_]|$)/i.test(v.lang); });
    controls.hidden = !voice && !active;
  }
  function stop(message) {
    active = null;
    note.textContent = message;
    play.textContent = "Écouter l’article";
  }
  detect();
  if (synth.addEventListener) { synth.addEventListener("voiceschanged", detect); }
  play.addEventListener("click", function () {
    if (active) { stop("Lecture arrêtée."); synth.cancel(); return; }
    detect();
    if (!voice) { return; }
    var parts = ["L’Expertise Augmentée. Synthèse vocale d’un article rédigé par intelligence artificielle."];
    article.querySelectorAll("h1,.decider p,.corps p,.corps li,.limites p,.source-officielle li").forEach(function (el) {
      parts.push(el.textContent.trim());
    });
    parts.push("Relisez la source avant de décider.");
    var u = new SpeechSynthesisUtterance(parts.join("\n"));
    u.voice = voice;
    u.lang = voice.lang;
    active = u;
    u.onend = function () { if (active === u) { stop("Lecture terminée."); } };
    u.onerror = function () { if (active === u) { stop("Lecture indisponible sur cet appareil."); } };
    play.textContent = "Arrêter";
    note.textContent = "Lecture sur cet appareil";
    synth.speak(u);
  });
  window.addEventListener("pagehide", function () { if (active) { stop(""); synth.cancel(); } });
})();
