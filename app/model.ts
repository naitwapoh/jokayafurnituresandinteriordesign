export type Row = Record<string, any>;
export type DB = Record<string, Row[]>;
export const stages =
  "Cutting|Assembly|Sanding|Finishing/Polish|Upholstery|Ready|Delivered";
export const phases =
  "Consultation|Site visit|Concept & mood board|Proposal approved|Procurement & production|Installation|Handover";
const method = "method:Cash|Bank|M-Pesa|Mixx by Yas";
export const schema: Record<string, string> = {
  Products:
    "name sku materials price:# cost:# stock:# reorderLevel:# finish description:?",
  Decor: "name supplier:@Suppliers price:# cost:# stock:# reorderLevel:#",
  Materials:
    "name category:Timber|Board|Foam|Fabric|Hardware|Finishes stock:# unit reorderLevel:# unitCost:# supplier:@Suppliers",
  Suppliers: "name phone area",
  Orders:
    "name stage:" +
    stages +
    " worker:@Workers due:date customer:@Customers specification price:# deposit:# materialsCost:# labour:# overhead:# notes:?",
  Workers: "name trade phone dailyWage:# pieceRate:#",
  Attendance: "worker:@Workers date:date clockIn:time clockOut:optionalTime",
  Payroll:
    "worker:@Workers type:Advance|Piece-work quantity:# date:date notes:?",
  Customers: "name phone email area notes:?",
  Quotes:
    "name customer:@Customers amount:# date:date status:Draft|Sent|Accepted|Declined",
  Invoices: "name customer:@Customers amount:# date:date due:date",
  Payments:
    "invoice:@Invoices amount:# type:Deposit|Balance " +
    method +
    " date:date reference receiptNumber",
  Expenses:
    "category vendor amount:# date:date " + method + " note:? receipt:file",
  Projects:
    "name phase:" +
    phases +
    " customer:@Customers area due:date revenue:# cost:# notes:?",
  Consultations: "project:@Projects date:date brief",
  "Mood boards": "project:@Projects concept image:file",
  Proposals: "project:@Projects scope amount:# status:Draft|Sent|Approved",
  BOQ: "project:@Projects item quantity:# unitCost:#",
  Installations: "project:@Projects date:date team notes:?",
  Usage: "order:@Orders material:@Materials quantity:# date:date",
  Problems: "order:@Orders problem photo:file date:date",
  Staff:
    "name role:Owner|Manager|Cashier|Designer|Worker email phone password:secret pin:secret",
  Settings: "company area phone vat:#",
};
export const studio = [
  "Projects",
  "Consultations",
  "Mood boards",
  "Proposals",
  "BOQ",
  "Installations",
];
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
    ...studio,
    "Products",
    "Decor",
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
    .map((x) => x.split(":"))
    .filter(
      ([f]) =>
        role === "Owner" ||
        (!["dailyWage", "pieceRate", "revenue"].includes(f) &&
          !(k === "Projects" && f === "cost") &&
          (role !== "Worker" ||
            [
              "name",
              "stage",
              "specification",
              "due",
              "stock",
              "unit",
              "category",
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
export const label = (s: string) =>
  s === "receiptNumber"
    ? "TRA EFD receipt number"
    : s === "pin"
      ? "PIN"
      : s === "sku"
        ? "SKU"
        : s[0].toUpperCase() +
          s.slice(1).replace(/[A-Z]/g, (x) => " " + x.toLowerCase());
