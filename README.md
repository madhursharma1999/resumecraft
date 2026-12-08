# ResumeCraft

A professional resume builder that runs entirely in your browser. No accounts, no servers, no build step — resumes are saved in the browser's local storage on this computer.

## Run it

```sh
./start.sh          # serves on http://localhost:4700 and opens it
```
(Opening `index.html` directly also works.)

## Features

- **Live preview** of an A4 or US Letter page with page-break markers and zoom.
- **10 templates**: Classic, Professional, Modern, Executive, Minimal, Timeline, Compact, Creative, Elegant, Technical (five marked ATS-friendly).
- **Content editor**: personal details and photo (auto-cropped), summary, experience, education, projects, skills (with levels), languages, certifications, awards, volunteering, publications, references, interests and any number of custom sections.
  Rename, hide, reorder (drag or arrows), duplicate and delete sections and entries. One-click action verbs and `**bold**` in bullets.
- **Design controls**: accent colour (presets or custom), 11 fonts, font size, line height, margins, section spacing, page size, date format, skills display style, contact icons, photo on/off.
- **Review**: a score built from 13 checks recruiters and tracking systems care about (contact info, quantified results, weak verbs, first-person pronouns, bullet length, page count…), each linking to the fix; plus a **job-description keyword matcher**.
- **Export**: PDF (vector, selectable text, via the browser's Save as PDF), Word `.doc`, plain text, copy to clipboard, JSON backup.
- **Import your existing resume**: upload a PDF, Word (.docx) or text file, drop it on the home page, or paste the text (e.g. from LinkedIn). It is read locally and split into contact details, summary, jobs (title, company, location, dates, bullets), education (degree, school, grade), skills, languages, certifications, awards, projects and more. Handles two-column PDFs and PDFs that lost their bullet symbols. Also imports ResumeCraft backups and [JSON Resume](https://jsonresume.org/schema) files.
  Scanned (image-only) PDFs and old `.doc` files can't be read; the app says so and suggests pasting the text instead.
- Multiple resumes, autosave, undo/redo (Ctrl/Cmd+Z, Shift+Z), Ctrl/Cmd+P to export, Ctrl/Cmd+S to save, dark mode for the app, works on phones.

## Files

- `index.html` — app shell
- `js/data.js` — section types, templates, fonts, sample resume
- `js/render.js` — resume → page HTML, plain text, Word
- `js/importer.js` — reads PDF/Word/text resumes and maps them into sections
- `js/app.js` — storage, history, editor, design, review, preview, export
- `vendor/` — PDF.js 3.11.174 and Mammoth 1.8.0 (with licences), loaded only when importing
- `css/app.css` — app UI; `css/resume.css` — the page and its templates
- `test/e2e.mjs` — Playwright end-to-end check (`PW=<path to playwright-core/index.mjs> node test/e2e.mjs <outdir>`)
- `test/import.mjs` — imports fixture resumes through the UI and prints what landed where (`node test/import.mjs <dir with fixtures>`)

## Adding a template

Add an entry to `TEMPLATES` in `js/data.js` (layout `single`, `side-left` or `side-right`; header `center`, `left`, `split`, `band` or `side`) and style it under `.tpl-<key>` in `css/resume.css`.
