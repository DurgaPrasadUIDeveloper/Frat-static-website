# Mr. Yoda FRAT Test Website (static)

Built with HTML, Tailwind CSS 4 (local browser build), GSAP + ScrollTrigger, and Locomotive Scroll 5.1.1 with Lenis. All libraries are in assets/vendor, so it works offline. There is no build step or repository test command.

## Run it
Double-click `index.html` to open it in a browser, or upload the whole folder to any static host (Netlify, Vercel, GitHub Pages, cPanel). Keep the `assets` folder next to the HTML files.

## Page
Everything is on one page, `index.html`, in this order:
`#top` hero, `#frat` what is the FRAT test, `#home-collection`, `#book` booking form, `#video`, `#packages`, `#faq`.
The header and footer links jump to these sections.

## Cinematic hero media

The home page uses `assets/video/frat-hero-loop.mp4` as its full-width, muted background. The loop blends the end of the stabilized footage into its opening. The responsive WebP posters show the first frame.

- The background loops independently of scroll. The playback button can pause the video or start it if autoplay is blocked. Visitors who prefer reduced motion see the poster first and can choose **Play animation**.
- On the homepage each wheel gesture eases to a section’s top or through its remaining content if it exceeds the viewport. Incoming sections scale from 70% to full size. Touch, keyboard, and reduced-motion navigation use native scrolling.
- For replacement media, keep the 16:9 composition and the subjects near the center so they remain visible between the copy and form. Export with a front-loaded MP4 index (`faststart`). Serve the file as `video/mp4` with byte-range support. The local `serve.ps1` preview supports video range requests.

## Shared files
- `assets/js/layout.js`: header and footer. Edit the nav list here once (it links to the sections on `index.html`).
- Tailwind colours (`brand`, `accent`) and font are in the `@theme` block in each page `<head>`.
- `assets/js/main.js`: Locomotive Scroll integration and GSAP animations. Hooks: `data-hero-in`, `data-reveal`, `data-stagger`.
- `assets/css/styles.css`: Shared styling, FAQ accordion, and anchor offset.

## Before going live
- Video: replace `href="#"` in `index.html` (the "Watch the full video" button) with the YouTube link.
- Booking form: the form only shows a confirmation message. Connect it to your backend or form service.
- Medical copy: this was edited to describe the FRAT test as supportive, not diagnostic. A physician must review all health wording, and advertising rules for diagnostic claims should be checked.
- Decisions to confirm (the source doc contradicted itself):
  - Turnaround: the site now says "7-10 days" for standard reports and "some tests report faster". Confirm the real timelines.
  - Lab name: the doc mentioned "Altus Lab" once; the site uses "Mr. Yoda" throughout.
  - Packages: the doc does not say which price is the regular price and which is the member price. Confirm the labels.
  - The video title was changed from "Before It's Too Late" to "What parents should know about autism".
- Images: realistic AI-generated healthcare photos are stored locally in `assets/images/`, with responsive WebP sizes. Placement and generation prompts are documented in `assets/images/README.md`.
- Footer disclaimer and the "Mr. Yoda" name are not from the doc. Edit as needed.
- Delete these leftover files, which are no longer used: `frat-test.html`, `home-collection.html`, `packages.html`, `faq.html`, `assets/js/config.js`.
