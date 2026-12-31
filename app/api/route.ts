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
  if (action === "save") {
    if (!allowed.includes(k) || !Object.hasOwn(schema, k))
      return fail("Access denied");
    let row = db[k].find((r) => r.id === id);
    if (id && !row) return fail("Record missing");
    if (worker) {
      if (
        k === "Orders" &&
        row &&
        own(row) &&
        schema.Orders.split(" ")[1]
          .split(":")[1]
          .split("|")
          .includes(data.stage)
      )
        row.stage = data.stage;
      else if (k === "Attendance") {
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
      if ((id && ["Staff", "Usage"].includes(k)) || (!id && k === "Settings"))
        return fail("Restricted change");
      const next: Row = { ...row, id: id || crypto.randomUUID().slice(0, 8) };
      for (const [f, t] of fields(k, role)) {
        let v = data[f] ?? "";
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
              norm(r.email) === norm(next.email) ||
              norm(r.phone) === norm(next.phone),
          )
        )
          return fail("Email or phone already in use");
        if (next.role === "Worker") {
          let w = db.Workers.find((r) => norm(r.phone) === norm(next.phone));
          if (!w) {
            w = {
              id: crypto.randomUUID(),
              name: next.name,
              trade: "Workshop",
              phone: next.phone,
              totalWage: 0,
            };
            db.Workers.push(w);
          }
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
        o.materialsCost += next.quantity * m.unitCost;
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
      if (k === "Workers") next.totalWage ??= 0;
      if (k === "Payroll" || k === "Workers") {
        const w =
          k === "Workers"
            ? next
            : db.Workers.find((x) => x.id === next.worker)!;
        if (
          paidTo(others("Payroll"), w.id) +
            (k === "Payroll" ? next.amount : 0) >
          w.totalWage
        )
          return fail("Payments exceed the worker's total wage");
      }
      if (k === "Orders" && next.deposit > next.price)
        return fail("Deposit exceeds price");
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
          .map(([f]) => f),
      ),
    );
  }
  const res = NextResponse.json({
    user: pick(user, ["name", "role", "email", "phone"]),
    db: out,
    snapshot: updated,
    vat: worker ? undefined : db.Settings[0].vat,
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
