import { apiUrl } from "./api";
import {
  DoorOpen,
  Cctv,
  Flame,
  ClipboardCheck,
  Monitor,
  PanelsTopLeft,
  BellRing,
  ZoomIn,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import logo from "./logo.png";
import "./kiosk.css";
const PIN = 4;
const symbol = (name: string) =>
  /արտադր|ցեխ|տեղամաս|factory/i.test(name)
    ? Factory
    : /պահեստ|warehouse/i.test(name)
      ? Warehouse
      : Building2;
const choices = [
  ["yes", "Այո", Check],
  ["no", "Ոչ", X],
  ["na", "Չի կիրառվում", Minus],
] as const;
async function request(path, body = null, token = "") {
  const res = await fetch(apiUrl(path), {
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
/** Splits n equal cards into pages that fit the free space, so nothing scrolls. */
function useFit(n, size) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, measure] = useState({ w: 0, h: 0 }),
    [first, start] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      // Hidden sheets report 0; keep their last size.
      if (w && h) measure((b) => (b.w === w && b.h === h ? b : { w, h }));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const small = box.w < 600,
    [minW, minH, maxW, maxH] = small ? size.small : size.large,
    gap = small ? 10 : 18;
  const fits = (space, min) =>
    Math.max(1, Math.floor((space + gap) / (min + gap)));
  const maxCols = fits(box.w, minW);
  const pages = Math.max(1, Math.ceil(n / (maxCols * fits(box.h, minH))));
  const per = Math.max(1, Math.ceil(n / pages));
  // Fewest rows that hold a page, then as few columns as those rows need.
  const rows = Math.ceil(per / maxCols),
    cols = Math.ceil(per / rows);
  const page = Math.min(pages - 1, Math.floor(first / per));
  const card = (space, count, max) =>
    Math.max(0, Math.min(max, Math.floor((space - gap * (count - 1)) / count)));
  const w = card(box.w, cols, maxW),
    h = card(box.h, rows, maxH);
  return {
    ref,
    small,
    page,
    pages,
    per,
    go: (p) => start(p * per),
    shown: (i) => box.w > 0 && Math.floor(i / per) === page,
    style: {
      gap,
      "--w": w + "px",
      "--h": h + "px",
      "--row": cols * w + (cols - 1) * gap + "px",
    } as any,
  };
}
function Pager({ fit, done = (_: number) => false }) {
  const { page, pages, go } = fit;
  if (pages < 2) return null;
  return (
    <div className="pager">
      <button
        type="button"
        className="soft"
        aria-label="Նախորդ էջ"
        disabled={!page}
        onClick={() => go(page - 1)}
      >
        <ArrowLeft />
      </button>
      {pages > 6 || fit.small ? (
        <span>
          {page + 1} / {pages}
        </span>
      ) : (
        Array.from({ length: pages }, (_, i) => (
          <button
            type="button"
            key={i}
            className={"soft dot " + (done(i) ? "full" : "")}
            aria-current={i === page ? "page" : undefined}
            aria-label={"Էջ " + (i + 1)}
            onClick={() => go(i)}
          >
            {i + 1}
          </button>
        ))
      )}
      <button
        type="button"
        className="soft"
        aria-label="Հաջորդ էջ"
        disabled={page === pages - 1}
        onClick={() => go(page + 1)}
      >
        <ArrowRight />
      </button>
    </div>
  );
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
export function CardSettings({ users, sites }) {
  const [site, choose] = useState(sites[0] || ""),
    [worker, select] = useState(0),
    [status, setStatus] = useState<any[]>([]),
    [saved, bump] = useState(0);
  useEffect(() => {
    if (!site) return;
    let live = true;
    request(
      "card-list?site=" + encodeURIComponent(site),
      null,
      sessionStorage.token,
    )
      .then((d) => live && setStatus(d))
      .catch(() => live && setStatus([]));
    return () => {
      live = false;
    };
  }, [site, saved]);
  const staff = users.filter((u) => u.role === "worker" && u.site === site);
  const info = (id) => status.find((c) => c.worker === id);
  if (!sites.length)
    return (
      <details className="cardSetup">
        <summary>
          <Camera /> Kiosk՝ բաժիններ, քարտեր և PIN կոդեր
        </summary>
        <p>Նախ ստեղծիր ստուգաթերթ․ դրա տարածքը կհայտնվի որպես բաժին։</p>
      </details>
    );
  return (
    <details className="cardSetup">
      <summary>
        <Camera /> Kiosk՝ բաժիններ, քարտեր և PIN կոդեր
      </summary>
      <p>
        Kiosk-ում երևում են բոլոր տարածքները, որոնք ունեն ստուգաթերթ։ Քարտի
        անունն ու նկարը տեսանելի են առանց մուտքի։ PIN-ը 4 թվանշան է։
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
      <div className="cardList">
        <button
          type="button"
          aria-pressed={worker === 0}
          onClick={() => select(0)}
        >
          <Camera /> Բաժնի նկար
        </button>
        {staff.map((u) => {
          const c = info(u.id);
          const state = !c ? "off" : c.has_pin ? "on" : "need";
          return (
            <button
              type="button"
              key={u.id}
              aria-pressed={worker === u.id}
              onClick={() => select(u.id)}
            >
              {c?.label || u.name}
              <em className={state}>
                {state === "on"
                  ? "Ակտիվ"
                  : state === "need"
                    ? "Պետք է PIN"
                    : "Անջատված"}
              </em>
            </button>
          );
        })}
      </div>
      <Settings
        key={site + ":" + worker}
        site={site}
        worker={worker}
        done={() => bump((x) => x + 1)}
      />
    </details>
  );
}
function Settings({ site, worker, done }) {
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
      set(
        remove
          ? {}
          : { ...card, id: true, has_pin: card.has_pin || !!card.pin, pin: "" },
      );
      msg(remove ? "Քարտն անջատված է։" : "Պահպանված է։");
      done();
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
            {card.has_pin
              ? "Նոր PIN · դատարկ թող՝ գործողը պահպանելու համար"
              : "PIN · 4 թվանշան"}
            <input
              required={!card.has_pin}
              type="password"
              autoComplete="new-password"
              pattern="[0-9]{4}"
              inputMode="numeric"
              maxLength={4}
              value={card.pin || ""}
              onChange={(e) =>
                set({ ...card, pin: e.target.value.replace(/\D/g, "") })
              }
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
          {worker && !card.has_pin ? "Ակտիվացնել քարտը" : "Պահել"}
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
    [loading, loadingSet] = useState(true),
    [sent, finish] = useState(false),
    [sheet, turn] = useState(0);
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
    turn(0);
    finish(false);
    msg("");
    wait(false);
  }
  function home() {
    lock();
    choose("");
    history.replaceState(null, "", "/");
    reload((x) => x + 1);
  }
  function push(section, card = null) {
    history.pushState(
      { section, card },
      "",
      card ? "/pin" : section ? "/team" : "/",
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
    list([]);
    loadingSet(true);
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
          msg(
            e.status === 404
              ? "Քարտերի ծառայությունը չի գտնվել։ Թարմացրու CheckFlow API-ն։"
              : message(e),
          );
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
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(home, 2000);
    return () => clearTimeout(timer);
  }, [sent]);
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
    if (code.length !== PIN || busy) return;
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
    const v = value.replace(/\D/g, "").slice(0, PIN);
    type(v);
    msg("");
    if (v.length === PIN) enter(v);
  }
  const isClose = (r) => /փակ|clos/i.test(r.phase);
  const canFill = (r) => ["pending", "draft", "returned"].includes(r.status);
  const rows = state?.runs.filter((r) => Number(isClose(r)) === phase) || [];
  const current = rows[sheet] || rows[0];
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
      if (action === "submit") finish(true);
    });
  }
  return (
    <div className="station">
      <div className="stationTop">
        <button className="brand" onClick={home}>
          <img src={logo} alt="Metal Works" />
          <span>CheckFlow</span>
        </button>
        {!who ? (
          <button className="soft" onClick={admin}>
            <ShieldCheck />
            Կառավարում
          </button>
        ) : (
          <button className="soft" onClick={home}>
            <LogOut />
            {state ? "Ավարտել և դուրս գալ" : "Ելք"}
          </button>
        )}
      </div>
      <div
        className={
          "stationBody " + (state ? "filling" : who ? "entering" : "choosing")
        }
      >
        {site && !state && (
          <button className="back" onClick={() => history.back()}>
            <ArrowLeft />
            Վերադառնալ
          </button>
        )}
        <div className="intro">
          {!site && <img className="hero" src={logo} alt="Metal Works" />}
          <div>
            {site && (
              <small>
                {state
                  ? site + " · " + state.day.split("-").reverse().join(".")
                  : site}
              </small>
            )}
            <h1>
              {who ? who.label : site ? "Ընտրիր քո քարտը" : "Ընտրիր բաժինը"}
            </h1>
          </div>
          {state && (
            <div className="shifts">
              {["Բացում", "Փակում"].map((name, i) => (
                <button
                  disabled={busy}
                  key={name}
                  aria-pressed={phase === i}
                  onClick={() => {
                    tab(i);
                    turn(0);
                    msg("");
                  }}
                >
                  {i ? <Sunset /> : <Sunrise />}
                  {name}
                </button>
              ))}
            </div>
          )}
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
            <Deck
              key={site}
              cards={cards}
              people={!!site}
              error={error}
              open={(c) => {
                push(site || c.label, c.id);
                if (site) pick(c);
                else choose(c.label);
              }}
            />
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
              {Array.from({ length: PIN }, (_, i) => (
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
            {!rows.length && <p>Այս փուլի համար այսօր կցված կետեր չկան։</p>}
            {rows.length > 1 && (
              <div className="sheetTabs">
                {rows.map((r, i) => (
                  <button
                    key={r.id}
                    className="soft"
                    aria-pressed={r === current}
                    onClick={() => turn(i)}
                  >
                    {r.phase} · {r.due.slice(11, 16)}
                  </button>
                ))}
              </div>
            )}
            {state.runs.map((r) => (
              <div className="sheetSlot" key={r.id} hidden={r !== current}>
                <Checklist
                  r={r}
                  busy={busy || sent}
                  editable={canFill(r)}
                  save={save}
                />
              </div>
            ))}
            {sent && (
              <div className="sent" role="status">
                <div>
                  <i>
                    <Check />
                  </i>
                  <strong>Հանձնված է</strong>
                  <span>Շնորհակալություն։ Դուրս ենք գալիս հաշվից…</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
const deckSize = {
  sites: { large: [230, 200, 370, 340], small: [260, 88, 600, 150] },
  people: { large: [190, 190, 250, 270], small: [140, 140, 280, 210] },
};
function Deck({ cards, people, error, open }) {
  const fit = useFit(cards.length, people ? deckSize.people : deckSize.sites);
  return (
    <>
      <div
        ref={fit.ref}
        className={
          "fit deck " + (people ? "people " : "") + (fit.small ? "small" : "")
        }
        style={fit.style}
      >
        <div className="fitRow">
          {cards.map((c, i) => {
            if (!fit.shown(i)) return null;
            const Icon = symbol(c.label);
            return (
              <button
                className={"tile tone" + (i % 3)}
                key={c.id || c.label}
                onClick={() => open(c)}
              >
                <div className="art">
                  {c.photo ? (
                    <img alt="" src={c.photo} />
                  ) : people ? (
                    <i>{c.label[0]}</i>
                  ) : (
                    <Icon strokeWidth={1.45} />
                  )}
                </div>
                <div className="caption">
                  <span>{c.label}</span>
                  <ArrowRight />
                </div>
              </button>
            );
          })}
          {!cards.length && !error && (
            <p>Ակտիվ քարտեր չկան։ Դիմիր բաժնի ղեկավարին։</p>
          )}
        </div>
      </div>
      <Pager fit={fit} />
    </>
  );
}
const questionSize = {
  large: [280, 270, 400, 440],
  small: [280, 270, 600, 440],
};
function Checklist({ r, busy, editable, save }) {
  const [answers, set] = useState<any[]>(
    () => r.answers || r.items.map(() => ({ value: null, note: "" })),
  );
  const count = answers.filter((a) => a.value).length;
  const fit = useFit(r.items.length, questionSize);
  const ready = (a) => a.value && (a.value !== "no" || a.note?.trim());
  const valid = answers.every(ready);
  const pageDone = (p) =>
    answers.slice(p * fit.per, (p + 1) * fit.per).every(ready);
  const more = !valid && fit.page < fit.pages - 1;
  // «Ոչ» swaps the picture for the problem field, so the card keeps its size.
  const noted = (a) =>
    a.value === "no" || (!editable && a.value === "na" && a.note);
  function patch(i, x) {
    set((all) => all.map((a, j) => (j === i ? { ...a, ...x } : a)));
  }
  return (
    <div className="sheet">
      <div className="sheetTitle">
        <strong>
          {r.phase} · {r.due.slice(11, 16)}
          {r.status === "draft" &&
            JSON.stringify(r.answers) === JSON.stringify(answers) && (
              <small>Սևագիրը պահպանվել է</small>
            )}
        </strong>
        {editable ? (
          <span className="progress">
            <b>
              {count} / {r.items.length}
            </b>
            <i>
              <i style={{ width: (100 * count) / r.items.length + "%" }} />
            </i>
          </span>
        ) : (
          <strong>
            <Check />
            {r.status === "approved" ? "Հաստատված է" : "Հանձնված է"}
          </strong>
        )}
      </div>
      {r.feedback && <p className="feedback">{r.feedback}</p>}
      <div
        ref={fit.ref}
        className={"fit items " + (fit.small ? "small" : "")}
        style={fit.style}
      >
        <div className="fitRow">
          {r.items.map(
            (item, i) =>
              fit.shown(i) && (
                <div key={i} className={"question " + (answers[i].value || "")}>
                  {!noted(answers[i]) && (
                    <ItemPicture src={r.photos?.[i]} item={item} />
                  )}
                  <strong>
                    <em>{i + 1}</em>
                    <span>{item}</span>
                  </strong>
                  {noted(answers[i]) && (
                    <textarea
                      disabled={!editable || busy}
                      maxLength={1500}
                      aria-label={"Խնդրի նկարագրություն · " + item}
                      placeholder="Նկարագրիր խնդիրը (պարտադիր)"
                      value={answers[i].note || ""}
                      onChange={(e) => patch(i, { note: e.target.value })}
                    />
                  )}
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
                                note: key === "no" ? answers[i].note || "" : "",
                              })
                            }
                          >
                            <Icon />
                            {label}
                          </button>
                        ),
                    )}
                  </div>
                </div>
              ),
          )}
        </div>
      </div>
      {(editable || fit.pages > 1) && (
        <div className="submitRow">
          {editable && (
            <button
              className="soft"
              disabled={busy}
              onClick={() => save(r, answers, "save")}
            >
              Պահել սևագիրը
            </button>
          )}
          <Pager fit={fit} done={pageDone} />
          {editable &&
            (more ? (
              <button key="next" onClick={() => fit.go(fit.page + 1)}>
                Հաջորդ
                <ArrowRight />
              </button>
            ) : (
              <button
                key="submit"
                disabled={busy || !valid}
                onClick={() => save(r, answers, "submit")}
              >
                <Check />
                Հանձնել
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

function ItemArt({ item }) {
  const name = item.toLowerCase();
  const Icon = /դուռ|դռ|դարպաս/.test(name)
    ? DoorOpen
    : /տեսախց|cctv/.test(name)
      ? Cctv
      : /ազդանշ/.test(name)
        ? BellRing
        : /հրդեհ/.test(name)
          ? Flame
          : /պատուհան/.test(name)
            ? PanelsTopLeft
            : /համակարգիչ|սերվեր/.test(name)
              ? Monitor
              : /լազեր|հաստոց|եռակց/.test(name)
                ? Factory
                : ClipboardCheck;
  return (
    <svg
      className="itemArt"
      aria-hidden="true"
      viewBox="0 0 120 90"
      stroke="#263f58"
      strokeWidth="2"
      strokeLinejoin="round"
      fill="none"
    >
      <rect width="120" height="90" rx="12" fill="#eaf3fb" stroke="none" />
      {/կոմպրես|ճնշման/.test(name) ? (
        <>
          <rect x="16" y="42" width="88" height="30" rx="15" fill="#3789c8" />
          <path d="M22 54Q25 47 34 47H88" stroke="#95d9ff" strokeWidth="3" />
          <circle cx="34" cy="73" r="7" fill="#334d63" />
          <circle cx="34" cy="73" r="2" fill="white" />
          <path d="M84 72v6h11v-7M100 50l9-21h-9" />
          <rect x="35" y="22" width="35" height="20" rx="3" fill="#536c82" />
          <rect x="39" y="15" width="18" height="19" fill="#afc3d6" />
          <path d="M37 19h22M37 24h22M37 29h22M82 42V31" />
          <circle cx="82" cy="23" r="10" fill="white" />
          <path d="M82 25l4-7" stroke="#db532d" />
        </>
      ) : /վահանակ|ավտոմատ|հոսանք/.test(name) ? (
        <>
          <rect x="29" y="8" width="62" height="74" rx="4" fill="#a4b9ce" />
          <rect x="33" y="11" width="54" height="67" rx="2" fill="white" />
          <rect x="39" y="18" width="42" height="19" fill="#d2e1ef" />
          {[43, 54, 65, 76].map((x) => (
            <path key={x} strokeWidth="6" d={"M" + x + " 22v10"} />
          ))}
          <path d="M60 43L44 70H76Z" fill="#ffbf40" />
          <path d="M62 49l-7 10h6l-3 8 8-11h-6z" stroke="none" fill="#24354c" />
        </>
      ) : /լուսավոր|լույս|լույսեր|օդափոխ|արտածծ/.test(name) ? (
        <>
          <circle cx="78" cy="48" r="30" fill="#fff" />
          <circle cx="78" cy="48" r="26" fill="#d5edfc" />
          {[0, 90, 180, 270].map((n) => (
            <path
              key={n}
              transform={"rotate(" + n + " 78 48)"}
              d="M78 48Q57 29 75 27Q86 25 78 48Z"
              fill="#5fa4ca"
            />
          ))}
          <circle cx="78" cy="48" r="5" fill="#fff" />
          <path d="M31 4v13M12 34q4-18 19-18t19 18z" fill="#465e78" />
          <path d="M21 34a10 10 0 0 0 20 0z" fill="#ffcc4c" />
          <path
            d="M31 50v10m-12-14-7 8m31-8 5 6"
            stroke="#ef9a14"
            strokeWidth="3"
          />
        </>
      ) : (
        <Icon
          x={34}
          y={19}
          width={52}
          height={52}
          strokeWidth={1.4}
          color="#2764ab"
        />
      )}
    </svg>
  );
}
function ItemPicture({ src, item }) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (!src) return <ItemArt item={item} />;
  return (
    <>
      <button
        type="button"
        className="itemThumb"
        aria-label={"Մեծացնել նկարը · " + item}
        onClick={() => dialog.current.showModal()}
      >
        <img src={src} alt={item} />
        <ZoomIn />
      </button>
      <dialog
        ref={dialog}
        className="itemZoom"
        aria-label={item}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <button
          type="button"
          aria-label="Փակել"
          onClick={() => dialog.current.close()}
        >
          <X />
        </button>
        <img src={src} alt={item} />
        <p>{item}</p>
      </dialog>
    </>
  );
}

export function ItemPhotos({ form }) {
  const [photos, set] = useState<string[]>(),
    [busy, wait] = useState(false),
    [info, msg] = useState("");
  const path = "forms/" + form.id + "/photos";
  async function read() {
    wait(true);
    try {
      const data = await request(path, null, sessionStorage.token);
      if (data.revision !== form.revision) throw Error();
      set(data.photos);
      msg("");
    } catch {
      msg("Նկարները չեն բեռնվել։ Թարմացրու էջը։");
    } finally {
      wait(false);
    }
  }
  async function update(item, file) {
    wait(true);
    msg("");
    try {
      const src = file ? await photo(file) : null;
      await request(
        path,
        { item, revision: form.revision, photo: src },
        sessionStorage.token,
      );
      set(photos.map((x, i) => (form.items[i] === item ? src : x)));
      msg(src ? "Նկարը պահպանված է։" : "Նկարը հեռացված է։");
    } catch (e) {
      msg(e.status ? message(e) : "Ստուգիր նկարը և կապը սերվերի հետ։");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="itemSettings"
      onToggle={(e) => {
        if (e.currentTarget.open && !photos && !busy) read();
      }}
    >
      <summary>
        <Camera /> Ստուգման կետերի նկարներ
      </summary>
      <p>
        Նկարները պահվում են անմիջապես։ Հարցը խմբագրելուց հետո նախ պահիր
        ստուգաթերթը։ Նույն թերթի նույնանուն կետերն ունեն ընդհանուր նկար։
      </p>
      <output aria-live="polite">{busy ? "Բեռնվում է…" : info}</output>
      {photos &&
        form.items.map((item, i) => (
          <div className="picRow" key={i}>
            <ItemPicture item={item} src={photos[i]} />
            <span>
              {i + 1}. {item}
            </span>
            <label className="picUpload">
              {photos[i] ? "Փոխել" : "Ավելացնել նկար"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files[0];
                  e.target.value = "";
                  if (f) update(item, f);
                }}
              />
            </label>
            {photos[i] && (
              <button
                type="button"
                className="ghost"
                disabled={busy}
                onClick={() => {
                  if (confirm("Հեռացնե՞լ նկարը։")) update(item, null);
                }}
              >
                Հեռացնել
              </button>
            )}
          </div>
        ))}
    </details>
  );
}
