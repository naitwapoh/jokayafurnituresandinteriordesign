import { schema, date, DB } from "./model";
/** Placeholders for invoices and quotes, to be replaced in Settings. */
export const sampleCompany = {
  email: "info@jokaya.co.tz",
  tin: "000-000-000",
  bank: "Sample Bank, Shinyanga Branch",
  accountName: "Jokaya Furniture & Interior Design",
  accountNumber: "0000 0000 0000",
  mobileMoney: "M-Pesa till 000000",
  terms:
    "50% deposit confirms the order and the balance is due before delivery.",
};
export function seed() {
  const d: DB = {};
  for (const k in schema) d[k] = [];
  function add(k: string, ...rows: any[][]) {
    d[k] = rows.map((a, i) =>
      Object.fromEntries([
        ["id", k.slice(0, 3) + (101 + i)],
        ...schema[k].split(" ").map((f, j) => [f.split(":")[0], a[j] ?? ""]),
      ]),
    );
  }
  add(
    "Staff",
    ...[
      "Asha Mwinyi",
      "Idrisa Komba",
      "Neema Salum",
      "Zainab Mrema",
      "Juma Mushi",
    ].map((n, i) => {
      let r = ["Owner", "Manager", "Cashier", "Designer", "Worker"][i];
      return [
        n,
        r,
        n.split(" ")[0].toLowerCase() + "@jokaya.co.tz",
        "+25575412010" + i,
        "Jokaya" + r + "26",
        String(1001 + i),
      ];
    }),
  );
  add("Settings", [
    "Jokaya Furniture & Interior Design",
    "Shinyanga",
    "+255 754 120 100",
    ...Object.values(sampleCompany),
  ]);
  add(
    "Workers",
    ["Juma Mushi", "Carpenter", "+255754120104"],
    ["Rehema Ally", "Upholsterer", "0758231109"],
    ["Baraka Said", "Finisher", "0712325172"],
  );
  add(
    "Customers",
    ["Farida Hassan", "0755882190", "Shinyanga", "Call before delivery"],
    ["Salim Omar", "0783224110", "Shinyanga"],
    ["Grace Mboya", "0712908162", "Shinyanga"],
  );
  add(
    "Suppliers",
    ["Keko Timber", "0765345789", "Shinyanga"],
    ["Kariakoo Textiles", "0718445672", "Shinyanga"],
  );
  add(
    "Products",
    ["Bahari lounge chair", "Sup102", "pc", 3, 850000, 490000],
    ["Kisiwa dining table", "Sup101", "pc", 1, 1950000, 1100000],
    ["Mlimani console", "Sup101", "pc", 4, 720000, 410000],
  );
  add(
    "Materials",
    ["Mvule (ft)", "Sup101", 8500, 45],
    ["MDF 18mm (sheet)", "Sup101", 64000, 6],
    ["High density foam (sheet)", "Sup102", 74000, 3],
    ["Sand linen (m)", "Sup102", 24000, 21],
    ["Brass hinge (pc)", "Sup101", 4500, 60],
    ["Clear lacquer (L)", "Sup101", 32000, 4],
    ["Kitenge cushion", "Sup102", 26000, 12],
    ["Woven pendant", "Sup101", 96000, 2],
  );
  add(
    "Orders",
    [
      "Wor101",
      "Kisiwa dining set",
      date(-6),
      "Cus101",
      date(1),
      500000,
      "Six seats, 180 × 90 cm teak top",
    ],
    [
      "Wor101",
      "Slatted TV console",
      date(-2),
      "Cus102",
      date(3),
      350000,
      "220 cm, hidden cable channel",
    ],
    [
      "Wor102",
      "Bahari sofa",
      date(-9),
      "Cus103",
      date(2),
      780000,
      "Three seats in sand linen",
    ],
  );
  add(
    "Attendance",
    ["Wor101", date(-1), "08:00", "17:00"],
    ["Wor102", date(), "08:15"],
  );
  add(
    "Payroll",
    ["Wor101", 200000, "Advance", date(-6)],
    ["Wor101", 150000, "Requested", date(-1), "School fees"],
    ["Wor102", 300000, "Advance", date(-4)],
  );
  add("Quotes", ["Teak wardrobe", "Cus102", 3100000, date(), "Sent"]);
  add(
    "Invoices",
    ...[
      "Dining set",
      "Console",
      "Sofa",
      "Pendant pair",
      "Office shelving",
      "Armchair",
      "Sideboard",
      "Kitchen fit-out",
    ].map((n, i) => [
      "Cus10" + ((i % 3) + 1),
      n,
      [2800000, 950000, 2200000, 370000, 1200000, 850000, 1350000, 4200000][i],
      date(-[0, 1, 3, 5, 9, 15, 23, 29][i]),
      date(6 - i),
    ]),
  );
  add(
    "Payments",
    ...d.Invoices.map((v, i) => [
      v.id,
      i < 3 ? [1400000, 400000, 900000][i] : v.amount,
      i < 3 ? "Advance" : "Balance",
      ["Bank", "Cash", "M-Pesa", "Mixx by Yas"][i % 4],
      v.date,
      "JK26" + i,
      "EFD-480" + i,
    ]),
  );
  add(
    "Expenses",
    ["Masaki Movers", "Transport", 85000, date(-1), "Cash"],
    ["Keko Timber", "Timber", 680000, date(-4), "Transfer"],
  );
  d.Staff[4].worker = "Wor101";
  return d;
}
