# HiNexus website

Static site for hinexus.in. Plain HTML, CSS and JavaScript, with no build step.

## Structure

    dist/               everything that gets published
      index.html        the home page
      404.html          page-not-found screen
      website-development/, custom-software/, ai-chatbots-automation/
                        one page per service; header and footer are repeated in each file
      assets/css/       stylesheet
      assets/js/        service picker, motion, project enquiry form
      assets/images/    photos and illustrations (WebP)
      assets/fonts/     Montserrat, served from the site, with its licence (OFL.txt)
      favicon.svg
      demos/            four sample products shown in frames in the Services section
      robots.txt
      sitemap.xml
      _headers          security headers (Cloudflare)
      _redirects        old page addresses to sections of the home page (Cloudflare)
    worker/             saves enquiries to Cloudflare D1 (index.js) and the table it needs (schema.sql)
    .openai/            hosting settings, publish directory is dist

## Preview locally

    python3 -m http.server 8000 --directory dist

Then open http://localhost:8000. `_headers`, `_redirects` and the 404 page only take effect on the host.

## Publishing

Publish the contents of `dist`. Push to `main` first so the repository matches the live site.

## Enquiries

The project form posts to `/api/enquiry`, handled by `worker/index.js`, which saves to a D1 table (`worker/schema.sql`) through the `DB` binding. `wrangler.jsonc` connects the database and the Worker. If saving fails, the visitor gets a text copy instead. Read enquiries in the Cloudflare dashboard under D1.

The chat widget stores name and phone in `chat_leads` as soon as the visitor sends their phone number. A later service selection updates that same row, and optional project details are stored in `chat_lead_briefs` under its lead ID. Apply `worker/schema.sql` to the bound D1 database before deploying the Worker with the chat endpoint. The schema is safe to apply again to an existing database.

## Admin

`/admin` (files in `dist/admin/`) lists every enquiry and chat lead and tracks stage, follow-ups, project work and payments. Its data comes from `/api/admin/*` in `worker/admin.js`, which uses the `deals`, `payments`, `deal_notes` and `activity_log` tables in `worker/schema.sql`. Website enquiries and chat leads get a `deals` row automatically the first time the admin loads after they arrive.

Sections: Dashboard, Leads, Clients, Projects, Follow-ups, Invoices, Payments, Sales, Reports and Settings. Sales shows each month's projects won (agreed price), issued invoices, payments received and what is still to collect, with a drill-down per month. Marking a lead as Won creates its client and adds a handover checklist. Invoices are numbered `INV-YYYY-NNN`; a payment already recorded for a project (such as an advance) is *applied* to an invoice rather than recorded again, so cash received is never counted twice. A project with no agreed price shows its balance as unknown. Marking a lead Won asks for the total price and any advance. Invoices and receipts open a review step first (bill-to details, lines, money already received, checks) before anything is created or downloaded; receipts show the project total, received to date and balance. Payments can be edited, and edits are logged. A draft invoice whose single line still holds the automatic amount follows the project price when it changes; hand-edited drafts and issued invoices are never changed, but the invoice page warns when an invoice and the project price disagree or more has been received than invoiced. A lead can be deleted for good (with its notes, history and original enquiry) unless it has payments or invoices; those can only be archived. Invoices print only the business details entered in Settings, and no tax is calculated.

Projects always keep their client; a project with payments or invoices cannot be moved back to a lead; a payment cannot be counted on an invoice for more than is still due. Contact fixes on a won lead also update its client unless the client was edited separately. Issued invoices keep a copy of the client and business details they were issued with (needs `worker/migrations/003-invoice-snapshot.sql`; until it is run, invoices simply print current details).

Clients, invoices, checklists and settings need the tables in `worker/migrations/002-admin-clients-invoices.sql`. Run that file once in the D1 console for `hinexus` **before** deploying this admin version (it only adds tables and columns; running it a second time just reports that the columns already exist).

Sign-in is a username and password checked by the Worker. It needs three secrets on the `domain` Worker: `ADMIN_USERNAME`, `ADMIN_PASSWORD` (at least 12 characters) and `SESSION_SECRET` (a long random string). Until all three are set, the admin API refuses every request. A session lasts 12 hours; changing the password signs out every device. Five wrong passwords from one connection, or thirty in total, pause sign-in for 15 minutes (`admin_login_failures`).

Keep these as secrets, not in `wrangler.jsonc`, because this repository is public.
