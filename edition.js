/* Les filtres et les choix restent dans la page. Aucun appel réseau. */
(function () {
  "use strict";
  function rappel(date, titre, id, url, now, fin) {
    var esc = function (s) {
      return s.replace(/\\/g,"\\\\").replace(/\r?\n|\r/g,"\\n").replace(/[,;]/g, "\\$&");
    };
    var fold = function (s) {
      var line = "", size = 0, encoder = new TextEncoder();
      for (var c of s) {
        var length = encoder.encode(c).length;
        if (size + length > 75) { line += "\r\n "; size = 1; }
        line += c;
        size += length;
      }
      return line;
    };
    var stamp = now.toISOString().slice(0,19).replace(/[-:]/g,"") + "Z";
    /* Une période (fin : son dernier jour) s’étend jusqu’au lendemain, car DTEND est exclu dans un agenda. */
    var dtend = [];
    if (fin) {
      var lendemain = new Date(fin+"T00:00:00Z");
      lendemain.setUTCDate(lendemain.getUTCDate()+1);
      dtend.push("DTEND;VALUE=DATE:"+lendemain.toISOString().slice(0,10).replace(/-/g,""));
    }
    return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Expertise Augmentee//Agenda//FR","BEGIN:VEVENT",
      "UID:"+esc(id),"DTSTAMP:"+stamp,"DTSTART;VALUE=DATE:"+date.replace(/-/g,"")].concat(dtend, [
      "SUMMARY:"+esc("À vérifier · "+titre),"DESCRIPTION:"+esc("Rappel indicatif. Vérifiez la date et votre situation auprès de la source. "+url),
      "STATUS:TENTATIVE","TRANSP:TRANSPARENT","END:VEVENT","END:VCALENDAR",""]).map(fold).join("\r\n");
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = {rappel:rappel}; }
  if (typeof document === "undefined") { return; }
  document.querySelectorAll(".choix-metier").forEach(function (bar) {
    var buttons = bar.querySelectorAll("button");
    function choisir(b) {
      buttons.forEach(function (other) {
        other.setAttribute("aria-pressed", String(b === other));
        document.getElementById(other.getAttribute("aria-controls")).hidden = b !== other;
      });
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { choisir(b); }); });
    choisir(buttons[0]);
    bar.hidden = false;
  });
  document.querySelectorAll(".filtres[hidden]").forEach(function (bar) {
    var selects = Array.from(bar.querySelectorAll("[data-filtre-liste]"));
    var rows = document.querySelectorAll(".chronologie li");
    function filtrer() {
      var count = 0;
      rows.forEach(function (row) {
        row.hidden = !selects.every(function (s) { return !s.value || row.dataset[s.dataset.filtreListe] === s.value; });
        if (!row.hidden) { count += 1; }
      });
      /* « Dates 2027 pas encore publiées » : le titre s’efface avec ses lignes. */
      document.querySelectorAll("ul.chronologie").forEach(function (liste) {
        var vide = Array.from(liste.children).every(function (li) { return li.hidden; });
        liste.hidden = vide;
        if (liste.previousElementSibling) { liste.previousElementSibling.hidden = vide; }
      });
      bar.querySelector("[role=status]").textContent = count ? count+" résultat"+(count>1 ? "s" : "") : "Aucune entrée pour ces critères.";
    }
    selects.forEach(function (s) { s.addEventListener("change", filtrer); });
    bar.hidden = false;
    filtrer();
  });
  document.querySelectorAll(".agenda li").forEach(function (row) {
    var b = document.createElement("button"), title = row.querySelector("b").textContent, date = row.querySelector("time").dateTime;
    b.type = "button";
    b.className = "secondaire";
    b.textContent = "Rappel .ics";
    b.setAttribute("aria-label",b.textContent+" · Télécharger le rappel provisoire du "+date+" · "+title);
    b.addEventListener("click", function () {
      var url = row.querySelector("a").getAttribute("href");
      if (!url.startsWith("https://")) { url = "https://expertise-augmentee.fr/reperes/calendrier-fiscal-2027.html"; }
      var ics = rappel(date, title, row.dataset.uid, url, new Date(), row.dataset.fin);
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ics], {type:"text/calendar;charset=utf-8"}));
      a.download = "EA-"+date+".ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
    });
    row.appendChild(b);
  });
  document.querySelectorAll(".controle").forEach(function (section) {
    var button = section.querySelector(".imprimer");
    var boxes = Array.from(section.querySelectorAll("input[type=checkbox]"));
    function miseAJour() {
      var done = boxes.filter(function (c) { return c.checked; }).length;
      section.querySelector("[role=status]").textContent = done + " / " + boxes.length + " étapes cochées";
    }
    section.addEventListener("change", miseAJour);
    miseAJour();
    button.hidden = false;
    button.addEventListener("click", function () { window.print(); });
  });
})();
