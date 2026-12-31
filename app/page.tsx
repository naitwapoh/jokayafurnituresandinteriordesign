"use client";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  Sun,
  Moon,
  MapPin,
  Users,
  Ellipsis,
  CalendarDays,
  Receipt,
  Banknote,
  LogOut,
  Plus,
  X,
  ChevronRight,
  LayoutDashboard,
  Armchair,
  Hammer,
  Wallet,
  Contact,
  Package,
  Settings,
  HelpCircle,
  ChartColumn,
  ClipboardList,
  Search,
  Download,
  Clock,
} from "lucide-react";
import {
  Row,
  DB,
  fields,
  label,
  columns,
  cell,
  isMoney,
  lowStock,
  money,
  paidTo,
  access,
  date,
  sales,
  stages,
} from "./model";
import Dashboard from "./summary";
import Reports, { ExcelButton, Totals } from "./reports";
import { downloadExcel } from "./excel";
const titles: Record<string, string> = {
  Orders: "Production orders",
  Materials: "Raw materials",
  Invoices: "Sales",
  Staff: "Staff & roles",
  Usage: "Material use",
  Problems: "Problem reports",
  Payroll: "Worker payments",
};
const title = (k: string) => titles[k] || k;
const singular: Record<string, string> = {
  Usage: "material use",
  Payroll: "worker payment",
  Invoices: "sale",
  Materials: "raw material",
  Orders: "production order",
  Staff: "staff member",
  Attendance: "attendance",
};
const one = (k: string) => singular[k] || k.toLowerCase().replace(/s$/, "");
const icons: Record<string, any> = {
  Today: CalendarDays,
  Profile: UserRound,
  "My jobs": Hammer,
  Expenses: Receipt,
  Payroll: Banknote,
  Overview: LayoutDashboard,
  Products: Armchair,
  Materials: Package,
  Orders: Hammer,
  Workers: Users,
  Attendance: Clock,
  Customers: Contact,
  Reports: ChartColumn,
  Settings,
  Help: HelpCircle,
  Staff: Users,
  Invoices: Wallet,
};
function Brand() {
  return (
    <div className="brand flex items-center gap-3">
      <img className="logo" src="/jokaya.jpg" alt="" />
      <div>
        Jokaya<small>Furniture & Interior Design</small>
      </div>
    </div>
  );
}
function Demo() {
  return (
    <span className="demo">
      <i />
      Sample mode
    </span>
  );
}
function Export({ db }: { db: DB }) {
  function download(csv: boolean) {
    const escape = (x: any) =>
      '"' +
      String(x ?? "")
        .replace(/^[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const a = document.createElement("a");
    const headers = [
      "Table",
      ...new Set(
        Object.values(db)
          .flat()
          .flatMap((r) => Object.keys(r)),
      ),
    ];
    const content = csv
      ? [
          headers.join(","),
          ...Object.entries(db).flatMap(([k, rows]) =>
            (rows.length ? rows : [{}]).map((r: Row) =>
              [k, ...headers.slice(1).map((h) => escape(r[h]))].join(","),
            ),
          ),
        ].join("\r\n")
      : JSON.stringify(db, null, 2);
    a.href = URL.createObjectURL(
      new Blob([content], { type: csv ? "text/csv" : "application/json" }),
    );
    a.download = "Jokaya-" + date() + (csv ? ".csv" : ".json");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <div className="flex gap-2">
      {["CSV", "JSON"].map((x) => (
        <button
          key={x}
          className="outlineBtn"
          onClick={() => download(x === "CSV")}
        >
          <Download />
          {x}
        </button>
      ))}
    </div>
  );
}
export default function Page() {
  const [session, set] = useState<Row>({}),
    [dark, theme] = useState(false),
    [show, reveal] = useState(false),
    [error, err] = useState(""),
    [page, go] = useState(""),
    [selected, select] = useState(""),
    [edit, form] = useState<Row | null>(null),
    [search, query] = useState(""),
    [menu, open] = useState(false),
    [busy, wait] = useState(true);
  const user = session.user,
    db: DB = session.db || {},
    role = user?.role,
    worker = role === "Worker",
    owner = role === "Owner";
  function nav(k: string, id = "") {
    window.scrollTo(0, 0);
    go(k);
    select(id);
    query("");
    open(false);
    err("");
    form(null);
  }
  async function request(action: string, params: Row = {}) {
    wait(true);
    err("");
    try {
      let snapshot: string | null = null;
      try {
        snapshot = localStorage.getItem("jokaya.demo.v1");
      } catch {}
      let res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...params, snapshot }),
      });
      let s = await res.json();
      if (s.error) {
        err(s.error);
        return;
      }
      if (s.snapshot) {
        try {
          localStorage.setItem("jokaya.demo.v1", s.snapshot);
        } catch {
          err(
            "Enable browser storage or free space to save the hosted sample.",
          );
          return;
        }
        delete s.snapshot;
      }
      set(s);
      form(null);
      if (!s.user || ["login", "restore", "load"].includes(action))
        nav(s.user?.role === "Worker" ? "Today" : "Overview");
    } catch {
      err("Unable to reach the sample. Check your connection and try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    try {
      theme(localStorage.theme === "dark");
    } catch {
      /* Storage may be disabled. */
    }
    request("load");
  }, []);
  const mode = (
    <button
      className="round"
      aria-label="Toggle theme"
      onClick={() => {
        localStorage.theme = dark ? "light" : "dark";
        theme(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  const warning = error && <p role="alert">{error}</p>;
  if (!user)
    return (
      <main className={"login " + (dark ? "dark" : "")}>
        <section className="left">
          <header>
            <Brand />
            {mode}
          </header>
          <div className="signin">
            <Demo />
            <h1>Welcome back</h1>
            <p>Sign in to your Jokaya workspace.</p>
            <form
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                if (busy) return;
                request(
                  "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <label>
                Email or phone number
                <div className="input">
                  <UserRound />
                  <input
                    name="login"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    placeholder="Enter email or phone number"
                    required
                  />
                </div>
              </label>
              <label>
                Password or PIN
                <div className="input">
                  <LockKeyhole />
                  <input
                    name="secret"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="current-password"
                    type={show ? "text" : "password"}
                    placeholder="Enter password or PIN"
                    required
                  />
                  <button
                    type="button"
                    aria-label="Show or hide password"
                    onClick={() => reveal(!show)}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              </label>
              {warning}
              <button disabled={busy} className="primary">
                Sign in <ArrowRight />
              </button>
            </form>
          </div>
          <footer>
            © {new Date().getFullYear()} Jokaya Furniture & Interior Design
          </footer>
        </section>
        <section className="art">
          <div>
            <MapPin />
            Masaki, Dar es Salaam
          </div>
        </section>
      </main>
    );
  const active = page === "My jobs" ? "Orders" : page;
  const row = db[active]?.find((r) => r.id === selected);
  const links = access[role] || [];
  const text = (k: string, r: Row, f: string, t?: string) =>
    cell(db, k, r, f, t);
  function value(k: string, r: Row, f: string, t: string) {
    const v = r[f];
    if (f === "remaining") {
      const left = text(k, r, f, t);
      const none = k === "Workers" && !r.totalWage;
      return (
        <span className={"badge " + (left > 0 ? "warn" : none ? "" : "good")}>
          {left > 0 ? money(left) : none ? "No wage set" : "Fully paid"}
        </span>
      );
    }
    if (f === "paid")
      return (
        <>
          {money(text(k, r, f, t))}
          <small>
            Advance {money(paidTo(db, r.id, "Advance"))} · Requested{" "}
            {money(paidTo(db, r.id, "Requested"))}
          </small>
        </>
      );
    if (t === "file" && v)
      return v.startsWith("data:application") ? (
        <a download="receipt.pdf" href={v}>
          Download PDF
        </a>
      ) : (
        <img alt={f} src={v} className="max-h-48 rounded-xl" />
      );
    if (v == null || v === "") return text(k, r, f, t) || "—";
    return isMoney(f, t) ? money(v) : text(k, r, f, t);
  }
  function add(k: string, defaults: Row = {}) {
    return (
      !worker &&
      k !== "Settings" && (
        <button className="primary" onClick={() => form({ k, r: defaults })}>
          <Plus />
          Add {one(k)}
        </button>
      )
    );
  }
  function table(
    k: string,
    rows = db[k],
    nested = false,
    defaults: Row = {},
    action?: React.ReactNode,
    name = title(k),
  ) {
    const cols = columns(k, role)
      .filter(([, t]) => t !== "file")
      .slice(0, worker ? 3 : k === "Orders" ? 5 : 7);
    const num = (t?: string) => (t === "#" ? "num" : "");
    return (
      <section key={k} className="panel">
        {nested && (
          <header>
            <h3>
              {name} <span className="count">{rows.length}</span>
            </h3>
            {action || add(k, defaults)}
          </header>
        )}
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {cols.map(([f, t]) => (
                  <th key={f} className={num(t)}>
                    {label(f, k)}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      nav(worker && k === "Orders" ? "My jobs" : k, r.id);
                  }}
                  onClick={() =>
                    nav(worker && k === "Orders" ? "My jobs" : k, r.id)
                  }
                >
                  {cols.map(([f, t], i) => (
                    <td key={f} className={num(t)}>
                      <span
                        className={
                          ["stage", "status", "method", "type"].includes(f)
                            ? "badge " +
                              String(r[f]).toLowerCase().split(" ")[0]
                            : ""
                        }
                      >
                        {value(k, r, f, t)}
                      </span>
                      {!i && lowStock(r) && (
                        <small className="low">Low stock</small>
                      )}
                    </td>
                  ))}
                  <td>
                    <ChevronRight />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="p-5">No records found.</p>}
      </section>
    );
  }
  function detail(k: string, r: Row) {
    return (
      <>
        <button onClick={() => nav(page)}>
          ← All {title(page).toLowerCase()}
        </button>
        <section className="panel pad">
          <header>
            <h2>{r.name || title(k)}</h2>
            {!worker && !["Staff", "Usage"].includes(k) && (
              <button className="outlineBtn" onClick={() => form({ k, r })}>
                Edit
              </button>
            )}
          </header>
          <div className="facts">
            {columns(k, role).map(([f, t]) => (
              <div key={f}>
                <small>{label(f, k)}</small>
                {worker && f === "stage" ? (
                  <select
                    value={r.stage}
                    onChange={(e) =>
                      request("save", {
                        key: k,
                        id: r.id,
                        data: { stage: e.target.value },
                      })
                    }
                  >
                    {stages.split("|").map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                ) : (
                  value(k, r, f, t)
                )}
              </div>
            ))}
          </div>
          {k === "Orders" &&
            (worker ? (
              <div className="flex flex-wrap gap-3">
                {["Usage", "Problems"].map((x) => (
                  <button
                    className="primary"
                    key={x}
                    onClick={() => form({ k: x, r: { order: r.id } })}
                  >
                    {x === "Usage" ? "Record material use" : "Report problem"}
                  </button>
                ))}
              </div>
            ) : (
              <h3>
                Job cost {money(r.materialsCost + r.labour + r.overhead)} ·
                Balance {money(r.price - r.deposit)}
              </h3>
            ))}
          {k === "Invoices" && (
            <h3>
              Included VAT{" "}
              {money((r.amount * session.vat) / (100 + session.vat))}
            </h3>
          )}
          {k === "Quotes" && (
            <button
              className="primary"
              onClick={() =>
                form({
                  k: "Invoices",
                  r: { name: r.name, customer: r.customer, amount: r.amount },
                })
              }
            >
              Create sale
            </button>
          )}
        </section>
        {Object.keys(db).flatMap((x) =>
          fields(x, role)
            .filter(([, t]) => t === "@" + k)
            .map(([f]) =>
              table(
                x,
                db[x].filter((a) => a[f] === r.id),
                true,
                { [f]: r.id },
              ),
            ),
        )}
      </>
    );
  }
  const clock = db.Attendance?.find((r) => !r.clockOut);
  const tabs = [
    sales,
    ["Orders", "Usage", "Problems"],
    ["Workers", "Payroll", "Attendance"],
    ["Materials", "Suppliers"],
  ].find((a) => a.includes(page));

  const primary = worker
    ? ["Today", "My jobs", "Materials"]
    : role === "Designer"
      ? ["Overview", "Materials", "Products", "Customers"]
      : role === "Cashier"
        ? ["Overview", "Invoices", "Products", "Customers"]
        : ["Overview", "Orders", "Invoices", "Materials"];
  const slot =
    menu || !primary.includes(page) ? primary.length : primary.indexOf(page);
  const short: Record<string, string> = {
    Overview: "Home",
    Invoices: "Sales",
    Orders: "Orders",
    Materials: "Materials",
  };
  const secondary = worker
    ? ["Profile", "Attendance", "Usage", "Problems"]
    : links.filter((k) => !primary.includes(k));
  const main = worker
    ? ["Today", "My jobs", "Materials", "Profile"]
    : links.filter(
        (k) =>
          ![
            "Usage",
            "Problems",
            "Payroll",
            "Attendance",
            "Suppliers",
            "Quotes",
            "Payments",
          ].includes(k),
      );
  return (
    <main className={(dark ? "dark " : "") + (worker ? "worker" : "app")}>
      <aside>
        <Brand />
        {main.map((k) => {
          const Icon = icons[k] || ClipboardList;
          return (
            <button
              className={
                page === k || (tabs?.includes(k) && !main.includes(page))
                  ? "on"
                  : ""
              }
              key={k}
              onClick={() => nav(k)}
            >
              <Icon />
              {title(k)}
            </button>
          );
        })}
      </aside>

      <nav className="bottom" aria-label="Main features">
        <div className="track" aria-hidden="true">
          <div
            className="slider"
            style={{
              width: 100 / (primary.length + 1) + "%",
              transform: "translateX(" + slot * 100 + "%)",
            }}
          >
            <span key={slot} />
          </div>
        </div>
        {primary.map((k) => {
          const Icon = icons[k];
          return (
            <button
              key={k}
              aria-current={!menu && page === k ? "page" : undefined}
              onClick={() => nav(k)}
            >
              <Icon />
              {short[k] || k}
            </button>
          );
        })}
        <button
          aria-expanded={menu}
          aria-controls="more-menu"
          className={menu || !primary.includes(page) ? "on" : ""}
          onClick={() => open(!menu)}
        >
          <Ellipsis />
          More
        </button>
      </nav>
      {menu && (
        <div
          className="moreLayer"
          onKeyDown={(e) => {
            if (e.key === "Escape") open(false);
          }}
        >
          <button
            className="shade"
            aria-label="Close menu"
            onClick={() => open(false)}
          />
          <section id="more-menu" className="sheet" aria-label="More features">
            <header>
              <div>
                <h2>More</h2>
                <small>
                  {user.name} · {role}
                </small>
              </div>
              <button autoFocus aria-label="Close" onClick={() => open(false)}>
                <X />
              </button>
            </header>
            <div className="choices">
              {secondary.map((k) => {
                const Icon = icons[k] || ClipboardList;
                return (
                  <button
                    key={k}
                    className={page === k ? "on" : ""}
                    onClick={() => nav(k)}
                  >
                    <Icon />
                    {title(k)}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
      <article>
        <header className="top">
          <img className="mini" src="/jokaya.jpg" alt="Jokaya" />
          <Demo />
          {mode}
          <div className="identity">
            {user.name}
            <small>{role}</small>
          </div>
          <button aria-label="Sign out" onClick={() => request("logout")}>
            <LogOut />
          </button>
        </header>
        <div className="content">
          <header>
            <h1>{title(page)}</h1>
            {db[active] && !row && !worker && page !== "Settings" && (
              <div className="actions">
                <ExcelButton
                  run={() =>
                    downloadExcel(
                      db,
                      role,
                      title(active).replaceAll(" ", "-"),
                      [{ k: active, name: title(active) }],
                    )
                  }
                />
                {add(active)}
              </div>
            )}
          </header>
          {tabs && !worker && (
            <div className="tabs">
              {tabs
                .filter((k) => links.includes(k))
                .map((k) => (
                  <button
                    className={k === page ? "on" : ""}
                    key={k}
                    onClick={() => nav(k)}
                  >
                    {title(k)}
                  </button>
                ))}
            </div>
          )}
          {!edit && warning}
          {page === "Overview" && (
            <Dashboard {...{ db, nav, owner, vat: session.vat }} />
          )}
          {page === "Reports" && (
            <Reports
              {...{ db, role, vat: session.vat }}
              table={(k, action, name) =>
                table(k, db[k], true, {}, action, name)
              }
            />
          )}
          {page === "Settings" && (
            <section className="panel pad">
              <h3>Sample data backup</h3>
              <p>All tables, excluding sign-in secrets and sessions.</p>
              <Export db={db} />
              <button
                className="low"
                onClick={() =>
                  confirm(
                    "Replace all current records with the original sample?",
                  ) && request("restore")
                }
              >
                Restore sample data
              </button>
            </section>
          )}
          {page === "Today" && (
            <>
              <section className="panel pad">
                <h3>Habari, {user.name.split(" ")[0]}</h3>
                <p>
                  {clock ? "Clocked in at " + clock.clockIn : "Off shift"} ·{" "}
                  {date()}
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    request("save", { key: "Attendance", id: clock?.id })
                  }
                >
                  <Clock />
                  {clock ? "Clock out" : "Clock in"}
                </button>
              </section>
              <h3>Today’s jobs</h3>
              {table(
                "Orders",
                db.Orders.filter((r) => r.stage !== "Delivered").sort((a, b) =>
                  a.due.localeCompare(b.due),
                ),
              )}
            </>
          )}
          {page === "Profile" && (
            <div className="panel pad">
              {user.name} · {role}
              <p>
                {user.email}
                <br />
                {user.phone}
              </p>
            </div>
          )}
          {page === "Help" &&
            [
              "Raw materials|Add the supplier under Suppliers first, then choose it on the raw material. The supplier contact fills in by itself. Items with 5 or fewer in stock are marked low.",
              "Production|Open a production order and edit the stage. Recorded material use reduces stock and adds to job costs.",
              "Sales|Add a sale with the customer, product, amount required and dates. Record what the customer pays under Payments, and the amount remaining updates by itself. Enter VAT-inclusive totals. Order deposits are planning records, separate from sale payments.",
              "Workers|Set each worker's total wage. When you pay, open the worker and add a worker payment, marked Advance or Requested. Paid and remaining amounts update by themselves.",
              "Reports|Owners can download every category in one Excel file, or one category at a time.",
              "Backup|Owners can export all tables from Settings. Restore replaces all changes with the initial sample.",
            ].map((x) => (
              <section className="panel pad" key={x}>
                <h3>{x.split("|")[0]}</h3>
                <p>{x.split("|")[1]}</p>
              </section>
            ))}
          {db[active] &&
            (row ? (
              detail(active, row)
            ) : page === "Settings" ? (
              detail(active, db.Settings[0])
            ) : (
              <>
                {!worker && <Totals db={db} k={active} />}
                <div className="input search">
                  <Search />
                  <input
                    placeholder={"Search " + title(active).toLowerCase()}
                    value={search}
                    onChange={(e) => query(e.target.value)}
                  />
                </div>
                {table(
                  active,
                  db[active].filter((r) =>
                    columns(active, role).some(([f, t]) =>
                      String(text(active, r, f, t) ?? "")
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    ),
                  ),
                )}
              </>
            ))}
        </div>
      </article>
      {edit && (
        <div className="overlay">
          <form
            className="panel pad modal"
            onSubmit={async (e) => {
              e.preventDefault();
              const data: Row = Object.fromEntries(
                new FormData(e.currentTarget),
              );
              for (const [f, v] of Object.entries(data))
                if (v instanceof File) {
                  if (v.size > 3000000) return err("Choose a file under 3 MB.");
                  data[f] = v.size
                    ? await new Promise((resolve) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result);
                        reader.readAsDataURL(v);
                      })
                    : edit.r[f] || "";
                }
              request("save", { key: edit.k, id: edit.r.id, data });
            }}
          >
            <header>
              <h2>
                {edit.r.id ? "Edit" : "Add"} {one(edit.k)}
              </h2>
              <button
                type="button"
                onClick={() => {
                  form(null);
                  err("");
                }}
              >
                <X />
              </button>
            </header>
            <div className="facts">
              {fields(edit.k, role).map(([f, t]) => {
                const opts = t?.startsWith("@")
                  ? db[t.slice(1)]?.map((x) => [
                      x.id,
                      t === "@Invoices"
                        ? text("Payments", { invoice: x.id }, "invoice", t)
                        : x.name + (t === "@Suppliers" ? " · " + x.phone : ""),
                    ])
                  : t?.includes("|")
                    ? t.split("|").map((x) => [x, x])
                    : null;
                return (
                  <label key={f}>
                    {label(f, edit.k)}
                    {isMoney(f, t) && " (TSh)"}
                    {opts ? (
                      <select required name={f} defaultValue={edit.r[f] || ""}>
                        <option value="">Select…</option>
                        {opts.map(([id, n]) => (
                          <option key={id} value={id}>
                            {n}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        name={f}
                        list={
                          edit.k === "Invoices" && f === "name"
                            ? "product-names"
                            : undefined
                        }
                        type={
                          t === "#"
                            ? "number"
                            : t === "secret"
                              ? "password"
                              : t === "optionalTime"
                                ? "time"
                                : ["file", "date", "time"].includes(t)
                                  ? t
                                  : f === "email"
                                    ? "email"
                                    : "text"
                        }
                        min={0}
                        step={t === "#" ? "any" : undefined}
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        required={!["file", "optionalTime", "?"].includes(t)}
                        defaultValue={
                          t === "file"
                            ? undefined
                            : (edit.r[f] ?? (t === "date" ? date() : ""))
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <datalist id="product-names">
              {db.Products?.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            {warning}
            <button className="primary" disabled={busy}>
              Save
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
