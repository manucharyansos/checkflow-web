import { useState, Fragment } from "react";
import { Settings2, Maximize2, Minimize2 } from "lucide-react";
import "./workbook.css";
const defaults = {
  org: "Metal Works ՍՊԸ",
  owner: "Պատասխանատու",
  supervisor: "Անվտանգության ծառայության ղեկավար",
  contact: "Անվտանգության ղեկավար",
  title: "Ամենօրյա բացման և փակման ամփոփագիր",
  morning: "Բացման ստուգաթերթ",
  evening: "Փակման ստուգաթերթ",
  introA: "Լրացվում է առավոտյան՝ առաջինը ժամանող պատասխանատուի կողմից։",
  introB:
    "Լրացվում է աշխատանքային օրվա վերջում՝ վերջինը հեռացող պատասխանատուի կողմից։",
  time: "Օր և ժամանակ",
  checksA: "Առավոտյան ստուգման կետեր",
  checksB: "Երեկոյան ստուգման և անջատման կետեր",
  responsibility: "Պատասխանատուի ամփոփում",
  review: "Անվտանգության ծառայության վերահսկողություն",
  stats: "Ամսական վիճակագրություն և վերահսկողություն",
  graph: "Ստուգումների և հաստատումների ամփոփ պատկեր",
  location: "",
  rules:
    "Ընտրիր «Այո», «Ոչ» կամ «Չի կիրառվում»։\n«Ոչ» կամ «Չի կիրառվում» ընտրելիս գրիր պատճառը։\nԲացիր պատասխանատուի գրառումը և ուղարկիր հաստատման։\nՎերահսկողը ստուգում է գրառումը և հաստատում կամ վերադարձնում է այն։",
};
const fieldLabels = [
  "Կազմակերպություն",
  "Պատասխանատուի պաշտոն",
  "Վերահսկող",
  "Արտակարգ կապ",
  "Ամփոփագրի վերնագիր",
  "Բացման վերնագիր",
  "Փակման վերնագիր",
  "Բացման ցուցում",
  "Փակման ցուցում",
  "Ժամանակի խումբ",
  "Բացման խումբ",
  "Փակման խումբ",
  "Պատասխանատուի խումբ",
  "Վերահսկողության խումբ",
  "Վիճակագրություն",
  "Գծապատկեր",
  "Տարածքի ցուցադրվող անվանում",
  "Լրացման կարգ",
];
const metrics = {
  days: "Ընդհանուր օրերի քանակ",
  plan: "Պլանավորված օրեր",
  done: "Կատարված ստուգումներ (Այո)",
  missing: "Թերի / չկատարված ստուգումներ",
  approved: "Հաստատված օրեր",
  issues: "Խնդիրների քանակ",
  rate: "Կատարողականի տոկոս (%)",
};
const palette = {
  navy: "#1d293c",
  header: "#334155",
  band: "#124d80",
  stripe: "#f7f9fc",
  weekend: "#eef3f9",
  line: "#c9d5e2",
  paper: "#ffffff",
  ink: "#142b49",
};
const colorNames = [
  "Վերնագիր",
  "Սյունակներ",
  "Բաժին",
  "Զույգ տողեր",
  "Հանգստյան օրեր",
  "Գծեր",
  "Ֆոն",
  "Տեքստ",
];
const answer = { yes: "Այո", no: "Ոչ", na: "Չի կիրառվում" };
const stateNames = {
  ok: "Հաստատված",
  sent: "Հանձնված",
  late: "Թերի / ուշացած",
  bad: "«Ոչ» պատասխան",
  plan: "Առջևում",
  none: "Ստուգում չկա",
};
const weekdays = ["Կիր", "Երկ", "Երք", "Չոր", "Հնգ", "Ուրբ", "Շբթ"];
const closing = (f) => /փակ/i.test(f.phase.toLowerCase());
const submitted = (r) => ["approved", "submitted"].includes(r.status);
const complete = (r) =>
  submitted(r) &&
  r.items.every((_, i) => ["yes", "na"].includes(r.answers?.[i]?.value));
