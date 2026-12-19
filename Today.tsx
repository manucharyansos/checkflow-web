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
import { useState } from "react";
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
function AreaBoard({ s, runs, person, pickSite, inspect, manager, load, busy, today }) {
  const [tests, showTests] = useState(false);
  const sites = Array.from(new Set<string>(runs.map((r) => r.site)));
  if (!sites.length) return null;
  const leadOf = (site) => {
    const id = (s.leads || []).find((l) => l.site === site)?.user_id || (s.lead && s.me.site === site ? s.me.id : null);
    return id ? person(id) : "";
  };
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
    <>
      <div className="areaBoard">
        {sites.map((site) => {
          const rows = runs.filter((r) => r.site === site);
          const phases = Array.from(new Set<string>(rows.map((r) => r.phase))).sort(
            (a, b) => Number(isClosing(a)) - Number(isClosing(b)) || a.localeCompare(b),
          );
          const testCount = phases.filter(testPhase).length;
          const visiblePhases = phases.filter((p) => tests || !testPhase(p));
          const lead = leadOf(site);
          const people = new Set(rows.map((r) => r.assignee).filter(Boolean)).size;
          return (
            <article key={site} className="areaCard">
              <button className="areaHead" onClick={() => pickSite(site)} title="Ցույց տալ միայն այս տարածքը">
                <strong>{site}</strong>
                <small>
                  Ղեկավար՝ {lead ? <span className="leadName">{lead}</span> : <em>նշանակված չէ</em>} · {people} աշխատակից
                </small>
              </button>
              {visiblePhases.map((phase) => {
                const list = rows.filter((r) => r.phase === phase);
                const st = phaseState(list);
                const Icon = isClosing(phase) ? Sunset : Sunrise;
                const pct = st.total ? Math.round((st.filled * 100) / st.total) : 0;
                return (
                  <button key={phase} className={"phaseBox t-" + st.tone} onClick={() => pickSite(site, phase)}>
                    <span className="phaseTop">
                      <Icon />
                      <strong>{phase}</strong>
                      <small>{list[0].due.slice(11, 16)}</small>
                      <span className={"pill t-" + st.tone}>{st.text}</span>
                    </span>
                    <span className="phaseBar">
                      <i style={{ width: pct + "%" }} />
                    </span>
                    <span className="phaseMeta">
                      <span>
                        {st.filled} / {st.total} կետ
                      </span>
                      <span>{list.length} ստուգաթերթ</span>
                    </span>
                  </button>
                );
              })}
              <AreaMonth s={s} site={site} today={today} load={load} busy={busy} />
              {testCount > 0 && (
                <button className="testToggle" onClick={() => showTests(!tests)}>
                  {tests ? "Թաքցնել թեստային ձևերը" : "+ " + testCount + " թեստային ձև"}
                </button>
              )}
            </article>
          );
        })}
      </div>
      {attention.length > 0 && (
        <article className="attention">
          <h3>
            <TriangleAlert /> Ուշադրության կարիք ունի
          </h3>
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
      )}
    </>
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

// Month calendar inside each area card: top half = opening, bottom half = closing.
function AreaMonth({ s, site, today, load, busy }) {
  const [y, m] = s.day.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const rows = (s.grid || []).filter((r) => r.site === site && !testPhase(r.phase));
  const iso = (d) => y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  const tone = (day, close) => dayTone(rows.filter((r) => r.day === day && isClosing(r.phase) === close), today, day) || "none";
  return (
    <div className="areaMonth">
      <div className="amHead">
        <strong>
          {monthNames[m - 1]} {y}
        </strong>
        <small>վերև՝ բացում · ներքև՝ փակում</small>
      </div>
      <div className="amGrid">
        {["Ե", "Ե", "Չ", "Հ", "Ու", "Շ", "Կ"].map((d, i) => (
          <small key={i}>{d}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={"e" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = iso(i + 1);
          return (
            <button
              key={day}
              disabled={busy}
              title={day.split("-").reverse().join(".")}
              className={"amDay" + (day === s.day ? " sel" : "") + (day === today ? " now" : "")}
              onClick={() => load("", null, day)}
            >
              <i className={"h d-" + tone(day, false)} />
              <i className={"h d-" + tone(day, true)} />
              <b>{i + 1}</b>
            </button>
          );
        })}
      </div>
    </div>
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
  const { runs, me } = s;
  const { site, phase, search, metric } = query;
  const patch = (data) => setQuery({ ...query, ...data });
  const [menu, showMenu] = useState(false);
  const [showAll, setShowAll] = useState(false);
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
      <p className="daySummary">
        <span>
          <strong>{base.length}</strong> ստուգաթերթ
        </span>
        <span>
          <strong>{base.filter(sent).length}</strong> հանձնված ({ratio}%)
        </span>
        <span className="ok">
          <strong>{base.filter((r) => r.status === "approved").length}</strong> հաստատված
        </span>
        {base.filter(late).length > 0 && (
          <span className="warn">
            <strong>{base.filter(late).length}</strong> ժամկետանց
          </span>
        )}
      </p>
      <AreaBoard
        s={s}
        load={load}
        busy={busy}
        today={today}
        runs={runs}
        person={(id) => (id === me.id ? me.name : person(id))}
        manager={me.role !== "worker"}
        inspect={inspect}
        pickSite={(site, phase = "") => {
          setQuery({ ...query, site, phase, metric: 0 });
          requestAnimationFrame(() =>
            document.querySelector(".register")?.scrollIntoView({ behavior: "smooth" }),
          );
        }}
      />
      {!current && !showAll && (
        <button className="ghost showAll" onClick={() => setShowAll(true)}>
          Ցույց տալ բոլոր {runs.length} ստուգաթերթերը ըստ աշխատակցի
        </button>
      )}
      {(current || showAll) && (
      <div className="register">
        <div className="filterBar">
          <div className="phaseTabs">
            {["", ...phases].map((p) => (
              <button
                key={p}
                aria-pressed={mode === p}
                onClick={() => patch({ phase: p })}
              >
                {p || "Բոլորը"}
              </button>
            ))}
          </div>
          <div className="toolsToday">
            <label>
              <Search />
              <input
                type="search"
                aria-label="Որոնել"
                value={search}
                onChange={(e) => patch({ search: e.target.value })}
                placeholder="Որոնել…"
              />
            </label>
            {sites.length > 1 && (
              <select
                aria-label="Տարածք"
                value={current}
                onChange={(e) => {
                  if (!e.target.value) setShowAll(true);
                  patch({ site: e.target.value, phase: "" });
                }}
              >
                <option value="">Բոլոր տարածքները</option>
                {sites.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
          </div>
        </div>
        <table>
          <thead>
            <tr>
              {[
                "Ստուգում",
                "Պատասխանատու",
                "Ժամկետ",
                "Լրացված կետեր",
                "Կարգավիճակ",
                "",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const filled = r.answers?.filter((a) => a.value).length || 0;
              const closing = r.phase.toLowerCase().includes("փակ");
              const Icon = closing
                ? Sunset
                : r.phase.includes("Բաց")
                  ? Sunrise
                  : Sun;
              const who = name(r);
              const canEdit =
                ["pending", "draft", "returned"].includes(r.status) &&
                me.role === "worker" &&
                r.assignee === me.id &&
                (!r.author || r.author === me.id);
              return (
                <tr key={r.id} onClick={() => inspect(r)}>
                  <td>
                    <div className="dayTask">
                      <span className={closing ? "dusk" : "dawn"}>
                        <Icon />
                      </span>
                      <div>
                        <strong>{r.site}</strong>
                        <small>{r.phase}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="member">
                      <span className={"avatar av" + ((r.assignee || 0) % 4)}>
                        {who[0]}
                      </span>
                      {who}
                    </div>
                  </td>
                  <td className={late(r) ? "past" : ""}>
                    <Clock3 />
                    {r.due.slice(11, 16)}
                    {r.late && (
                      <small>{sent(r) ? "Ուշ հանձնված" : "Ժամկետանց"}</small>
                    )}
                  </td>
                  <td>
                    <div className="completion">
                      <progress max={r.items.length} value={filled} />
                      {filled}/{r.items.length}
                    </div>
                  </td>
                  <td>
                    <span className={"chip c-" + r.status + (r.status === "approved" && r.feedback ? " c-remark" : "")}>
                      {r.status === "approved" && r.feedback ? "Դիտողություն կա" : labels[r.status]}
                    </span>
                  </td>
                  <td>
                    <button title={who + " · " + r.phase} disabled={busy}>
                      {canEdit
                        ? filled
                          ? "Շարունակել"
                          : "Լրացնել"
                        : r.status === "submitted" && me.role !== "worker"
                          ? "Ստուգել"
                          : "Դիտել"}
                      <ArrowRight />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && (
          <div className="emptyDay">
            {runs.length
              ? "Այս ֆիլտրերով գրառումներ չկան։"
              : me.role === "worker" && !s.lead
                ? "Ընտրված օրվա համար քեզ ստուգումներ կցված չեն։"
                : "Այս օրվա համար ստուգումներ չկան։"}
            {runs.length > 0 && (
              <button
                className="ghost"
                onClick={() =>
                  setQuery({ site: "", phase: "", search: "", metric: 0 })
                }
              >
                Մաքրել ֆիլտրերը
              </button>
            )}
          </div>
        )}
        <div className="footCount">
          {list.length} / {runs.length} ստուգաթերթ
          <button
            className="ghost"
            onClick={() => {
              setShowAll(false);
              setQuery({ site: "", phase: "", search: "", metric: 0 });
            }}
          >
            Թաքցնել
          </button>
        </div>
      </div>
      )}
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
