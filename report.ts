import logo from "./logo.png";
// Day report export: styled Excel workbook and print-ready PDF page.
// Reads the same `runs` the Today page shows; changes no data.

const answerText = { yes: "Այո", no: "Ոչ", na: "Չի կիրառվում" };
const isClosing = (phase: string) => phase.toLowerCase().includes("փակ");
const dmy = (d: string) => (d ? d.slice(0, 10).split("-").reverse().join(".") : "");
const hm = (d: string) => (d ? d.slice(11, 16) : "");

type Ctx = {
  day: string;
  runs: any[];
  person: (id: number) => string;
  labels: Record<string, string>;
};

function groups({ runs }: Ctx) {
  const sites = Array.from(new Set<string>(runs.map((r) => r.site)));
  return sites.flatMap((site) => {
    const rows = runs.filter((r) => r.site === site);
    const phases = Array.from(new Set<string>(rows.map((r) => r.phase))).sort(
      (a, b) => Number(isClosing(a)) - Number(isClosing(b)) || a.localeCompare(b),
    );
    return phases.map((phase) => ({ site, phase, list: rows.filter((r) => r.phase === phase) }));
  });
}

function summary(ctx: Ctx) {
  return groups(ctx).map(({ site, phase, list }) => {
    const answers = list.flatMap((r) => r.answers || []);
    const total = list.reduce((n, r) => n + r.items.length, 0);
    const filled = answers.filter((a) => a?.value).length;
    const no = answers.filter((a) => a?.value === "no").length;
    const approved = list.filter((r) => r.status === "approved").length;
    const sent = list.filter((r) => ["submitted", "approved"].includes(r.status)).length;
    const status =
      approved === list.length
        ? "Հաստատված"
        : no
          ? "Կա «Ոչ» պատասխան"
          : sent === list.length
            ? "Սպասում է հաստատման"
            : filled
              ? "Ընթացքում"
              : "Չի սկսվել";
    return {
      site,
      phase,
      due: hm(list[0]?.due),
      sheets: list.length,
      filled,
      total,
      no,
      approved,
      status,
      tone: approved === list.length ? "ok" : no ? "bad" : sent === list.length ? "blue" : filled ? "blue" : "gray",
    };
  });
}

function details(ctx: Ctx) {
  return groups(ctx).flatMap(({ site, phase, list }) =>
    list.flatMap((r) =>
      r.items.map((item: string, i: number) => {
        const a = r.answers?.[i] || {};
        const who = r.author || r.assignee;
        return {
          site,
          phase,
          item,
          value: a.value || "",
          answer: answerText[a.value] || "Չլրացված",
          note: a.note || "",
          who: who ? ctx.person(who) : "Չկցված",
          submitted: r.submitted ? hm(r.submitted) : "",
          status: ctx.labels[r.status] || r.status,
          feedback: r.feedback || "",
        };
      }),
    ),
  );
}

const fileName = (day: string, ext: string) => "MetalWorks-stugumner-" + day + "." + ext;

