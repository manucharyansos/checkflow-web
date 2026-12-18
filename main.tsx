import { Grid, Leads, Profile } from "./Panels";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Check,
  Users,
  ClipboardCheck,
  TriangleAlert,
  History,
  LogOut,
  Sun,
  Moon,
  RefreshCw,
  Building2,
  Clock,
  ArrowLeft,
  Download,
} from "lucide-react";
import "./style.css";
const labels = {
  pending: "Սպասում է",
  draft: "Սևագիր",
  submitted: "Ստուգման մեջ",
  approved: "Հաստատված",
  returned: "Վերադարձված",
  open: "Բաց",
  working: "Ընթացքի մեջ",
  closed: "Լուծված",
};
const menu = [
  "Այսօր",
  "Խնդիրներ",
  "Ստուգաթերթեր",
  "Աշխատակիցներ",
  "Պատմություն",
  "Ամփոփագիր",
  "Կցումներ",
  "Աղյուսակ",
  "Իմ էջը",
];
const icons = [
  House,
  TriangleAlert,
  ClipboardCheck,
  Users,
  History,
  ClipboardCheck,
  Users,
  ClipboardCheck,
  Users,
];
const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
function App() {
  const [s, set] = useState<any>(),
    [page, go] = useState(7),
    [run, open] = useState<any>(),
    [ans, edit] = useState<any[]>([]),
    [err, msg] = useState(""),
    [busy, wait] = useState(false),
    [form, pick] = useState<any>(),
    [dark, theme] = useState(false);
  async function api(path, data?) {
    const res = await fetch("/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: "Bearer " + (sessionStorage.token || ""),
      },
      body: JSON.stringify(data),
    });
    if (res.status === 401) {
      pick(null);
      edit([]);
      sessionStorage.removeItem("token");
      set(undefined);
      open(null);
      go(7);
    }
    const o = await res.json();
    if (!res.ok) throw Error(o.message || "Սխալ");
    return o;
  }
  async function load(path = "", data?, day = s?.day) {
    wait(true);
    msg("");
    try {
      if (path) {
        let o = await api(path, data);
        if (path.startsWith("users/") || path === "section-leads")
          msg("Փոփոխությունները պահպանվել են։");
        if (path.endsWith("/owners"))
          msg(
            o.today
              ? "Պահված է։ Այսօրվա կետերը վերաբաշխվեցին։"
              : "Պահված է։ Կգործի հաջորդ ստուգումից։",
          );
        if (path === "login") sessionStorage.token = o.token;
        if (path === "logout") {
          sessionStorage.removeItem("token");
          set(undefined);
          go(7);
          open(null);
          pick(null);
          return;
        }
      }
      set(await api("state" + (day ? "?day=" + day : "")));
      open(null);
      pick(null);
    } catch (e) {
      msg(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (sessionStorage.token) load();
  }, []);
  const alert = err && (
    <p role="alert" onClick={() => msg("")}>
      {err} ×
    </p>
  );
  if (!s)
    return (
      <div className="login">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load("login", values(e));
          }}
        >
          <h2>
            <b>✓</b> CheckFlow
          </h2>
          <h1>Մուտք</h1>
          <input name="email" type="email" placeholder="Էլ․ փոստ" required />
          <input
            name="password"
            type="password"
            placeholder="Գաղտնաբառ"
            required
          />
          {alert}
          <button disabled={busy}>Մուտք գործել</button>
        </form>
      </div>
    );
  let { me, runs, issues, forms, users } = s,
    admin = me.role === "admin",
    mgr = me.role !== "worker";
  const sites = Array.from(new Set<string>(forms.map((f) => f.site)));
  const person = (id) => users.find((u) => u.id === id)?.name || "#" + id;
  const change = (i, obj) =>
    edit(ans.map((a, j) => (i === j ? { ...a, ...obj } : a)));
  const send = (action, feedback = "") =>
    load("runs/" + run.id, {
      action,
      feedback,
      answers: ans,
      version: run.version,
    });
  const editable =
    run &&
    ["pending", "draft", "returned"].includes(run.status) &&
    ((!run.assignee && mgr && page !== 7) || run.assignee === me.id) &&
    (!run.author || run.author === me.id);
  function report() {
    const csv = [
      ["Տարածք", "Փուլ", "Վիճակ", "Ժամկետ", "Հանձնում", "Պատասխանատու"],
      ...runs.map((r) => [
        r.site,
        r.phase,
        labels[r.status],
        r.due,
        r.submitted,
        r.author || r.assignee ? person(r.author || r.assignee) : "",
      ]),
    ]
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v ?? "")
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv" }),
    );
    a.download = s.day + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className={dark ? "layout dark" : "layout"}>
      <aside>
        <h2>
          <b>✓</b> CheckFlow
        </h2>
        {menu.map((name, i) => {
          let Icon = icons[i];
          return (
            (i === 6
              ? admin
              : mgr || i < 2 || i >= 7 || (s.lead && [3, 5].includes(i))) && (
              <button
                key={i}
                className={page === i ? "active" : ""}
                onClick={() => {
                  go(i);
                  open(null);
                  pick(null);
                  msg("");
                }}
              >
                <Icon />
                {name}
              </button>
            )
          );
        })}
        <button onClick={() => load("logout", {})}>
          <LogOut />
          Ելք
        </button>
      </aside>
      <main>
        <header>
          <button
            onClick={() => {
              open(null);
              go(8);
            }}
          >
            {me.name}
            {s.lead ? " · Սեկցիայի ղեկավար" : ""}
          </button>
          <button onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button disabled={busy} onClick={() => load()}>
            <RefreshCw />
          </button>
        </header>
        {alert}
        {run ? (
          <section>
            <button className="ghost" onClick={() => open(null)}>
              <ArrowLeft />
              Վերադառնալ
            </button>
            <h1>
              {run.site} · {run.phase}
            </h1>
            <p>
              {run.due} · {labels[run.status]}{" "}
              {run.author && person(run.author)}
            </p>
            {run.feedback && <p>{run.feedback}</p>}
            <progress
              max={ans.length}
              value={ans.filter((a) => a.value).length}
            />
            {run.items.map((q, i) => (
              <article id={"item-" + i} key={i}>
                <div className="row">
                  <strong>
                    {i + 1}. {q}
                  </strong>
                  <div className="row">
                    {["yes", "no", "na"].map((v, j) => (
                      <button
                        disabled={!editable}
                        key={v}
                        className={ans[i].value === v ? v : "ghost"}
                        onClick={() => change(i, { value: v })}
                      >
                        {["Այո", "Ոչ", "Չի կիրառվում"][j]}
                      </button>
                    ))}
                  </div>
                </div>
                {["no", "na"].includes(ans[i].value) && (
                  <textarea
                    required
                    readOnly={!editable}
                    placeholder={
                      ans[i].value === "no"
                        ? "Նկարագրիր խնդիրը"
                        : "Հիմնավորիր բացառությունը"
                    }
                    value={ans[i].note || ""}
                    onChange={(e) => change(i, { note: e.target.value })}
                  />
                )}
              </article>
            ))}
            {editable && (
              <footer>
                <button
                  className="ghost"
                  disabled={busy}
                  onClick={() => send("save")}
                >
                  Պահել սևագիրը
                </button>
                <button
                  disabled={
                    busy ||
                    ans.some(
                      (a) => !a.value || (a.value !== "yes" && !a.note?.trim()),
                    )
                  }
                  onClick={() => send("submit")}
                >
                  Ուղարկել հաստատման
                </button>
              </footer>
            )}
            {mgr && run.status === "submitted" && run.author !== me.id && (
              <footer>
                <button
                  disabled={busy}
                  className="ghost"
                  onClick={() => {
                    let t = prompt("Վերադարձի պատճառը");
                    if (t) send("return", t);
                  }}
                >
                  Վերադարձնել
                </button>
                <button disabled={busy} onClick={() => send("approve")}>
                  Հաստատել
                </button>
              </footer>
            )}
          </section>
        ) : (
          <>
            <div className="row">
              <h1>{page ? menu[page] : "Ստուգումներ"}</h1>
              {page === 0 && (
                <div className="row">
                  <input
                    type="date"
                    value={s.day}
                    onChange={(e) => load("", null, e.target.value)}
                  />
                  <button title="CSV" onClick={report}>
                    <Download />
                  </button>
                </div>
              )}
            </div>
            {page === 0 && (
              <>
                <div className="stats">
                  {[
                    runs.length,
                    runs.filter((r) =>
                      ["approved", "submitted"].includes(r.status),
                    ).length,
                    runs.filter((r) => r.late).length,
                  ].map((n, i) => (
                    <article id={"item-" + i} key={i}>
                      {[<ClipboardCheck />, <Check />, <Clock />][i]}
                      <h2>{n}</h2>
                      {["Ընդամենը", "Հանձնված", "Ուշացած"][i]}
                    </article>
                  ))}
                </div>
                {!runs.length && <p>Այս օրվա համար ստուգումներ չկան։</p>}
                {Array.from(new Set<string>(runs.map((r) => r.site))).map(
                  (site) => (
                    <article key={site}>
                      <h3>
                        <Building2 />
                        {site}
                      </h3>
                      {runs
                        .filter((r) => r.site === site)
                        .map((r) => (
                          <button
                            key={r.id}
                            className="task"
                            onClick={() => {
                              open(r);
                              edit(
                                r.answers ||
                                  r.items.map(() => ({
                                    value: null,
                                    note: "",
                                  })),
                              );
                            }}
                          >
                            {r.phase}{" "}
                            {(mgr || s.lead) && (
                              <small>
                                {r.assignee
                                  ? person(r.assignee)
                                  : r.author
                                    ? person(r.author)
                                    : "Չկցված"}
                              </small>
                            )}
                            <small>{r.due.slice(11, 16)}</small>
                            <span className={r.status}>
                              {labels[r.status]}
                            </span>{" "}
                            ›
                          </button>
                        ))}
                    </article>
                  ),
                )}
              </>
            )}
            {page === 1 &&
              (!issues.length ? (
                <p>Գրանցված խնդիր չկա։</p>
              ) : (
                issues.map((i) => (
                  <article key={i.id}>
                    <h3>
                      #{i.id} · {labels[i.status]}
                    </h3>
                    {i.question}
                    <p>{i.note}</p>
                    {mgr ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          load("issues/" + i.id, values(e));
                        }}
                      >
                        <input
                          name="owner"
                          required
                          defaultValue={i.owner}
                          placeholder="Պատասխանատու"
                        />
                        <select name="status" defaultValue={i.status}>
                          {["open", "working", "closed"].map((k) => (
                            <option value={k} key={k}>
                              {labels[k]}
                            </option>
                          ))}
                        </select>
                        <input
                          name="resolution"
                          placeholder="Լուծում"
                          defaultValue={i.resolution}
                        />
                        <button disabled={busy}>Պահել</button>
                      </form>
                    ) : (
                      i.resolution
                    )}
                  </article>
                ))
              ))}
            {page === 2 && (
              <>
                {forms.map((f) => (
                  <button className="task" key={f.id} onClick={() => pick(f)}>
                    {f.site} · {f.phase} <small>{f.items.length} կետ</small>
                  </button>
                ))}
                {admin && (
                  <button onClick={() => pick({ items: [], days: "12345" })}>
                    + Ավելացնել
                  </button>
                )}
                {form && (
                  <form
                    key={form.id || 0}
                    onSubmit={(e) => {
                      e.preventDefault();
                      let d = values(e);
                      load("forms", {
                        ...d,
                        items: String(d.items).split("\n").filter(Boolean),
                      });
                    }}
                  >
                    Տարածք
                    <input
                      name="site"
                      required
                      defaultValue={form.site}
                      readOnly={!!form.id}
                    />
                    Փուլ
                    <input
                      name="phase"
                      required
                      defaultValue={form.phase}
                      readOnly={!!form.id}
                    />
                    Շաբաթվա օրեր (1–7, երկուշաբթիից)
                    <input name="days" defaultValue={form.days} required />
                    Վերջնաժամկետ
                    <input
                      type="time"
                      name="deadline"
                      defaultValue={form.deadline}
                      required
                    />
                    Մեկ տողում մեկ հարց
                    <textarea
                      rows={10}
                      name="items"
                      defaultValue={form.items.join("\n")}
                      required
                    />
                    {admin && (
                      <button disabled={busy}>
                        Պահել հաջորդ ստուգումների համար
                      </button>
                    )}
                  </form>
                )}
              </>
            )}
            {page === 6 && admin && (
              <>
                <p>
                  Բացման և փակման կետերը կցիր առանձին։ Չկցված կետերը
                  աշխատակիցներին չեն երևում։ Սկսված ստուգաթերթի փոփոխությունները
                  կգործեն հաջորդ ստուգումից։
                </p>
                {!forms.length && (
                  <article>Նախ ստեղծիր կամ ներմուծիր ստուգաթերթերը։</article>
                )}
                {forms.map((f) => {
                  const workers = users.filter(
                    (u) => u.role === "worker" && u.site === f.site,
                  );
                  return (
                    <details key={f.id}>
                      <summary>
                        {f.site} · {f.phase} — {f.owners.filter(Boolean).length}
                        /{f.items.length}
                      </summary>
                      {!workers.length && (
                        <p>
                          «Աշխատակիցներ» բաժնում այս տարածքի համար աշխատակից
                          ավելացրու։
                        </p>
                      )}
                      <form
                        key={f.revision}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const data = new FormData(e.currentTarget);
                          load("forms/" + f.id + "/owners", {
                            revision: f.revision,
                            owners: f.items.map(
                              (_, i) => Number(data.get("q" + i)) || null,
                            ),
                          });
                        }}
                      >
                        {f.items.map((q, i) => (
                          <label key={i}>
                            {i + 1}. {q}
                            <select
                              name={"q" + i}
                              defaultValue={f.owners[i] || ""}
                            >
                              <option value="">Չկցված</option>
                              {workers.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name} · {u.email}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                        <button disabled={busy}>Պահել կցումները</button>
                      </form>
                    </details>
                  );
                })}
              </>
            )}
            {page === 7 && (
              <Grid
                s={s}
                busy={busy}
                load={load}
                person={person}
                labels={labels}
                inspect={(r, i) => {
                  open(r);
                  edit(
                    r.answers || r.items.map(() => ({ value: null, note: "" })),
                  );
                  requestAnimationFrame(() =>
                    document
                      .getElementById("item-" + i)
                      ?.scrollIntoView({ block: "center" }),
                  );
                }}
              />
            )}
            {page === 8 && (
              <Profile
                key={me.id + me.updated_at}
                u={me}
                self={true}
                sites={sites}
                load={load}
                busy={busy}
              />
            )}
            {page === 3 && (
              <>
                {admin && (
                  <Leads
                    sites={sites}
                    users={users}
                    leads={s.leads}
                    busy={busy}
                    load={load}
                  />
                )}
                {users.map((u) => (
                  <article key={u.id}>
                    {u.name} · {u.email} · {u.site || u.role}
                    {admin && u.role !== "admin" && (
                      <details key={u.updated_at}>
                        <summary>Խմբագրել</summary>
                        <Profile
                          u={u}
                          self={false}
                          sites={sites}
                          load={load}
                          busy={busy}
                        />
                      </details>
                    )}
                  </article>
                ))}
                {admin && (
                  <form
                    key={users.length}
                    onSubmit={(e) => {
                      e.preventDefault();
                      load("users", values(e));
                    }}
                  >
                    <h3>Նոր աշխատակից</h3>
                    <input name="name" required placeholder="Անուն" />
                    <input
                      name="email"
                      type="email"
                      required
                      placeholder="Էլ․ փոստ"
                    />
                    <input
                      name="password"
                      required
                      type="password"
                      minLength={8}
                      placeholder="Գաղտնաբառ (8+)"
                    />
                    <select name="role">
                      <option value="worker">Աշխատակից</option>
                      <option value="reviewer">
                        Վերահսկող՝ բոլոր տարածքները
                      </option>
                    </select>
                    <select name="site">
                      <option value="">Ընտրել տարածք</option>
                      {Array.from(
                        new Set<string>(forms.map((f) => f.site)),
                      ).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    <button disabled={busy}>Ստեղծել</button>
                  </form>
                )}
              </>
            )}
            {page === 5 && (
              <>
                <input
                  type="month"
                  value={s.day.slice(0, 7)}
                  onChange={(e) =>
                    e.target.value && load("", null, e.target.value + "-01")
                  }
                />
                <p>Հաշվարկը ներառում է ամսվա ստեղծված ստուգաթերթերը։</p>
                {s.month.map((m, i) => (
                  <article id={"item-" + i} key={i}>
                    <h3>
                      {m.site} · {m.phase}
                    </h3>
                    <strong>
                      Հանձնված՝ {m.sent} / {m.planned} ({m.percent}%)
                    </strong>
                    <progress value={m.sent} max={m.planned} />
                    <p>
                      Հաստատված՝ {m.approved} · «Ոչ»՝ {m.no} · Չի կիրառվում՝{" "}
                      {m.na}
                    </p>
                  </article>
                ))}
              </>
            )}
            {page === 4 &&
              s.events.map((e) => (
                <article key={e.id}>
                  {e.at} · {person(e.user_id)} · {e.action} #{e.run_id}
                </article>
              ))}
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
