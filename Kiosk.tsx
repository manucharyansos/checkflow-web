import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Building2,
  Factory,
  Warehouse,
  Sunrise,
  Sunset,
  LockKeyhole,
  Delete,
  LogOut,
  ShieldCheck,
  X,
  Minus,
  Camera,
  RotateCw,
} from "lucide-react";
import "./kiosk.css";
const sites = ["Գրասենյակ", "Արտադրամաս 1", "Արտադրամաս 2"];
const symbols = [Building2, Factory, Warehouse];
const choices = [
  ["yes", "Այո", Check],
  ["no", "Ոչ", X],
  ["na", "Չի կիրառվում", Minus],
] as const;
async function request(path, body = null, token = "") {
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(
      new Error(
        res.status === 429
          ? "Շատ փորձեր։ Փորձիր մի քանի րոպեից։"
          : res.status === 401
            ? path === "pin"
              ? "Սխալ PIN։ Փորձիր կրկին։"
              : "Մուտքի ժամկետն ավարտվել է։"
            : res.status === 409
              ? "Տվյալները փոխվել են։ Նորից մուտք գործիր։"
              : /[Ա-ֆ]/.test(data.message)
                ? data.message
                : "Չհաջողվեց կատարել գործողությունը։ Ստուգիր տվյալները։",
      ),
      { status: res.status },
    );
  return data;
}
const message = (e) => (e.status ? e.message : "Կապը սերվերի հետ ընդհատվել է։");
async function photo(file: File) {
  const img = await createImageBitmap(file);
  const c = document.createElement("canvas");
  const scale = Math.min(1, 640 / Math.max(img.width, img.height));
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const data = c.toDataURL("image/jpeg", 0.74);
  if (data.length > 220000) throw Error();
  return data;
}
export function CardSettings({ users }) {
  const [site, choose] = useState(sites[0]),
    [worker, select] = useState(0);
  return (
    <details className="cardSetup">
      <summary>
        <Camera /> Բաժինների նկարներ և աշխատակիցների PIN կոդեր
      </summary>
      <p>
        Քարտի անունն ու նկարը տեսանելի են առանց մուտքի։ Կարող ես օգտագործել
        միայն անունը կամ սկզբնատառերը։
      </p>
      <label>
        Բաժին
        <select
          value={site}
          onChange={(e) => {
            choose(e.target.value);
            select(0);
          }}
        >
          {sites.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Քարտ
        <select value={worker} onChange={(e) => select(+e.target.value)}>
          <option value={0}>Բաժնի նկար</option>
          {users
            .filter((u) => u.role === "worker" && u.site === site)
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {u.email}
              </option>
            ))}
        </select>
      </label>
      <Settings key={site + ":" + worker} site={site} worker={worker} />
    </details>
  );
}
function Settings({ site, worker }) {
  const [card, set] = useState<any>(),
    [info, msg] = useState(""),
    [busy, wait] = useState(false);
  const token = sessionStorage.token;
  useEffect(() => {
    request(
      "card-settings?" + new URLSearchParams({ site, worker }),
      null,
      token,
    )
      .then((d) => set({ ...d }))
      .catch((e) => msg(message(e)));
  }, []);
  async function save(remove = false) {
    wait(true);
    msg("");
    try {
      await request(
        "cards",
        {
          site,
          worker,
          remove,
          photo: card.photo || null,
          ...(worker ? { label: card.label, pin: card.pin || null } : {}),
        },
        token,
      );
      set(remove ? {} : { ...card, id: true, pin: "" });
      msg(remove ? "Քարտն անջատված է։" : "Պահպանված է։");
    } catch (e) {
      msg(message(e));
    } finally {
      wait(false);
    }
  }
  if (!card) return <p>{info || "Բեռնվում է…"}</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {!!worker && (
        <>
          <label>
            Քարտի անուն
            <input
              required
              maxLength={70}
              value={card.label || ""}
              onChange={(e) => set({ ...card, label: e.target.value })}
            />
          </label>
          <label>
            {card.id
              ? "Նոր PIN · դատարկ թող՝ գործողը պահպանելու համար"
              : "Անհատական PIN · 6 թվանշան"}
            <input
              required={!card.id}
              type="password"
              autoComplete="new-password"
              pattern="[0-9]{6}"
              inputMode="numeric"
              maxLength={6}
              value={card.pin || ""}
              onChange={(e) => set({ ...card, pin: e.target.value })}
            />
          </label>
        </>
      )}
      {card.photo && (
        <>
          <img width="110" src={card.photo} alt="Քարտի նկար" />
          <button
            type="button"
            className="ghost"
            onClick={() => set({ ...card, photo: null })}
          >
            Հեռացնել նկարը
          </button>
        </>
      )}
      <label>
        Ընտրել նկար
        <input
          disabled={busy}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            e.target.value = "";
            wait(true);
            try {
              const url = await photo(f);
              set((c) => ({ ...c, photo: url }));
              msg("");
            } catch {
              msg("Ընտրիր ավելի փոքր JPG կամ PNG նկար։");
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <div className="row">
        <button disabled={busy}>
          {worker && !card.id ? "Ակտիվացնել քարտը" : "Պահել"}
        </button>
        {!!worker && card.id && (
          <button
            type="button"
            disabled={busy}
            className="ghost"
            onClick={() =>
              confirm("Անջատե՞լ PIN մուտքը և հեռացնել քարտը։") && save(true)
            }
          >
            Անջատել քարտը
          </button>
        )}
      </div>
      <output>{info}</output>
    </form>
  );
}
export function Kiosk({ admin }) {
  const [site, choose] = useState(""),
    [cards, list] = useState<any[]>([]),
    [who, pick] = useState<any>(),
    [pin, type] = useState(""),
    [state, show] = useState<any>(),
    [phase, tab] = useState(0),
    [error, msg] = useState(""),
    [busy, wait] = useState(false),
    [retry, reload] = useState(0),
    [loading, loadingSet] = useState(true);
  const token = useRef(""),
    seq = useRef(0),
    secret = useRef<HTMLInputElement>(null);
  function lock() {
    ++seq.current;
    if (token.current) request("logout", {}, token.current).catch(() => {});
    token.current = "";
    show(null);
    pick(null);
    type("");
    tab(0);
    msg("");
    wait(false);
  }
  function home() {
    lock();
    choose("");
    history.replaceState(null, "", location.pathname);
    reload((x) => x + 1);
  }
  function push(section, card = null) {
    history.pushState(
      { section, card },
      "",
      card ? "#/pin" : section ? "#/team" : "#/",
    );
  }
  useEffect(() => {
    const back = () => {
      lock();
      choose(history.state?.section || "");
      reload((x) => x + 1);
    };
    const leave = () => {
      if (token.current) home();
    };
    window.addEventListener("popstate", back);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  useEffect(() => {
    let active = true;
    list(site ? [] : sites.map((label) => ({ label })));
    loadingSet(!!site);
    request("cards" + (site ? "?site=" + encodeURIComponent(site) : ""))
      .then((data) => {
        if (active) {
          if (!Array.isArray(data)) throw Error();
          list(data);
          msg("");
        }
      })
      .catch((e) => {
        if (active) {
          msg(e.status === 404
            ? "Քարտերի ծառայությունը չի գտնվել։ Թարմացրու CheckFlow API-ն։"
            : message(e));
        }
      })
      .finally(() => {
        if (active) loadingSet(false);
      });
    return () => {
      active = false;
    };
  }, [site, retry]);
  useEffect(() => {
    if (!who) return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(home, 120000);
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [who]);
  async function work(fn) {
    if (busy) return;
    const id = ++seq.current;
    wait(true);
    msg("");
    try {
      await fn(() => id === seq.current);
    } catch (e) {
      if (id === seq.current) {
        if (token.current && [401, 403, 404, 409].includes(e.status)) home();
        msg(message(e));
        type("");
      }
    } finally {
      if (id === seq.current) wait(false);
    }
  }
  function enter(code) {
    if (code.length !== 6 || busy) return;
    work(async (active) => {
      const data = await request("pin", { card: who.id, pin: code });
      if (!active()) {
        request("logout", {}, data.token).catch(() => {});
        return;
      }
      token.current = data.token;
      type("");
      const snapshot = await request("state", null, token.current);
      if (active()) {
        show(snapshot);
        tab(
          snapshot.runs.some((r) => !isClose(r) && canFill(r))
            ? 0
            : snapshot.runs.some(isClose)
              ? 1
              : 0,
        );
      }
    });
  }
  function input(value) {
    if (busy) return;
    const v = value.replace(/\D/g, "").slice(0, 6);
    type(v);
    msg("");
    if (v.length === 6) enter(v);
  }
  const isClose = (r) => /փակ|clos/i.test(r.phase);
  const canFill = (r) => ["pending", "draft", "returned"].includes(r.status);
  const rows = state?.runs.filter((r) => Number(isClose(r)) === phase) || [];
  function save(r, answers, action) {
    work(async (active) => {
      await request(
        "runs/" + r.id,
        { version: r.version, action, answers },
        token.current,
      );
      if (!active()) return;
      show({
        ...state,
        runs: state.runs.map((x) =>
          x.id === r.id
            ? {
                ...x,
                answers,
                version: x.version + 1,
                status: action === "save" ? "draft" : "submitted",
              }
            : x,
        ),
      });
    });
  }
  return (
    <div className="station">
      <div className="stationTop">
        <button className="brand" onClick={home}>
          <i>
            <Check />
          </i>
          CheckFlow
        </button>
        {!who ? (
          <button className="soft" onClick={admin}>
            <ShieldCheck />
            Կառավարում
          </button>
        ) : (
          <button className="soft" onClick={home}>
            <LogOut />
            Ելք
          </button>
        )}
      </div>
      <div className="stationBody">
        {site && !state && (
          <button className="back" onClick={() => history.back()}>
            <ArrowLeft />
            Վերադառնալ
          </button>
        )}
        <div className="intro">
          <small>
            {state
              ? site + " · " + state.day.split("-").reverse().join(".")
              : site || "METAL WORKS"}
          </small>
          <h1>
            {who ? who.label : site ? "Ընտրիր քո քարտը" : "Ընտրիր բաժինը"}
          </h1>
        </div>
        {error && (
          <p role="alert">
            {error}{" "}
            {!who && (
              <button onClick={() => reload(retry + 1)}>
                <RotateCw />
                Կրկին
              </button>
            )}
          </p>
        )}
        {!who ? (
          loading ? (
            <p>Բեռնվում է…</p>
          ) : (
            <div className={"deck " + (site ? "people" : "")}>
              {cards.map((c, i) => {
                const Icon = symbols[i % 3];
                return (
                  <button
                    className={"tile tone" + (i % 3)}
                    key={c.id || c.label}
                    onClick={() => {
                      push(site || c.label, c.id);
                      if (site) pick(c);
                      else choose(c.label);
                    }}
                  >
                    <div className="art">
                      {c.photo ? (
                        <img alt="" src={c.photo} />
                      ) : site ? (
                        <i>{c.label[0]}</i>
                      ) : (
                        <Icon strokeWidth={1.45} />
                      )}
                    </div>
                    <div className="caption">
                      {c.label}
                      <ArrowRight />
                    </div>
                  </button>
                );
              })}
              {!cards.length && !error && (
                <p>Ակտիվ քարտեր չկան։ Դիմիր բաժնի ղեկավարին։</p>
              )}
            </div>
          )
        ) : !state ? (
          <div className="pinBox">
            {who.photo && <img alt="" src={who.photo} />}
            <label>
              <LockKeyhole />
              Մուտքագրիր քո PIN կոդը
              <input
                ref={secret}
                autoFocus
                aria-label="PIN"
                type="password"
                inputMode="none"
                autoComplete="off"
                disabled={busy}
                value={pin}
                onChange={(e) => input(e.target.value)}
              />
            </label>
            <div className="dots">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} className={i < pin.length ? "filled" : ""} />
              ))}
            </div>
            <div className="pad">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "del"].map((k) =>
                k === "" ? (
                  <span key="space" />
                ) : (
                  <button
                    key={k}
                    disabled={busy}
                    aria-label={k === "del" ? "Ջնջել" : String(k)}
                    onClick={() => {
                      input(k === "del" ? pin.slice(0, -1) : pin + k);
                      secret.current?.focus();
                    }}
                  >
                    {k === "del" ? <Delete /> : k}
                  </button>
                ),
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="shifts">
              {["Բացում", "Փակում"].map((name, i) => (
                <button
                  disabled={busy}
                  key={name}
                  aria-pressed={phase === i}
                  onClick={() => {
                    tab(i);
                    msg("");
                  }}
                >
                  {i ? <Sunset /> : <Sunrise />}
                  {name}
                </button>
              ))}
            </div>
            {!rows.length && <p>Այս փուլի համար այսօր կցված կետեր չկան։</p>}
            {state.runs.map((r) => (
              <div key={r.id} hidden={Number(isClose(r)) !== phase}>
                <Checklist
                  r={r}
                  busy={busy}
                  editable={canFill(r)}
                  save={save}
                />
              </div>
            ))}
            <button className="finish" onClick={home}>
              <LogOut />
              Ավարտել և դուրս գալ
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function Checklist({ r, busy, editable, save }) {
  const [answers, set] = useState<any[]>(
    () => r.answers || r.items.map(() => ({ value: null, note: "" })),
  );
  const count = answers.filter((a) => a.value).length;
  const valid = answers.every(
    (a) => a.value && (a.value === "yes" || a.note?.trim()),
  );
  function patch(i, x) {
    set(answers.map((a, j) => (j === i ? { ...a, ...x } : a)));
  }
  return (
    <div className="sheet">
      <div className="sheetTitle">
        <strong>
          {r.phase} · {r.due.slice(11, 16)}
        </strong>
        {editable ? (
          count + " / " + r.items.length
        ) : (
          <strong>
            <Check />
            {r.status === "approved" ? "Հաստատված է" : "Հանձնված է"}
          </strong>
        )}
      </div>
      {r.feedback && <p>{r.feedback}</p>}
      {r.items.map((item, i) => (
        <div key={i} className="question">
          <strong>
            {i + 1}. {item}
          </strong>
          <div className="answers">
            {choices.map(
              ([key, label, Icon]) =>
                (editable || answers[i].value === key) && (
                  <button
                    key={key}
                    className={"opt " + key}
                    aria-pressed={answers[i].value === key}
                    disabled={!editable || busy}
                    onClick={() =>
                      patch(i, {
                        value: key,
                        note: key === "yes" ? "" : answers[i].note || "",
                      })
                    }
                  >
                    <Icon />
                    {label}
                  </button>
                ),
            )}
          </div>
          {["no", "na"].includes(answers[i].value) && (
            <textarea
              disabled={!editable || busy}
              maxLength={1500}
              placeholder={
                answers[i].value === "no"
                  ? "Նկարագրիր խնդիրը (պարտադիր)"
                  : "Ինչո՞ւ չի կիրառվում (պարտադիր)"
              }
              value={answers[i].note || ""}
              onChange={(e) => patch(i, { note: e.target.value })}
            />
          )}
        </div>
      ))}
      {editable && (
        <div className="submitRow">
          <button
            className="soft"
            disabled={busy}
            onClick={() => save(r, answers, "save")}
          >
            Պահել սևագիրը
          </button>
          <button
            disabled={busy || !valid}
            onClick={() => save(r, answers, "submit")}
          >
            <Check />
            Հանձնել
          </button>
        </div>
      )}
      {r.status === "draft" &&
        JSON.stringify(r.answers) === JSON.stringify(answers) && (
          <p>Սևագիրը պահպանվել է։</p>
        )}
    </div>
  );
}
