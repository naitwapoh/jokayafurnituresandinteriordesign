import { DB, Row } from "./model";
const removed = [
  "Decor",
  "Projects",
  "Consultations",
  "Mood boards",
  "Proposals",
  "BOQ",
  "Installations",
];
const isDate = (s: any) => /^\d{4}-\d\d-\d\d$/.test(s);
/** Convert records saved before the raw materials, wages and sales changes.
 *  The originals stay in db.archive, which is never sent to the browser. */
export function upgrade(db: DB) {
  if (!db.Decor) return;
  const kept = ["Materials", "Workers", "Payroll", "Payments", "Expenses"];
  db.archive = [
    structuredClone(
      Object.fromEntries([...removed, ...kept].map((k) => [k, db[k] || []])),
    ),
  ];
  db.Materials = [
    ...db.Materials.map((r) => ({
      id: r.id,
      name: r.unit ? r.name + " (" + r.unit + ")" : r.name,
      supplier: r.supplier,
      unitCost: r.unitCost,
      stock: r.stock,
    })),
    ...db.Decor.map((r) => ({
      id: r.id,
      name: r.name,
      supplier: r.supplier,
      unitCost: r.cost,
      stock: r.stock,
    })),
  ];
  // Wages earned so far under the old daily and piece rates.
  db.Workers = db.Workers.map((w) => {
    const days = new Set(
      db.Attendance.filter((a) => a.worker === w.id && a.clockOut).map(
        (a) => a.date,
      ),
    ).size;
    const pieces = db.Payroll.filter(
      (p) => p.worker === w.id && p.type === "Piece-work",
    ).reduce((a, p) => a + p.quantity, 0);
    return {
      id: w.id,
      name: w.name,
      trade: w.trade,
      phone: w.phone,
      totalWage: days * (w.dailyWage || 0) + pieces * (w.pieceRate || 0),
    };
  });
  db.Payroll = db.Payroll.filter((p) => p.type === "Advance").map(
    ({ quantity, ...p }) => ({ ...p, amount: quantity }) as Row,
  );
  // "Mixx by Yas" used to be read as extra "by" and "Yas" fields.
  db.Payments = db.Payments.map(({ by, Yas, ...r }) => {
    const p: Row = r;
    if (!isDate(p.date) && isDate(by))
      Object.assign(p, { receiptNumber: p.date, reference: Yas, date: by });
    if (p.method === "Mixx") p.method = "Mixx by Yas";
    return p;
  });
  db.Expenses = db.Expenses.map((r) => ({
    id: r.id,
    name: r.vendor,
    category: r.category,
    amount: r.amount,
    date: r.date,
    method: r.method === "Cash" ? "Cash" : "Transfer",
  }));
  for (const k of removed) delete db[k];
}
