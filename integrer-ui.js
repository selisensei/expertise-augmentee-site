/* Générateur de code iframe pour intégrer les outils de L'Expertise Augmentée. Pure DOM, 0 cookie. */
(function () {
  "use strict";
  function construireCodeIframe(outilUrl, titre, hauteurPx, ancre) {
    var h = parseInt(hauteurPx, 10);
    if (!Number.isFinite(h) || h < 420) { h = 760; }
    if (h > 1800) { h = 1800; }
    var canon = String(outilUrl || "").trim().replace(/[?&]embed=1\b/, "").replace(/[?&]$/, "") || "https://expertise-augmentee.fr/outils/index.html";
    var src = String(outilUrl || "").trim();
    if (src.indexOf("embed=1") === -1) {
      src += (src.indexOf("?") === -1 ? "?embed=1" : "&embed=1");
    }
    src += String(ancre || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    var safeTitre = String(titre || "Simulateur L’Expertise Augmentée").replace(/"/g, "&quot;");
    var safeCanon = canon.replace(/"/g, "&quot;");
    return (
      '<iframe src="' + src + '" title="' + safeTitre + '" ' +
      'width="100%" height="' + h + '" loading="lazy" ' +
      'style="border:1px solid #E3E9F2;border-radius:6px;background:#FFFFFF"></iframe>\n' +
      '<p style="font-size:13px;margin:6px 0 0">' +
      '<a href="' + safeCanon + '" target="_blank" rel="noopener nofollow">' + safeTitre + ', L’Expertise Augmentée (sources officielles)</a>.</p>'
    );
  }
  var api = { construireCodeIframe: construireCodeIframe };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_INTEGRER = api; }
  if (typeof document === "undefined") { return; }

  var sel = document.getElementById("embed-outil");
  var haut = document.getElementById("embed-hauteur");
  var zone = document.getElementById("embed-code");
  var btn = document.getElementById("embed-copier");
  var apercu = document.getElementById("embed-apercu");
  var statut = document.getElementById("embed-statut");
  var cabinet = document.getElementById("embed-cabinet"), couleur = document.getElementById("embed-couleur");
  var code = document.getElementById("embed-couleur-code"), note = document.getElementById("embed-couleur-note");
  var DEFAUT = "#035CF0", affiche = "";
  if (!sel || !haut || !zone) { return; }

  function maj() {
    var opt = sel.options[sel.selectedIndex];
    if (!opt) { return; }
    var slug = opt.value;
    var titre = opt.textContent || "Simulateur";
    var absUrl = "https://expertise-augmentee.fr/outils/" + slug + ".html";
    var teinte = couleur && couleur.value.toUpperCase() !== DEFAUT ? couleur.value : "";
    var ancre = window.EA_THEME ? window.EA_THEME.ancre(teinte, cabinet ? cabinet.value : "") : "";
    var relUrl = "../outils/" + slug + ".html?embed=1";
    if (note) {
      note.textContent = teinte && window.EA_THEME && window.EA_THEME.palette(teinte).ajustee
        ? "Cette couleur est trop claire pour du texte : le simulateur en utilise une version plus foncée." : "";
    }
    var h = parseInt(haut.value, 10) || 760;
    zone.value = construireCodeIframe(absUrl, titre, h, ancre);
    if (apercu) {
      /* Même simulateur : seule l'ancre change, l'aperçu garde les montants déjà saisis. */
      if (affiche === relUrl) {
        try { apercu.contentWindow.location.replace(relUrl + (ancre || "#")); } catch (_e) { apercu.src = relUrl + ancre; }
      } else { affiche = relUrl; apercu.src = relUrl + ancre; }
      apercu.height = String(Math.min(Math.max(h, 420), 1200));
      apercu.title = "Aperçu : " + titre;
    }
  }
  sel.addEventListener("change", maj);
  if (cabinet) { cabinet.addEventListener("input", maj); }
  if (couleur && code) {
    couleur.addEventListener("input", function () { code.value = couleur.value.toUpperCase(); code.setAttribute("aria-invalid", "false"); maj(); });
    code.addEventListener("input", function () {
      var m = /^#?([0-9a-f]{6})$/i.exec(code.value.trim());
      code.setAttribute("aria-invalid", String(!m));
      if (m) { couleur.value = "#" + m[1].toLowerCase(); maj(); }
    });
  }
  haut.addEventListener("input", maj);
  haut.addEventListener("change", maj);
  if (btn) {
    btn.addEventListener("click", function () {
      var texte = zone.value;
      function ok() {
        if (statut) { statut.textContent = "Code HTML copié dans le presse-papiers."; }
        window.setTimeout(function () { if (statut) { statut.textContent = ""; } }, 2600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texte).then(ok, function () {
          zone.select();
          try { document.execCommand("copy"); ok(); } catch (_e) {}
        });
      } else {
        zone.select();
        try { document.execCommand("copy"); ok(); } catch (_e) {}
      }
    });
  }
  maj();
})();
