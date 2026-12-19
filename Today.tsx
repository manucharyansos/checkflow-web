import {
  ArrowRight,
  CheckCheck,
  Clock3,
  ClipboardList,
  Download,
  Search,
  Sunrise,
  Sunset,
  CalendarDays,
  Table2,
  CheckCircle2,
  Sun,
  ChevronRight,
  ChevronLeft,
  TriangleAlert,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { exportExcel, exportPdf } from "./report";
import { useState, Fragment } from "react";
import "./today.css";

export function ViewSwitch({ month, change, busy }) {
  return (
    <div className="viewSwitch">
      {[<CalendarDays />, <Table2 />].map((icon, i) => (
        <button
          key={i}
          disabled={busy}
          aria-pressed={month === !!i}
          onClick={() => change(i ? 7 : 0)}
        >
          {icon}
          {i ? "Ամսական աղյուսակ" : "Օրվա ստուգումներ"}
        </button>
      ))}
    </div>
  );
}
const sent = (r) => ["approved", "submitted"].includes(r.status);
const late = (r) => r.late && !sent(r);
const filters = [() => true, sent, (r) => r.status === "approved", late];
const icons = [ClipboardList, CheckCheck, CheckCircle2, Clock3];
const captions = ["Ընդամենը", "Հանձնված", "Հաստատված", "Ժամկետանց"];
const months =
  "հունվարի փետրվարի մարտի ապրիլի մայիսի հունիսի հուլիսի օգոստոսի սեպտեմբերի հոկտեմբերի նոյեմբերի դեկտեմբերի".split(
    " ",
  );
const days =
  "Կիրակի Երկուշաբթի Երեքշաբթի Չորեքշաբթի Հինգշաբթի Ուրբաթ Շաբաթ".split(" ");

// ---- Area overview (admin redesign 2026-12) ----
// Groups the day's personal checklists by area and phase. Read-only: it uses
// the same runs and opens the same inspection as the table below.
const isClosing = (phase) => phase.toLowerCase().includes("փակ");
function phaseState(rows) {
  const answers = rows.flatMap((r) => r.answers || []);
  const total = rows.reduce((n, r) => n + r.items.length, 0);
  const filled = answers.filter((a) => a?.value).length;
  const no = answers.filter((a) => a?.value === "no").length;
  let tone = "gray",
    text = "Չի սկսվել";
  if (rows.every((r) => r.status === "approved")) {
    tone = "ok";
    text = "Հաստատված";
  } else if (no) {
    tone = "bad";
    text = no + " «Ոչ» պատասխան";
  } else if (rows.some(late)) {
    tone = "warn";
    text = "Ժամկետանց";
  } else if (rows.some((r) => r.status === "returned")) {
    tone = "warn";
    text = "Վերադարձված";
  } else if (rows.every(sent)) {
    tone = "blue";
    text = "Սպասում է հաստատման";
  } else if (filled) {
    tone = "blue";
    text = "Ընթացքում";
  }
  return { total, filled, tone, text };
}
const testPhase = (p) => /\(թեստ\)/.test(p || "");
function AreaBoard({ s, runs, person, pickSite, current }) {
  const sites = Array.from(new Set<string>(runs.map((r) => r.site)));
  if (!sites.length) return null;
  const leadOf = (site) => {
    const id = (s.leads || []).find((l) => l.site === site)?.user_id || (s.lead && s.me.site === site ? s.me.id : null);
    return id ? person(id) : "";
  };
  return (
    <div className="areaRows">
      {sites.map((site) => {
        const rows = runs.filter((r) => r.site === site);
        const phases = Array.from(new Set<string>(rows.map((r) => r.phase))).sort(
          (a, b) => Number(isClosing(a)) - Number(isClosing(b)) || a.localeCompare(b),
        );
        const lead = leadOf(site);
        const people = new Set(rows.map((r) => r.assignee).filter(Boolean)).size;
        return (
          <div key={site} className={"areaRow" + (current === site ? " on" : "")}>
            <button className="arName" onClick={() => pickSite(current === site ? "" : site)} title="Ցույց տալ միայն այս տարածքը">
              <strong>{site}</strong>
              <small>
                {lead ? lead : <em>ղեկավար չկա</em>} · {people} աշխ.
              </small>
            </button>
            {phases.map((phase) => {
              const list = rows.filter((r) => r.phase === phase);
              const st = phaseState(list);
              const Icon = isClosing(phase) ? Sunset : Sunrise;
              const pct = st.total ? Math.round((st.filled * 100) / st.total) : 0;
              return (
                <button key={phase} className={"arPhase t-" + st.tone} onClick={() => pickSite(site, phase)}>
                  <span className="arTop">
                    <Icon />
                    <strong>{phase}</strong>
                    <small>{list[0].due.slice(11, 16)}</small>
                  </span>
                  <span className="arBar">
                    <i style={{ width: pct + "%" }} />
                  </span>
                  <span className="arMeta">
                    <span className={"pill t-" + st.tone}>{st.text}</span>
                    <small>
                      {st.filled}/{st.total}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function Attention({ runs, person, inspect, manager }) {
  // One line per area + phase + reason, with everyone involved.
  const reasons = [
    { tone: "bad", test: (r) => r.status !== "approved" && (r.answers || []).some((a, i) => a?.value === "no" && (r.critical || []).includes(r.items[i])),
      text: (rs) => "Կրիտիկական «Ոչ» · աշխատանքը չսկսել" },
    { tone: "bad", test: (r) => r.status !== "approved" && (r.answers || []).some((a, i) => a?.value === "no" && !(r.critical || []).includes(r.items[i])),
      text: (rs) => rs.reduce((n, r) => n + (r.answers || []).filter((a) => a?.value === "no").length, 0) + " «Ոչ» պատասխան" },
    { tone: "warn", test: late, text: () => "Ժամկետանց է" },
    ...(manager ? [{ tone: "blue", test: (r) => r.status === "submitted", text: (rs) => "Սպասում է հաստատման · " + rs.length + " ստուգաթերթ" }] : []),
  ];
  const attention = reasons.flatMap(({ tone, test, text }) => {
    const groups = new Map<string, any[]>();
    runs.filter(test).forEach((r) => {
      const k = r.site + "\u0000" + r.phase;
      groups.set(k, [...(groups.get(k) || []), r]);
    });
    return [...groups.values()].map((rs) => ({
      r: rs[0],
      tone,
      text: text(rs),
      who: [...new Set(rs.map((r) => (r.assignee || r.author ? person(r.assignee || r.author) : "Չկցված")))].join(", "),
    }));
  });
  return (
    <article className="attention">
      <h3>
        <TriangleAlert /> Ուշադրության կարիք ունի
      </h3>
      {!attention.length && <p className="allGood">✓ Ամեն ինչ կարգին է</p>}
      {attention.slice(0, 8).map(({ r, tone, text, who }, i) => (
        <button key={r.id + "-" + i} onClick={() => inspect(r)}>
          <span className={"dot t-" + tone} />
          <span>
            <strong>
              {r.site} · {r.phase}
            </strong>
            <small>
              {text} · {who}
            </small>
          </span>
          <ArrowRight />
        </button>
      ))}
      {attention.length > 8 && <small className="more">և ևս {attention.length - 8}</small>}
    </article>
  );
}

// ---- Day calendar (2026-12): month grid coloured by that day's checklists ----
const monthNames = "Հունվար Փետրվար Մարտ Ապրիլ Մայիս Հունիս Հուլիս Օգոստոս Սեպտեմբեր Հոկտեմբեր Նոյեմբեր Դեկտեմբեր".split(" ");
function dayTone(rows, today, day) {
  if (!rows.length) return "";
  if (rows.some((r) => (r.answers || []).some((a) => a?.value === "no") && r.status !== "approved")) return "bad";
  if (rows.every((r) => r.status === "approved")) return "ok";
  if (rows.every((r) => ["submitted", "approved"].includes(r.status))) return "blue";
  if (day < today) return "warn";
  if (day > today) return "plan";
  // Today: orange once a deadline has passed without submission, otherwise still open.
  const now = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Yerevan",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
  return rows.some((r) => !["submitted", "approved"].includes(r.status) && String(r.due).slice(0, 16) < now) ? "warn" : "plan";
}
function DayCalendar({ s, load, busy, today, close }) {
  const [y, m] = s.day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const grid = s.grid || [];
  const iso = (d) => y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  const go = (day) => {
    close();
    load("", null, day);
  };
  const shiftMonth = (n) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    load("", null, d.toISOString().slice(0, 10));
  };
  return (
    <div className="dayCal" onClick={(e) => e.stopPropagation()}>
      <div className="dayCalHead">
        <button disabled={busy} onClick={() => shiftMonth(-1)} title="Նախորդ ամիս">
          <ChevronLeft />
        </button>
        <strong>
          {monthNames[m - 1]} {y}
        </strong>
        <button disabled={busy} onClick={() => shiftMonth(1)} title="Հաջորդ ամիս">
          <ChevronRight />
        </button>
      </div>
      <div className="dayCalGrid">
        {["Երկ", "Երք", "Չրք", "Հնգ", "Ուրբ", "Շբթ", "Կիր"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={"e" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = iso(i + 1);
          const tone = dayTone(grid.filter((r) => r.day === day), today, day);
          return (
            <button
              key={day}
              disabled={busy}
              className={"dc " + (tone ? "d-" + tone : "") + (day === s.day ? " sel" : "") + (day === today ? " now" : "")}
              onClick={() => go(day)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="dayCalLegend">
        <span className="d-ok">Հաստատված</span>
        <span className="d-blue">Հանձնված</span>
        <span className="d-warn">Թերի</span>
        <span className="d-bad">«Ոչ»</span>
      </div>
      <button className="ghost dayCalToday" disabled={busy} onClick={() => go(today)}>
        Այսօր
      </button>
    </div>
  );
}

// ---- The paper form as an app table (2026-12) ----
// Rows = days of the month, columns = checklist items (as in the Excel file),
// then responsible person, completeness, security status and notes.
// Several people may share one day's form: their answers are merged by item.
const reviewWord = (rs) =>
  !rs.length
    ? ""
    : rs.every((r) => r.status === "approved")
      ? rs.some((r) => r.feedback)
        ? "Դիտողություն կա"
        : "Հաստատված է"
      : rs.some((r) => r.status === "returned")
        ? "Վերադարձված"
        : rs.every((r) => ["submitted", "approved"].includes(r.status))
          ? "Ստուգման ենթակա"
          : "Լրացվում է";
const reviewTone = { "Հաստատված է": "ok", "Դիտողություն կա": "warn", Վերադարձված: "bad", "Ստուգման ենթակա": "blue", "Լրացվում է": "gray" };
function SheetView({ s, site, today, load, busy, inspect, person }) {
  const all = (s.grid || []).filter((r) => !site || r.site === site);
  const sites = Array.from(new Set<string>(all.map((r) => r.site)));
  const [areaPick, setArea] = useState("");
  const area = sites.includes(areaPick) ? areaPick : sites[0] || "";
  const phases = Array.from(new Set<string>(all.filter((r) => r.site === area).map((r) => r.phase))).sort(
    (a, b) => Number(isClosing(a)) - Number(isClosing(b)) || a.localeCompare(b),
  );
  const [phasePick, setPhase] = useState("");
  const phase = phases.includes(phasePick) ? phasePick : phases[0] || "";
  const phaseRows = all.filter((r) => r.site === area && r.phase === phase);
  const who = (r) => r.assignee || r.author;
  const staff = Array.from(new Set<number>(phaseRows.map(who).filter(Boolean)));
  const [personPick, setPerson] = useState(0);
  const pickedPerson = staff.includes(personPick) ? personPick : 0;
  const rows = pickedPerson ? phaseRows.filter((r) => who(r) === pickedPerson) : phaseRows;
  const [allDays, setAllDays] = useState(false);
  // columns from item keys, in first-seen order
  const cols = new Map<string, string>();
  rows.forEach((r) => r.items.forEach((q, i) => cols.has(r.keys?.[i] || q) || cols.set(r.keys?.[i] || q, q)));
  const columns = [...cols.entries()];
  const ownerOf = (k) => {
    const r = [...rows].reverse().find((x) => x.items.some((q, j) => (x.keys?.[j] || q) === k));
    return r ? who(r) : null;
  };
  const [y, m] = s.day.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthDays = Array.from({ length: count }, (_, i) => y + "-" + String(m).padStart(2, "0") + "-" + String(i + 1).padStart(2, "0"));
  // By default only days that have checklists (plus today); all days on request.
  const days = allDays ? monthDays : monthDays.filter((d) => d === today || phaseRows.some((r) => r.day === d));
  const wd = ["Կիր", "Երկ", "Երք", "Չրք", "Հնգ", "Ուրբ", "Շբթ"];
  const shift = (n) => load("", null, new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10));
  const name = (id) => (id === s.me.id ? s.me.name : person(id));
  const layoutText = (s.layouts || []).find((l) => l.site === area)?.settings?.text || {};
  const leadId = (s.leads || []).find((l) => l.site === area)?.user_id || (s.lead && s.me.site === area ? s.me.id : null);
  const leadName = leadId ? name(leadId) : "";
  if (!all.length) return <article className="sheetView empty">Այս ամսում ստուգումներ չկան։</article>;
  return (
    <article className="sheetView">
      <div className="svHead">
        <div className="svTabs">
          {sites.length > 1 &&
            sites.map((v) => (
              <button key={v} aria-pressed={v === area} onClick={() => setArea(v)}>
                {v}
              </button>
            ))}
          {phases.map((v) => (
            <button key={v} aria-pressed={v === phase} className="ph" onClick={() => setPhase(v)}>
              {isClosing(v) ? <Sunset /> : <Sunrise />} {v}
            </button>
          ))}
        </div>
        <div className="mbHead" style={{ margin: 0 }}>
          <button disabled={busy} onClick={() => shift(-1)} title="Նախորդ ամիս">
            <ChevronLeft />
          </button>
          <h3>
            {monthNames[m - 1]} {y}
          </h3>
          <button disabled={busy} onClick={() => shift(1)} title="Հաջորդ ամիս">
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="svTitle">
        <strong>
          {layoutText.org || "Metal Works ՍՊԸ"} — {area} · {isClosing(phase) ? "ամենօրյա փակման ստուգաթերթ" : "ամենօրյա բացման ստուգաթերթ"} ({monthNames[m - 1]} {y})
        </strong>
        <small>
          {isClosing(phase)
            ? layoutText.introB || "Լրացվում է աշխատանքային օրվա վերջում՝ վերջինը հեռացող պատասխանատուի կողմից և ստուգվում Անվտանգության ղեկավարի կողմից։"
            : layoutText.introA || "Լրացվում է ամեն առավոտ՝ առաջինը ժամանող պատասխանատուի կողմից և ստուգվում Անվտանգության ղեկավարի կողմից։"}
        </small>
      </div>
      <div className="svTools">
        <div className="svPeople">
          <button aria-pressed={!pickedPerson} onClick={() => setPerson(0)}>
            Բոլոր աշխատակիցները
          </button>
          {staff.map((id) => (
            <button key={id} aria-pressed={pickedPerson === id} onClick={() => setPerson(id)}>
              <span className={"avatar av" + (id % 4)}>{name(id)[0]}</span>
              {name(id)}
            </button>
          ))}
        </div>
        <label className="testSwitch">
          <input type="checkbox" checked={allDays} onChange={(e) => setAllDays(e.target.checked)} /> Բոլոր օրերը
        </label>
      </div>
      <div className="svScroll">
        <table>
          <thead>
            <tr>
              <th className="svSticky">Ամսաթիվ</th>
              <th>Օր</th>
              <th>{isClosing(phase) ? "Փակման ժամ" : "Բացման ժամ"}</th>
              {columns.map(([k, q], i) => (
                <th key={k} title={q} className="svQ">
                  <span>
                    {i + 1}. {q}
                  </span>
                  {ownerOf(k) && <em className="svOwner">{name(ownerOf(k))}</em>}
                </th>
              ))}
              <th>Պատասխանատու (Ա.Ա.)</th>
              <th>Ամբողջական կատարում</th>
              <th>Անվտանգության ղեկավարի կարգավիճակ</th>
              <th className="svNotesH">Նշումներ / Հայտնաբերված խնդիրներ</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => {
              const rs = rows.filter((r) => r.day === d);
              const dow = new Date(d + "T00:00:00Z").getUTCDay();
              const cell = (k) => {
                for (const r of rs) {
                  const i = r.items.findIndex((q, j) => (r.keys?.[j] || q) === k);
                  if (i >= 0) return { r, a: r.answers?.[i] || {} };
                }
                return null;
              };
              const answers = rs.flatMap((r) => r.answers || []);
              const sent = rs.length && rs.every((r) => ["submitted", "approved"].includes(r.status));
              const complete = sent && rs.every((r) => r.items.every((_, i) => ["yes", "na"].includes(r.answers?.[i]?.value)));
              const times = rs.map((r) => r.submitted).filter(Boolean).sort();
              const notes = [
                ...rs.flatMap((r) => r.items.map((q, i) => ({ q, a: r.answers?.[i] })).filter((x) => x.a?.value && x.a.value !== "yes" && x.a.note).map((x) => x.q + ": " + x.a.note)),
                ...rs.filter((r) => r.feedback).map((r) => "Անվտ. ղեկ.՝ " + r.feedback),
              ];
              const review = reviewWord(rs);
              return (
                <tr key={d} className={(d === today ? "now " : "") + (d === s.day ? "sel " : "") + (dow === 0 || dow === 6 ? "wk " : "") + (rs.length ? "" : "off")}>
                  <td className="svSticky">
                    <button className="svDate" disabled={busy} onClick={() => load("", null, d)}>
                      <b>{d.split("-").reverse().join(".")}</b>
                    </button>
                  </td>
                  <td className={"svDay" + (dow === 0 || dow === 6 ? " red" : "")}>{wd[dow]}</td>
                  <td className="svTime">{times.length ? String(times[times.length - 1]).slice(11, 16) : ""}</td>
                  {columns.map(([k]) => {
                    const c = cell(k);
                    if (!c) return <td key={k} />;
                    const v = c.a.value;
                    return (
                      <td key={k}>
                        <button
                          className={"svA a-" + (v || "none")}
                          title={(v === "yes" ? "Այո" : v === "no" ? "Ոչ" : v === "na" ? "Չի կիրառվում" : "Չլրացված") + (c.a.note ? " · " + c.a.note : "")}
                          onClick={() => inspect(c.r)}
                        >
                          {v === "yes" ? "✓" : v === "no" ? "✗" : v === "na" ? "—" : ""}
                        </button>
                      </td>
                    );
                  })}
                  <td className="svPerson">
                    {Array.from(new Set(rs.map((r) => r.author || r.assignee).filter(Boolean)))
                      .map((id: any) => name(id))
                      .join(", ")}
                  </td>
                  <td>
                    {rs.length > 0 && sent && <span className={"pill " + (complete ? "t-ok" : "t-bad")}>{complete ? "Այո" : "Ոչ"}</span>}
                    {rs.length > 0 && !sent && answers.some((a) => a?.value) && <span className="pill t-gray">Լրացվում է</span>}
                  </td>
                  <td>{review && <span className={"pill t-" + reviewTone[review]}>{review}</span>}</td>
                  <td className="svNotes" title={notes.join("\n")}>
                    {notes.join(" · ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="svSticky" colSpan={1}>
                Ընդհանուր «Այո»
              </td>
              <td colSpan={2} />
              {columns.map(([k]) => (
                <td key={k}>
                  {rows.filter((r) => r.items.some((q, j) => (r.keys?.[j] || q) === k && r.answers?.[j]?.value === "yes")).length}
                </td>
              ))}
              <td />
              <td>
                {days.filter((d) => {
                  const rs = rows.filter((r) => r.day === d);
                  return rs.length && rs.every((r) => ["submitted", "approved"].includes(r.status) && r.items.every((_, i) => ["yes", "na"].includes(r.answers?.[i]?.value)));
                }).length}
              </td>
              <td>{days.filter((d) => reviewWord(rows.filter((r) => r.day === d)) === "Հաստատված է").length}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="tmLegend">
        <span>
          <b className="svA a-yes">✓</b> Այո
        </span>
        <span>
          <b className="svA a-no">✗</b> Ոչ
        </span>
        <span>
          <b className="svA a-na">—</b> Չի կիրառվում
        </span>
        <span>
          <b className="svA a-none" /> Չլրացված
        </span>
        <span className="muted">Վանդակին սեղմելիս բացվում է ստուգաթերթը</span>
      </div>
    </article>
  );
}

// ---- Big month calendar + the chosen day's checklists (2026-12) ----
function MonthBoard({ s, site, today, load, busy }) {
  const [y, m] = s.day.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const iso = (d) => y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  const rows = (s.grid || []).filter((r) => !site || r.site === site);
  const shift = (n) => load("", null, new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10));
  const bar = (list, day, close) => {
    const mine = list.filter((r) => isClosing(r.phase) === close);
    if (!mine.length) return <span className="mbBar d-none" />;
    const tone = dayTone(mine, today, day) || "none";
    const done = mine.filter((r) => ["submitted", "approved"].includes(r.status)).length;
    return (
      <span className={"mbBar d-" + tone}>
        {close ? <Sunset /> : <Sunrise />}
        {done}/{mine.length}
      </span>
    );
  };
  return (
    <article className="monthBoard">
      <div className="mbHead">
        <button disabled={busy} onClick={() => shift(-1)} title="Նախորդ ամիս">
          <ChevronLeft />
        </button>
        <h3>
          {monthNames[m - 1]} {y}
        </h3>
        <button disabled={busy} onClick={() => shift(1)} title="Հաջորդ ամիս">
          <ChevronRight />
        </button>
        {s.day !== today && (
          <button className="ghost mbToday" disabled={busy} onClick={() => load("", null, null)}>
            Այսօր
          </button>
        )}
      </div>
      <div className="mbGrid">
        {["Երկ", "Երք", "Չրք", "Հնգ", "Ուրբ", "Շբթ", "Կիր"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={"e" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = iso(i + 1);
          const list = rows.filter((r) => r.day === day);
          const no = list.some((r) => r.status !== "approved" && (r.answers || []).some((a) => a?.value === "no"));
          return (
            <button
              key={day}
              disabled={busy}
              className={"mbDay" + (day === s.day ? " sel" : "") + (day === today ? " now" : "") + (list.length ? "" : " empty")}
              onClick={() => load("", null, day)}
            >
              <span className="mbNum">
                {i + 1}
                {no && <i className="mbNo" title="Կա «Ոչ» պատասխան" />}
              </span>
              {list.length > 0 && (
                <>
                  {bar(list, day, false)}
                  {bar(list, day, true)}
                </>
              )}
            </button>
          );
        })}
      </div>
      <div className="tmLegend">
        <span>
          <i className="d-ok" /> Հաստատված
        </span>
        <span>
          <i className="d-blue" /> Հանձնված
        </span>
        <span>
          <i className="d-warn" /> Թերի / ուշացած
        </span>
        <span>
          <i className="d-bad" /> «Ոչ» պատասխան
        </span>
        <span>
          <i className="d-plan" /> Առջևում
        </span>
      </div>
    </article>
  );
}
function DayList({ s, list, me, labels, person, inspect, busy, title }) {
  const sites = Array.from(new Set<string>(list.map((r) => r.site)));
  const name = (r) => {
    const id = r.assignee || r.author;
    return id ? (id === me.id ? me.name : person(id)) : "Չկցված";
  };
  return (
    <article className="dayList">
      <h3>{title}</h3>
      {!list.length && (
        <p className="apNote">
          {me.role === "worker" && !s.lead ? "Ընտրված օրվա համար քեզ ստուգումներ կցված չեն։" : "Այս օրվա համար ստուգումներ չկան։"}
        </p>
      )}
      {sites.map((area) => {
        const inArea = list.filter((r) => r.site === area);
        const phases = Array.from(new Set<string>(inArea.map((r) => r.phase))).sort(
          (a, b) => Number(isClosing(a)) - Number(isClosing(b)) || a.localeCompare(b),
        );
        return (
          <div key={area} className="dlArea">
            {sites.length > 1 && <h4>{area}</h4>}
            {phases.map((phase) => (
              <div key={phase} className="dlPhase">
                <div className="dlPhaseHead">
                  <span className={"apIcon " + (isClosing(phase) ? "dusk" : "dawn")}>{isClosing(phase) ? <Sunset /> : <Sunrise />}</span>
                  <strong>{phase}</strong>
                  <small>{inArea.find((r) => r.phase === phase)?.due.slice(11, 16)}</small>
                </div>
                {inArea
                  .filter((r) => r.phase === phase)
                  .map((r) => {
                    const filled = r.answers?.filter((a) => a?.value).length || 0;
                    const no = (r.answers || []).filter((a) => a?.value === "no").length;
                    const canEdit =
                      ["pending", "draft", "returned"].includes(r.status) &&
                      me.role === "worker" &&
                      r.assignee === me.id &&
                      (!r.author || r.author === me.id);
                    const remark = r.status === "approved" && r.feedback;
                    return (
                      <button key={r.id} className="dlRow" onClick={() => inspect(r)} disabled={busy}>
                        <span className={"avatar av" + ((r.assignee || 0) % 4)}>{name(r)[0]}</span>
                        <span className="dlName">{name(r)}</span>
                        <span className="dlProg">
                          <progress max={r.items.length} value={filled} />
                          <small>
                            {filled}/{r.items.length}
                          </small>
                        </span>
                        {no > 0 && <span className="pill t-bad">{no} «Ոչ»</span>}
                        {r.late && !["submitted", "approved"].includes(r.status) && <span className="pill t-warn">Ժամկետանց</span>}
                        <span className={"chip c-" + r.status + (remark ? " c-remark" : "")}>{remark ? "Դիտողություն կա" : labels[r.status]}</span>
                        <span className="dlAct">
                          {canEdit ? (filled ? "Շարունակել" : "Լրացնել") : r.status === "submitted" && me.role !== "worker" ? "Ստուգել" : "Դիտել"}
                          <ArrowRight />
                        </span>
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>
        );
      })}
    </article>
  );
}

export function Today({
  s,
  person,
  load,
  busy,
  report,
  inspect,
  labels,
  query,
  setQuery,
}) {
  const { me } = s;
  // Test ("(թեստ)") forms are hidden unless switched on, or unless they are all there is.
  const [tests, setTests] = useState(false);
  const hasTests = s.runs.some((r) => testPhase(r.phase));
  const hasReal = s.runs.some((r) => !testPhase(r.phase));
  const keep = (r) => tests || !hasReal || !testPhase(r.phase);
  const runs = s.runs.filter(keep);
  const sv = { ...s, runs, grid: (s.grid || []).filter(keep) };
  // Area leads open on the paper-form table; others on the calendar. The choice is remembered.
  const [view, setViewState] = useState(() => sessionStorage.getItem("todayView" + me.id) || (s.lead && me.role === "worker" ? "sheet" : "cal"));
  const setView = (v) => {
    sessionStorage.setItem("todayView" + me.id, v);
    setViewState(v);
  };
  const { site, phase, search, metric } = query;
  const patch = (data) => setQuery({ ...query, ...data });
  const [menu, showMenu] = useState(false);
  const [cal, showCal] = useState(false);
  const ctx = {
    day: s.day,
    runs,
    labels,
    person: (id) => (id === me.id ? me.name : person(id)),
  };
  const name = (r) =>
    (r.assignee || r.author) === me.id
      ? me.name
      : r.assignee || r.author
        ? person(r.assignee || r.author)
        : "Չկցված";
  const sites = Array.from(new Set<string>(runs.map((r) => r.site)));
  const current = sites.includes(site) ? site : "";
  const pool = runs.filter((r) => !current || r.site === current);
  const phases = Array.from(new Set<string>(pool.map((r) => r.phase)));
  const mode = phases.includes(phase) ? phase : "";
  const base = pool.filter((r) => !mode || r.phase === mode);
  const list = base
    .filter(filters[metric])
    .filter((r) =>
      [r.site, name(r), r.phase, ...r.items]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
    );
  const today =
    s.today ||
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Yerevan",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  const date = new Date(s.day + "T00:00:00Z");
  const shift = (n) =>
    load(
      "",
      null,
      new Date(date.getTime() + 86400000 * n).toISOString().slice(0, 10),
    );
  const ratio = base.length
    ? Math.round((base.filter(sent).length * 100) / base.length)
    : 0;
  return (
    <div className="daily">
      <div className="dayIntro">
        <div>
          <h1>{s.day === today ? "Այսօր" : "Օրվա ստուգումներ"}</h1>
          <div className="sub">
            {days[date.getUTCDay()]} · {date.getUTCDate()}{" "}
            {months[date.getUTCMonth()]} {date.getUTCFullYear()}
          </div>
        </div>
        <div className="dayControls">
          {s.day !== today && (
            <button disabled={busy} onClick={() => load("", null, null)}>
              Այսօր
            </button>
          )}
          <div className="dateStepper">
            <button title="Նախորդ օր" disabled={busy} onClick={() => shift(-1)}>
              <ChevronLeft />
            </button>
            <div className="calWrap">
              <button className="dateField" aria-expanded={cal} onClick={() => showCal(!cal)} title="Ընտրել օրը օրացույցից">
                <CalendarDays /> {s.day.split("-").reverse().join(".")}
              </button>
              {cal && (
                <>
                  <div className="calShade" onClick={() => showCal(false)} />
                  <DayCalendar s={s} load={load} busy={busy} today={today} close={() => showCal(false)} />
                </>
              )}
            </div>
            <button title="Հաջորդ օր" disabled={busy} onClick={() => shift(1)}>
              <ChevronRight />
            </button>
          </div>
          <div className="exportMenu">
            <button
              className="export"
              title="Ներբեռնել օրվա բոլոր գրառումները"
              aria-expanded={menu}
              onClick={() => showMenu(!menu)}
            >
              <Download /> Արտահանել
            </button>
            {menu && (
              <div className="exportList" onMouseLeave={() => showMenu(false)}>
                <button
                  onClick={() => {
                    showMenu(false);
                    exportExcel(ctx).catch(() => alert("Excel-ը չստեղծվեց։ Կրկին փորձիր։"));
                  }}
                >
                  <FileSpreadsheet /> Excel (.xlsx)
                </button>
                <button
                  onClick={() => {
                    showMenu(false);
                    if (!exportPdf(ctx)) alert("Թույլատրիր նոր պատուհանը (pop-up) այս կայքի համար։");
                  }}
                >
                  <FileText /> PDF
                </button>
                <button
                  onClick={() => {
                    showMenu(false);
                    report();
                  }}
                >
                  <Download /> CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <AreaBoard
        s={sv}
        runs={runs}
        current={current}
        person={(id) => (id === me.id ? me.name : person(id))}
        pickSite={(site, phase = "") => setQuery({ ...query, site, phase, metric: 0 })}
      />
      <div className="dayLayout">
        <div className="dayMain">
          <div className="viewTabs">
            <button aria-pressed={view === "sheet"} onClick={() => setView("sheet")}>
              Աղյուսակ
            </button>
            <button aria-pressed={view === "cal"} onClick={() => setView("cal")}>
              Օրացույց
            </button>
            {current && (
              <button className="clearSite" onClick={() => setQuery({ ...query, site: "", phase: "" })}>
                {current}
                {mode ? " · " + mode : ""} ✕
              </button>
            )}
            {hasTests && hasReal && (
              <label className="testSwitch">
                <input type="checkbox" checked={tests} onChange={(e) => setTests(e.target.checked)} /> Թեստային ձևեր
              </label>
            )}
          </div>
          {view === "sheet" && (
            <SheetView s={sv} site={current} today={today} load={load} busy={busy} inspect={inspect} person={person} />
          )}
          {view === "cal" && <MonthBoard s={sv} site={current} today={today} load={load} busy={busy} />}
          {view === "cal" && <DayList
            s={s}
            list={base}
            me={me}
            labels={labels}
            busy={busy}
            inspect={inspect}
            person={person}
            title={date.getUTCDate() + " " + months[date.getUTCMonth()] + " · ստուգումներ"}
          />}
        </div>
        <div className="daySide">
          <article className="dayNumbers">
            <div>
              <strong>{base.length}</strong>
              <small>ստուգաթերթ</small>
            </div>
            <div>
              <strong>{ratio}%</strong>
              <small>հանձնված</small>
            </div>
            <div className="ok">
              <strong>{base.filter((r) => r.status === "approved").length}</strong>
              <small>հաստատված</small>
            </div>
            <div className={base.filter(late).length ? "warn" : ""}>
              <strong>{base.filter(late).length}</strong>
              <small>ժամկետանց</small>
            </div>
          </article>
          <Attention
            runs={pool}
            person={(id) => (id === me.id ? me.name : person(id))}
            manager={me.role !== "worker"}
            inspect={inspect}
          />
        </div>
      </div>
    </div>
  );
}

// ---- Issues page (admin redesign 2026-12) ----
// Same save action and fields as before (owner, status, resolution);
// adds filters and the area / phase / day / reporter of each issue.
const issueTone = { open: "bad", working: "warn", closed: "ok" };
const positions = ["Անվտանգության պետ", "Գլխավոր ինժեներ", "Էլեկտրիկ", "Արտադրամասի պետ", "Գրասենյակի մենեջեր", "Արտաքին կապալառու"];
export function Issues({ issues, mgr, busy, labels, person, save, users = [] }) {
  // Start on "Open"; if nothing is open, show everything instead of an empty page.
  const [status, setStatus] = useState(() => (issues.some((i) => i.status === "open") ? "open" : ""));
  const [site, setSite] = useState("");
  const sites = Array.from(new Set<string>(issues.map((i) => i.site).filter(Boolean)));
  const count = (k) => issues.filter((i) => (!site || i.site === site) && i.status === k).length;
  const list = issues
    .filter((i) => (!status || i.status === status) && (!site || i.site === site))
    .sort((a, b) => Number(!!b.critical && b.status !== "closed") - Number(!!a.critical && a.status !== "closed"));
  const names = Array.from(new Set<string>([...users.map((u) => u.name), ...positions]));
  return (
    <div className="issuesPage">
      <p className="sub">«Ոչ» պատասխաններն ու նշումները այստեղ են գալիս՝ լուծման համար։</p>
      <div className="issueFilters">
        {["open", "working", "closed", ""].map((k) => (
          <button key={k} aria-pressed={status === k} onClick={() => setStatus(k)}>
            {k ? labels[k] : "Բոլորը"}
            <small>{k ? count(k) : issues.filter((i) => !site || i.site === site).length}</small>
          </button>
        ))}
        {sites.length > 1 && (
          <select aria-label="Տարածք" value={site} onChange={(e) => setSite(e.target.value)}>
            <option value="">Բոլոր տարածքները</option>
            {sites.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
      </div>
      <datalist id="issueOwners">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {!list.length && (
        <article className="empty">
          {issues.length ? "Այս ֆիլտրով խնդիր չկա։" : "Գրանցված խնդիր չկա։"}
        </article>
      )}
      {list.map((i) => (
        <article
          className={"issueCard t-" + issueTone[i.status] + (i.critical && i.status !== "closed" ? " critical" : "")}
          key={i.id + "-" + i.updated_at}
        >
          <div className="issueBody">
            <h3>
              {i.question}
              <span className={"pill t-" + issueTone[i.status]}>{labels[i.status]}</span>
              {i.critical && <span className="pill t-bad crit">Կրիտիկական · աշխատանքը չսկսել</span>}
            </h3>
            <small className="issueMeta">
              #{i.id}
              {i.site && " · " + i.site}
              {i.phase && " · " + i.phase}
              {i.day && " · " + i.day.split("-").reverse().join(".")}
              {i.reporter && " · Հայտնեց՝ " + person(i.reporter)}
            </small>
            {i.note && <blockquote>{i.note}</blockquote>}
            {!mgr && i.resolution && <p className="resolution">Լուծում՝ {i.resolution}</p>}
          </div>
          {mgr && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save(i.id, Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <input
                name="owner"
                required
                list="issueOwners"
                defaultValue={i.owner}
                placeholder="Ով է լուծում (անուն, ազգանուն)"
                maxLength={100}
              />
              <select name="status" defaultValue={i.status}>
                {["open", "working", "closed"].map((k) => (
                  <option value={k} key={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
              <input name="resolution" placeholder="Լուծում / մեկնաբանություն" defaultValue={i.resolution} />
              <button disabled={busy}>Պահել</button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}
