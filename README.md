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

Access is limited twice:
1. Cloudflare Zero Trust → Access → a self-hosted application covering `hinexus.in/admin` and `hinexus.in/api/admin`, with a policy that allows only the owner's email.
2. The Worker checks the Access login on every admin request. It needs three secrets on the `domain` Worker: `ACCESS_TEAM_DOMAIN` (for example `yourteam.cloudflareaccess.com`), `ACCESS_AUD` (the application's AUD tag) and `ADMIN_EMAILS` (comma-separated). Until all three are set, the admin API refuses every request.

Keep these as secrets, not in `wrangler.jsonc`, because this repository is public.
