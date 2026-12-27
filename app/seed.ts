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
    ["Juma Mushi", "Carpenter", "+255754120104", 35000, 15000],
    ["Rehema Ally", "Upholsterer", "0758231109", 40000, 20000],
    ["Baraka Said", "Finisher", "0712325172", 32000, 12000],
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
    "Decor",
    ["Kitenge cushion", "Sup102", 55000, 26000, 12, 4],
    ["Woven pendant", "Sup101", 185000, 96000, 2, 3],
  );
  add(
    "Materials",
    ...["Timber", "Board", "Foam", "Fabric", "Hardware", "Finishes"].map(
      (c, i) => [
        [
          "Mvule",
          "MDF 18mm",
          "High density foam",
          "Sand linen",
          "Brass hinge",
          "Clear lacquer",
        ][i],
        c,
        [45, 6, 3, 21, 60, 4][i],
        ["ft", "sheet", "sheet", "m", "pc", "L"][i],
        5,
        [8500, 64000, 74000, 24000, 4500, 32000][i],
        i === 2 || i === 3 ? "Sup102" : "Sup101",
      ],
    ),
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
    ["Wor101", "Advance", 10000, date(-1)],
    ["Wor101", "Piece-work", 2, date(-1)],
  );
  add("Quotes", ["Teak wardrobe", "Cus102", 3100000, date(), "Sent"]);
  add(
    "Invoices",
    ...[
      "Dining set",
      "Console",
      "Sofa",
      "Pendant pair",
      "Studio retainer",
      "Armchair",
      "Sideboard",
      "Kitchen fit-out",
    ].map((n, i) => [
      n,
      "Cus10" + ((i % 3) + 1),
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
    ["Transport", "Masaki Movers", 85000, date(-1), "Cash", "Delivery"],
    ["Timber", "Keko Timber", 680000, date(-4), "Bank", "Mvule"],
  );
  add(
    "Projects",
    [
      "Oysterbay villa",
      "Concept & mood board",
      "Cus101",
      "Oysterbay",
      date(15),
      7800000,
      4950000,
    ],
    [
      "Masaki apartment",
      "Installation",
      "Cus102",
      "Masaki",
      date(4),
      4200000,
      2800000,
    ],
  );
  add("Consultations", [
    "Pro101",
    date(-6),
    "Coastal living room with local timber",
  ]);
  add("Mood boards", [
    "Pro101",
    "Indigo, sisal and natural mvule",
    "/studio.png",
  ]);
  add("Proposals", [
    "Pro102",
    "Living and dining fit-out",
    4200000,
    "Approved",
  ]);
  add("BOQ", ["Pro102", "Dining chairs", 6, 210000]);
  add("Installations", [
    "Pro102",
    date(3),
    "Juma & Baraka",
    "Lift access booked",
  ]);
  d.Staff[4].worker = "Wor101";
  return d;
}