const dateLabel = (d) => d.split("-").reverse().join(".");
function summarize(grid, issues, days) {
  const groups = days
    .map((d) => grid.filter((r) => r.day === d))
    .filter((g) => g.length);
  const done = groups.filter((g) => g.every(complete)).length;
  const ids = new Set(grid.map((r) => r.id));
  return {
    days: days.length,
    plan: groups.length,
    done,
    missing: groups.length - done,
    approved: groups.filter((g) => g.every((r) => r.status === "approved"))
      .length,
    issues: issues.filter((i) => ids.has(i.run_id)).length,
    rate: groups.length ? done / groups.length : 0,
  };
}
// Day colour for the month strip: same meaning as the Today calendar.
function dayState(list, today, day) {
  if (!list.length) return "none";
  if (list.some((r) => r.status !== "approved" && (r.answers || []).some((a) => a?.value === "no"))) return "bad";
  if (list.every((r) => r.status === "approved")) return "ok";
  if (list.every(submitted)) return "sent";
  return day < today ? "late" : "plan";
}
function Summary({ rows, issues, days, text, visible, chart, month, site, people, today }) {
  const pair = [false, true].map((b) =>
    summarize(
      rows.filter((r) => closing(r) === b),
      issues,
      days,
    ),
  );
  const total = (key) =>
    key === "days"
      ? days.length
      : key === "rate"
        ? (pair[0].done + pair[1].done) / (pair[0].plan + pair[1].plan || 1)
        : pair[0][key] + pair[1][key];
  const show = (k, v) => (k === "rate" ? (100 * v).toFixed(1) + "%" : v);
  // "Total days" is the same for both phases and dwarfs the other bars.
  const bars = visible.filter((k) => k !== "rate" && k !== "days");
  const ids = new Set(rows.map((r) => r.id));
  const siteIssues = issues.filter((i) => ids.has(i.run_id));
  const openIssues = siteIssues.filter((i) => i.status !== "closed").length;
  const phases = [false, true].map((b) => ({
    name: b ? "Փակում" : "Բացում",
    list: rows.filter((r) => closing(r) === b),
  }));
  const team = people.team.map((u) => {
    const mine = rows.filter((r) => (r.assignee || r.author) === u.id);
    return {
      u,
      planned: mine.length,
      sent: mine.filter(submitted).length,
      late: mine.filter((r) => (r.submitted ? r.submitted > r.due : r.day < today)).length,
      no: mine.reduce((n, r) => n + (r.answers || []).filter((a) => a?.value === "no").length, 0),
    };
  }).filter((t) => t.planned);
  const max = Math.max(1, ...bars.flatMap((k) => pair.map((p) => p[k])));
  return (
    <div className="summaryPage">
      <div className="wbTitle">
        {text.org} — {site} · {text.title}
      </div>
      <div className="facts">
        {[
          ["Կազմակերպություն", text.org],
          ["Պատասխանատու", people.lead ? people.lead + " · " + text.owner : text.owner],
          ["Տարածք", site],
          ["Վերահսկող", people.reviewers || text.supervisor],
          ["Հաշվետու ամիս", month],
          ["Արտակարգ կապ", people.contact || text.contact],
          ["Թիմ", people.team.length + " աշխատակից"],
          ["Բաց խնդիրներ", String(openIssues)],
        ].map(([k, v]) => (
          <div key={k}>
            <strong>{k}</strong>
            <span>{v}</span>
          </div>
        ))}
      </div>
      <div className="sumTiles">
        {phases.map((ph, i) => {
          const pct = Math.round(100 * pair[i].rate);
          return (
            <div key={ph.name} className="sumTile">
              <span className="ring" style={{ background: "conic-gradient(var(--wb-band) " + pct + "%, var(--wb-line) 0)" }}>
                <b>{pct}%</b>
              </span>
              <span>
                <strong>{ph.name}</strong>
                <small>
                  {pair[i].done} / {pair[i].plan} օր ամբողջությամբ կատարված
                </small>
              </span>
            </div>
          );
        })}
        <div className="sumTile">
          <span className="num ok">{total("approved")}</span>
          <span>
            <strong>Հաստատված</strong>
            <small>վերահսկողի կողմից</small>
          </span>
        </div>
        <div className="sumTile">
          <span className={"num " + (openIssues ? "bad" : "ok")}>{openIssues}</span>
          <span>
            <strong>Բաց խնդիր</strong>
            <small>{siteIssues.length} այս ամսում</small>
          </span>
        </div>
      </div>
      <div className="monthStrip">
        <h4>Ամսվա օրերը</h4>
        <div className="stripGrid" style={{ gridTemplateColumns: "90px repeat(" + days.length + ", minmax(18px, 1fr))" }}>
          <span />
          {days.map((d) => (
            <small key={d} className={d === today ? "now" : ""}>
              {+d.slice(8)}
            </small>
          ))}
          {phases.map((ph) => (
            <Fragment key={ph.name}>
              <strong>{ph.name}</strong>
              {days.map((d) => {
                const st = dayState(ph.list.filter((r) => r.day === d), today, d);
                return <i key={d} className={"st-" + st} title={dateLabel(d) + " · " + stateNames[st]} />;
              })}
            </Fragment>
          ))}
        </div>
        <div className="stripLegend">
          {["ok", "sent", "late", "bad", "plan", "none"].map((k) => (
            <span key={k}>
              <i className={"st-" + k} /> {stateNames[k]}
            </span>
          ))}
        </div>
      </div>
      {team.length > 0 && (
        <div className="teamTable">
          <h4>Աշխատակիցներն այս ամիս</h4>
          <table>
            <thead>
              <tr>
                {["Աշխատակից", "Ստուգաթերթեր", "Հանձնված", "Ուշացած", "«Ոչ» պատասխաններ"].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {team.map((t) => (
                <tr key={t.u.id}>
                  <td>
                    {t.u.name}
                    {t.u.id === people.leadId ? " · ղեկավար" : ""}
                  </td>
                  <td>{t.planned}</td>
                  <td>
                    {t.sent} ({Math.round((100 * t.sent) / t.planned)}%)
                  </td>
                  <td className={t.late ? "warnCell" : ""}>{t.late}</td>
                  <td className={t.no ? "badCell" : ""}>{t.no}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="reports">
        <div>
          <h4>{text.stats}</h4>
          <div className="scrollStats">
            <table>
              <thead>
                <tr>
                  {["Ցուցանիշ", "Բացում", "Փակում", "Ընդհանուր"].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((k) => (
                  <tr key={k}>
                    <td>{text[k]}</td>
                    {pair.map((p, i) => (
                      <td key={i}>{show(k, p[k])}</td>
                    ))}
                    <td>{show(k, total(k))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Օրը կատարված է, երբ բոլոր պատասխանատուները հանձնել են ստուգաթերթերը,
            և «Ոչ» պատասխան չկա։ Տոկոսը հաշվվում է ստեղծված օրերից։
          </p>
          <h4>Լրացման և վերահսկման կարգը</h4>
          <ol>
            {text.rules
              .split("\n")
              .filter(Boolean)
              .map((v, i) => (
                <li key={i}>{v}</li>
              ))}
          </ol>
        </div>
        {chart && bars.length > 0 && (
          <section className="diagram">
            <h3>{text.graph}</h3>
            <div className="legend">🔵 Բացում　🔴 Փակում</div>
            <div className="plot">
              {bars.map((k) => (
                <div key={k} className="barGroup">
                  <div className="bars">
                    {pair.map((p, i) => (
                      <div key={i} style={{ height: (p[k] * 85) / max + "%" }}>
                        <span>{p[k]}</span>
                      </div>
                    ))}
                  </div>
                  <div className="tick">{text[k]}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
function col(id, label, width, group) {
  return { id, label, width, group, hidden: false };
}
function schema(f, rows) {
  const q = new Map();
  for (const r of [f, ...rows]) {
    r.items.forEach((item, i) => {
      const id = r.keys?.[i] || "q" + r.form_id + "_" + i;
      if (!q.has(id)) q.set(id, col(id, item, closing(f) ? 112 : 121, 1));
    });
  }
  return [
    col("date", "Ամսաթիվ", 88, 0),
    col("day", "Օր", 49, 0),
    col(
      closing(f) ? "end" : "start",
      closing(f) ? "Փակման ժամ" : "Բացման ժամ",
      78,
      0,
    ),
    ...q.values(),
    col("person", "Պատասխանատու (Ա.Ա.)", 136, 2),
    col("done", "Ամբողջական կատարում", 105, 2),
    col("sign", "Պատասխանատուի ստորագրություն", 121, 2),
    col("status", "Անվտանգության ղեկավարի կարգավիճակ", 137, 3),
    col("notes", "Նշումներ / Հայտնաբերված խնդիրներ", 200, 3),
  ];
}
function order(columns, saved) {
  const ids = saved.map((c) => c.id);
  const rank = (c) => (ids.includes(c.id) ? ids.indexOf(c.id) : 9999);
  return columns
    .map((c) => ({ ...c, ...saved.find((o) => o.id === c.id) }))
    .sort((a, b) => a.group - b.group || rank(a) - rank(b));
}
function Editor({ cfg, change, save, close, cols, text, colors, busy }) {
  const [tab, setTab] = useState(0);
  function update(list) {
    const ids = list.map((c) => c.id);
    change({
      ...cfg,
      columns: [
        ...(cfg.columns || []).filter((c) => !ids.includes(c.id)),
        ...list.map(({ id, label, width, hidden }) => ({
          id,
          label,
          width,
          hidden,
        })),
      ],
    });
  }
  return (
    <section className="wbEditor">
      <div className="tools">
        {["Տեքստեր", "Գույներ և չափեր", "Սյունակներ", "Ամփոփագիր"].map(
          (v, i) => (
            <button
              key={v}
              className={tab === i ? "" : "ghost"}
              onClick={() => setTab(i)}
            >
              {v}
            </button>
          ),
        )}
      </div>
      <div className="editFields">
        {tab === 0 &&
          Object.keys(defaults).map((k, i) => (
            <label key={k}>
              {fieldLabels[i]}
              <textarea
                rows={k === "rules" ? 5 : 2}
                maxLength={2000}
                value={text[k] || ""}
                onChange={(e) =>
                  change({ ...cfg, text: { ...cfg.text, [k]: e.target.value } })
                }
              />
            </label>
          ))}
        {tab === 1 && (
          <>
            {Object.keys(colors).map((k, i) => (
              <label key={k}>
                {colorNames[i]}
                <input
                  type="color"
                  value={colors[k]}
                  onChange={(e) =>
                    change({
                      ...cfg,
                      colors: { ...cfg.colors, [k]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
            <label>
              Տողի բարձրություն · {cfg.height || 32}px
              <input
                type="range"
                min={26}
                max={70}
                value={cfg.height || 32}
                onChange={(e) => change({ ...cfg, height: +e.target.value })}
              />
            </label>
            <label>
              Տառաչափ · {cfg.font || 12}px
              <input
                type="range"
                min={10}
                max={18}
                value={cfg.font || 12}
                onChange={(e) => change({ ...cfg, font: +e.target.value })}
              />
            </label>
          </>
        )}
        {tab === 2 && (
          <div className="columnEditor">
            <p>
              Ստուգման կետերի բովանդակությունը փոխիր «Ստուգաթերթեր» բաժնում։
              Այստեղ փոխվում է միայն ցուցադրվող անվանումը։
            </p>
            {cols.map((c, i) => {
              const patch = (x) =>
                update(cols.map((v) => (v.id === c.id ? { ...v, ...x } : v)));
              return (
                <div key={c.id}>
                  <input
                    aria-label="Անվանում"
                    maxLength={500}
                    value={c.label || ""}
                    onChange={(e) => patch({ label: e.target.value })}
                  />
                  <input
                    aria-label="Լայնություն"
                    type="number"
                    min={44}
                    max={440}
                    value={c.width}
                    onChange={(e) => patch({ width: +e.target.value })}
                  />
                  {[-1, 1].map((step) => (
                    <button
                      key={step}
                      disabled={cols[i + step]?.group !== c.group}
                      onClick={() => {
                        const next = cols.slice();
                        next[i] = cols[i + step];
                        next[i + step] = c;
                        update(next);
                      }}
                    >
                      {step === -1 ? "↑" : "↓"}
                    </button>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={!c.hidden}
                      disabled={c.id === "date"}
                      onChange={() => patch({ hidden: !c.hidden })}
                    />
                    Ցույց տալ
                  </label>
                </div>
              );
            })}
          </div>
        )}
        {tab === 3 && (
          <>
            {Object.keys(metrics).map((k) => {
              const list = cfg.metrics || Object.keys(metrics);
              return (
                <label key={k}>
                  <span>
                    <input
                      type="checkbox"
                      checked={list.includes(k)}
                      onChange={(e) =>
                        change({
                          ...cfg,
                          metrics: e.target.checked
                            ? [...list, k]
                            : list.filter((v) => v !== k),
                        })
                      }
                    />
                    {metrics[k]}
                  </span>
                  <input
                    value={text[k] || ""}
                    onChange={(e) =>
                      change({
                        ...cfg,
                        text: { ...cfg.text, [k]: e.target.value },
                      })
                    }
                  />
                </label>
              );
            })}
            <label>
              <span>
                <input
                  type="checkbox"
                  checked={cfg.chart !== false}
                  onChange={(e) => change({ ...cfg, chart: e.target.checked })}
                />{" "}
                Գծապատկեր
              </span>
            </label>
          </>
        )}
      </div>
      <div className="tools">
        <button
          disabled={
            busy ||
            cols.some((c) => c.width < 44 || c.width > 440 || !c.label?.trim())
          }
          onClick={save}
        >
          Պահել տարածքի համար
        </button>
        <button className="ghost" onClick={close}>
          Չեղարկել
        </button>
        <button className="ghost" onClick={() => change({})}>
          Սկզբնական տեսք
        </button>
      </div>
    </section>
  );
}
export function Workbook({
  s,
  load,
  inspect,
  person,
  labels,
  busy,
  summary,
  navigate,
}) {
  const [siteChoice, pickSite] = useState(
      sessionStorage.getItem("sheetSite" + s.me.id) || "",
    ),
    [phase, pickPhase] = useState(
      sessionStorage.getItem("sheetPhase" + s.me.id) || "",
    ),
    report = summary,
    [draft, edit] = useState<any>(null),
    [wide, expand] = useState(false),
    [detail, detailDay] = useState("");
  const forms = Array.from(
    new Map<number, any>(
      [...s.grid, ...s.forms.map((t) => ({ ...t, form_id: t.id }))].map((r) => [
        r.form_id,
        r,
      ]),
    ).values(),
  );
  const sites = Array.from(new Set<string>(forms.map((f) => f.site)));
  const site = sites.includes(siteChoice)
    ? siteChoice
    : sites[0] || s.me.site || "";
  const choices = forms.filter((r) => r.site === site);
  const f = choices.find((r) => r.phase === phase) || choices[0];
  const rows = s.grid.filter((r) => r.site === site);
  const data = rows.filter((r) => r.form_id === f?.form_id);
  const settings = s.layouts?.find((l) => l.site === site);
  // Real people behind the summary header: area lead, reviewers, team.
  const leadId = (s.leads || []).find((l) => l.site === site)?.user_id;
  const reviewers = s.reviewers?.length ? s.reviewers : (s.users || []).filter((u) => u.role === "reviewer");
  const people = {
    leadId,
    lead: leadId ? (leadId === s.me.id ? s.me.name : person(leadId)) : "",
    reviewers: reviewers.map((u) => u.name).join(", "),
    contact: reviewers.map((u) => u.name + " · " + u.email).join(", "),
    team: (s.users || []).filter((u) => u.role === "worker" && u.site === site),
  };
  const cfg = draft ?? settings?.settings ?? {};
  const text = {
    ...defaults,
    ...metrics,
    owner: /արտադրամաս/i.test(site)
      ? "Արտադրամասի պետ / Հերթափոխի ավագ"
      : "Գրասենյակի մենեջեր / Ադմինիստրատոր",
    ...cfg.text,
  };
  const colors = {
    ...palette,
    band: /արտադրամաս/i.test(site) ? "#b45309" : palette.band,
    ...cfg.colors,
  };
  const style: any = {
    "--rh": (cfg.height || 32) + "px",
    "--fs": (cfg.font || 12) + "px",
  };
  Object.keys(colors).forEach((k) => (style["--wb-" + k] = colors[k]));
  const [yr, mo] = s.day.split("-").map(Number);
  const days = Array.from(
    { length: new Date(yr, mo, 0).getDate() },
    (_, i) => s.day.slice(0, 8) + String(i + 1).padStart(2, "0"),
  );
  const month =
    "Հունվար Փետրվար Մարտ Ապրիլ Մայիս Հունիս Հուլիս Օգոստոս Սեպտեմբեր Հոկտեմբեր Նոյեմբեր Դեկտեմբեր".split(
      " ",
    )[mo - 1] +
    " " +
    yr;
  const cols = f ? order(schema(f, data), cfg.columns || []) : [];
  const visible = cols.filter((c) => !c.hidden);
  const groupNames = [
    text.time,
    closing(f || { phase: "" }) ? text.checksB : text.checksA,
    text.responsibility,
    text.review,
  ];
  const name = (r) =>
    r.assignee === s.me.id
      ? s.me.name
      : r.assignee
        ? person(r.assignee)
        : r.author
          ? person(r.author)
          : "Չկցված";
  const fixed = (c) =>
    c.group === 0
      ? {
          position: "sticky" as const,
          left: visible
            .slice(0, visible.indexOf(c))
            .reduce((n, x) => n + x.width, 0),
        }
      : {};
  async function save() {
    const ok = await load("sheet-layout", {
      site,
      settings: draft,
      revision: settings?.revision || 0,
    });
    if (ok) edit(null);
  }
  function saveCell(r, i, value) {
    let note = "";
    if (value !== "yes") {
      note = window
        .prompt(
          value === "no" ? "Նկարագրիր խնդիրը" : "Հիմնավորիր բացառությունը",
          r.answers?.[i]?.note || "",
        )
        ?.trim();
      if (!note) return;
    }
    const answers = r.items.map((_, j) =>
      i === j ? { value, note } : r.answers?.[j] || { value: null, note: "" },
    );
    load("runs/" + r.id, { version: r.version, action: "save", answers });
  }
  function dayRow(day) {
    const list = data.filter((r) => r.day === day);
    const dow = new Date(day + "T12:00").getDay();
    const cells = new Map<string, any[]>();
    list.forEach((r) =>
      r.items.forEach((q, i) => {
        const k = r.keys?.[i] || "q" + r.form_id + "_" + i;
        cells.set(k, [...(cells.get(k) || []), { r, i }]);
      }),
    );
    const all = list.every(submitted);
    const times = list
      .map((r) => r.submitted?.slice(11, 16))
      .filter(Boolean)
      .sort();
    function value(c) {
      if (c.id === "date")
        return list.length ? (
          <button
            disabled={!!draft}
            title="Բացել օրվա գրառումները"
            className="readCell"
            onClick={() => detailDay(day)}
          >
            {dateLabel(day)}
          </button>
        ) : (
          dateLabel(day)
        );
      if (c.id === "day") return weekdays[dow];
      if (!list.length) return null;
      if (c.group === 1)
        return cells.get(c.id)?.map(({ r, i }) => {
          const a = r.answers?.[i],
            own =
              s.me.role === "worker" &&
              (!r.author || r.author === s.me.id) &&
              r.assignee === s.me.id &&
              ["pending", "draft", "returned"].includes(r.status);
          const title =
            name(r) + " · " + r.items[i] + (a?.note ? " · " + a.note : "");
          return own ? (
            <select
              key={r.id}
              disabled={busy || !!draft}
              title={title}
              aria-label={day + " " + r.items[i]}
              className={"mine " + (a?.value || "")}
              value={a?.value || ""}
              onChange={(e) => saveCell(r, i, e.target.value)}
            >
              <option value="" disabled></option>
              {Object.keys(answer).map((k) => (
                <option value={k} key={k}>
                  {answer[k]}
                </option>
              ))}
            </select>
          ) : (
            <button
              key={r.id}
              className={"readCell " + (a?.value || "")}
              title={title}
              aria-label={title}
              disabled={!!draft}
              onClick={() => inspect(r, i)}
            >
              {answer[a?.value] || ""}
            </button>
          );
        });
      if (c.id === "start" || c.id === "end")
        return <span title="Վերջին հանձնման ժամը">{times.at(-1)}</span>;
      if (c.id === "person")
        return (
          <button
            className="readCell"
            disabled={!!draft}
            title={list.map(name).join(", ")}
            onClick={() =>
              list.length === 1 ? inspect(list[0], 0) : detailDay(day)
            }
          >
            {name(list[0])}
            {list.length > 1 ? " +" + (list.length - 1) : ""}
          </button>
        );
      if (c.id === "done")
        return all
          ? list.every(complete)
            ? "Այո"
            : "Ոչ"
          : list.filter(submitted).length + " / " + list.length;
      if (c.id === "sign")
        return (
          <span title="Հաշվով հանձնման գրառում">
            {list.filter(submitted).length
              ? list.filter(submitted).length + " / " + list.length
              : ""}
          </span>
        );
      if (c.id === "status")
        return (
          <button
            className="readCell"
            disabled={!!draft}
            onClick={() => detailDay(day)}
          >
            {list.every((r) => r.status === "approved")
              ? "Հաստատված է"
              : list.some((r) => r.status === "returned")
                ? "Դիտողություն կա"
                : "Ստուգման ենթակա"}
          </button>
        );
      const notes = list
        .flatMap((r) => [r.feedback, ...(r.answers || []).map((a) => a.note)])
        .filter(Boolean)
        .join(" · ");
      return (
        notes && (
          <button
            title={notes}
            className="readCell"
            onClick={() => detailDay(day)}
          >
            {notes}
          </button>
        )
      );
    }
    return (
      <tr key={day} className={dow === 0 || dow === 6 ? "weekend" : ""}>
        {visible.map((c) => (
          <td key={c.id} style={fixed(c)} className={c.id}>
            {value(c)}
          </td>
        ))}
      </tr>
    );
  }
  return (
    <div className={"workbook" + (wide ? " expanded" : "")} style={style}>
      <div className="tools">
        <label className="dateField">
          {month}
          <input
            aria-label="Ամիս"
            type="month"
            value={s.day.slice(0, 7)}
            disabled={!!draft || busy}
            onChange={(e) =>
              e.target.value && load("", null, e.target.value + "-01")
            }
          />
        </label>
        <select
          aria-label="Տարածք"
          disabled={!!draft}
          value={site}
          onChange={(e) => {
            sessionStorage.setItem("sheetSite" + s.me.id, e.target.value);
            pickSite(e.target.value);
            detailDay("");
          }}
        >
          {sites.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {choices.map((t) => (
          <button
            className={!report && t === f ? "" : "ghost"}
            key={t.form_id}
            onClick={() => {
              sessionStorage.setItem("sheetPhase" + s.me.id, t.phase);
              pickPhase(t.phase);
              if (report) navigate(7);
              detailDay("");
            }}
          >
            {t.phase}
          </button>
        ))}
        <button className={report ? "" : "ghost"} onClick={() => navigate(5)}>
          Ամփոփագիր
        </button>
        {s.me.role === "admin" && f && !draft && (
          <button className="ghost" onClick={() => edit(cfg)}>
            <Settings2 />
            Ձևավորում
          </button>
        )}
        <button
          aria-label="Լայն տեսք"
          className="ghost"
          onClick={() => expand(!wide)}
        >
          {wide ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      {draft && (
        <Editor
          cfg={draft}
          change={edit}
          save={save}
          close={() => edit(null)}
          cols={cols}
          colors={colors}
          text={text}
          busy={busy}
        />
      )}
      {!f ? (
        <p>Ընտրված ամսում ստուգումներ չկան։</p>
      ) : report ? (
        <Summary
          rows={rows}
          issues={s.issues}
          days={days}
          text={text}
          visible={Object.keys(metrics).filter(
            (k) => !cfg.metrics || cfg.metrics.includes(k),
          )}
          chart={cfg.chart !== false}
          month={month}
          site={text.location || site}
          today={s.today}
          people={people}
        />
      ) : (
        <>
          <div className="wbTitle">
            {text.org} — {text.location || site} ·{" "}
            {closing(f) ? text.evening : text.morning} · {month}
          </div>
          <div className="wbInfo">{closing(f) ? text.introB : text.introA}</div>
          <div className="wbScroll" key={f.form_id + month}>
            <table style={{ width: visible.reduce((n, c) => n + c.width, 0) }}>
              <colgroup>
                {visible.map((c) => (
                  <col
                    key={c.id}
                    style={{
                      width: c === visible.at(-1) ? undefined : c.width,
                    }}
                  />
                ))}
              </colgroup>
              <thead>
                <tr>
                  {groupNames.map((g, i) => {
                    const count = visible.filter((c) => c.group === i).length;
                    return count ? (
                      <th key={i} colSpan={count} className={"g" + i}>
                        {g}
                      </th>
                    ) : null;
                  })}
                </tr>
                <tr>
                  {visible.map((c, i) => (
                    <th key={c.id} style={fixed(c)}>
                      {c.group === 1
                        ? 1 +
                          visible.slice(0, i).filter((v) => v.group === 1)
                            .length +
                          ". "
                        : ""}
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{days.map(dayRow)}</tbody>
            </table>
          </div>
          <div className="wbHint">
            Պատասխանները պահվում են որպես սևագիր։ Հանձնելու համար սեղմիր
            ամսաթիվը կամ պատասխանատուի անունը։ Ժամը և ստորագրության սյունակը
            ցույց են տալիս հանձնման ժամը և հաշիվներով հանձնված գրառումների
            քանակը։
          </div>
          {detail && (
            <div className="wbModal" onClick={() => detailDay("")}>
              <section onClick={(e) => e.stopPropagation()}>
                <div className="row">
                  <strong>
                    {dateLabel(detail)} · {f.phase}
                  </strong>
                  <button onClick={() => detailDay("")}>Փակել</button>
                </div>
                {data
                  .filter((r) => r.day === detail)
                  .map((r) => (
                    <article key={r.id}>
                      <button className="ghost" onClick={() => inspect(r, 0)}>
                        {name(r)} · {labels[r.status]}{" "}
                        {r.submitted?.slice(11, 16)}
                      </button>
                      {r.feedback}
                      <p>
                        {r.answers
                          ?.map((a) => a.note)
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </article>
                  ))}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
