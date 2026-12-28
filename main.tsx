import { apiUrl } from "./api";
import { ItemPhotos } from "./Kiosk";
import { Kiosk, CardSettings } from "./Kiosk";
import { Workbook } from "./Workbook";
import { TemplatesPage, AssignPage, StaffPage, HistoryPage, ProfilePage, ApprovalsPage } from "./AdminPages";
import { useState, useEffect, useRef, Fragment } from "react";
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
import logo from "./logo.png";
import "./style.css";
import { Today, ViewSwitch, Issues } from "./Today";
import { ChartColumn, Link2, UserCircle, Table2, Menu, X, ShieldCheck } from "lucide-react";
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
  "approvals",
];
function routeState(user, page, day, id = null) {
  return { user, page, day, id, management: true };
}
function address({ page, id }) {
  return "/manage/" + routes[page] + (id ? "/inspection/" + id : "");
}
function allowed(user, lead, i) {
  // The security chief (reviewer) works with approvals and issues, not with setup pages.
  if (user.role === "reviewer" && [2, 3].includes(i)) return false;
  return (
    !!routes[i] &&
    (i === 6
      ? user.role === "admin"
      : user.role !== "worker" ||
        [0, 1, 5, 7, 8].includes(i) ||
        (lead && [3, 9].includes(i)))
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
  "Հաստատումներ",
];
// Sidebar groups: daily work, setup, other. Same pages and permissions as before.
const menuGroups: [string, number[]][] = [
  ["Ամենօրյա", [0, 9, 1, 5]],
  ["Կարգավորումներ", [2, 6, 3]],
  ["Այլ", [4, 8]],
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
  ShieldCheck,
];
const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
const emptyQuery = { site: "", phase: "", search: "", metric: 0 };
// Restore only pages reached through the explicit management entrance.
// Shared devices must not reopen an old dashboard at the public root.
// Clean addresses (no "#"). Old "#/..." links and stray paths start at the kiosk.
// Admin pages live under /manage/… so they never collide with source files in the dev server.
if (location.hash.startsWith("#/")) {
  const old = location.hash.slice(1);
  history.replaceState(history.state, "", routes.includes(old.split("/")[1]) ? "/manage" + old : "/");
}
if (!sessionStorage.token && location.pathname !== "/") history.replaceState(null, "", "/");
const initial = history.state;
if (
  sessionStorage.token &&
  (!initial?.management || location.pathname !== address(initial))
) {
  const previous = sessionStorage.token;
  sessionStorage.removeItem("token");
  history.replaceState(null, "", "/");
  fetch(apiUrl("logout"), {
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
    const sync = () => manageMode(location.pathname === "/manage");
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const [query, setQuery] = useState(emptyQuery);

  const [s, set] = useState<any>(),
    [page, go] = useState(0),
    [run, open] = useState<any>(),
    [ans, edit] = useState<any[]>([]),
    [err, setErr] = useState(""),
    [good, setGood] = useState(false),
    [busy, wait] = useState(false),
    [form, pick] = useState<any>(),
    [dark, theme] = useState(false),
    [nav, showNav] = useState(false);
  const msg = (text: string, ok = false) => {
    setErr(text);
    setGood(ok);
  };
  async function api(path, data?, signal?: AbortSignal) {
    const res = await fetch(apiUrl(path), {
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
      if (path !== "login") history.replaceState(null, "", "/");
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
        // A section lead is a worker of that site plus the lead assignment.
        const lead = path === "users" && data?.role === "lead";
        let o = await api(path, lead ? { ...data, role: "worker" } : data);
        if (lead)
          try {
            await api("section-leads", { site: data.site, user_id: o.id });
            msg("Ղեկավարը ստեղծվել և նշանակվել է։", true);
          } catch {
            msg(
              "Աշխատակիցը ստեղծվել է, բայց ղեկավար չի նշանակվել։ Սեղմիր նրա անվան կողքի «Նշանակել ղեկավար» կոճակը։",
            );
          }
        if (
          path === "sheet-layout" ||
          path.startsWith("users/") ||
          path === "section-leads"
        )
          msg("Փոփոխությունները պահպանվել են։", true);
        if (path.endsWith("/owners"))
          msg(
            o.today
              ? "Պահված է։ Այսօրվա կետերը վերաբաշխվեցին։"
              : "Պահված է։ Կգործի հաջորդ ստուգումից։",
            true,
          );
        if (path === "login") sessionStorage.token = o.token;
        if (path === "logout") {
          sessionStorage.removeItem("token");
          manageMode(false);
          history.replaceState(null, "", "/");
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
          } else history.replaceState(null, "", "/");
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
            location.pathname !== address(dest) ||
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
    <p role={good ? "status" : "alert"} className={good ? "okMsg" : undefined} onClick={() => msg("")}>
      {err} ×
    </p>
  );
  if (!s && !manage)
    return sessionStorage.token ? (
      <div className="login">{err || "Բեռնվում է…"}</div>
    ) : (
      <Kiosk
        admin={() => {
          history.pushState(null, "", "/manage");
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
            <img className="logo" src={logo} alt="Metal Works" /> CheckFlow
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
    mgr = me.role !== "worker",
    // A section lead approves only their own site; the API enforces it.
    canApprove = mgr || s.lead;
  const sites = Array.from(new Set<string>(forms.map((f) => f.site)));
  const openIssues = issues.filter((i) => i.status !== "closed").length;
  const pageName = page === 3 && !mgr ? "Իմ թիմը" : menu[page];
  const waiting = new Set(
    [...(s.grid || []), ...runs].filter((r) => r.status === "submitted" && r.author !== me.id).map((r) => r.id),
  ).size;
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
  const send = async (action, feedback = "") => {
    const ok = await load("runs/" + run.id, {
      action,
      feedback,
      answers: ans,
      version: run.version,
    });
    // A handed-in checklist ends the worker's session.
    if (ok && action === "submit") load("logout", {});
  };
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
      {nav && <div className="navShade" onClick={() => showNav(false)} />}
      <aside
        className={nav ? "open" : ""}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) showNav(false);
        }}
      >
        <button className="navClose" title="Փակել մենյուն">
          <X />
        </button>
        <h2>
          <img className="logo" src={logo} alt="Metal Works" /> CheckFlow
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
        {menuGroups.map(([title, pages]) => {
          const visible = pages.filter((i) => allowed(me, s.lead, i));
          if (!visible.length) return null;
          return (
            <Fragment key={title}>
              <small className="navGroup">{!admin && title === "Կարգավորումներ" ? "Թիմ" : title}</small>
              {visible.map((i) => {
                const Icon = icons[i];
                const on = !run && (page === i || (page === 7 && i === 5));
                const open = i === 1 ? openIssues : i === 9 ? waiting : 0;
                return (
                  <button
                    key={i}
                    aria-current={on ? "page" : undefined}
                    className={on ? "active" : ""}
                    onClick={() => navigate(i)}
                  >
                    <Icon />
                    {i === 7 ? "Ամսական աղյուսակ" : i === 3 && !mgr ? "Իմ թիմը" : menu[i]}
                    {open ? <em className="navBadge">{open}</em> : null}
                  </button>
                );
              })}
            </Fragment>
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
          <button className="navToggle" title="Մենյու" onClick={() => showNav(true)}>
            <Menu />
          </button>
          <div className="crumb">
            {page === 7 && !run ? (
              "Ամփոփագիր / Ամսական թերթ"
            ) : run ? (
              (page === 7 ? "Ամսական աղյուսակ" : menu[page]) + " / Ստուգաթերթ"
            ) : (
              pageName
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
            {run.feedback && (
              <p className={"reviewNote " + (run.status === "approved" ? "t-warn" : "t-bad")}>
                <strong>{run.status === "approved" ? "Դիտողություն՝ " : "Վերադարձի պատճառ՝ "}</strong>
                {run.feedback}
              </p>
            )}
            <progress
              max={ans.length}
              value={ans.filter((a) => a.value).length}
            />
            {run.items.map((q, i) => (
              <article
                id={"item-" + i}
                key={i}
                className={(run.critical || []).includes(q) ? "criticalItem" : undefined}
              >
                <div className="row">
                  <strong>
                    {i + 1}. {q}
                    {(run.critical || []).includes(q) && <span className="critTag">Կրիտիկական</span>}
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
                          onClick={() =>
                            change(i, v === "na" ? { value: v, note: "" } : { value: v })
                          }
                        >
                          {["Այո", "Ոչ", "Չի կիրառվում"][j]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {ans[i].value === "no" && (run.critical || []).includes(q) && (
                  <p className="critWarn">
                    Կրիտիկական կետ է․ մի սկսիր աշխատանքը և անմիջապես տեղեկացրու անվտանգության ղեկավարին։
                  </p>
                )}
                {(ans[i].value === "no" ||
                  (!editable && ans[i].value === "na" && ans[i].note)) && (
                  <textarea
                    required
                    readOnly={!editable}
                    placeholder="Նկարագրիր խնդիրը"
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
                      (a) => !a.value || (a.value === "no" && !a.note?.trim()),
                    )
                  }
                  onClick={() => send("submit")}
                >
                  Ուղարկել հաստատման
                </button>
              </footer>
            )}
            {canApprove && run.status === "submitted" && run.author !== me.id && (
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
                <button
                  disabled={busy}
                  className="warnBtn"
                  onClick={() => {
                    let t = prompt("Դիտողություն (կհաստատվի մեկնաբանությամբ)");
                    if (t) send("approve", t);
                  }}
                >
                  Դիտողություն կա
                </button>
                <button disabled={busy} className="okBtn" onClick={() => send("approve")}>
                  Հաստատված է
                </button>
              </footer>
            )}
          </section>
        ) : (
          <>
            {![0, 5, 7].includes(page) && <h1>{pageName}</h1>}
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
            {page === 1 && (
              <Issues
                issues={issues}
                mgr={mgr}
                busy={busy}
                labels={labels}
                person={person}
                users={users}
                save={(id, data) => load("issues/" + id, data)}
              />
            )}
            {page === 2 && (
              <TemplatesPage forms={forms} form={form} pick={pick} admin={admin} busy={busy} load={load} Week={Week} />
            )}
            {page === 6 && admin && <AssignPage forms={forms} users={users} busy={busy} load={load} />}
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
            {page === 9 && canApprove && (
              <ApprovalsPage s={s} person={person} load={load} busy={busy} inspect={inspect} issues={issues} />
            )}
            {page === 8 && <ProfilePage me={me} lead={s.lead} sites={sites} busy={busy} load={load} />}
            {page === 3 && (
              <StaffPage
                me={me}
                users={users}
                sites={sites.length ? sites : Array.from(new Set<string>(users.map((u) => u.site).filter(Boolean)))}
                leads={s.leads}
                forms={forms}
                admin={admin}
                busy={busy}
                load={load}
              />
            )}
            {page === 4 && (
              <HistoryPage events={s.events} person={person} actions={actions} runs={s.grid || runs} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