// ---------- Excel ----------
export async function exportExcel(ctx: Ctx) {
  const ExcelJS: any = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "CheckFlow";
  const navy = "FF101E38",
    line = { style: "thin", color: { argb: "FFD5DDEA" } },
    border = { top: line, left: line, bottom: line, right: line };
  const fills = {
    ok: "FFE7F6EC",
    bad: "FFFDEAEA",
    warn: "FFFFF1DC",
    blue: "FFEAF1FF",
    gray: "FFF1F4F8",
  };
  const fontColor = { ok: "FF15803D", bad: "FFC62828", warn: "FFB45309", blue: "FF1D4ED8", gray: "FF64748B" };
  const fill = (argb: string) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

  function sheet(name: string, title: string, head: string[], widths: number[]) {
    const ws = wb.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 4 }],
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
    });
    ws.columns = widths.map((width) => ({ width }));
    ws.mergeCells(1, 1, 1, head.length);
    const t = ws.getCell(1, 1);
    t.value = title;
    t.font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
    t.fill = fill(navy);
    t.alignment = { vertical: "middle", horizontal: "center" };
    ws.getRow(1).height = 30;
    ws.mergeCells(2, 1, 2, head.length);
    const sub = ws.getCell(2, 1);
    sub.value = "Metal Works ՍՊԸ · Ամսաթիվ՝ " + dmy(ctx.day) + " · Ստեղծվել է CheckFlow-ում";
    sub.font = { italic: true, color: { argb: "FF64748B" } };
    sub.alignment = { horizontal: "center" };
    const hr = ws.getRow(4);
    hr.values = head;
    hr.height = 34;
    hr.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = fill("FF2866EC");
      c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      c.border = border;
    });
    return ws;
  }

  const sum = summary(ctx);
  const ws1 = sheet(
    "Ամփոփում",
    "METAL WORKS — ՕՐՎԱ ԲԱՑՄԱՆ ԵՎ ՓԱԿՄԱՆ ԱՄՓՈՓՈՒՄ",
    ["Տարածք", "Փուլ", "Ժամկետ", "Ստուգաթերթեր", "Լրացված կետեր", "«Ոչ»", "Հաստատված", "Կարգավիճակ"],
    [22, 16, 11, 15, 17, 19, 15, 26],
  );
  sum.forEach((r) => {
    const row = ws1.addRow([r.site, r.phase, r.due, r.sheets, r.filled + " / " + r.total, r.no, r.approved + " / " + r.sheets, r.status]);
    row.eachCell((c, col) => {
      c.border = border;
      c.alignment = { vertical: "middle", horizontal: col <= 2 ? "left" : "center" };
    });
    const st = row.getCell(8);
    st.fill = fill(fills[r.tone]);
    st.font = { bold: true, color: { argb: fontColor[r.tone] } };
    if (r.no) row.getCell(6).font = { bold: true, color: { argb: fontColor.bad } };
  });
  const tot = ws1.addRow([
    "Ընդամենը",
    "",
    "",
    sum.reduce((n, r) => n + r.sheets, 0),
    sum.reduce((n, r) => n + r.filled, 0) + " / " + sum.reduce((n, r) => n + r.total, 0),
    sum.reduce((n, r) => n + r.no, 0),
    sum.reduce((n, r) => n + r.approved, 0) + " / " + sum.reduce((n, r) => n + r.sheets, 0),
    "",
  ]);
  tot.eachCell((c) => {
    c.font = { bold: true };
    c.fill = fill("FFF1F4F8");
    c.border = border;
    c.alignment = { horizontal: "center" };
  });
  ws1.addRow([]);
  ws1.addRow([]);
  ws1.addRow(["Պատասխանատու անձ (Ա.Ա., ստորագրություն)՝ ____________________", "", "", "", "Անվտանգության ծառայության ղեկավար՝ ____________________"]);

  const ws2 = sheet(
    "Մանրամասն",
    "METAL WORKS — ՍՏՈՒԳՄԱՆ ԿԵՏԵՐ ԵՎ ՊԱՏԱՍԽԱՆՆԵՐ",
    ["Տարածք", "Փուլ", "Ստուգման կետ", "Պատասխան", "Նշում / խնդիր", "Պատասխանատու", "Հանձնվել է", "Կարգավիճակ"],
    [18, 13, 58, 16, 40, 22, 14, 20],
  );
  details(ctx).forEach((d) => {
    const row = ws2.addRow([d.site, d.phase, d.item, d.answer, d.note, d.who, d.submitted, d.status]);
    row.eachCell((c, col) => {
      c.border = border;
      c.alignment = { vertical: "top", wrapText: [3, 5].includes(col), horizontal: [4, 7, 8].includes(col) ? "center" : "left" };
    });
    const tone = { yes: "ok", no: "bad", na: "warn" }[d.value] || "gray";
    const a = row.getCell(4);
    a.fill = fill(fills[tone]);
    a.font = { bold: true, color: { argb: fontColor[tone] } };
    if (d.value === "no") row.getCell(5).font = { color: { argb: fontColor.bad } };
  });
  ws2.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: 8 } };

  const buf = await wb.xlsx.writeBuffer();
  download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName(ctx.day, "xlsx"));
}

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- PDF (print-ready page; the browser saves it as PDF) ----------
const esc = (v: any) =>
  String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function reportHtml(ctx: Ctx) {
  const sum = summary(ctx);
  const det = details(ctx);
  const blocks = groups(ctx)
    .map(({ site, phase }) => {
      const rows = det.filter((d) => d.site === site && d.phase === phase);
      return `<h3>${esc(site)} · ${esc(phase)}</h3>
      <table class="det"><thead><tr><th style="width:44%">Ստուգման կետ</th><th>Պատասխան</th><th>Նշում</th><th>Պատասխանատու</th><th>Ժամ</th></tr></thead><tbody>
      ${rows
        .map(
          (d) => `<tr><td>${esc(d.item)}</td><td><span class="a a-${d.value || "none"}">${esc(d.answer)}</span></td><td>${esc(d.note)}</td><td>${esc(d.who)}</td><td>${esc(d.submitted)}</td></tr>`,
        )
        .join("")}</tbody></table>`;
    })
    .join("");
  return `<!doctype html><html lang="hy"><head><meta charset="utf-8"><title>${esc(fileName(ctx.day, "pdf"))}</title>
<style>
@page{size:A4 landscape;margin:12mm}
*{box-sizing:border-box}body{font:11px/1.45 "Segoe UI",Arial,sans-serif;color:#142341;margin:0}
header{background:#101e38;color:#fff;padding:14px 18px;border-radius:8px;display:flex;justify-content:space-between;align-items:center}
header img{width:52px;height:52px;padding:4px;margin-right:14px;background:#fff;border-radius:8px;object-fit:contain}header h1{font-size:17px;margin:0}header small{opacity:.8}
.meta{display:flex;gap:24px;margin:10px 2px 14px;color:#475569}
table{width:100%;border-collapse:collapse;margin-bottom:14px}
th{background:#2866ec;color:#fff;font-weight:600;text-align:left;padding:6px 8px}
td{border-bottom:1px solid #e3e9f2;padding:5px 8px;vertical-align:top}
tr{page-break-inside:avoid}
h2{font-size:13px;margin:16px 0 6px}h3{font-size:12px;margin:14px 0 4px;color:#1d4ed8}
.s{font-weight:700;border-radius:10px;padding:2px 8px;white-space:nowrap}
.t-ok{background:#e7f6ec;color:#15803d}.t-bad{background:#fdeaea;color:#c62828}.t-blue{background:#eaf1ff;color:#1d4ed8}.t-gray{background:#f1f4f8;color:#64748b}
.a{font-weight:700}.a-yes{color:#15803d}.a-no{color:#c62828}.a-na{color:#b45309}.a-none{color:#94a3b8;font-weight:400}
.sign{display:flex;gap:40px;margin-top:28px}.sign div{flex:1;border-top:1px solid #142341;padding-top:4px;color:#475569}
.tip{background:#fff8d6;border:1px solid #e2b93b;padding:8px 12px;border-radius:6px;margin-bottom:10px}
@media print{.tip{display:none}}
</style></head><body>
<p class="tip">Պատուհանում ընտրեք «Save as PDF» / «Պահել որպես PDF»։</p>
<header><img src="${new URL(logo, location.href).href}" alt=""><div style="flex:1"><h1>METAL WORKS — Օրվա բացման և փակման ստուգումներ</h1><small>Metal Works ՍՊԸ · CheckFlow</small></div><strong>${dmy(ctx.day)}</strong></header>
<div class="meta"><span>Ստուգաթերթեր՝ <b>${sum.reduce((n, r) => n + r.sheets, 0)}</b></span><span>Հաստատված՝ <b>${sum.reduce((n, r) => n + r.approved, 0)}</b></span><span>«Ոչ» պատասխաններ՝ <b>${sum.reduce((n, r) => n + r.no, 0)}</b></span></div>
<h2>Ամփոփում</h2>
<table><thead><tr><th>Տարածք</th><th>Փուլ</th><th>Ժամկետ</th><th>Լրացված կետեր</th><th>«Ոչ»</th><th>Հաստատված</th><th>Կարգավիճակ</th></tr></thead><tbody>
${sum
  .map(
    (r) => `<tr><td><b>${esc(r.site)}</b></td><td>${esc(r.phase)}</td><td>${r.due}</td><td>${r.filled} / ${r.total}</td><td>${r.no || ""}</td><td>${r.approved} / ${r.sheets}</td><td><span class="s t-${r.tone}">${esc(r.status)}</span></td></tr>`,
  )
  .join("")}</tbody></table>
<h2>Մանրամասն</h2>${blocks}
<div class="sign"><div>Պատասխանատու անձ (Ա.Ա., ստորագրություն)</div><div>Անվտանգության ծառայության ղեկավար (Ա.Ա., ստորագրություն)</div></div>
</body></html>`;
}

export function exportPdf(ctx: Ctx) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(reportHtml(ctx));
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 500);
  return true;
}
