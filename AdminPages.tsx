// Admin pages, reorganised into clear sections (2026-12).
// Every form posts exactly what it posted before; only layout and grouping changed.
import { useMemo, useState } from "react";
import {
  ClipboardCheck,
  Plus,
  Sunrise,
  Sunset,
  ChevronDown,
  Search,
  UserCircle,
  Crown,
  ShieldCheck,
  Building2,
  Link2,
  History as HistoryIcon,
  FlaskConical,
  TabletSmartphone,
} from "lucide-react";
import { Profile, Leads } from "./Panels";
import { CardSettings, ItemPhotos } from "./Kiosk";

const isClosing = (p: string) => (p || "").toLowerCase().includes("փակ");
const isTest = (f) => /\(թեստ\)/.test(f.phase || "") || /\(թեստ\)/.test(f.site || "");
const PhaseIcon = ({ phase }) => (isClosing(phase) ? <Sunset /> : <Sunrise />);
const dayNames = ["Երկ", "Երք", "Չրք", "Հնգ", "Ուրբ", "Շբթ", "Կիր"];
const daysText = (d = "") =>
  d === "1234567" ? "Ամեն օր" : d === "12345" ? "Երկ–Ուրբ" : d.split("").map((k) => dayNames[+k - 1]).join(", ");
const byPhase = (a, b) =>
  Number(isClosing(a.phase)) - Number(isClosing(b.phase)) || String(a.phase).localeCompare(b.phase);

function siteGroups(forms) {
  const real = forms.filter((f) => !isTest(f));
  const sites = Array.from(new Set<string>(real.map((f) => f.site)));
  return {
    groups: sites.map((site) => ({ site, list: real.filter((f) => f.site === site).sort(byPhase) })),
    tests: forms.filter(isTest).sort((a, b) => a.site.localeCompare(b.site) || byPhase(a, b)),
  };
}

function Section({ icon, title, note = null, actions = null, children, className = "" }) {
  return (
    <section className={"apSection " + className}>
      <div className="apHead">
        <h2>
          {icon}
          {title}
        </h2>
        {actions}
      </div>
      {note && <p className="apNote">{note}</p>}
      {children}
    </section>
  );
}

