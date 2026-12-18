import { useState } from "react";

export function Profile({ u, self, sites, load, busy }) {
  const [role, setRole] = useState(u.role);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        load(
          "users/" + u.id,
          Object.fromEntries(new FormData(e.currentTarget)),
        );
      }}
    >
      <label>
        Անուն
        <input name="name" required defaultValue={u.name} maxLength={100} />
      </label>
      <label>
        Էլ․ փոստ
        <input type="email" required name="email" defaultValue={u.email} />
      </label>
      {!self && (
        <>
          <label>
            Դեր
            <select
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="worker">Աշխատակից</option>
              <option value="reviewer">Վերահսկող՝ բոլոր տարածքները</option>
            </select>
          </label>
          {role === "worker" && (
            <label>
              Տարածք
              <select name="site" required defaultValue={u.site || ""}>
                <option value="">Ընտրել</option>
                {sites.map((site) => (
                  <option key={site}>{site}</option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      <label>
        Նոր գաղտնաբառ
        <input
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          placeholder="Դատարկ թող՝ եղածը պահելու համար"
        />
      </label>
      {self && (
        <label>
          Գործող գաղտնաբառ՝ էլ․ փոստը կամ գաղտնաբառը փոխելիս
          <input
            name="current_password"
            type="password"
            autoComplete="current-password"
          />
        </label>
      )}
      <button disabled={busy}>Պահել փոփոխությունները</button>
    </form>
  );
}

export function Leads({ sites, users, leads, busy, load }) {
  return (
    <article>
      <h3>Սեկցիաների ղեկավարներ</h3>
      <p>
        Ղեկավարը տեսնում է իր տարածքի ամբողջ թիմը։ Կցումները մնում են ուժի մեջ։
      </p>
      {sites.map((site) => {
        let id = leads.find((l) => l.site === site)?.user_id;
        return (
          <form
            className="lead"
            key={site + id}
            onSubmit={(e) => {
              e.preventDefault();
              load("section-leads", {
                site,
                user_id:
                  Number(new FormData(e.currentTarget).get("user")) || null,
              });
            }}
          >
            <label>
              {site}
              <select name="user" defaultValue={id || ""}>
                <option value="">Ղեկավար նշանակված չէ</option>
                {users
                  .filter((u) => u.role === "worker" && u.site === site)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {u.email}
                    </option>
                  ))}
              </select>
            </label>
            <button disabled={busy}>Պահել</button>
          </form>
        );
      })}
    </article>
  );
}
const answer = { yes: "Այո", no: "Ոչ", na: "Չի կիրառվում" };
export function Grid({ s, load, inspect, person, labels, busy }) {
  const [selected, pick] = useState(0);
  function saveCell(r, i, value) {
    let note = "";
    if (value !== "yes") {
      const input = window.prompt(
        value === "no" ? "Նկարագրիր խնդիրը" : "Հիմնավորիր բացառությունը",
        r.answers?.[i]?.note || "",
      );
      if (!input?.trim()) return;
      note = input.trim();
    }
    const answers = r.items.map((_, j) =>
      j === i ? { value, note } : r.answers?.[j] || { value: null, note: "" },
    );
    load("runs/" + r.id, { version: r.version, action: "save", answers });
  }
  const forms = Array.from(
    new Map<number, any>(s.grid.map((r) => [r.form_id, r])).values(),
  );
  const f = forms.find((x) => x.form_id === selected) || forms[0];
  const data = s.grid.filter((r) => r.form_id === f?.form_id);
  const [yr, mo] = s.day.split("-").map(Number);
  const days = Array.from(
    { length: new Date(yr, mo, 0).getDate() },
    (_, i) => s.day.slice(0, 8) + String(i + 1).padStart(2, "0"),
  );
  const columnKey = (r, i) =>
    JSON.stringify([
      r.items[i],
      r.items.slice(0, i).filter((q) => q === r.items[i]).length,
    ]);
  const cols = new Map<string, string>();
  const template = s.forms.find((t) => t.id === f?.form_id);
  const seen = new Set(data.flatMap((r) => r.items));
  template?.items.forEach((q, i) => {
    if (seen.has(q)) cols.set(columnKey(template, i), q);
  });
  data.forEach((r) => r.items.forEach((q, i) => cols.set(columnKey(r, i), q)));
  const names = (r) =>
    r.assignee === s.me.id
      ? s.me.name
      : r.assignee
        ? person(r.assignee)
        : r.author
          ? person(r.author)
          : "Չկցված";
  return (
    <>
      <div className="row">
        <input
          aria-label="Ամիս"
          type="month"
          value={s.day.slice(0, 7)}
          onChange={(e) =>
            e.target.value && load("", null, e.target.value + "-01")
          }
        />
        {!!f && (
          <select
            aria-label="Ստուգաթերթ"
            value={f.form_id}
            onChange={(e) => pick(Number(e.target.value))}
          >
            {forms.map((t) => (
              <option key={t.form_id} value={t.form_id}>
                {t.site} · {t.phase}
              </option>
            ))}
          </select>
        )}
      </div>
      {!f ? (
        <p>Այս ամսվա համար ստուգաթերթեր չկան։</p>
      ) : (
        <>
          <p>
            Կապույտ բջիջներում պատասխանը պահվում է որպես սևագիր։ Վերջում բացիր
            քո ստուգաթերթը և ուղարկիր հաստատման։
          </p>
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th>Ամսաթիվ</th>
                  <th>Օր</th>
                  <th>Հանձնման ժամ</th>
                  {[...cols].map(([k, q], i) => (
                    <th key={k}>
                      {i + 1}. {q}
                    </th>
                  ))}
                  <th>Պատասխանատու</th>
                  <th>Լրացված</th>
                  <th>Կարգավիճակ</th>
                  <th>Նշումներ</th>
                </tr>
              </thead>
              <tbody>
                {days.map((day) => {
                  const rows = data.filter((r) => r.day === day);
                  const cells = new Map<string, any[]>();
                  rows.forEach((r) =>
                    r.items.forEach((q, i) => {
                      let key = columnKey(r, i);
                      cells.set(key, [...(cells.get(key) || []), { r, i }]);
                    }),
                  );
                  return (
                    <tr key={day} className={day === s.day ? "chosen" : ""}>
                      <th>{day.split("-").reverse().join(".")}</th>
                      <td>
                        {
                          ["Կիր", "Երկ", "Երք", "Չոր", "Հնգ", "Ուրբ", "Շբթ"][
                            new Date(day + "T12:00").getDay()
                          ]
                        }
                      </td>
                      <td>
                        {rows.map((r) => (
                          <div key={r.id}>
                            {r.submitted?.slice(11, 16) || "—"}
                          </div>
                        ))}
                      </td>
                      {[...cols.keys()].map((key) => (
                        <td key={key}>
                          {cells.get(key)?.map(({ r, i }) => {
                            const own =
                              r.assignee === s.me.id &&
                              ["pending", "draft", "returned"].includes(
                                r.status,
                              );
                            const a = r.answers?.[i];
                            if (own)
                              return (
                                <div key={r.id}>
                                  <select
                                    aria-label={r.day + " " + r.items[i]}
                                    className="cell mine"
                                    disabled={busy}
                                    value={a?.value || ""}
                                    onChange={(e) =>
                                      saveCell(r, i, e.target.value)
                                    }
                                  >
                                    <option disabled value="">
                                      Ընտրել
                                    </option>
                                    <option value="yes">Այո</option>
                                    <option value="no">Ոչ</option>
                                    <option value="na">Չի կիրառվում</option>
                                  </select>
                                  <button
                                    className="cell"
                                    onClick={() => inspect(r, i)}
                                    disabled={busy}
                                  >
                                    Բացել · {names(r)}
                                  </button>
                                </div>
                              );
                            return (
                              <button
                                key={r.id}
                                className={
                                  "cell " +
                                  (a?.value || "") +
                                  (own ? " mine" : "")
                                }
                                title={a?.note || labels[r.status]}
                                onClick={() => inspect(r, i)}
                              >
                                {answer[a?.value] ||
                                  (own ? "Լրացնել" : "Դիտել")}
                                <small>{names(r)}</small>
                              </button>
                            );
                          }) || "—"}
                        </td>
                      ))}
                      <td>
                        {rows.map((r) => (
                          <div key={r.id}>{names(r)}</div>
                        ))}
                      </td>
                      <td>
                        {rows.length
                          ? rows.reduce(
                              (n, r) =>
                                n +
                                (r.answers?.filter((a) => a.value).length || 0),
                              0,
                            ) +
                            " / " +
                            rows.reduce((n, r) => n + r.items.length, 0)
                          : "—"}
                      </td>
                      <td>
                        {rows.map((r) => (
                          <div key={r.id}>{labels[r.status]}</div>
                        ))}
                      </td>
                      <td>
                        {rows
                          .flatMap(
                            (r) =>
                              r.answers?.map((a) => a.note).filter(Boolean) ||
                              [],
                          )
                          .join(" · ")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
