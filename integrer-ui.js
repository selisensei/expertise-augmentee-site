/* Générateur de code iframe pour intégrer les outils de L'Expertise Augmentée. Pure DOM, 0 cookie. */
(function () {
  "use strict";
  function construireCodeIframe(outilUrl, titre, hauteurPx) {
    var h = parseInt(hauteurPx, 10);
    if (!Number.isFinite(h) || h < 420) { h = 760; }
    if (h > 1800) { h = 1800; }
    var canon = String(outilUrl || "").trim().replace(/[?&]embed=1\b/, "").replace(/[?&]$/, "") || "https://expertise-augmentee.fr/outils/index.html";
    var src = String(outilUrl || "").trim();
    if (src.indexOf("embed=1") === -1) {
      src += (src.indexOf("?") === -1 ? "?embed=1" : "&embed=1");
    }
    var safeTitre = String(titre || "Calculateur L’Expertise Augmentée").replace(/"/g, "&quot;");
    var safeCanon = canon.replace(/"/g, "&quot;");
    return (
      '<iframe src="' + src + '" title="' + safeTitre + '" ' +
      'width="100%" height="' + h + '" loading="lazy" ' +
      'style="border:1px solid #E3E9F2;border-radius:6px;background:#FFFFFF"></iframe>\n' +
      '<p style="font-size:13px;margin:6px 0 0">' +
      '<a href="' + safeCanon + '" target="_blank" rel="noopener">' + safeTitre + ' — L’Expertise Augmentée (sources officielles)</a>.</p>'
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
  if (!sel || !haut || !zone) { return; }

  function maj() {
    var opt = sel.options[sel.selectedIndex];
    if (!opt) { return; }
    var slug = opt.value;
    var titre = opt.textContent || "Calculateur";
    var absUrl = "https://expertise-augmentee.fr/outils/" + slug + ".html";
    var relUrl = "../outils/" + slug + ".html?embed=1";
    var h = parseInt(haut.value, 10) || 760;
    zone.value = construireCodeIframe(absUrl, titre + " — L’Expertise Augmentée", h);
    if (apercu) {
      apercu.src = relUrl;
      apercu.height = String(Math.min(Math.max(h, 420), 1200));
      apercu.title = "Aperçu : " + titre;
    }
  }
  sel.addEventListener("change", maj);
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
