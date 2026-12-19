import { ItemPhotos } from "./Kiosk";
import { Kiosk, CardSettings } from "./Kiosk";
import { Workbook } from "./Workbook";
import { Leads, Profile } from "./Panels";
import { useState, useEffect, useRef } from "react";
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
import { Today, ViewSwitch } from "./Today";
import { ChartColumn, Link2, UserCircle, Table2 } from "lucide-react";
const stamp = (v: string) =>
  v?.replace(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}).*$/, "$3.$2.$1 $4");
const actions = {
  card: "Մուտքի քարտը փոփոխվել է",
  save: "Սևագիրը պահպանվել է",
  submit: "Հանձնվել է",
  approve: "Հաստատվել է",
  return: "Վերադարձվել է",
  assign: "Կցումները փոխվել են",
  form: "Ստուգաթերթը պահպանվել է",
  issue: "Խնդիրը թարմացվել է",
  "section-lead": "Ղեկավարը փոխվել է",
  profile: "Անձնական տվյալները փոխվել են",
  "sheet-layout": "Աղյուսակի տեսքը փոխվել է",
};
const roles = {
  worker: "Աշխատակից",
  admin: "Կառավարիչ",
  reviewer: "Վերահսկող",
};
function Week({ days }) {
  const [value, choose] = useState(String(days));
  return (
    <fieldset className="week">
      <legend>Շաբաթվա օրեր</legend>
      <input type="hidden" name="days" value={value} />
      {["Երկ", "Երք", "Չրք", "Հնգ", "Ուրբ", "Շբթ", "Կիր"].map((day, i) => {
        const k = String(i + 1),
          on = value.includes(k);
        return (
          <button
            type="button"
            key={k}
            aria-pressed={on}
            className={on ? "" : "ghost"}
            disabled={on && value.length === 1}
            onClick={() =>
              choose(
                on
                  ? value.replace(k, "")
                  : (value + k).split("").sort().join(""),
              )
            }
          >
            {day}
          </button>
        );
      })}
    </fieldset>
  );
}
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
const routes = [
  "today",
  "issues",
  "templates",
  "staff",
  "history",
  "summary",
  "assignments",
  "month",
  "profile",
];
function routeState(user, page, day, id = null) {
  return { user, page, day, id, management: true };
}
function address({ page, id }) {
  return "#/" + routes[page] + (id ? "/inspection/" + id : "");
}
function allowed(user, lead, i) {
  return (
    !!routes[i] &&
    (i === 6
      ? user.role === "admin"
      : user.role !== "worker" ||
        [0, 1, 5, 7, 8].includes(i) ||
        (lead && i === 3))
  );
}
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
  ChartColumn,
  Link2,
  Table2,
  UserCircle,
];
const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
const emptyQuery = { site: "", phase: "", search: "", metric: 0 };
// Restore only pages reached through the explicit management entrance.
// Shared devices must not reopen an old dashboard at the public root.
const initial = history.state;
if (
  sessionStorage.token &&
  (!initial?.management || location.hash !== address(initial))
) {
  const previous = sessionStorage.token;
  sessionStorage.removeItem("token");
  history.replaceState(null, "", location.pathname);
  fetch("/api/logout", {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: "Bearer " + previous,
    },
  }).catch(() => {});
}
function App() {
  const [manage, manageMode] = useState(false);
  useEffect(() => {
    const sync = () => manageMode(location.hash === "#/manage");
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const [query, setQuery] = useState(emptyQuery);

  const [s, set] = useState<any>(),
    [page, go] = useState(0),
    [run, open] = useState<any>(),
    [ans, edit] = useState<any[]>([]),
    [err, msg] = useState(""),
    [busy, wait] = useState(false),
    [form, pick] = useState<any>(),
    [dark, theme] = useState(false);
  async function api(path, data?, signal?: AbortSignal) {
    const res = await fetch("/api/" + path, {
      signal,
      cache: "no-store",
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
      if (path !== "login") manageMode(false);
      if (path !== "login") history.replaceState(null, "", location.pathname);
      set(undefined);
      open(null);
      go(0);
      setQuery(emptyQuery);
    }
    const o = await res.json();
    if (!res.ok)
      throw Error(
        /[Ա-ֆ]/.test(o.message)
          ? o.message
          : {
              401: "Մուտքի տվյալները սխալ են կամ կապի ժամկետն ավարտվել է։",
              403: "Մուտքն արգելված է։",
              409: "Տվյալները փոխվել են։ Թարմացրու էջը։",
              422: "Ստուգիր լրացված դաշտերը։",
              429: "Մի փոքր սպասիր և կրկին փորձիր։",
            }[res.status] || "Չհաջողվեց կատարել գործողությունը։",
      );
    return o;
  }
  async function load(path = "", data?, day = s?.day) {
    wait(true);
    msg("");
    try {
      if (path) {
        let o = await api(path, data);
        if (
          path === "sheet-layout" ||
          path.startsWith("users/") ||
          path === "section-leads"
        )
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
          manageMode(false);
          history.replaceState(null, "", location.pathname);
          set(undefined);
          go(0);
          setQuery(emptyQuery);
          open(null);
          pick(null);
          return;
        }
      }
      set(await api("state" + (day ? "?day=" + day : "")));
      disconnected(false);
      document
        .querySelectorAll("form[data-dirty]")
        .forEach((f) => f.removeAttribute("data-dirty"));
      if (run && history.state?.id === run.id) history.back();
      else open(null);
      pick(null);
      return true;
    } catch (e) {
      msg(
        /[Ա-ֆ]/.test(e.message) ? e.message : "Չհաջողվեց կապվել սերվերի հետ։",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (sessionStorage.token) {
      const entry = history.state;
      const day = entry?.day;
      api("state" + (day ? "?day=" + encodeURIComponent(day) : ""))
        .then((snapshot) => {
          if (
            entry?.user === snapshot.me.id &&
            allowed(snapshot.me, snapshot.lead, entry.page)
          ) {
            go(entry.page);
            const row = (entry.page === 0 ? snapshot.runs : snapshot.grid).find(
              (x) => x.id === entry.id,
            );
            if (row) {
              open(row);
              edit(
                row.answers || row.items.map(() => ({ value: null, note: "" })),
              );
            } else if (entry.id) {
              const list = routeState(snapshot.me.id, entry.page, snapshot.day);
              history.replaceState(list, "", address(list));
            }
          } else history.replaceState(null, "", location.pathname);
          set(snapshot);
        })
        .catch(() => msg("Չհաջողվեց բեռնել էջը։"));
    }
  }, []);
  useEffect(() => {
    if (!s) return;
    const entry = history.state;
    if (entry?.user !== s.me.id) {
      const start = routeState(s.me.id, 0, s.day);
      history.replaceState(start, "", address(start));
    } else if (entry.day !== s.day && !entry.id) {
      history.replaceState({ ...entry, day: s.day }, "");
    }
    const back = async () => {
      const dest = history.state;
      if (dest?.user !== s.me.id || !allowed(s.me, s.lead, dest.page)) {
        const home = routeState(s.me.id, 0, s.day);
        history.replaceState(home, "", address(home));
        go(0);
        open(null);
        pick(null);
        return;
      }
      pick(null);
      msg("");
      open(null);
      go(dest.page);
      let snapshot = s;
      if (dest.day !== s.day) {
        try {
          snapshot = await api("state?day=" + encodeURIComponent(dest.day));
          if (
            location.hash !== address(dest) ||
            history.state?.user !== s.me.id
          )
            return;
          set(snapshot);
        } catch {
          msg("Չհաջողվեց բեռնել ընտրված օրը։");
          return;
        }
      }
      if (dest.id) {
        const row = (dest.page === 0 ? snapshot.runs : snapshot.grid).find(
          (x) => x.id === dest.id,
        );
        if (row) {
          open(row);
          edit(row.answers || row.items.map(() => ({ value: null, note: "" })));
        } else {
          const list = routeState(s.me.id, dest.page, snapshot.day);
          history.replaceState(list, "", address(list));
          msg("Ստուգաթերթն այլևս հասանելի չէ։");
        }
      }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [s]);
  const lastPage = useRef(page);
  const [offline, disconnected] = useState(false);
  useEffect(() => {
    if (!s || busy || run || form) return;
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (
        document.hidden ||
        pending ||
        document.querySelector(".wbEditor, details[open], form[data-dirty]")
      )
        return;
      pending = true;
      try {
        const day = s.day === s.today ? "" : "?day=" + s.day;
        const next = await api("state" + day, undefined, controller.signal);
        if (
          !controller.signal.aborted &&
          !document.querySelector("form[data-dirty],.wbEditor,details[open]")
        ) {
          set(next);
          disconnected(false);
        }
      } catch {
        if (!controller.signal.aborted) disconnected(true);
      } finally {
        pending = false;
      }
    }
    if (lastPage.current !== page) {
      lastPage.current = page;
      if (page !== 0) refresh();
    }
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [s?.me.id, s?.day, s?.today, page, busy, run, form]);
  const alert = err && (
    <p role="alert" onClick={() => msg("")}>
      {err} ×
    </p>
  );
  if (!s && !manage)
    return sessionStorage.token ? (
      <div className="login">{err || "Բեռնվում է…"}</div>
    ) : (
      <Kiosk
        admin={() => {
          history.pushState(null, "", "#/manage");
          manageMode(true);
        }}
      />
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
          <button
            type="button"
            className="ghost"
            onClick={() => history.back()}
          >
            ← Բաժիններ
          </button>
          <h1>Կառավարում</h1>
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
  const person = (id) =>
    id === me.id ? me.name : users.find((u) => u.id === id)?.name || "#" + id;
  const navigate = (target) => {
    if (!allowed(me, s.lead, target)) return;
    if (target !== page || run) {
      const dest = routeState(me.id, target, s.day);
      history.pushState(dest, "", address(dest));
    }
    if (target === 0) {
      setQuery(emptyQuery);
      load("", null, null);
    }
    go(target);
    open(null);
    pick(null);
    msg("");
  };
  const inspect = (r) => {
    const dest = routeState(me.id, page, s.day, r.id);
    history.pushState(dest, "", address(dest));
    open(r);
    edit(r.answers || r.items.map(() => ({ value: null, note: "" })));
  };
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
    me.role === "worker" &&
    run.assignee === me.id &&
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
        {run && (
          <button
            className="active"
            aria-current="page"
            onClick={() => window.scrollTo(0, 0)}
          >
            <ClipboardCheck />
            Ստուգաթերթ · {run.phase}
          </button>
        )}
        {menu.map((name, i) => {
          if (i === 7) return null;
          let Icon = icons[i];
          return (
            allowed(me, s.lead, i) && (
              <button
                key={i}
                aria-current={
                  !run && (page === i || (page === 7 && i === 0))
                    ? "page"
                    : undefined
                }
                className={
                  !run && (page === i || (page === 7 && i === 0))
                    ? "active"
                    : ""
                }
                onClick={() => navigate(i)}
              >
                <Icon />
                {name}
              </button>
            )
          );
        })}
        <button onClick={() => load("logout", {})}>
          <LogOut />
          Ելք դեպի բաժիններ
        </button>
      </aside>
      <main
        className={run ? "inspection" : "screen screen" + page}
        onInput={(e) => {
          const f = (e.target as HTMLElement).closest("form");
          if (f) f.dataset.dirty = "1";
        }}
      >
        {offline && (
          <p role="alert">Կապը ընդհատվել է։ Տվյալները կարող են հին լինել։</p>
        )}
        <header>
          <div className="crumb">
            {[0, 7].includes(page) && !run ? (
              <ViewSwitch month={page === 7} change={navigate} busy={busy} />
            ) : run ? (
              (page === 7 ? "Ամսական աղյուսակ" : menu[page]) + " / Ստուգաթերթ"
            ) : (
              menu[page]
            )}
          </div>
          <button
            onClick={() => {
              navigate(8);
            }}
          >
            {me.name}
            {s.lead ? " · Բաժնի ղեկավար" : ""}
          </button>
          <button title="Փոխել գունային ռեժիմը" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button title="Թարմացնել" disabled={busy} onClick={() => load()}>
            <RefreshCw />
          </button>
        </header>
        {alert}
        {run ? (
          <section>
            <button className="ghost" onClick={() => history.back()}>
              <ArrowLeft />
              Վերադառնալ
            </button>
            <h1>
              {run.site} · {run.phase}
            </h1>
            <p>
              {stamp(run.due)} · {labels[run.status]} Պատասխանատու՝{" "}
              {run.assignee ? person(run.assignee) : "Չկցված"}
            </p>
            {!editable && (
              <p className="tag">
                Միայն դիտում ·{" "}
                {run.assignee
                  ? "Լրացնում է նշանակված պատասխանատուն։"
                  : "Նախ անհրաժեշտ է նշանակել պատասխանատու։"}
              </p>
            )}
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
                  {!editable ? (
                    <span className="tag">
                      {{ yes: "Այո", no: "Ոչ", na: "Չի կիրառվում" }[
                        ans[i].value
                      ] || "Չլրացված"}
                    </span>
                  ) : (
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
                  )}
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
            {![0, 5, 7].includes(page) && <h1>{menu[page]}</h1>}
            {page === 0 && (
              <Today
                s={s}
                person={person}
                load={load}
                busy={busy}
                report={report}
                inspect={inspect}
                labels={labels}
                query={query}
                setQuery={setQuery}
              />
            )}
            {page === 1 &&
              (!issues.length ? (
                <article className="empty">Գրանցված խնդիր չկա։</article>
              ) : (
                issues.map((i) => (
                  <article
                    className="issueCard"
                    key={i.id + "-" + i.updated_at}
                  >
                    <h3>
                      #{i.id} <span className="tag">{labels[i.status]}</span>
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
                <div className="catalog">
                  <article className="templates">
                    <div className="row">
                      <strong>Ստուգաթերթեր · {forms.length}</strong>
                      {admin && (
                        <button
                          onClick={() => pick({ items: [], days: "12345" })}
                        >
                          + Ավելացնել
                        </button>
                      )}
                    </div>
                    {forms.map((f) => (
                      <button
                        className="task"
                        aria-pressed={form?.id === f.id}
                        key={f.id}
                        onClick={() => pick(f)}
                      >
                        <ClipboardCheck />
                        <div>
                          {f.site}
                          <small>
                            {f.phase} · {f.deadline}
                          </small>
                        </div>
                        <span className="tag">{f.items.length} կետ</span>
                      </button>
                    ))}
                  </article>
                  {!form && (
                    <article className="empty">
                      <ClipboardCheck />
                      Ընտրիր ստուգաթերթը՝ մանրամասները տեսնելու համար։
                    </article>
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
                      <h3>
                        {form.id
                          ? form.site + " · " + form.phase
                          : "Նոր ստուգաթերթ"}
                      </h3>
                      <fieldset disabled={!admin} className="editGrid">
                        <label>
                          Տարածք
                          <input
                            name="site"
                            required
                            defaultValue={form.site}
                            readOnly={!!form.id}
                          />
                        </label>
                        <label>
                          Փուլ
                          <input
                            name="phase"
                            required
                            defaultValue={form.phase}
                            readOnly={!!form.id}
                          />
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
                          <textarea
                            rows={10}
                            name="items"
                            defaultValue={form.items.join("\n")}
                            required
                          />
                        </label>
                      </fieldset>
                      {admin && form.id && <ItemPhotos form={form} />}
                      {admin && (
                        <button disabled={busy}>
                          Պահել հաջորդ ստուգումների համար
                        </button>
                      )}
                    </form>
                  )}
                </div>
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
            {(page === 7 || page === 5) && (
              <Workbook
                key={page}
                summary={page === 5}
                navigate={navigate}
                s={s}
                busy={busy}
                load={load}
                person={person}
                labels={labels}
                inspect={(r, i) => {
                  inspect(r);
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
                {admin && <CardSettings users={users} sites={sites} />}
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
                    <div className="staff">
                      <UserCircle />
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                      {u.site}
                      <span className="tag">{roles[u.role]}</span>
                    </div>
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
            {page === 4 && !s.events.length && (
              <article className="empty">Գործողություններ դեռ չկան։</article>
            )}
            {page === 4 &&
              s.events.map((e) => (
                <article key={e.id}>
                  <div className="staff">
                    <History />
                    <strong>{person(e.user_id)}</strong>
                    {actions[e.action] || "Փոփոխություն"}{" "}
                    {e.run_id ? "#" + e.run_id : ""}
                    <small>{stamp(e.at)}</small>
                  </div>
                </article>
              ))}
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