// ---------- Checklists (page 2) ----------
export function TemplatesPage({ forms, form, pick, admin, busy, load, Week }) {
  const { groups, tests } = siteGroups(forms);
  const [showTests, setShowTests] = useState(false);
  const row = (f) => (
    <button
      className="apRow"
      aria-pressed={form?.id === f.id}
      key={f.id}
      onClick={() => {
        pick(f);
        if (window.innerWidth <= 900)
          requestAnimationFrame(() => document.querySelector(".apDetail")?.scrollIntoView({ behavior: "smooth" }));
      }}
    >
      <span className={"apIcon " + (isClosing(f.phase) ? "dusk" : "dawn")}>
        <PhaseIcon phase={f.phase} />
      </span>
      <span className="apMain">
        <strong>{f.phase}</strong>
        <small>
          {f.deadline?.slice(0, 5)} · {daysText(f.days)}
        </small>
      </span>
      <span className="tag">{f.items.length} կետ</span>
    </button>
  );
  return (
    <div className="apSplit">
      <div className="apList">
        {admin && (
          <button className="apAdd" onClick={() => pick({ items: [], days: "12345" })}>
            <Plus /> Նոր ստուգաթերթ
          </button>
        )}
        {groups.map(({ site, list }) => (
          <div className="apGroup" key={site}>
            <h3>
              <Building2 /> {site}
            </h3>
            {list.map(row)}
          </div>
        ))}
        {tests.length > 0 && (
          <div className="apGroup muted">
            <button className="apToggle" onClick={() => setShowTests(!showTests)}>
              <FlaskConical /> Թեստային ձևեր · {tests.length}
              <ChevronDown style={{ transform: showTests ? "rotate(180deg)" : "" }} />
            </button>
            {showTests &&
              tests.map((f) => (
                <div key={f.id} className="apTestRow">
                  {row(f)}
                  <small>{f.site}</small>
                </div>
              ))}
          </div>
        )}
      </div>
      <div className="apDetail">
        {!form && (
          <article className="empty">
            <ClipboardCheck />
            Ընտրիր ստուգաթերթը ձախ կողմից՝ կետերը տեսնելու և խմբագրելու համար։
          </article>
        )}
        {form && (
          <form
            key={form.id || 0}
            className="apEditor"
            onSubmit={(e) => {
              e.preventDefault();
              const d: any = Object.fromEntries(new FormData(e.currentTarget));
              const items = String(d.items).split("\n").filter(Boolean);
              const critical = new FormData(e.currentTarget).getAll("critical").map(String).filter((t) => items.includes(t));
              delete d.critical;
              load("forms", { ...d, items, critical });
            }}
          >
            <div className="apEditorHead">
              <span className={"apIcon big " + (isClosing(form.phase) ? "dusk" : "dawn")}>
                <PhaseIcon phase={form.phase} />
              </span>
              <div>
                <h3>{form.id ? form.site + " · " + form.phase : "Նոր ստուգաթերթ"}</h3>
                {form.id && (
                  <small>
                    {form.items.length} կետ · {form.owners?.filter(Boolean).length || 0} կցված պատասխանատու
                  </small>
                )}
              </div>
            </div>
            <fieldset disabled={!admin} className="editGrid">
              <label>
                Տարածք
                <input name="site" required defaultValue={form.site} readOnly={!!form.id} />
              </label>
              <label>
                Փուլ
                <input name="phase" required defaultValue={form.phase} readOnly={!!form.id} placeholder="Բացում / Փակում" />
              </label>
              <Week days={form.days} />
              <label>
                Վերջնաժամկետ (24 ժամ)
                <input
                  name="deadline"
                  placeholder="09:00"
                  pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                  defaultValue={form.deadline?.slice(0, 5)}
                  required
                />
              </label>
              <label className="full">
                Ստուգման կետեր · մեկ տողում մեկ հարց
                <textarea rows={Math.max(8, form.items.length + 2)} name="items" defaultValue={form.items.join("\n")} required />
              </label>
            </fieldset>
            {form.id && form.items.length > 0 && (
              <fieldset disabled={!admin} className="apCritical">
                <legend>Կրիտիկական կետեր</legend>
                <p className="apNote">
                  Նշված կետի «Ոչ» պատասխանը կարմիրով կնշվի որպես «աշխատանքը չսկսել», և խնդիրը կհայտնվի ցանկի վերևում։ Նոր ավելացրած կետերը կարող ես նշել պահելուց հետո։
                </p>
                {form.items.map((t, i) => (
                  <label key={i}>
                    <input type="checkbox" name="critical" value={t} defaultChecked={(form.critical || []).includes(t)} />
                    <span>
                      {i + 1}. {t}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            {admin && form.id && <ItemPhotos form={form} />}
            {admin && <button disabled={busy}>Պահել հաջորդ ստուգումների համար</button>}
          </form>
        )}
      </div>
    </div>
  );
}

// ---------- Assignments (page 6) ----------
export function AssignPage({ forms, users, busy, load }) {
  const { groups, tests } = siteGroups(forms);
  const [site, setSite] = useState("");
  const [showTests, setShowTests] = useState(false);
  const card = (f) => {
    const workers = users.filter((u) => u.role === "worker" && u.site === f.site);
    const done = f.owners.filter(Boolean).length;
    const pct = f.items.length ? Math.round((done * 100) / f.items.length) : 0;
    return (
      <details key={f.id} className="apAssign">
        <summary>
          <span className={"apIcon " + (isClosing(f.phase) ? "dusk" : "dawn")}>
            <PhaseIcon phase={f.phase} />
          </span>
          <span className="apMain">
            <strong>
              {isTest(f) ? f.site + " · " : ""}
              {f.phase}
            </strong>
            <span className="phaseBar">
              <i style={{ width: pct + "%", background: done === f.items.length ? "#16a34a" : undefined }} />
            </span>
          </span>
          <span className={"pill " + (done === f.items.length ? "t-ok" : done ? "t-blue" : "t-bad")}>
            {done} / {f.items.length} կցված
          </span>
          <ChevronDown className="chev" />
        </summary>
        {!workers.length && <p className="apNote">«Աշխատակիցներ» բաժնում այս տարածքի համար աշխատակից ավելացրու։</p>}
        <form
          key={f.revision}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            load("forms/" + f.id + "/owners", {
              revision: f.revision,
              owners: f.items.map((_, i) => Number(data.get("q" + i)) || null),
            });
          }}
        >
          {workers.length > 0 && (
            <div className="apBulk">
              <span>Բոլոր կետերը միանգամից՝</span>
              <select
                defaultValue=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "") return;
                  const form = e.target.form!;
                  form.querySelectorAll<HTMLSelectElement>("select[name^=q]").forEach((s) => (s.value = v === "none" ? "" : v));
                  form.dataset.dirty = "1";
                  e.target.value = "";
                }}
              >
                <option value="">Ընտրել…</option>
                {workers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
                <option value="none">Հանել բոլոր կցումները</option>
              </select>
            </div>
          )}
          <ol className="apItems">
            {f.items.map((q, i) => (
              <li key={i}>
                <span>{q}</span>
                <select name={"q" + i} defaultValue={f.owners[i] || ""} aria-label={"Պատասխանատու՝ " + q}>
                  <option value="">Չկցված</option>
                  {workers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ol>
          <button disabled={busy}>Պահել կցումները</button>
        </form>
      </details>
    );
  };
  if (!forms.length) return <article className="empty">Նախ ստեղծիր կամ ներմուծիր ստուգաթերթերը։</article>;
  return (
    <>
      <p className="apNote">
        Յուրաքանչյուր կետի համար ընտրիր, թե ով է այն լրացնում։ Չկցված կետերը աշխատակիցներին չեն երևում։ Սկսված ստուգաթերթի փոփոխությունները կգործեն
        հաջորդ ստուգումից։
      </p>
      <div className="issueFilters">
        {["", ...groups.map((g) => g.site)].map((k) => (
          <button key={k} aria-pressed={site === k} onClick={() => setSite(k)}>
            {k || "Բոլոր տարածքները"}
          </button>
        ))}
      </div>
      {groups
        .filter((g) => !site || g.site === site)
        .map(({ site: name, list }) => (
          <Section key={name} icon={<Building2 />} title={name}>
            {list.map(card)}
          </Section>
        ))}
      {tests.length > 0 && !site && (
        <Section
          icon={<FlaskConical />}
          title={"Թեստային ձևեր · " + tests.length}
          className="muted"
          actions={
            <button className="ghost" onClick={() => setShowTests(!showTests)}>
              {showTests ? "Թաքցնել" : "Ցույց տալ"}
            </button>
          }
        >
          {showTests && tests.map(card)}
        </Section>
      )}
    </>
  );
}

// ---------- Staff (page 3) ----------
const roleNames = { worker: "Աշխատակից", admin: "Կառավարիչ", reviewer: "Վերահսկող" };
export function StaffPage({ me, users, sites, leads, forms, admin, busy, load }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [newRole, setNewRole] = useState("worker");
  const match = (u) => !q.trim() || (u.name + " " + u.email).toLowerCase().includes(q.trim().toLowerCase());
  const leadIds = new Set((leads || []).map((l) => l.user_id));
  const managers = users.filter((u) => u.role !== "worker").filter(match);
  // Each site has one lead, so appointing a new one replaces the current one.
  const confirmLead = (site, name) => {
    const old = users.find((u) => u.id === (leads || []).find((l) => l.site === site)?.user_id);
    return !old || confirm(`«${site}»\nՀիմա ղեկավարն է՝ ${old.name}\nՆոր ղեկավար՝ ${name}\n\nՓոխարինե՞լ։`);
  };
  const toggleLead = (u) => {
    if (leadIds.has(u.id)) {
      if (confirm(`«${u.site}»\nՂեկավար՝ ${u.name}\n\nՀանե՞լ ղեկավարի դերից։`)) load("section-leads", { site: u.site, user_id: null });
    } else if (confirmLead(u.site, u.name)) load("section-leads", { site: u.site, user_id: u.id });
  };
  const person = (u) => (
    <div className="apPerson" key={u.id + "-" + u.updated_at}>
      <div className="apPersonRow">
        <span className={"avatar av" + (u.id % 4)}>{u.name?.[0]}</span>
        <span className="apMain">
          <strong>
            {u.name}
            {u.id === me.id && <small> (դուք)</small>}
          </strong>
          <small>{u.email}</small>
        </span>
        {leadIds.has(u.id) && (
          <span className="pill t-blue">
            <Crown /> Բաժնի ղեկավար
          </span>
        )}
        <span className="tag">{roleNames[u.role]}</span>
        {admin && u.role === "worker" && u.site && (
          <button type="button" className="ghost" disabled={busy} onClick={() => toggleLead(u)}>
            {leadIds.has(u.id) ? "Հանել ղեկավարի դերից" : "Նշանակել ղեկավար"}
          </button>
        )}
      </div>
      {admin && u.role !== "admin" && (
        <details>
          <summary>Խմբագրել</summary>
          <Profile u={u} self={false} sites={sites} load={load} busy={busy} />
        </details>
      )}
    </div>
  );
  return (
    <>
      <div className="apToolbar">
        <label className="apSearch">
          <Search />
          <input type="search" placeholder="Որոնել անունով կամ էլ․ փոստով…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {admin && (
          <button onClick={() => setAdding(!adding)}>
            <Plus /> Նոր աշխատակից
          </button>
        )}
      </div>
      {admin && adding && (
        <form
          key={users.length}
          className="apCreate"
          onSubmit={(e) => {
            e.preventDefault();
            const d: any = Object.fromEntries(new FormData(e.currentTarget));
            if (d.role === "lead" && !confirmLead(d.site, d.name)) return;
            load("users", d).then((ok) => ok && setNewRole("worker"));
          }}
        >
          <h3>Նոր աշխատակից</h3>
          <input name="name" required placeholder="Անուն" />
          <input name="email" type="email" required placeholder="Էլ․ փոստ" />
          <input name="password" required type="password" minLength={8} placeholder="Գաղտնաբառ (8+)" autoComplete="new-password" />
          <select name="role" aria-label="Դեր" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
            <option value="worker">Աշխատակից</option>
            <option value="lead">Արտադրամասի պետ՝ միայն իր տարածքը</option>
            <option value="reviewer">Վերահսկող՝ բոլոր տարածքները</option>
          </select>
          {newRole !== "reviewer" && (
            <select name="site" required aria-label="Տարածք">
              <option value="">Ընտրել տարածք</option>
              {Array.from(new Set<string>(forms.map((f) => f.site))).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
          <button disabled={busy}>Ստեղծել</button>
        </form>
      )}
      {managers.length > 0 && (
        <Section icon={<ShieldCheck />} title="Կառավարում և վերահսկում" note="Վերահսկողը տեսնում և հաստատում է բոլոր տարածքների ստուգումները։">
          {managers.map(person)}
        </Section>
      )}
      {sites.map((site) => {
        const team = users.filter((u) => u.role === "worker" && u.site === site);
        const shown = team.filter(match).sort((a, b) => Number(leadIds.has(b.id)) - Number(leadIds.has(a.id)) || a.name.localeCompare(b.name));
        if (q && !shown.length) return null;
        return (
          <Section key={site} icon={<Building2 />} title={site} actions={<span className="tag">{team.length} աշխատակից</span>}>
            {shown.length ? shown.map(person) : <p className="apNote">Այս տարածքում աշխատակից դեռ չկա։</p>}
          </Section>
        );
      })}
      {admin && !q && (
        <Section icon={<Crown />} title="Բաժինների ղեկավարներ" className="apLeads">
          <Leads sites={sites} users={users} leads={leads} busy={busy} load={load} />
        </Section>
      )}
      {admin && !q && (
        <Section icon={<TabletSmartphone />} title="Kiosk և PIN կոդեր" className="apKiosk">
          <CardSettings users={users} sites={sites} />
        </Section>
      )}
    </>
  );
}

// ---------- History (page 4) ----------
const tone = { approve: "ok", submit: "blue", return: "warn", issue: "bad", save: "gray" };
export function HistoryPage({ events, person, actions, runs }) {
  const [who, setWho] = useState("");
  const [kind, setKind] = useState("");
  const runInfo = useMemo(() => new Map(runs.map((r) => [r.id, r])), [runs]);
  const people = Array.from(new Set<number>(events.map((e) => e.user_id)));
  const kinds = Array.from(new Set<string>(events.map((e) => e.action)));
  const list = events.filter((e) => (!who || String(e.user_id) === who) && (!kind || e.action === kind));
  const days = Array.from(new Set<string>(list.map((e) => String(e.at).slice(0, 10))));
  if (!events.length) return <article className="empty">Գործողություններ դեռ չկան։</article>;
  return (
    <>
      <div className="apToolbar">
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Աշխատակից">
          <option value="">Բոլոր աշխատակիցները</option>
          {people.map((id) => (
            <option key={id} value={id}>
              {person(id)}
            </option>
          ))}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Գործողություն">
          <option value="">Բոլոր գործողությունները</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {actions[k] || k}
            </option>
          ))}
        </select>
        <small className="apCount">Վերջին {events.length} գործողությունը</small>
      </div>
      {days.map((d) => (
        <Section key={d} icon={<HistoryIcon />} title={d.split("-").reverse().join(".")}>
          {list
            .filter((e) => String(e.at).startsWith(d))
            .map((e) => {
              const r: any = e.run_id ? runInfo.get(e.run_id) : null;
              return (
                <div className="apEvent" key={e.id}>
                  <span className={"dot t-" + (tone[e.action] || "blue")} />
                  <span className="apTime">{String(e.at).slice(11, 16)}</span>
                  <strong>{person(e.user_id)}</strong>
                  <span>{actions[e.action] || "Փոփոխություն"}</span>
                  {e.run_id && <small>{r ? r.site + " · " + r.phase : "#" + e.run_id}</small>}
                </div>
              );
            })}
        </Section>
      ))}
      {!list.length && <article className="empty">Այս ֆիլտրով գործողություն չկա։</article>}
    </>
  );
}

// ---------- My page (page 8) ----------
export function ProfilePage({ me, lead, sites, busy, load }) {
  return (
    <div className="apProfile">
      <div className="apProfileCard">
        <span className={"avatar big av" + (me.id % 4)}>{me.name?.[0]}</span>
        <div>
          <h2>{me.name}</h2>
          <small>{me.email}</small>
          <div className="apTags">
            <span className="tag">{roleNames[me.role]}</span>
            {me.site && <span className="tag">{me.site}</span>}
            {lead && <span className="pill t-blue">Բաժնի ղեկավար</span>}
          </div>
        </div>
      </div>
      <Section icon={<UserCircle />} title="Անձնական տվյալներ և գաղտնաբառ" note="Էլ․ փոստը կամ գաղտնաբառը փոխելիս լրացրու գործող գաղտնաբառը։">
        <Profile key={me.id + me.updated_at} u={me} self={true} sites={sites} load={load} busy={busy} />
      </Section>
    </div>
  );
}

// ---------- Approvals (page 9): the security chief's queue ----------
// Statuses follow the paper form: «Ստուգման ենթակա» (waiting), «Հաստատված է»,
// «Դիտողություն կա» (approved with a remark), or sent back.
// Uses the existing run actions: approve (+ optional feedback) and return.
const answerWord = { yes: "Այո", no: "Ոչ", na: "Չի կիրառվում" };
export function ApprovalsPage({ s, person, load, busy, inspect, issues = [] }) {
  const [site, setSite] = useState("");
  const [remark, setRemark] = useState<{ id: number; mode: string } | null>(null);
  const [text, setText] = useState("");
  const byId = new Map<number, any>();
  [...(s.grid || []), ...(s.runs || [])].forEach((r) => byId.set(r.id, { ...(byId.get(r.id) || {}), ...r }));
  const all = [...byId.values()].filter((r) => r.status === "submitted" && r.author !== s.me.id);
  const sites = Array.from(new Set<string>(all.map((r) => r.site)));
  const queue = all
    .filter((r) => !site || r.site === site)
    .sort((a, b) => String(a.day).localeCompare(String(b.day)) || String(a.submitted).localeCompare(String(b.submitted)));
  const problems = (r) => (r.items || []).map((q, i) => ({ q, i, a: r.answers?.[i] || {} })).filter((x) => x.a.value && x.a.value !== "yes");
  const clean = queue.filter((r) => !problems(r).length);
  // The issue opened from a "No" answer: show whether it is already handled.
  const issueOf = (r, q) => issues.find((x) => x.run_id === r.id && x.question === q);
  const critical = (r) => problems(r).some((x) => x.a.value === "no" && (r.critical || []).includes(x.q));
  const act = (r, action, feedback = "") =>
    load("runs/" + r.id, { action, feedback, answers: r.answers, version: r.version });
  async function approveClean() {
    for (const r of clean) {
      const ok = await act(r, "approve");
      if (!ok) break;
    }
  }
  const today = new Map<string, any[]>();
  queue.forEach((r) => today.set(r.day, [...(today.get(r.day) || []), r]));
  return (
    <>
      <p className="apNote">
        Այստեղ են հաստատման սպասող («Ստուգման ենթակա») ստուգաթերթերը։ Ընտրիր՝ «Հաստատված է», «Դիտողություն կա» (հաստատում մեկնաբանությամբ) կամ
        «Վերադարձնել»՝ ուղղելու համար։
      </p>
      <div className="apToolbar">
        <div className="issueFilters" style={{ margin: 0 }}>
          {["", ...sites].map((k) => (
            <button key={k} aria-pressed={site === k} onClick={() => setSite(k)}>
              {k || "Բոլոր տարածքները"}
              <small>{k ? all.filter((r) => r.site === k).length : all.length}</small>
            </button>
          ))}
        </div>
        {clean.length > 1 && (
          <button disabled={busy} onClick={approveClean} className="apBulkApprove">
            <ShieldCheck /> Հաստատել առանց խնդիրների բոլորը · {clean.length}
          </button>
        )}
      </div>
      {!queue.length && (
        <article className="empty">
          <ShieldCheck /> Հաստատման սպասող ստուգաթերթ չկա։
        </article>
      )}
      {[...today.entries()].map(([day, list]) => (
        <Section key={day} icon={<ClipboardCheck />} title={String(day).split("-").reverse().join(".")} actions={<span className="tag">{list.length}</span>}>
          {list.map((r) => {
            const bad = problems(r);
            const who = r.author || r.assignee;
            return (
              <div key={r.id} className={"apReview" + (critical(r) ? " crit" : bad.some((x) => x.a.value === "no") ? " warn" : "")}>
                <div className="apReviewHead">
                  <span className={"apIcon " + (isClosing(r.phase) ? "dusk" : "dawn")}>
                    <PhaseIcon phase={r.phase} />
                  </span>
                  <span className="apMain">
                    <strong>
                      {r.site} · {r.phase}
                    </strong>
                    <small>
                      {who ? person(who) : "Չկցված"} · հանձնել է {String(r.submitted || "").slice(11, 16)}
                      {r.submitted && r.submitted > r.due ? " · ուշացումով" : ""}
                    </small>
                  </span>
                  <span className={"pill " + (bad.length ? (critical(r) ? "t-bad" : "t-warn") : "t-ok")}>
                    {bad.length ? bad.length + " նշում" : "Բոլորը «Այո»"} · {r.items.length} կետ
                  </span>
                  <button className="ghost" onClick={() => inspect(r)}>
                    Բացել
                  </button>
                </div>
                {bad.length > 0 && (
                  <ul className="apProblems">
                    {bad.map(({ q, i, a }) => (
                      <li key={i} className={a.value === "no" ? "no" : "na"}>
                        <b>{answerWord[a.value]}</b>
                        <span>
                          {i + 1}. {q}
                          {(r.critical || []).includes(q) && <span className="critTag">Կրիտիկական</span>}
                          {a.note && <em>«{a.note}»</em>}
                          {a.value === "no" &&
                            (() => {
                              const iss = issueOf(r, q);
                              if (!iss) return null;
                              return iss.status === "closed" ? (
                                <span className="issueState ok">
                                  ✓ Խնդիրը լուծված է{iss.owner ? " · " + iss.owner : ""}
                                  {iss.resolution ? " · «" + iss.resolution + "»" : ""}
                                </span>
                              ) : (
                                <span className="issueState open">
                                  Խնդիրը {iss.status === "working" ? "ընթացքի մեջ է" : "բաց է"}
                                  {iss.owner ? " · " + iss.owner : ""}
                                </span>
                              );
                            })()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {remark?.id === r.id ? (
                  <div className="apRemark">
                    <textarea
                      autoFocus
                      rows={2}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={remark.mode === "return" ? "Ինչն է պետք ուղղել" : "Դիտողություն (կհաստատվի մեկնաբանությամբ)"}
                    />
                    <div className="apActions">
                      <button className="ghost" onClick={() => setRemark(null)}>
                        Չեղարկել
                      </button>
                      <button
                        disabled={busy || !text.trim()}
                        className={remark.mode === "return" ? "danger" : "warnBtn"}
                        onClick={async () => {
                          if (await act(r, remark.mode === "return" ? "return" : "approve", text.trim())) setRemark(null);
                        }}
                      >
                        {remark.mode === "return" ? "Վերադարձնել" : "Հաստատել դիտողությամբ"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="apActions">
                    <button
                      className="ghost"
                      disabled={busy}
                      onClick={() => {
                        setText("");
                        setRemark({ id: r.id, mode: "return" });
                      }}
                    >
                      Վերադարձնել
                    </button>
                    <button
                      className="warnBtn"
                      disabled={busy}
                      onClick={() => {
                        setText("");
                        setRemark({ id: r.id, mode: "remark" });
                      }}
                    >
                      Դիտողություն կա
                    </button>
                    <button className="okBtn" disabled={busy} onClick={() => act(r, "approve")}>
                      Հաստատված է
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </Section>
      ))}
    </>
  );
}
