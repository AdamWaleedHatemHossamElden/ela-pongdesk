"use strict";

// Each history dialog owns the snapshot it displays. Exporting never opens a
// tournament for scoring or looks it up again by a changeable archive index.
const Reports = (() => {
  const previews = new WeakMap();
  function standings(event, t, practice = false) {
    const rows = [...(t?.results || [])];
    const ranked = new Set(rows.map((r) => r.id));
    const records = event.names.map(() => []);
    for (const m of t?.finished || []) {
      records[m.winner].push("W");
      records[m.loser].push(m.forfeit ? "DQ" : "L");
    }
    event.names.forEach((name, id) => {
      if (!ranked.has(id)) rows.push({ id, name, place: null });
    });
    return {
      date: event.date,
      title: t?.complete ? "Final standings" : t ? "In progress" : "Registration",
      practice,
      rows: rows.map((r) => ({ ...r, record: records[r.id].reverse().join(" ") })),
    };
  }
  function controls() {
    return (
      '<div class="report-actions">' +
      btn("csv", "Export CSV", "download") +
      btn("png", "Save PNG", "image") +
      btn("print", "Print / PDF", "print") +
      "</div>"
    );
  }
  function preview(report, actions, detail = "") {
    const { rows, title } = report;
    dialog(
      dateLabel(report.date),
      '<p class="copy">' +
        title +
        " · " +
        rows.length +
        (rows.length === 1 ? " team" : " teams") +
        detail +
        "</p>" +
        (rows.length ? controls() : "") +
        '<div class="event-history" id="hits">' +
        rows
          .map(
            ({ name, place }) =>
              '<div class="hit"><strong>' +
              (place == null ? "" : place + " · ") +
              esc(name) +
              "</strong><span>" +
              (place != null ? pointLabel(place) : title === "Registration" ? "" : "Pending") +
              "</span></div>",
          )
          .join("") +
        '</div><div class="end">' +
        actions +
        "</div>",
    );
    previews.set($("dialog-form"), report);
    modal.scrollTop = 0;
  }
  function current() {
    if (modal.open) return previews.get($("dialog-form"));
    if (view === "trophy" && board) return standings(data, board, demo);
  }
  function filename(report) {
    const suffix =
      report.title === "Final standings" ? "" : "-" + report.title.toLowerCase().replaceAll(" ", "-");
    return "PongDesk-" + (report.practice ? "practice-" : "") + report.date + suffix;
  }
  function csv(report) {
    const rows = report.rows.map(({ name, place, record }) => {
      // Keep user-supplied names literal when the CSV is opened in a spreadsheet.
      const safe = (/^[=+@-]/.test(name.normalize("NFKC").trimStart()) ? "'" : "") + name;
      return [
        report.date,
        place,
        '"' + safe.replace(/"/g, '""') + '"',
        place == null ? "" : points(place),
        record,
        report.practice ? "Practice" : report.title,
      ].join(",");
    });
    download(
      "\uFEFFDate,Place,Team,Points,Record,Status\r\n" + rows.join("\r\n"),
      "text/csv;charset=utf-8",
      "csv",
      filename(report),
    );
  }
  function subtitle(report) {
    const count = report.rows.length;
    return (
      (report.practice ? "Practice · " : "") +
      dateLabel(report.date) +
      " · " +
      count +
      (report.published ? " scoring teams" : count === 1 ? " team" : " teams")
    );
  }

  // Print a separate, unrestricted table so browser pagination never clips
  // the scrollable dialog or includes the tournament behind it.
  function preparePrint() {
    const report = current();
    if (!report?.rows.length || $("print-report")) return;
    const sheet = document.createElement("section");
    sheet.id = "print-report";
    const record = !report.published && report.title !== "Registration";
    sheet.innerHTML =
      "<table><colgroup><col><col>" +
      (record ? "<col>" : "") +
      '<col></colgroup><thead><tr><th colspan="' +
      (record ? 4 : 3) +
      '">' +
      '<img src="ela-logo.png" alt="" width="48" height="48">Erasmus Life Athens · Beer Pong' +
      "<h2>" +
      report.title +
      "</h2>" +
      subtitle(report) +
      "</th></tr><tr><th>Place</th><th>Team</th>" +
      (record ? "<th>Record</th>" : "") +
      "<th>Points</th></tr></thead><tbody>" +
      report.rows
        .map(
          (r) =>
            "<tr><td>" +
            (r.place ?? "—") +
            "</td><td>" +
            esc(r.name) +
            "</td>" +
            (record ? "<td>" + (r.record || "—") + "</td>" : "") +
            "<td>" +
            (r.place == null ? "—" : points(r.place)) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table>";
    document.body.append(sheet);
  }
  window.addEventListener("beforeprint", preparePrint);
  window.addEventListener("afterprint", () => $("print-report")?.remove());

  async function png(report) {
    await document.fonts?.ready;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const width = 1080;
    const white = "#f6f9ff",
      muted = "#aabbda",
      accent = "#ffb044";
    const record = !report.published && report.title !== "Registration";
    const nameWidth = record ? 588 : 754;
    const font = "700 30px DM, Arial, sans-serif";
    ctx.font = font;
    // Wrap long names, including unbroken strings, before sizing the image.
    let height = 256;
    const rows = report.rows.map((row) => {
      const lines = [];
      let line = "";
      for (const char of row.name) {
        if (ctx.measureText(line + char).width > nameWidth) {
          const split = line.lastIndexOf(" ") + 1 || line.length;
          lines.push(line.slice(0, split).trimEnd());
          line = line.slice(split);
        }
        line += char;
      }
      lines.push(line);
      const h = 64 + 38 * (lines.length - 1);
      height += h;
      return { ...row, lines, h };
    });
    height += 68;
    const scale = Math.min(1, 15000 / height);
    if (scale < 0.4) throw Error("Too many rows for a readable PNG. Choose Print / PDF or Export CSV.");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    ctx.scale(scale, scale);
    function fill(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    function text(label, x, y, color = white, size = 30, align = "left", max = 1000) {
      ctx.textBaseline = "middle";
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.font = size === 30 ? font : "700 " + size + "px DM, Arial, sans-serif";
      ctx.fillText(String(label), x, y, max);
    }
    fill(0, 0, width, height, "#101b33");
    fill(0, 0, width, 9, accent);
    const logo = document.querySelector(".brand img");
    if (location.protocol !== "file:" && logo?.naturalWidth) ctx.drawImage(logo, 903, 41, 122, 122);
    text("ERASMUS LIFE ATHENS    /    BEER PONG", 48, 50, accent, 23);
    text(report.title, 46, 106, white, 54, "left", 830);
    text(subtitle(report), 48, 161, muted, 27);
    fill(0, 200, width, 56, "#243658");
    text("PLACE", 85, 228, muted, 21, "center");
    text("TEAM", 168, 228, muted, 21);
    if (record) text("RECORD", 842, 228, muted, 21, "center");
    text("POINTS", 1029, 228, muted, 21, "right");
    let y = 256;
    rows.forEach(({ lines, h, place, record: games }, i) => {
      const mid = y + h / 2;
      if (i % 2) fill(0, y, width, h, "#172641");
      const medal = [null, "#ffd16a", "#cedcf0", "#f2ad7d"][place];
      if (medal) fill(0, y + 2, 8, h - 4, medal);
      text(place ?? "—", 85, mid, medal || muted, 29, "center");
      lines.forEach((line, j) => text(line, 168, y + 32 + 38 * j, white, 30, "left", nameWidth));
      if (record) text(games || "—", 842, mid, muted, 22, "center", 160);
      text(place == null ? "—" : points(place), 1029, mid, points(place) ? accent : muted, 31, "right");
      y += h;
    });
    text("PONGDESK", 48, y + 34, muted, 20);
    text(report.date, 1029, y + 34, muted, 20, "right");
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw Error("Could not create the image. Choose Print / PDF or Export CSV.");
    download(blob, "image/png", "png", filename(report));
  }

  function save(format) {
    const report = current();
    if (!report?.rows.length) return;
    if (format === "csv") csv(report);
    if (format === "png") png(report).catch(showError);
    if (format === "print") window.print();
  }
  return { standings, controls, preview, save };
})();
