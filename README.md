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
