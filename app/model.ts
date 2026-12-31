export type Row = Record<string, any>;
export type DB = Record<string, Row[]>;
// Fields are separated by spaces, so write a space inside an option as "_".
const method = "method:Cash|Bank|M-Pesa|Mixx_by_Yas";
export const schema: Record<string, string> = {
  Products: "name supplier:@Suppliers unit stock:# price:# cost:#",
  Materials: "name supplier:@Suppliers unitCost:# stock:#",
  Suppliers: "name phone area",
  Orders:
    "worker:@Workers name taken:date customer:@Customers due:date pay:# specification:?",
  Workers: "name trade phone",
  Attendance: "worker:@Workers date:date clockIn:time clockOut:optionalTime",
  Payroll: "worker:@Workers amount:# type:Advance|Requested date:date notes:?",
  Customers: "name phone area notes:?",
  Quotes:
    "name customer:@Customers amount:# date:date status:Draft|Sent|Accepted|Declined",
  Invoices: "customer:@Customers name amount:# date:date due:date",
  Payments:
    "invoice:@Invoices amount:# type:Advance|Balance " +
    method +
    " date:date reference:? receiptNumber:?",
  Expenses:
    "name category amount:# date:date method:Cash|Transfer receipt:file",
  Usage: "order:@Orders material:@Materials quantity:# date:date",
  Problems: "order:@Orders problem photo:file date:date",
  Staff:
    "name role:Owner|Manager|Cashier|Designer|Worker email phone password:secret pin:secret",
  Settings:
    "company area phone email:? tin:? bank:? accountName:? accountNumber:? mobileMoney:? terms:?",
};
export const sales = ["Quotes", "Invoices", "Payments"];
// Switched off for now. Saved records are kept; remove a name here and add it
// back to the menu to use it again.
const off = ["Usage", "Problems"];
const tables = Object.keys(schema).filter((k) => !off.includes(k));
export const access: Record<string, string[]> = {
  Owner: ["Overview", ...tables, "Reports", "Help"],
  Manager: [
    "Overview",
    ...tables.filter((k) => !["Staff", "Settings", "Payroll"].includes(k)),
    "Help",
  ],
  Cashier: ["Overview", ...sales, "Customers", "Products", "Suppliers", "Help"],
  Designer: [
    "Overview",
    "Products",
    "Materials",
    "Suppliers",
    "Customers",
    "Help",
  ],
  Worker: ["Today", "My jobs", "Materials", "Profile", "Orders", "Attendance"],
};
export const date = (offset = 0) =>
  new Date(Date.now() + 10800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export const fields = (k: string, role: string) =>
  schema[k]
    .split(" ")
    .map((x) => x.replaceAll("_", " ").split(":"))
    .filter(
      ([f]) =>
        role === "Owner" ||
        (f !== "pay" &&
          (role !== "Worker" ||
            [
              "name",
              "specification",
              "due",
              "stock",
              "reorderLevel",
              "order",
              "material",
              "quantity",
              "date",
              "problem",
              "photo",
              "clockIn",
              "clockOut",
            ].includes(f))),
    );
const names: Record<string, Record<string, string>> = {
  Products: { name: "Product name", contact: "Supplier contact" },
  Materials: {
    unitCost: "Price",
    stock: "Number in stock",
    contact: "Supplier contact",
  },
  Orders: {
    name: "Product",
    taken: "Order taken",
    contact: "Customer contact",
    due: "Order due",
    pay: "Worker pay",
  },
  Workers: { trade: "Work", remaining: "Remaining amount" },
  Payroll: { type: "Paid as" },
  Invoices: {
    name: "Product",
    amount: "Amount required",
    date: "Starting date",
    due: "End date",
    remaining: "Amount remaining",
  },
  Quotes: { name: "Product" },
  Payments: { invoice: "Sale" },
  Expenses: { name: "Name of person", method: "Paid by" },
  Settings: { tin: "TIN" },
};
export const label = (s: string, k = ""): string =>
  names[k]?.[s] ||
  (s === "receiptNumber"
    ? "TRA EFD receipt number"
    : s === "pin"
      ? "PIN"
      : s === "sku"
        ? "SKU"
        : s[0].toUpperCase() +
          s.slice(1).replace(/[A-Z]/g, (x) => " " + x.toLowerCase()));
export const money = (n: number) =>
  (Math.round(n) < 0 ? "-" : "") +
  "TSh " +
  Math.abs(Math.round(n)).toLocaleString("en-US");
export const sum = (rows: Row[] = [], key = "amount") =>
  rows.reduce((a, b) => a + Number(b[key] || 0), 0);
export const lowStock = (r: Row) => r.stock <= (r.reorderLevel ?? 5);
export const isMoney = (f: string, t?: string) =>
  t === "#" && !["stock", "reorderLevel", "quantity"].includes(f);
/** Workers earn the fixed pay of each production order given to them. */
export const wageOf = (db: DB, worker: string) =>
  sum(
    db.Orders?.filter((o) => o.worker === worker),
    "pay",
  );
export const paidTo = (db: DB, worker: string, type?: string) =>
  sum(
    db.Payroll?.filter(
      (p) => p.worker === worker && (!type || p.type === type),
    ),
  );
export const paidFor = (db: DB, invoice: string) =>
  sum(db.Payments?.filter((p) => p.invoice === invoice));
/** Visible fields of a table plus the columns worked out from other tables. */
export function columns(k: string, role: string): string[][] {
  const cols = fields(k, role).filter(([, t]) => t !== "secret");
  if (["Materials", "Products"].includes(k) && role !== "Worker")
    cols.splice(2, 0, ["contact", "calc"]);
  if (k === "Orders" && role !== "Worker")
    cols.splice(4, 0, ["contact", "calc"]);
  if (k === "Invoices") cols.push(["remaining", "#"]);
  if (k === "Workers" && role === "Owner")
    cols.push(["totalWage", "#"], ["paid", "#"], ["remaining", "#"]);
  return cols;
}
/** Plain value of one cell, with linked records shown by name. */
export function cell(db: DB, k: string, r: Row, f: string, t?: string): any {
  if (f === "contact")
    return (
      (k === "Orders"
        ? db.Customers?.find((c) => c.id === r.customer)
        : db.Suppliers?.find((s) => s.id === r.supplier)
      )?.phone ?? ""
    );
  if (f === "totalWage") return wageOf(db, r.id);
  if (f === "paid") return paidTo(db, r.id);
  if (f === "remaining")
    return k === "Workers"
      ? wageOf(db, r.id) - paidTo(db, r.id)
      : r.amount - paidFor(db, r.id);
  if (t?.startsWith("@")) {
    const x = db[t.slice(1)]?.find((y) => y.id === r[f]);
    if (x && t === "@Invoices")
      return x.name + " · " + cell(db, "Invoices", x, "customer", "@Customers");
    return x?.name ?? r[f];
  }
  return r[f];
}
/** Readable date such as 6 Jan 2027, optionally some days later. */
export const day = (s: string, add = 0) => {
  const d = new Date(s);
  if (isNaN(+d)) return s;
  d.setUTCDate(d.getUTCDate() + add);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};
