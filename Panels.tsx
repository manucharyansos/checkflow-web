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
