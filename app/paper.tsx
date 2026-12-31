import { Printer, X } from "lucide-react";
import { cell, day, DB, money, paidFor, Row } from "./model";
/** Printable A4 invoice or quote. */
export default function Paper({
  db,
  k,
  r,
  company,
  close,
}: {
  db: DB;
  k: string;
  r: Row;
  company: Row;
  close: () => void;
}) {
  const invoice = k === "Invoices";
  const kind = invoice ? "Invoice" : "Quote";
  const number =
    (invoice ? "INV-" : "QUO-") + r.id.replace(/^(Inv|Quo)/, "").toUpperCase();
  const customer = db.Customers?.find((c) => c.id === r.customer);
  const paid = invoice ? paidFor(db, r.id) : 0;
  const left = r.amount - paid;
  const dates = invoice
    ? [
        ["Starting date", day(r.date)],
        ["End date", day(r.due)],
      ]
    : [
        ["Date", day(r.date)],
        ["Valid until", day(r.date, 30)],
      ];
  const pay = [
    ["Bank", company.bank],
    ["Account name", company.accountName],
    ["Account number", company.accountNumber],
    ["Mobile money", company.mobileMoney],
  ].filter(([, v]) => v);
  const sample = [company.tin, company.accountNumber, company.mobileMoney].some(
    (v) => /0{3}[ -]?0{3}/.test(v || ""),
  );
  function print() {
    const title = document.title;
    // Browsers use the page title as the PDF file name.
    document.title = [
      "Jokaya",
      kind,
      number,
      cell(db, k, r, "customer", "@Customers"),
    ]
      .join("-")
      .replaceAll(" ", "-");
    window.print();
    document.title = title;
  }
  return (
    <div
      className="paperLayer"
      role="dialog"
      aria-modal="true"
      aria-label={kind + " " + number}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="paperBar">
        <button autoFocus className="outlineBtn" onClick={close}>
          <X />
          Close
        </button>
        {sample && (
          <span role="note">
            Sample company or payment details. Change them in Settings before
            sending.
          </span>
        )}
        <button className="primary" onClick={print}>
          <Printer />
          Print or save as PDF
        </button>
      </div>
      <div className="paper">
        <div className="paperTop">
          <img src="/letterhead.jpg" alt="Jokaya Furniture & Interiors" />
          <div>
            <h2>{kind}</h2>
            <b>{number}</b>
            {invoice ? (
              <span className={"stamp " + (left > 0 ? "" : "paid")}>
                {left <= 0 ? "Paid" : paid ? "Part paid" : "Unpaid"}
              </span>
            ) : (
              r.status === "Accepted" && (
                <span className="stamp paid">Accepted</span>
              )
            )}
          </div>
        </div>
        <div className="paperInfo">
          <div>
            <small>From</small>
            <b>{company.company}</b>
            <p>{company.area}</p>
            <p>{company.phone}</p>
            {company.email && <p>{company.email}</p>}
            {company.tin && <p>TIN {company.tin}</p>}
          </div>
          <div>
            <small>{invoice ? "Bill to" : "Prepared for"}</small>
            <b>{customer?.name || r.customer}</b>
            <p>{customer?.phone}</p>
            <p>{customer?.area}</p>
          </div>
          <div>
            {dates.map(([n, v]) => (
              <div key={n}>
                <small>{n}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Description</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>{r.name}</td>
              <td className="num">{money(r.amount)}</td>
            </tr>
          </tbody>
        </table>
        <div className="paperBottom">
          <div>
            {pay.length > 0 && (
              <>
                <h3>Payment details</h3>
                {pay.map(([n, v]) => (
                  <p key={n}>
                    {n}: <b>{v}</b>
                  </p>
                ))}
              </>
            )}
          </div>
          <dl>
            <div className={invoice ? "strong" : "due"}>
              <dt>Total</dt>
              <dd>{money(r.amount)}</dd>
            </div>
            {invoice && (
              <>
                <div>
                  <dt>Paid</dt>
                  <dd>{money(paid)}</dd>
                </div>
                <div className="due">
                  <dt>Amount remaining</dt>
                  <dd>{money(left)}</dd>
                </div>
              </>
            )}
          </dl>
        </div>
        {company.terms && (
          <div className="terms">
            <h3>Terms</h3>
            <p>{company.terms}</p>
          </div>
        )}
        <div className="signs">
          <span>For {company.company}</span>
          <span>Customer signature</span>
        </div>
      </div>
    </div>
  );
}
