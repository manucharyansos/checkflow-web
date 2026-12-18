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
} from "lucide-react";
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
            <label className="dateField">
              {s.day.split("-").reverse().join(".")}
              <input
                aria-label="Ամսաթիվ"
                type="date"
                value={s.day}
                disabled={busy}
                onChange={(e) =>
                  e.target.value && load("", null, e.target.value)
                }
              />
            </label>
            <button title="Հաջորդ օր" disabled={busy} onClick={() => shift(1)}>
              <ChevronRight />
            </button>
          </div>
          <button
            className="export"
            title="Ներբեռնել օրվա բոլոր գրառումները"
            onClick={report}
          >
            <Download /> Արտահանել
          </button>
        </div>
      </div>
      <div className="kpis">
        {captions.map((label, i) => {
          const Icon = icons[i];
          return (
            <button
              key={label}
              aria-pressed={metric === i}
              onClick={() => patch({ metric: metric === i ? 0 : i })}
            >
              <span className="kpiIcon">
                <Icon />
              </span>
              <span>
                <small>{label}</small>
                <strong>{base.filter(filters[i]).length}</strong>
              </span>
              {i === 1 && (
                <span
                  className="ratio"
                  style={{
                    background:
                      "conic-gradient(#2478f5 " + ratio + "%,var(--line) 0)",
                  }}
                >
                  <span>{ratio}%</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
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
                onChange={(e) => patch({ site: e.target.value, phase: "" })}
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
                (r.assignee === me.id ||
                  (!r.assignee && me.role !== "worker")) &&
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
                    <span className={"chip c-" + r.status}>
                      {labels[r.status]}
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
        </div>
      </div>
    </div>
  );
}
