/* Lecture à la demande. Seules les voix locales déclarées par le navigateur sont éligibles. */
(function () {
  "use strict";
  var article = document.querySelector("article.publication");
  var synth = window.speechSynthesis;
  if (!article || !synth || !window.SpeechSynthesisUtterance) { return; }
  var controls = document.createElement("div"), play = document.createElement("button");
  var note = document.createElement("span");
  controls.className = "ecoute";
  note.setAttribute("role", "status");
  play.type = "button";
  play.textContent = "Écouter l’article";
  controls.append(play,note);
  controls.hidden = true;
  article.querySelector("header").after(controls);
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
    article.querySelectorAll("h1,.decider p,.corps p,.corps li,.source-officielle li").forEach(function (el) {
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
