import { CompactEncrypt, compactDecrypt } from "jose";
import fs from "node:fs";
import { scryptSync, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { seed } from "../seed";
import {
  access,
  fields,
  label,
  paidFor,
  paidTo,
  wageOf,
  schema,
  DB,
  Row,
  date,
} from "../model";
import { upgrade } from "../upgrade";
const file = ".data/demo.json";
// Sample accounts have publicly known passwords, so they are off unless testing.
const sampleIds = ["Sta101", "Sta102", "Sta103", "Sta104", "Sta105"];
const canSignIn = (r: Row) =>
  process.env.JOKAYA_SAMPLE_LOGINS === "1" || !sampleIds.includes(r.id);
const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[ ()-]/g, "")
    .replace(/^(\+?255|0)(?=\d{9}$)/, "");
function saveLocal(db: DB) {
  fs.mkdirSync(".data", { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(db));
  fs.renameSync(file + ".tmp", file);
}
function pick(r: Row, keys: string[]) {
  return Object.fromEntries(["id", ...keys].map((k) => [k, r[k]]));
}
export async function POST(req: NextRequest) {
  const fail = (error: string) => NextResponse.json({ error }, { status: 400 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Invalid request");
  const {
    action,
    key: k,
    id,
    data = {},
    login,
    secret,
    snapshot,
  } = await req.json();

  const hosted = process.env.VERCEL === "1";
  const key = Buffer.from(process.env.JOKAYA_DEMO_KEY || "", "hex");
  if (hosted && key.length !== 32)
    return fail("The hosted sample is awaiting configuration.");
  let db: DB;
  if (hosted && snapshot) {
    try {
      const { plaintext } = await compactDecrypt(snapshot, key, {
        keyManagementAlgorithms: ["dir"],
        contentEncryptionAlgorithms: ["A256GCM"],
      });
      db = JSON.parse(new TextDecoder().decode(plaintext));
    } catch {
      return fail(
        "Unable to read this browser’s demo data. Open a private window to start a fresh sample.",
      );
    }
  } else
    db =
      !hosted && fs.existsSync(file)
        ? JSON.parse(fs.readFileSync(file, "utf8"))
        : seed();
  upgrade(db);
  let updated: string | undefined;
  async function save(records: DB) {
    if (!hosted) return saveLocal(records);
    updated = await new CompactEncrypt(
      new TextEncoder().encode(JSON.stringify(records)),
    )
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .encrypt(key);
  }
  db.sessions = (db.sessions || []).filter((s) => s.until > Date.now());
  const email = process.env.JOKAYA_ADMIN_EMAIL?.trim().toLowerCase();
  const [salt, hash] = (process.env.JOKAYA_ADMIN_HASH || "").split(":");
  const admin: Row | undefined =
    email && salt && /^[a-f0-9]{128}$/.test(hash)
      ? {
          id: "office-admin",
          name: "Jokaya Office",
          role: "Owner",
          email,
          phone: "",
        }
      : undefined;
  let token = req.cookies.get("jk")?.value;
  if (action === "logout" || action === "login")
    db.sessions = db.sessions.filter((s) => s.token !== token);
  if (action === "login") {
    if (typeof login !== "string" || typeof secret !== "string" || !secret)
      return fail("Enter your sign-in details.");
    const u =
      admin && login.trim().toLowerCase() === email
        ? timingSafeEqual(
            scryptSync(secret.trim(), salt, 64),
            Buffer.from(hash, "hex"),
          )
          ? admin
          : undefined
        : db.Staff.find(
            (r) =>
              canSignIn(r) &&
              [norm(r.email), norm(r.phone)].includes(norm(login)) &&
              [r.password, r.pin].includes(secret) &&
              secret,
          );
    if (!u) return fail("Check your email or phone and password or PIN.");
    token = crypto.randomUUID();
    db.sessions.push({ token, user: u.id, until: Date.now() + 43200000 });
    await save(db);
  }
  if (action === "logout") await save(db);
  const uid = db.sessions.find((s) => s.token === token)?.user;
  const user =
    uid === "office-admin"
      ? admin
      : db.Staff.find((r) => r.id === uid && canSignIn(r));
  if (!user) {
    const empty = NextResponse.json({ snapshot: updated });
    empty.cookies.delete("jk");
    return empty;
  }
  const role = user.role,
    worker = role === "Worker",
    allowed = access[role];
  const own = (r: Row) => r.worker === user.worker;
  if (action === "restore" && role === "Owner") {
    db = {
      ...seed(),
      sessions: db.sessions.filter(
        (s) => s.token === token && ["Sta101", "office-admin"].includes(s.user),
      ),
    };
    await save(db);
    if (!db.sessions.length) return NextResponse.json({});
  }
  if (action === "remove") {
    if (
      !["Owner", "Manager"].includes(role) ||
      !allowed.includes(k) ||
      !Object.hasOwn(schema, k) ||
      k === "Settings"
    )
      return fail("Access denied");
    const row = db[k].find((r) => r.id === id);
    if (!row) return fail("This record cannot be removed");
    const drop = (t: string, test: (r: Row) => boolean) => {
      db[t] = (db[t] || []).filter((r) => !test(r));
    };
    const used = (t: string, f: string) =>
      (db[t] || []).some((r) => r[f] === id);
    const signOut = (staff: string) => {
      db.sessions = db.sessions.filter((s) => s.user !== staff);
    };
    if (k === "Staff") {
      if (id === user.id) return fail("You cannot remove your own account");
      signOut(id);
    }
    if (k === "Workers") {
      const login = db.Staff.find((r) => r.worker === id);
      if (login && role !== "Owner")
        return fail("Ask an Owner to remove a worker who can sign in");
      if (login) {
        signOut(login.id);
        drop("Staff", (r) => r.id === login.id);
      }
    }
    if (k === "Invoices") drop("Payments", (r) => r.invoice === id);
    if (k === "Orders")
      for (const t of ["Usage", "Problems"]) drop(t, (r) => r.order === id);
    // Past records still need the name, so people in use are only hidden.
    const keepName =
      (k === "Workers" &&
        ["Orders", "Payroll", "Attendance"].some((t) => used(t, "worker"))) ||
      (k === "Customers" &&
        ["Orders", "Invoices", "Quotes"].some((t) => used(t, "customer"))) ||
      (k === "Suppliers" &&
        ["Products", "Materials"].some((t) => used(t, "supplier"))) ||
      (k === "Materials" && used("Usage", "material"));
    if (keepName) row.removed = true;
    else drop(k, (r) => r.id === id);
    await save(db);
  }
  if (action === "complete") {
    if (!["Owner", "Manager"].includes(role) || !allowed.includes(k))
      return fail("Access denied");
    const row = db[k]?.find((r) => r.id === id);
    if (!row) return fail("Record missing");
    if (k === "Orders") row.completed = row.completed ? "" : date();
    else if (k === "Invoices") {
      // The rest of the money is recorded, so sales and payments always agree.
      const amount = row.amount - paidFor(db, id);
      if (!(amount > 0)) return fail("This sale is already fully paid");
      const methods = fields("Payments", role).find(
        ([f]) => f === "method",
      )![1];
      if (!methods.split("|").includes(data?.method))
        return fail("Choose how the customer paid");
      db.Payments.unshift({
        id: crypto.randomUUID().slice(0, 8),
        invoice: id,
        amount,
        type: "Balance",
        method: data.method,
        date: date(),
        reference: "",
        receiptNumber: "",
      });
    } else return fail("Access denied");
    await save(db);
  }
  if (action === "save") {
    if (!allowed.includes(k) || !Object.hasOwn(schema, k))
      return fail("Access denied");
    let row = db[k].find((r) => r.id === id);
    if (id && !row) return fail("Record missing");
    if (worker) {
      if (k === "Attendance") {
        const open = db.Attendance.find((r) => own(r) && !r.clockOut);
        const t = new Date(Date.now() + 10800000).toISOString().slice(11, 16);
        if (open && id === open.id) open.clockOut = t;
        else if (!open && !id)
          db.Attendance.unshift({
            id: crypto.randomUUID(),
            worker: user.worker,
            date: date(),
            clockIn: t,
            clockOut: "",
          });
        else return fail("Refresh attendance");
      } else if (!(
        ["Usage", "Problems"].includes(k) &&
        !id &&
        db.Orders.some((r) => own(r) && r.id === data.order)
      ))
        return fail("Access denied");
    }
    if (!worker || ["Usage", "Problems"].includes(k)) {
      if ((id && k === "Usage") || (!id && k === "Settings"))
        return fail("Restricted change");
      const next: Row = { ...row, id: id || crypto.randomUUID().slice(0, 8) };
      for (const [f, t] of fields(k, role)) {
        let v = data[f] ?? "";
        // A blank password or PIN keeps the current one.
        if (t === "secret" && row && v === "") continue;
        if (t === "#" && v !== "" && Number.isFinite(+v) && +v >= 0) v = +v;
        else if (
          typeof v !== "string" ||
          (!v.trim() && !["?", "file", "optionalTime"].includes(t)) ||
          t === "#" ||
          (t?.includes("|") && !t.split("|").includes(v)) ||
          (t?.startsWith("@") && !db[t.slice(1)].some((x) => x.id === v)) ||
          (t === "file" &&
            v &&
            v !== "/studio.png" &&
            !/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/.test(v))
        )
          return fail("Check " + label(f, k).toLowerCase());
        next[f] = v;
      }
      if (k === "Staff") {
        if (email && norm(next.email) === norm(email))
          return fail("Reserved office email");
        if (
          db.Staff.some(
            (r) =>
              r.id !== id &&
              (norm(r.email) === norm(next.email) ||
                norm(r.phone) === norm(next.phone)),
          )
        )
          return fail("Email or phone already in use");
        if (id === user.id && next.role !== role)
          return fail("You cannot change your own role");
        if (row && (data.password || data.pin || next.role !== row.role))
          db.sessions = db.sessions.filter(
            (s) => s.user !== id || s.token === token,
          );
        if (next.role !== "Worker") next.worker = undefined;
        else {
          let w =
            db.Workers.find((r) => r.id === next.worker) ||
            db.Workers.find((r) => norm(r.phone) === norm(next.phone));
          if (!w) {
            w = {
              id: crypto.randomUUID(),
              name: next.name,
              trade: "Workshop",
              phone: next.phone,
            };
            db.Workers.push(w);
          }
          delete w.removed;
          next.worker = w.id;
        }
      }
      // Existing payments, leaving out the one being edited.
      const others = (t: string): DB => ({
        [t]: k === t ? db[t].filter((x) => x.id !== id) : db[t],
      });
      if (k === "Usage") {
        const m = db.Materials.find((r) => r.id === next.material)!,
          o = db.Orders.find((r) => r.id === next.order)!;
        if (!next.quantity || next.quantity > m.stock)
          return fail("Check available stock");
        m.stock -= next.quantity;
        o.materialsCost = (o.materialsCost || 0) + next.quantity * m.unitCost;
      }
      if (k === "Payments" || k === "Invoices") {
        const inv =
          k === "Invoices"
            ? next
            : db.Invoices.find((x) => x.id === next.invoice)!;
        if (
          paidFor(others("Payments"), inv.id) +
            (k === "Payments" ? next.amount : 0) >
          inv.amount
        )
          return fail("Payments exceed the amount required");
      }
      if (k === "Invoices" && next.due < next.date)
        return fail("End date is before the starting date");
      if (k === "Orders") next.pay ??= 0;
      if (
        k === "Payroll" &&
        paidTo(others("Payroll"), next.worker) + next.amount >
          wageOf(db, next.worker)
      )
        return fail(
          "Payments exceed the pay for this worker's tasks. Set the worker pay on their production orders first",
        );
      const full = data.paying === "Paid in full";
      if (k === "Invoices" && !id && (full || data.paying === "Advance")) {
        const amount = full ? next.amount : Number(data.advance);
        if (!(amount > 0)) return fail("Enter the advance paid");
        if (amount > next.amount)
          return fail("The advance cannot be more than the amount required");
        const methods = fields("Payments", role).find(
          ([f]) => f === "method",
        )![1];
        if (!methods.split("|").includes(data.payMethod))
          return fail("Choose how the customer paid");
        db.Payments.unshift({
          id: crypto.randomUUID().slice(0, 8),
          invoice: next.id,
          amount,
          type: full ? "Balance" : "Advance",
          method: data.payMethod,
          date: next.date,
          reference: "",
          receiptNumber: "",
        });
      }
      if (k === "Orders" && next.due < next.taken)
        return fail("Order due is before the order was taken");
      if (row) Object.assign(row, next);
      else db[k].unshift(next);
    }
    await save(db);
  }
  const out: DB = {};
  if (admin && role === "Owner") db.Staff = [admin, ...db.Staff];
  for (const table of allowed.filter((x) => Object.hasOwn(schema, x))) {
    let rows = db[table];
    if (worker && table !== "Materials")
      rows = rows.filter((r) =>
        ["Usage", "Problems"].includes(table)
          ? db.Orders.some((o) => own(o) && o.id === r.order)
          : own(r),
      );
    out[table] = rows.map((r) =>
      pick(
        r,
        fields(table, role)
          .filter(([, t]) => t !== "secret")
          .map(([f]) => f)
          .concat("removed", "completed"),
      ),
    );
  }
  const res = NextResponse.json({
    user: pick(user, ["name", "role", "email", "phone"]),
    db: out,
    snapshot: updated,
    // Printed on invoices and quotes by every role that handles sales.
    company: allowed.includes("Invoices")
      ? pick(
          db.Settings[0],
          fields("Settings", "Owner").map(([f]) => f),
        )
      : undefined,
  });
  if (token)
    res.cookies.set("jk", token, {
      httpOnly: true,
      secure: hosted,
      sameSite: "strict",
      path: "/",
      maxAge: 43200,
    });
  return res;
}
