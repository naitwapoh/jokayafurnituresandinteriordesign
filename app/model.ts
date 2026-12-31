export type Row = Record<string, any>;
export type DB = Record<string, Row[]>;
export const stages =
  "Cutting|Assembly|Sanding|Finishing/Polish|Upholstery|Ready|Delivered";
// Fields are separated by spaces, so write a space inside an option as "_".
const method = "method:Cash|Bank|M-Pesa|Mixx_by_Yas";
export const schema: Record<string, string> = {
  Products:
    "name sku materials price:# cost:# stock:# reorderLevel:# finish description:?",
  Materials: "name supplier:@Suppliers unitCost:# stock:#",
  Suppliers: "name phone area",
  Orders:
    "name stage:" +
    stages +
    " worker:@Workers due:date customer:@Customers specification price:# deposit:# materialsCost:# labour:# overhead:# notes:?",
  Workers: "name trade phone totalWage:#",
  Attendance: "worker:@Workers date:date clockIn:time clockOut:optionalTime",
  Payroll: "worker:@Workers amount:# type:Advance|Requested date:date notes:?",
  Customers: "name phone email area notes:?",
  Quotes:
    "name customer:@Customers amount:# date:date status:Draft|Sent|Accepted|Declined",
  Invoices: "customer:@Customers name amount:# date:date due:date",
  Payments:
    "invoice:@Invoices amount:# type:Deposit|Balance " +
    method +
    " date:date reference receiptNumber",
  Expenses: "name category amount:# date:date method:Cash|Transfer",
  Usage: "order:@Orders material:@Materials quantity:# date:date",
  Problems: "order:@Orders problem photo:file date:date",
  Staff:
    "name role:Owner|Manager|Cashier|Designer|Worker email phone password:secret pin:secret",
  Settings: "company area phone vat:#",
};
export const sales = ["Quotes", "Invoices", "Payments"];
export const access: Record<string, string[]> = {
  Owner: ["Overview", ...Object.keys(schema), "Reports", "Help"],
  Manager: [
    "Overview",
    ...Object.keys(schema).filter(
      (k) => !["Staff", "Settings", "Payroll"].includes(k),
    ),
    "Help",
  ],
  Cashier: ["Overview", ...sales, "Customers", "Products", "Help"],
  Designer: [
    "Overview",
    "Products",
    "Materials",
    "Suppliers",
    "Customers",
    "Help",
  ],
  Worker: [
    "Today",
    "My jobs",
    "Materials",
    "Profile",
    "Orders",
    "Attendance",
    "Usage",
    "Problems",
  ],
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
        (f !== "totalWage" &&
          (role !== "Worker" ||
            [
              "name",
              "stage",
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
  Materials: {
    unitCost: "Price",
    stock: "Number in stock",
    contact: "Supplier contact",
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
  Expenses: { method: "Paid by" },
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
  "TSh " + Math.round(n).toLocaleString("en-US");
export const sum = (rows: Row[] = [], key = "amount") =>
  rows.reduce((a, b) => a + Number(b[key] || 0), 0);
export const lowStock = (r: Row) => r.stock <= (r.reorderLevel ?? 5);
export const isMoney = (f: string, t?: string) =>
  t === "#" && !["stock", "reorderLevel", "quantity", "vat"].includes(f);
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
  if (k === "Materials" && role !== "Worker")
    cols.splice(2, 0, ["contact", "calc"]);
  if (k === "Invoices") cols.push(["remaining", "#"]);
  if (k === "Workers" && role === "Owner")
    cols.push(["paid", "#"], ["remaining", "#"]);
  return cols;
}
/** Plain value of one cell, with linked records shown by name. */
export function cell(db: DB, k: string, r: Row, f: string, t?: string): any {
  if (f === "contact")
    return db.Suppliers?.find((s) => s.id === r.supplier)?.phone ?? "";
  if (f === "paid") return paidTo(db, r.id);
  if (f === "remaining")
    return k === "Workers"
      ? (r.totalWage || 0) - paidTo(db, r.id)
      : r.amount - paidFor(db, r.id);
  if (t?.startsWith("@")) {
    const x = db[t.slice(1)]?.find((y) => y.id === r[f]);
    if (x && t === "@Invoices")
      return x.name + " · " + cell(db, "Invoices", x, "customer", "@Customers");
    return x?.name ?? r[f];
  }
  return r[f];
}
