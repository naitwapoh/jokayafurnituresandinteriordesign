import { schema, date, DB } from "./model";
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
    "Masaki, Dar es Salaam",
    "+255 754 120 100",
    18,
  ]);
  add(
    "Workers",
    ["Juma Mushi", "Carpenter", "+255754120104", 850000],
    ["Rehema Ally", "Upholsterer", "0758231109", 780000],
    ["Baraka Said", "Finisher", "0712325172", 640000],
  );
  add(
    "Customers",
    [
      "Farida Hassan",
      "0755882190",
      "farida@example.com",
      "Oysterbay",
      "Call before delivery",
    ],
    ["Salim Omar", "0783224110", "salim@example.com", "Masaki"],
    ["Grace Mboya", "0712908162", "grace@example.com", "Mikocheni"],
  );
  add(
    "Suppliers",
    ["Keko Timber", "0765345789", "Keko"],
    ["Kariakoo Textiles", "0718445672", "Kariakoo"],
  );
  add(
    "Products",
    [
      "Bahari lounge chair",
      "JK-101",
      "Mvule, linen",
      850000,
      490000,
      3,
      2,
      "Natural oil",
      "Indigo upholstery",
    ],
    [
      "Kisiwa dining table",
      "JK-102",
      "Teak",
      1950000,
      1100000,
      1,
      2,
      "Matte",
      "Seats six",
    ],
    [
      "Mlimani console",
      "JK-103",
      "Oak",
      720000,
      410000,
      4,
      1,
      "Walnut",
      "Two drawers",
    ],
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
      "Kisiwa dining set",
      "Assembly",
      "Wor101",
      date(1),
      "Cus101",
      "Six seats, 180 × 90 cm teak top",
      2800000,
      1400000,
      900000,
      350000,
      120000,
      "Oil finish",
    ],
    [
      "Slatted TV console",
      "Cutting",
      "Wor101",
      date(3),
      "Cus102",
      "220 cm, hidden cable channel",
      950000,
      400000,
      320000,
      110000,
      60000,
    ],
    [
      "Bahari sofa",
      "Upholstery",
      "Wor102",
      date(2),
      "Cus103",
      "Three seats in sand linen",
      2200000,
      900000,
      820000,
      260000,
      80000,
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
    ["Wor103", 640000, "Requested", date(-2)],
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
      i < 3 ? "Deposit" : "Balance",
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
