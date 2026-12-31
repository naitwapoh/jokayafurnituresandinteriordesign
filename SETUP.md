# Jokaya sample workspace

## Local preview

Use Node 24 and npm. Run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:3467. For development use `npm run dev` instead. Use one process at a time. Run `npm test` with the server running and Chrome installed to exercise all five seeded accounts, role filters, phone menus and desktop navigation. Tests expect Juma's original two jobs.

The sample is local only. Do not expose it publicly or use real staff credentials, personal records, receipts or payroll. Demo passwords and PINs are intentionally known and stored in plain text. The first successful sign-in creates .data/demo.json. Keep the file private, including on synced drives. The server keeps records and attachments there across restarts. Sessions expire after 12 hours. Theme preference is local to the browser.

| Name | Role | Email | Sample phone | Password | PIN |
|---|---|---|---|---|---|
| Asha Mwinyi | Owner | asha@jokaya.co.tz | 0754120100 | JokayaOwner26 | 1001 |
| Idrisa Komba | Manager | idrisa@jokaya.co.tz | 0754120101 | JokayaManager26 | 1002 |
| Neema Salum | Cashier | neema@jokaya.co.tz | 0754120102 | JokayaCashier26 | 1003 |
| Zainab Mrema | Designer | zainab@jokaya.co.tz | 0754120103 | JokayaDesigner26 | 1004 |
| Juma Mushi | Worker | juma@jokaya.co.tz | 0754120104 | JokayaWorker26 | 1005 |

These five sample logins are off by default. To use them, or to run `npm test`, set JOKAYA_SAMPLE_LOGINS=1 in .env.local, then remove it afterwards. Sign in with the office administrator described below instead.

Use either identifier and either secret. The phone numbers are invented. New worker accounts match an existing worker by phone or create a worker record. Only put workshop specifications in the worker-visible job name and specification. Keep contact and financial details in their dedicated fields.

## Using the sample

On phones use the bottom bar and More. Select a row to open details, related records and editing controls. Payments reduce the amount remaining on a sale. Material use and problem reports are switched off in app/model.ts; their saved records are kept. Enter raw material and furniture stock adjustments manually. Products and raw materials with 5 or fewer in stock are marked low. Each production order has a fixed worker pay, set by an Owner. A worker's total wage is the pay for all orders given to them. Worker payments are listed on the Workers page. Record each payment as Advance or Requested; the remaining amount is calculated. Owners and Managers can remove any record; every role except Worker can edit the records it can open. Removing a sale removes its payments. They can also mark an order completed (or reopen it), and mark a sale paid, which records the remaining amount as a Balance payment dated today. Workers, customers and suppliers with past records are hidden (removed: true), so those records keep the name. Profit is an estimate for the chosen dates from sales less expenses and total wages, so record raw material purchases as expenses. These calculations are for demonstration.

Every list has a Download Excel button, and Reports downloads all categories in one workbook for all dates, a day, a week (Monday to Sunday), a month or a year. Records saved before the raw materials, wages and sales changes are converted when first loaded; the originals, including the removed design studio, stay under archive in .data/demo.json until the sample is restored. Owners can export all tables in Settings. JSON retains attachments, CSV combines tables with a Table column. Neither includes credentials or sessions. Restore regenerates the original sample and resets changes after confirmation. It does not import a backup. Attachments support JPG, PNG, WebP and PDF up to 3 MB each.

## Future Supabase connection

No Supabase client or credentials are active. Adding environment variables alone will not switch data sources. The SQL is a staging baseline and has not been applied or tested against a live database.

1. In an isolated Supabase staging project review and apply supabase/migrations/202612270001_workshop.sql using the SQL editor. Run supabase/seed.sql only in staging. It contains fixed example dates and no passwords. The migration creates a JSONB record store keyed by kind and id, a membership table, RLS, a filtered read function and two private storage buckets.
2. Provision users with Supabase Auth and fresh credentials. With an administrator connection insert workshop_members rows using the Auth UUID, staff_id Sta101 through Sta105 in table order and exact role spelling. Set worker_id to Wor101 for Juma and NULL for the others. Membership must be maintained by trusted code. Seeded Staff records alone confer no access.
3. Install @supabase/supabase-js and @supabase/ssr in the integration branch. Keep NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local and deployment configuration. If privileged writes are needed, keep SUPABASE_SECRET_KEY on the server only. Never commit secrets.
4. Replace the sample sessions in app/api/route.ts with verified Auth sessions. Resolve phone or email server-side. For PIN support implement a separate server-side, rate-limited verifier with salted hashes, lockouts and audit records. Remove all demo accounts, sample hints, restore and plaintext credential paths from production.
5. Replace file reads with the authenticated read_workshop RPC. Direct record access is owner-only. Implement transactional write functions for other roles with membership, assignment and field checks matching the route. Lock stock and invoice rows before adjusting usage or payments. Return the company and payment details through a narrow authenticated function for sales staff. Validate all references and add audit and concurrency tests.
6. Upload attachments through the validated server to receipts or job-problems. Prefix problem paths with the worker Auth UUID and a slash. Store object paths and issue short-lived signed links after checking access.
7. Test each role with independent sessions, direct API requests and storage reads. Confirm worker isolation, backups and recovery before switching to live data. Keep sample mode visible until the integration passes these checks.


## Optional office administrator

The local server supports a separate password-only Owner account named Jokaya Office. It remains available after a sample reset. Configure JOKAYA_ADMIN_EMAIL and JOKAYA_ADMIN_HASH in the server's private .env.local file and restart the server. The hash format is a random 16-byte salt encoded as hex, a colon, then the hex output of Node crypto.scryptSync(password, saltHex, 64). Transfer those two settings privately when moving the sample to another computer. Both values are required to sign in while the sample logins are off. Never commit the environment file. Keep this demo local.

## Hosted sample on Vercel

Set JOKAYA_ADMIN_EMAIL and JOKAYA_ADMIN_HASH as above, plus JOKAYA_DEMO_KEY containing 32 random bytes encoded as 64 hexadecimal characters. Keep all three server-only. Use sensitive production variables and redeploy after changing them. The Vercel route uses encrypted per-browser demo snapshots and an HTTP-only cookie in place of local disk. Refreshes preserve changes in that browser. Other devices start with a separate sample. Clearing site storage or replacing the demo key loses access to saved changes. Use small attachments in the hosted demo because browser storage and request limits apply. Sample logins are off unless JOKAYA_SAMPLE_LOGINS is set to 1. Never set it on a public site. Do not use real records until a production database and access controls are configured.
