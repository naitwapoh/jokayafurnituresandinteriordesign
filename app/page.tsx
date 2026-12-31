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
  FileText,
  Truck,
  HandCoins,
  ArrowLeft,
  Pencil,
  CircleCheck,
  RotateCcw,
  Trash2,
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
  day,
  isMoney,
  lowStock,
  money,
  paidTo,
  wageOf,
  paidFor,
  access,
  date,
} from "./model";
import Dashboard from "./summary";
import Reports, { ExcelButton, Totals } from "./reports";
import { downloadExcel } from "./excel";
import Paper from "./paper";
const titles: Record<string, string> = {
  Orders: "Production orders",
  Materials: "Raw materials",
  Invoices: "Sales",
  Staff: "Staff & roles",
  Payroll: "Worker payments",
};
const title = (k: string) => titles[k] || k;
// Menu sections. Every category is its own page.
const groups: [string, string[]][] = [
  ["", ["Overview"]],
  ["Sales", ["Invoices", "Quotes", "Customers"]],
  ["Workshop", ["Orders", "Workers", "Attendance"]],
  ["Stock", ["Products", "Materials", "Suppliers"]],
  ["Money", ["Expenses", "Reports"]],
  ["Office", ["Staff", "Settings", "Help"]],
];
// The only records shown inside another one: the payments that settle it.
const related: Record<string, string> = {
  Invoices: "Payments",
  Workers: "Payroll",
};
const about: Record<string, string> = {
  Overview: "How the business is doing today.",
  Invoices: "What customers bought, and what they still owe.",
  Payments: "Money received from customers.",
  Quotes: "Prices offered to customers before they buy.",
  Customers: "Who you sell to and how to reach them.",
  Orders: "What each worker is making, for whom and by when.",
  Workers:
    "What each worker has earned, every payment, and what is still owed.",
  Attendance: "When workers clocked in and out.",
  Payroll: "Advances and requested payments given to workers.",
  Products: "Finished furniture you sell.",
  Materials: "What you use to make furniture.",
  Suppliers: "Who you buy from and how to reach them.",
  Expenses: "Money spent, who it went to and the receipt.",
  Reports: "Profit and every record, ready for Excel.",
  Staff: "People who can sign in, and what they can open.",
  Settings: "Company details printed on invoices and quotes.",
  Help: "Short guides to each part of the system.",
};
const payOptions = ["Not paid yet", "Advance", "Paid in full"];
const singular: Record<string, string> = {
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
  Payroll: HandCoins,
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
  Payments: Banknote,
  Quotes: FileText,
  Suppliers: Truck,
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
    [view, filter] = useState("All"),
    [sale, setSale] = useState({
      amount: 0,
      advance: 0,
      paying: payOptions[0],
    }),
    [gone, ask] = useState<{ k: string; r: Row } | null>(null),
    [paying, settle] = useState<Row | null>(null),
    [paper, preview] = useState<{ k: string; r: Row } | null>(null),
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
    filter("All");
    open(false);
    err("");
    form(null);
    preview(null);
    ask(null);
    settle(null);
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
      return true;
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
  useEffect(
    () => setSale({ amount: 0, advance: 0, paying: payOptions[0] }),
    [edit],
  );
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
      </main>
    );
  const active = page === "My jobs" ? "Orders" : page;
  const row = db[active]?.find((r) => r.id === selected);
  const shown = (k: string) => (db[k] || []).filter((r) => !r.removed);
  // Payments are kept with their sale, and worker payments with the workers.
  const links = (access[role] || []).filter(
    (k) => !["Payments", "Payroll"].includes(k),
  );
  const matches = (k: string, r: Row) =>
    columns(k, role).some(([f, t]) =>
      String(text(k, r, f, t) ?? "")
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  const text = (k: string, r: Row, f: string, t?: string) =>
    cell(db, k, r, f, t);
  function value(k: string, r: Row, f: string, t: string) {
    const v = r[f];
    if (f === "remaining") {
      const left = text(k, r, f, t);
      const total = k === "Workers" ? wageOf(db, r.id) : r.amount;
      const none = k === "Workers" && !left && !total;
      return (
        <>
          <span className={"badge " + (left ? "warn" : none ? "" : "good")}>
            {left > 0
              ? money(left)
              : left < 0
                ? "Paid ahead " + money(-left)
                : none
                  ? "No task pay"
                  : "Fully paid"}
          </span>
          {total > 0 && left > 0 && (
            <i
              className="progress"
              role="img"
              aria-label={Math.round(100 - (100 * left) / total) + "% paid"}
            >
              <b style={{ width: 100 - (100 * left) / total + "%" }} />
            </i>
          )}
        </>
      );
    }
    if (f === "totalWage") {
      const n = db.Orders.filter((o) => o.worker === r.id).length;
      return (
        <>
          {money(text(k, r, f, t))}
          <small>
            {n} {n === 1 ? "task" : "tasks"}
          </small>
        </>
      );
    }
    if (k === "Orders" && f === "pay" && !r.pay) return "Not set";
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
        <a download={f + "-" + (r.name || r.id)} href={v}>
          <img alt={f} src={v} className="max-h-48 rounded-xl" />
          Download
        </a>
      );
    if (v == null || v === "") return text(k, r, f, t) || "—";
    if (t === "date") return day(v);
    return isMoney(f, t) ? money(v) : text(k, r, f, t);
  }
  const canEdit = (k: string, r: Row) =>
    !worker && k !== "Usage" && r.id !== "office-admin" && !r.removed;
  const canRemove = (k: string, r: Row) =>
    ["Owner", "Manager"].includes(role) && k !== "Settings" && canEdit(k, r);
  const called = (k: string, r: Row) => {
    const [f, t] = columns(k, role)[0];
    return (
      r.name ||
      String(text(k, r, f, t)) + (r.amount ? " · " + money(r.amount) : "")
    );
  };
  /** Marks an order completed, or records the rest of a sale's money. */
  function complete(k: string, r: Row, look: string) {
    const order = k === "Orders";
    if (
      !["Owner", "Manager"].includes(role) ||
      !(order || (k === "Invoices" && r.amount > paidFor(db, r.id)))
    )
      return null;
    const again = order && r.completed;
    return (
      <button
        className={look + (again ? "" : " done")}
        disabled={busy}
        aria-label={
          (again
            ? "Reopen "
            : order
              ? "Mark order completed: "
              : "Mark payment completed: ") + called(k, r)
        }
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          err("");
          if (order) request("complete", { key: k, id: r.id });
          else settle(r);
        }}
      >
        {again ? <RotateCcw /> : <CircleCheck />}
        {again ? "Reopen" : order ? "Mark completed" : "Mark paid"}
      </button>
    );
  }
  function effects(k: string, r: Row) {
    if (k === "Invoices") {
      const n = db.Payments.filter((p) => p.invoice === r.id).length;
      return n
        ? "Its " +
            (n === 1 ? "payment" : n + " payments") +
            " of " +
            money(paidFor(db, r.id)) +
            " will be removed too."
        : "";
    }
    if (k === "Payments") return "The customer will owe this amount again.";
    if (k === "Payroll") return "The worker will be owed this amount again.";
    if (k === "Orders")
      return r.pay
        ? "The worker's total wage goes down by " + money(r.pay) + "."
        : "";
    if (k === "Workers")
      return "Past orders and payments keep the name. If they can sign in, that stops too.";
    if (k === "Customers") return "Past sales and orders keep the name.";
    if (k === "Suppliers") return "Products and materials keep the name.";
    if (k === "Staff") return "They will no longer be able to sign in.";
    return "";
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
    tools?: React.ReactNode,
  ) {
    const cols = columns(k, role)
      .filter(
        ([f, t]) =>
          (t !== "file" || k === "Expenses") &&
          (worker || (f !== "specification" && f !== "contact")),
      )
      .slice(0, worker ? 3 : 8);
    // The contact sits under the supplier or customer it belongs to.
    const contactOf =
      !worker && columns(k, role).some(([f]) => f === "contact")
        ? k === "Orders"
          ? "customer"
          : "supplier"
        : "";
    const heading = (f: string) =>
      label(f, k) + (f === contactOf ? " & contact" : "");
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
        {tools}
        <div className="scroll">
          <table className="records">
            <thead>
              <tr>
                {cols.map(([f, t]) => (
                  <th key={f} className={num(t)}>
                    {heading(f)}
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
                    <td key={f} className={num(t)} data-label={heading(f)}>
                      <span
                        className={
                          ["status", "method", "type"].includes(f)
                            ? "badge " +
                              String(cell(db, k, r, f))
                                .toLowerCase()
                                .split(" ")[0]
                            : ""
                        }
                      >
                        {t !== "file" ? (
                          value(k, r, f, t)
                        ) : r[f] ? (
                          <span className="badge good">Attached</span>
                        ) : (
                          "—"
                        )}
                      </span>
                      {f === contactOf && (
                        <small>{text(k, r, "contact")}</small>
                      )}
                      {f === "name" && r.completed && (
                        <small>
                          <span className="badge completed">Completed</span>
                        </small>
                      )}
                      {!i && lowStock(r) && (
                        <small className="low">Low stock</small>
                      )}
                    </td>
                  ))}
                  <td className={"go " + k}>
                    {complete(k, r, "rowPaper")}
                    {k === "Invoices" && r.amount > paidFor(db, r.id) && (
                      <button
                        className="rowPaper pay"
                        onKeyDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          form({ k: "Payments", r: { invoice: r.id } });
                        }}
                      >
                        <Banknote />
                        Add payment
                      </button>
                    )}
                    {k === "Workers" &&
                      db.Payroll &&
                      wageOf(db, r.id) > paidTo(db, r.id) && (
                        <button
                          className="rowPaper pay"
                          onKeyDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            err("");
                            form({ k: "Payroll", r: { worker: r.id } });
                          }}
                        >
                          <Banknote />
                          Pay worker
                        </button>
                      )}
                    {["Invoices", "Quotes"].includes(k) && (
                      <button
                        className="rowPaper"
                        onKeyDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          preview({ k, r });
                        }}
                      >
                        <FileText />
                        {k === "Invoices" ? "Invoice" : "Quote"}
                      </button>
                    )}
                    {canEdit(k, r) && (
                      <button
                        className="iconBtn"
                        aria-label={"Edit " + called(k, r)}
                        title="Edit"
                        onKeyDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          err("");
                          form({ k, r });
                        }}
                      >
                        <Pencil />
                        <span>Edit</span>
                      </button>
                    )}
                    {canRemove(k, r) && (
                      <button
                        className="iconBtn danger"
                        aria-label={"Remove " + called(k, r)}
                        title="Remove"
                        onKeyDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          err("");
                          ask({ k, r });
                        }}
                      >
                        <Trash2 />
                        <span>Remove</span>
                      </button>
                    )}
                    {!canEdit(k, r) && <ChevronRight className="inline" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p className="empty">
            {shown(k).length && !nested
              ? "Nothing matches your search or filter."
              : "No records yet."}
          </p>
        )}
      </section>
    );
  }
  function detail(k: string, r: Row) {
    return (
      <>
        {k !== "Settings" && (
          <button
            className="back"
            onClick={() =>
              k === "Payments"
                ? nav("Invoices", r.invoice)
                : k === "Payroll"
                  ? nav("Workers")
                  : nav(page)
            }
          >
            <ArrowLeft />
            {k === "Payments"
              ? "Back to the sale"
              : "All " +
                title(k === "Payroll" ? "Workers" : page).toLowerCase()}
          </button>
        )}
        <section className="panel pad">
          <header>
            <h2>
              {r.name || title(k)}
              {r.completed && (
                <span className="badge completed">
                  Completed {day(r.completed)}
                </span>
              )}
            </h2>
            <div className="actions">
              {complete(k, r, "outlineBtn")}
              {canEdit(k, r) && (
                <button className="outlineBtn" onClick={() => form({ k, r })}>
                  <Pencil />
                  Edit
                </button>
              )}
              {canRemove(k, r) && (
                <button
                  className="outlineBtn danger"
                  onClick={() => ask({ k, r })}
                >
                  <Trash2 />
                  Remove
                </button>
              )}
              {["Invoices", "Quotes"].includes(k) && (
                <button className="primary" onClick={() => preview({ k, r })}>
                  <FileText />
                  {k === "Invoices" ? "View invoice" : "View quote"}
                </button>
              )}
              {k === "Quotes" && (
                <button
                  className="outlineBtn"
                  onClick={() =>
                    form({
                      k: "Invoices",
                      r: {
                        name: r.name,
                        customer: r.customer,
                        amount: r.amount,
                      },
                    })
                  }
                >
                  Create sale
                </button>
              )}
            </div>
          </header>
          <div className="facts show">
            {columns(k, role).map(([f, t]) => (
              <div key={f}>
                <small>{label(f, k)}</small>
                {value(k, r, f, t)}
              </div>
            ))}
          </div>
        </section>
        {Object.keys(db)
          .filter((x) => worker || related[k] === x)
          .flatMap((x) =>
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
  const views: Record<string, [string, (r: Row) => boolean][]> = {
    Invoices: [
      ["Still owing", (r) => r.amount > paidFor(db, r.id)],
      ["Fully paid", (r) => r.amount <= paidFor(db, r.id)],
    ],
    Quotes: ["Draft", "Sent", "Accepted", "Declined"].map((x) => [
      x,
      (r) => r.status === x,
    ]),
    Orders: [
      ["In progress", (r) => !r.completed],
      ["Due in 3 days", (r) => !r.completed && r.due <= date(3)],
      ["Completed", (r) => !!r.completed],
    ],
    Workers: owner
      ? [
          ["To be paid", (r) => wageOf(db, r.id) > paidTo(db, r.id)],
          ["Has tasks", (r) => db.Orders.some((o) => o.worker === r.id)],
        ]
      : [],
    Expenses: [
      ["Cash", (r) => r.method === "Cash"],
      ["Transfer", (r) => r.method === "Transfer"],
      ["No receipt", (r) => !r.receipt],
    ],
    Products: [["Low stock", lowStock]],
    Materials: [["Low stock", lowStock]],
  };
  const options = (!worker && views[active]) || [];
  const chosen = options.find(([n]) => n === view)?.[1];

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
    ? ["Profile", "Attendance"]
    : links.filter((k) => !primary.includes(k));
  const main = worker ? ["Today", "My jobs", "Materials", "Profile"] : links;
  const sections = (keys: string[]): [string, string[]][] =>
    worker
      ? [["", keys]]
      : groups
          .map(([n, ks]): [string, string[]] => [
            n,
            ks.filter((k) => keys.includes(k)),
          ])
          .filter(([, ks]) => ks.length);
  return (
    <main className={(dark ? "dark " : "") + (worker ? "worker" : "app")}>
      <aside>
        <Brand />
        {sections(main).map(([name, keys]) => (
          <div className="group" key={name}>
            {name && <small>{name}</small>}
            {keys.map((k) => {
              const Icon = icons[k] || ClipboardList;
              const on =
                page === k ||
                (k === "Invoices" && page === "Payments") ||
                (k === "Workers" && page === "Payroll");
              return (
                <button
                  className={on ? "on" : ""}
                  aria-current={on ? "page" : undefined}
                  key={k}
                  onClick={() => nav(k)}
                >
                  <Icon />
                  {title(k)}
                </button>
              );
            })}
          </div>
        ))}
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
            {sections(secondary).map(([name, keys]) => (
              <div key={name}>
                {name && <small className="choiceName">{name}</small>}
                <div className="choices">
                  {keys.map((k) => {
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
              </div>
            ))}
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
            <div>
              <h1>{title(page)}</h1>
              {!worker && !row && about[page] && <p>{about[page]}</p>}
            </div>
            {db[active] && !row && !worker && page !== "Settings" && (
              <div className="actions">
                <ExcelButton
                  run={() =>
                    downloadExcel(
                      db,
                      role,
                      title(active).replaceAll(" ", "-"),
                      [
                        active,
                        ...(active === "Workers" && db.Payroll
                          ? ["Payroll"]
                          : []),
                      ].map((k) => ({ k, name: title(k) })),
                    )
                  }
                />
                {add(active)}
              </div>
            )}
          </header>
          {!edit && !gone && !paying && warning}
          {page === "Overview" && (
            <Dashboard
              {...{ db, nav, owner }}
              quick={
                <div className="actions quick">
                  {["Invoices", "Expenses", "Products", "Orders"]
                    .filter((k) => links.includes(k))
                    .map((k) => {
                      const Icon = icons[k] || Banknote;
                      return (
                        <button
                          key={k}
                          className="outlineBtn"
                          onClick={() => form({ k, r: {} })}
                        >
                          <Icon />
                          Add {one(k)}
                        </button>
                      );
                    })}
                </div>
              }
            />
          )}
          {page === "Reports" && (
            <Reports
              {...{ db, role }}
              table={(k, rows, action, name) =>
                table(k, rows, true, {}, action, name)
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
                db.Orders.filter((r) => !r.completed).sort((a, b) =>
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
              "Products & raw materials|Add the supplier under Suppliers first, then choose it on the product or raw material. The supplier contact fills in by itself. Items with 5 or fewer in stock are marked low.",
              "Production|Add an order with the worker, product, customer, date taken and date due. The customer contact fills in by itself. Click Mark completed when it is done.",
              "Sales|Add a sale with the customer, product, amount required and dates. Under Payment choose Not paid yet, Advance or Paid in full. For later payments click Add payment beside the sale, and the amount remaining updates by itself.",
              "Invoices & quotes|Click Invoice or Quote beside a sale or quote to see it with the logo, then print it or save it as a PDF. Owners set the company, payment details and terms in Settings.",
              "Workers|Workers are paid by task. Set the fixed worker pay on each production order, and the worker's total wage adds up by itself. When you pay, click Pay worker beside the name and mark it Advance or Requested. All payments are listed under the workers. Only Owners see or change pay.",
              "Profit|Profit is sales less expenses and the pay for all worker tasks. Record raw material purchases as expenses so they count. Reports also shows profit by month and the cash balance: money received less expenses and worker payments.",
              "Mark completed|Owners and Managers can click Mark completed beside a production order, and Reopen to undo it. On a sale, Mark paid records the remaining amount as received today. To undo that, open the sale and remove the payment.",
              "Edit or remove|Every record has a pencil to edit it and a bin to remove it. Owners and Managers can remove records. Removing a sale also removes its payments. Removed workers, customers and suppliers leave the lists, but past records keep their names.",
              "Reports|Choose Daily, Weekly, Monthly or Yearly at the top and use the arrows to move back or forward. The profit, charts, records and Excel files follow them. Amounts under Today always show the position now.",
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
                {table(
                  active,
                  shown(active).filter(
                    (r) => (!chosen || chosen(r)) && matches(active, r),
                  ),
                  false,
                  {},
                  undefined,
                  undefined,
                  <div className="toolbar">
                    <div className="input search">
                      <Search />
                      <input
                        aria-label={"Search " + title(active).toLowerCase()}
                        placeholder={"Search " + title(active).toLowerCase()}
                        value={search}
                        onChange={(e) => query(e.target.value)}
                      />
                    </div>
                    {options.length > 0 && (
                      <div className="chips" role="group" aria-label="Filter">
                        {[["All", () => true] as const, ...options].map(
                          ([n, test]) => (
                            <button
                              key={n}
                              aria-pressed={view === n}
                              className={view === n ? "on" : ""}
                              onClick={() => filter(n)}
                            >
                              {n}
                              <i>{shown(active).filter(test).length}</i>
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>,
                )}
                {active === "Workers" &&
                  db.Payroll &&
                  table(
                    "Payroll",
                    db.Payroll.filter((r) => matches("Payroll", r)),
                    true,
                  )}
              </>
            ))}
        </div>
      </article>
      {paper && (
        <Paper
          {...{ db, ...paper, company: session.company }}
          close={() => preview(null)}
        />
      )}
      {paying && (
        <div
          className="overlay"
          onKeyDown={(e) => {
            if (e.key === "Escape") settle(null);
          }}
        >
          <form
            className="panel pad modal small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paying-title"
            onSubmit={async (e) => {
              e.preventDefault();
              const method = new FormData(e.currentTarget).get("method");
              if (
                await request("complete", {
                  key: "Invoices",
                  id: paying.id,
                  data: { method },
                })
              )
                settle(null);
            }}
          >
            <h2 id="paying-title">Payment completed?</h2>
            <p>
              {text("Invoices", paying, "customer", "@Customers")} has paid the
              remaining <b>{money(paying.amount - paidFor(db, paying.id))}</b>{" "}
              for {paying.name}. It is recorded as received today.
            </p>
            <label>
              How did the customer pay?
              <select name="method" autoFocus>
                {fields("Payments", role)
                  .find(([f]) => f === "method")![1]
                  .split("|")
                  .map((x) => (
                    <option key={x}>{x}</option>
                  ))}
              </select>
            </label>
            {warning}
            <div className="formEnd">
              <button
                type="button"
                className="outlineBtn"
                onClick={() => {
                  settle(null);
                  err("");
                }}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                <CircleCheck />
                Mark paid
              </button>
            </div>
          </form>
        </div>
      )}
      {gone && (
        <div
          className="overlay"
          onKeyDown={(e) => {
            if (e.key === "Escape") ask(null);
          }}
        >
          <section
            className="panel pad modal small"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="gone-title"
          >
            <h2 id="gone-title">Remove {called(gone.k, gone.r)}?</h2>
            <p>{effects(gone.k, gone.r)} You cannot undo this.</p>
            {warning}
            <div className="formEnd">
              <button
                autoFocus
                className="outlineBtn"
                onClick={() => {
                  ask(null);
                  err("");
                }}
              >
                Cancel
              </button>
              <button
                className="primary remove"
                disabled={busy}
                onClick={async () => {
                  const { k, r } = gone;
                  if (!(await request("remove", { key: k, id: r.id }))) return;
                  ask(null);
                  if (selected !== r.id) return;
                  if (k === "Payments") nav("Invoices", r.invoice);
                  else if (k === "Payroll") nav("Workers");
                  else nav(page);
                }}
              >
                <Trash2 />
                Remove
              </button>
            </div>
          </section>
        </div>
      )}
      {edit && (
        <div className="overlay">
          <form
            className="panel pad modal"
            onInput={(e) => {
              const x = new FormData(e.currentTarget);
              setSale({
                amount: Number(x.get("amount")) || 0,
                advance: Number(x.get("advance")) || 0,
                paying: String(x.get("paying") || payOptions[0]),
              });
            }}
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
                  ? db[t.slice(1)]
                      ?.filter((x) => !x.removed || x.id === edit.r[f])
                      .map((x) => [
                        x.id,
                        t === "@Invoices"
                          ? text("Payments", { invoice: x.id }, "invoice", t)
                          : x.name +
                            (t === "@Suppliers" ? " · " + x.phone : ""),
                      ])
                  : t?.includes("|")
                    ? t.split("|").map((x) => [x, x])
                    : null;
                return (
                  <label key={f}>
                    {label(f, edit.k)}
                    {isMoney(f, t) && " (TSh)"}
                    {t === "file" &&
                      (edit.r[f]
                        ? " (attached, choose a file to replace it)"
                        : " (optional: photo or PDF, up to 3 MB)")}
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
                          ["Invoices", "Orders"].includes(edit.k) &&
                          f === "name"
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
                        required={
                          !["file", "optionalTime", "?"].includes(t) &&
                          !(t === "secret" && edit.r.id)
                        }
                        placeholder={
                          t === "secret" && edit.r.id
                            ? "Leave blank to keep the current one"
                            : undefined
                        }
                        autoComplete={
                          t === "secret" ? "new-password" : undefined
                        }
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
            {edit.k === "Invoices" && !edit.r.id && (
              <fieldset className="payNow">
                <legend>Payment</legend>
                <div className="payOptions">
                  {payOptions.map((x, i) => (
                    <label key={x}>
                      <input
                        type="radio"
                        name="paying"
                        value={x}
                        defaultChecked={!i}
                      />
                      {x}
                    </label>
                  ))}
                </div>
                {sale.paying !== payOptions[0] && (
                  <div className="facts">
                    {sale.paying === "Advance" && (
                      <label>
                        Advance paid (TSh)
                        <input
                          name="advance"
                          type="number"
                          min={1}
                          max={sale.amount || edit.r.amount || undefined}
                          step="any"
                          required
                        />
                      </label>
                    )}
                    <label>
                      Paid by
                      <select name="payMethod" defaultValue="" required>
                        <option value="">Select…</option>
                        {fields("Payments", role)
                          .find(([f]) => f === "method")![1]
                          .split("|")
                          .map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                      </select>
                    </label>
                  </div>
                )}
                <p aria-live="polite">
                  Customer still has to pay{" "}
                  <b>
                    {money(
                      sale.paying === "Paid in full"
                        ? 0
                        : Math.max(
                            0,
                            (sale.amount || edit.r.amount || 0) -
                              (sale.paying === "Advance" ? sale.advance : 0),
                          ),
                    )}
                  </b>
                </p>
              </fieldset>
            )}
            <datalist id="product-names">
              {shown("Products").map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            {warning}
            <div className="formEnd">
              <button
                type="button"
                className="outlineBtn"
                onClick={() => {
                  form(null);
                  err("");
                }}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
