# HiNexus website

Static site for hinexus.in. Plain HTML, CSS and JavaScript, with no build step.

## Structure

    dist/               everything that gets published
      index.html        the home page
      404.html          page-not-found screen
      website-development/, custom-software/, ai-chatbots-automation/
                        one page per service; header and footer are repeated in each file
      assets/css/       stylesheet
      assets/js/        demos, capability picker, project brief download
      assets/images/    photos and illustrations (WebP)
      assets/fonts/     Montserrat (SIL Open Font License), served from the site
      favicon.svg
      demos/            four sample products shown in frames in the "Try what we build" section
      robots.txt
      sitemap.xml
      _headers          security headers (Cloudflare)
      _redirects        old page addresses to sections of the home page (Cloudflare)
    .openai/            hosting settings, publish directory is dist

## Preview locally

    python3 -m http.server 8000 --directory dist

Then open http://localhost:8000. `_headers`, `_redirects` and the 404 page only take effect on the host.

## Publishing

Publish the contents of `dist`. Push to `main` first so the repository matches the live site.

## Known limit

The project brief form sends nothing to HiNexus until `contact` at the top of `dist/assets/js/main.js` has an email or WhatsApp number. With both empty it only downloads a text file to the visitor's computer. With them filled in, the visitor's own WhatsApp or email app opens with the brief, and they still have to press send.
