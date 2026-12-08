/* ResumeCraft — reads an existing resume (PDF, Word .docx, text, or pasted text)
   and turns it into ResumeCraft sections. Everything runs locally in the browser. */
'use strict';
(() => {
  const uid = RC.uid;

  // ---------- loading the readers (vendored, loaded only when needed) ----------
  const loaded = {};
  const loadScript = src => loaded[src] || (loaded[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => { delete loaded[src]; rej(new Error('Could not load the file reader. Run ResumeCraft with ./start.sh and try again.')); };
    document.head.appendChild(s);
  }));

  // ---------- PDF → lines (with layout: rows, segments, two-column detection) ----------
  async function pdfLines(buf) {
    await loadScript('vendor/pdf.min.js');
    const lib = window.pdfjsLib;
    lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p), W = page.getViewport({ scale: 1 }).width;
      const tc = await page.getTextContent();
      const items = tc.items.filter(i => i.str !== undefined && i.str.trim())
        .map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height || 10 }));
      const segs = segments(rows(items));
      const cols = splitColumns(segs, W);
      cols.forEach((col, ci) => {
        let first = true;
        for (const r of rows(col.map(s => ({ ...s, s: s.t, w: s.x1 - s.x })))) {
          out.push({ t: r.items.map(i => i.s).join('   ').replace(/\s+$/, ''), x: r.items[0].x, x1: Math.max(...r.items.map(i => i.x + i.w)), y: r.y,
            h: Math.max(...r.items.map(i => i.h)), page: p, col: ci, multi: r.items.length > 1, colStart: first && ci > 0 });
          first = false;
        }
      });
    }
    return mergeWrapped(out);
  }
  // join lines that a PDF wrapped (previous line runs to the right edge, next starts at the same left edge)
  // a line wrapped if the next line's first word would not have fitted in the space left on it
  function wrapped(p, l, G) {
    // a capitalised action verb almost always starts a new bullet rather than continuing one
    if (/^(?:[A-Z][a-z]+ed|Led|Built|Ran|Won|Grew|Cut|Drove|Made|Wrote|Taught|Set up|Shipped|Owned|Took|Began|Brought|Kept|Sold|Gave|Oversaw|Spoke|Leading|Managing|Building|Designing|Developing|Creating)\b/.test(l.t)) return false;
    const room = G.max - p.x1, first = (l.t.split(/\s+/)[0] || '').length * l.h * .5 + l.h * .3;
    if (/^[\p{Ll}\d(&,.;:]/u.test(l.t)) return room < Math.max(first + 6, (G.max - G.min) * .13);
    return room < first + 2;
  }
  function mergeWrapped(L) {
    const g = {};
    for (const l of L) { const o = g[l.page + '/' + l.col] || (g[l.page + '/' + l.col] = { min: 1e9, max: 0 }); o.min = Math.min(o.min, l.x); o.max = Math.max(o.max, l.x1); }
    const out = [];
    for (const l of L) {
      const p = out[out.length - 1], G = g[l.page + '/' + l.col];
      l.ind = l.x > G.min + 6;
      if (p && p.page === l.page && p.col === l.col && !p.multi && !l.multi && !l.colStart && Math.abs(p.h - l.h) < .6
        && p.y > l.y && p.y - l.y < Math.max(p.h, l.h) * 1.75
        && wrapped(p, l, G) && l.x >= p.x - 3 && l.x <= p.x + 24
        && !BULLET.test(l.t) && !headingType(l.t) && !headingType(p.t) && !RANGE.test(l.t) && !RANGE.test(p.t)) {
        p.t = /[-‐]$/.test(p.t) ? p.t + l.t : p.t + ' ' + l.t; p.x1 = l.x1; p.y = l.y;
        continue;
      }
      out.push({ ...l });
    }
    return out;
  }
  // group items into rows by baseline
  function rows(items) {
    const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x), rs = [];
    for (const it of sorted) {
      const r = rs.length && rs[rs.length - 1];
      if (r && Math.abs(r.y - it.y) <= Math.max(2, Math.min(r.h, it.h) * .45)) { r.items.push(it); r.h = Math.max(r.h, it.h); }
      else rs.push({ y: it.y, h: it.h, items: [it] });
    }
    rs.forEach(r => r.items.sort((a, b) => a.x - b.x));
    return rs;
  }
  // split each row where there's a wide horizontal gap; join close items into text
  function segments(rs) {
    const segs = [];
    for (const r of rs) {
      let cur = null;
      for (const it of r.items) {
        const gap = cur ? it.x - cur.x1 : 0;
        if (cur && gap < Math.max(14, it.h * 1.6)) {
          const sp = gap > it.h * .18 && !/\s$/.test(cur.t) && !/^\s/.test(it.s) ? ' ' : '';
          cur.t += sp + it.s; cur.x1 = Math.max(cur.x1, it.x + it.w); cur.h = Math.max(cur.h, it.h);
        } else {
          cur = { t: it.s, x: it.x, x1: it.x + it.w, y: r.y, h: it.h };
          segs.push(cur);
        }
      }
    }
    segs.forEach(s => s.t = s.t.replace(/\s+/g, ' ').trim());
    return segs.filter(s => s.t);
  }
  // find a vertical gutter that no text crosses → two columns, read left then right
  function splitColumns(segs, W) {
    if (segs.length < 14) return [segs];
    let best = null, run = null;
    for (let gx = W * .18; gx <= W * .72; gx += 2) {
      const cross = segs.filter(s => s.x < gx - 1 && s.x1 > gx + 1).length;
      const L = segs.filter(s => s.x1 <= gx).length, R = segs.filter(s => s.x >= gx).length;
      const ok = cross <= Math.max(1, segs.length * .03) && L >= 6 && R >= 6;
      if (ok) { run = run || { a: gx, b: gx }; run.b = gx; if (!best || run.b - run.a > best.b - best.a) best = { ...run }; }
      else run = null;
    }
    if (!best || best.b - best.a < 6) return [segs];
    const g = (best.a + best.b) / 2;
    return [segs.filter(s => s.x1 <= g + 1), segs.filter(s => s.x1 > g + 1)];
  }

  // ---------- Word (.docx) → lines ----------
  async function docxLines(buf) {
    await loadScript('vendor/mammoth.browser.min.js');
    const { value } = await window.mammoth.convertToHtml({ arrayBuffer: buf });
    const d = new DOMParser().parseFromString(value, 'text/html'), out = [];
    const text = el => el.textContent.replace(/\s+/g, ' ').trim();
    const block = (el, out) => {
      const tag = el.tagName;
      if (/^H[1-6]$/.test(tag)) { const t = text(el); t && out.push({ t, head: true }); }
      else if (tag === 'UL' || tag === 'OL') { for (const li of el.children) { const own = [...li.childNodes].filter(n => !(n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName))).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim(); own && out.push({ t: '• ' + own }); [...li.children].filter(c => /^(UL|OL)$/.test(c.tagName)).forEach(c => block(c, out)); } }
      else if (tag === 'TABLE') {
        for (const tr of el.querySelectorAll('tr')) {
          const cells = [...tr.children].map(td => { const o = []; [...td.children].forEach(c => block(c, o)); if (!td.children.length && text(td)) o.push({ t: text(td) }); return o; });
          if (cells.every(c => c.length <= 1)) { const t = cells.map(c => c[0] ? c[0].t : '').filter(Boolean).join('   '); t && out.push({ t }); }
          else cells.forEach(c => out.push(...c));
        }
      } else if (tag === 'P' || tag === 'DIV') {
        const parts = el.innerHTML.split(/<br\s*\/?>/i).map(h => { const x = document.createElement('div'); x.innerHTML = h; return x.textContent.replace(/[ \t ]+/g, ' ').trim(); }).filter(Boolean);
        const bold = el.children.length && [...el.children].every(c => c.tagName === 'STRONG' || c.tagName === 'B') && el.textContent.trim() === [...el.children].map(c => c.textContent).join('').trim();
        parts.forEach(t => out.push({ t, bold }));
      } else { const t = text(el); t && out.push({ t }); }
    };
    [...d.body.children].forEach(el => block(el, out));
    return out;
  }

  const textLines = s => String(s).replace(/\r/g, '').split('\n').map(l => ({ t: l.replace(/\t+/g, '   ').replace(/[  ]{3,}/g, '   ').trim() })).filter(l => l.t);

  // ---------- vocabulary ----------
  const HEAD = [
    ['summary', /^(professional |career |executive |personal )?(summary|profile|objective|about( me)?|overview|statement|introduction|career objective|summary of qualifications)$/],
    ['experience', /^((professional|work|relevant|employment|career|industry|internship)\s+)*(experience|history|employment|internships?)( history)?$|^work$|^positions?( held)?$|^experience (and|&) employment$/],
    ['education', /^(education|academic (background|qualifications|history|profile)|qualifications|education (and|&) (training|qualifications|certifications)|educational (background|qualifications))$/],
    ['skills', /^((technical|core|key|professional|relevant|top|it|computer|hard|soft)\s+)?(skills|competencies|expertise|technologies|skill ?set|proficiencies|strengths)( (and|&) (tools|technologies|expertise|interests|abilities|competencies))?$|^tools( (and|&) technologies)?$|^tech(nical)? stack$|^areas of expertise$/],
    ['projects', /^((personal|academic|selected|key|notable|side|technical|relevant)\s+)?projects$/],
    ['certifications', /^(certifications?|certificates?|licen[sc]es?( (and|&) certifications?)?|certifications? (and|&) (licen[sc]es?|training|courses)|courses|coursework|training|professional development)$/],
    ['languages', /^languages?( spoken)?$/],
    ['awards', /^(awards?|honou?rs?( (and|&) awards?)?|awards? (and|&) (honou?rs|achievements|recognition)|achievements|accomplishments|recognition|key achievements)$/],
    ['volunteer', /^(volunteer(ing)?( experience| work)?|community (service|involvement)|leadership (and|&) (volunteering|activities)|extra-?curricular( activities)?|activities)$/],
    ['publications', /^(publications?|research( experience)?|papers|presentations)$/],
    ['references', /^references?$/],
    ['interests', /^(interests|hobbies( (and|&) interests)?|interests (and|&) hobbies|personal interests)$/],
    ['contact', /^(contact( me| info(rmation)?| details)?|personal (details|information|info))$/]
  ];
  const norm = t => t.replace(/^([A-Za-z] ){2,}[A-Za-z]$/, m => m.replace(/ /g, '')).toLowerCase().replace(/[:：|•·_*#\-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
  function headingType(t) {
    const k = norm(t);
    if (!k || k.length > 48) return null;
    for (const [ty, re] of HEAD) if (re.test(k)) return ty;
    return null;
  }

  const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const D1 = `(?:${MON}\\.?,?\\s*'?\\d{2,4}(?!\\d)|(?<!\\d)\\d{1,2}[/.\\-]\\d{4}(?!\\d)|(?<!\\d)\\d{4}[/.\\-]\\d{1,2}(?!\\d)|(?<!\\d)(?:19|20)\\d{2}(?!\\d))`;
  const PRESENT = '(?:present|current(?:ly)?|now|today|ongoing|till date|to date|date)';
  const RANGE = new RegExp(`${D1}\\s*(?:-|–|—|to|until|till|~|→|>)\\s*(?:${D1}|${PRESENT})`, 'i');
  const ONE = new RegExp(`(?:${D1}|${PRESENT})`, 'gi');
  const SINGLE = new RegExp(D1, 'i');
  const DURATION = /\(?\s*\d+\s*(?:yrs?|years?|mos?|months?)(?:\s*,?\s*\d+\s*(?:mos?|months?))?\s*\)?/gi;
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function toYM(tok) {
    tok = tok.trim().toLowerCase();
    if (new RegExp(`^${PRESENT}$`, 'i').test(tok)) return { present: true };
    let m = new RegExp(`^(${MON})\\.?,?\\s*'?(\\d{2,4})$`, 'i').exec(tok);
    if (m) { let y = m[2]; if (y.length === 2) y = (+y > 50 ? '19' : '20') + y; return { v: `${y}-${String(MONTHS.indexOf(m[1].slice(0, 3)) + 1).padStart(2, '0')}` }; }
    if ((m = /^(\d{1,2})[/.\-](\d{4})$/.exec(tok)) && +m[1] >= 1 && +m[1] <= 12) return { v: `${m[2]}-${m[1].padStart(2, '0')}` };
    if ((m = /^(\d{4})[/.\-](\d{1,2})$/.exec(tok)) && +m[2] >= 1 && +m[2] <= 12) return { v: `${m[1]}-${m[2].padStart(2, '0')}` };
    if (/^\d{4}$/.test(tok)) return { v: tok };
    return { v: tok };
  }
  // pull a date range (or single date) out of a line; returns {start,end,current,rest}
  function takeDates(t, allowSingle = true) {
    let m = RANGE.exec(t);
    if (m) {
      const toks = m[0].match(ONE) || [];
      const a = toYM(toks[0] || ''), b = toYM(toks[toks.length - 1] || '');
      return { start: a.v || '', end: b.present ? '' : (b.v || ''), current: !!b.present, rest: clean(t.replace(m[0], ' ').replace(DURATION, ' ')) };
    }
    if (allowSingle && (m = SINGLE.exec(t))) {
      const a = toYM(m[0]);
      return { start: '', end: a.v || '', current: false, rest: clean(t.replace(m[0], ' ').replace(DURATION, ' ')), single: true };
    }
    return null;
  }
  const clean = s => s.replace(/\(\s*\)/g, '').replace(/^[\s|•·,;:–—-]+|[\s|•·,;:–—-]+$/g, '').replace(/\s{2,}(?=\S)/g, m => m.length >= 3 ? '   ' : ' ').trim();

  const BULLET = /^\s*(?:[•·▪◦●○■□➢➤►▶✓✔❖◆♦*•‣⁃▪●-]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/u;
  const SEP = /\s{3,}|\s+[|•·◆♦▪]\s+|\s*\|\s*|\s+[–—]\s+|\s+-\s+/;
  const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
  const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/[^\s|,()]+/i;
  const GITHUB = /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,()]+/i;
  const URL = /(?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|dev|io|me|net|org|co|ai|app|site|page|xyz|tech|design|in|uk|de|ca|au|eu|info|portfolio|blog)(?:\/[^\s|,()]*)?/i;
  const PHONE = /(?:\+?\d[\d\s().\-]{7,}\d)/;
  const COUNTRIES = 'usa|us|united states|uk|united kingdom|england|scotland|wales|ireland|india|canada|germany|france|spain|italy|netherlands|australia|new zealand|singapore|uae|united arab emirates|japan|china|hong kong|brazil|mexico|sweden|norway|denmark|finland|switzerland|austria|belgium|portugal|poland|israel|south africa|nigeria|kenya|pakistan|bangladesh|sri lanka|philippines|indonesia|malaysia|vietnam|thailand|korea|south korea|saudi arabia|qatar|egypt|turkey|argentina|chile|colombia';
  const LOC = new RegExp(`^(?:remote|hybrid|on-?site|(?:[A-Z][A-Za-z.'\\-]+(?: [A-Z][A-Za-z.'\\-]+){0,3}),\\s*(?:[A-Z]{2}|${COUNTRIES})(?:,\\s*(?:${COUNTRIES}))?(?:\\s+\\d{5})?|(?:${COUNTRIES}))(?:\\s*\\((?:remote|hybrid|on-?site)\\))?$`, 'i');
  const COMPANY = /\b(inc|llc|ltd|limited|corp(?:oration)?|co\.|company|group|technologies|technology|solutions|systems|labs?|gmbh|plc|pvt|bank|hospital|agency|studios?|partners|consulting|services|software|health|capital|ventures|foundation|institute|media|networks|global|international)\b/i;
  const ROLE = /\b(engineer|developer|manager|analyst|designer|intern|consultant|director|lead|specialist|associate|officer|coordinator|architect|scientist|assistant|head|vp|vice president|president|founder|co-?founder|teacher|nurse|accountant|administrator|executive|representative|technician|programmer|researcher|editor|writer|advisor|strategist|owner|partner|supervisor|trainee|apprentice|fellow|tutor|instructor|professor|lecturer|clerk|agent|recruiter|marketer|product|sales|operator|chef|cashier)\b/i;
  const DEGREE = /\b(bachelor|master|b\.?\s?s\.?c?|m\.?\s?s\.?c?|b\.?\s?a\.?|m\.?\s?a\.?|b\.?\s?e\.?|m\.?\s?e\.?|b\.?\s?tech|m\.?\s?tech|b\.?\s?com|m\.?\s?com|bba|mba|ph\.?\s?d|doctor(ate)?|diploma|degree|associate'?s?|high school|secondary|a-?levels?|gcse|hsc|ssc|certificate|bachelors|masters|b\.?\s?eng|m\.?\s?eng|llb|llm|md|bfa|mfa)\b/i;
  const SCHOOL = /\b(university|college|institute|school|academy|polytechnic|iit|nit|conservatory|universit[äé]t|école)\b/i;
  const GRADE = /\b(c?gpa|grade|percentage|honou?rs|cum laude|distinction|first class|second class|merit|\d(?:\.\d+)?\s*\/\s*(?:4|5|10)(?:\.0)?|\d{2}(?:\.\d+)?\s*%)\b/i;
  const words = s => (String(s).match(/[\p{L}\p{N}'’-]+/gu) || []).length;
  const titleCase = s => s.toLowerCase().replace(/(^|[\s\-'’(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const prettyHead = s => { const t = s.replace(/[:：]+$/, '').trim(); return t === t.toUpperCase() ? titleCase(t) : t; };

  // ---------- parse lines into a resume ----------
  function parse(lines) {
    lines = lines.map(l => ({ ...l, t: l.t.replace(/\s+$/, '') }))
      .filter(l => l.t && !/^(page\s*\d+(\s*(of|\/)\s*\d+)?|\d+\s*\/\s*\d+|-\s*\d+\s*-)$/i.test(l.t.trim()));
    for (const l of lines) {
      const m = BULLET.exec(l.t);
      if (m && l.t.slice(m[0].length).trim()) { l.bullet = true; l.t = l.t.slice(m[0].length).trim(); }
      l.type = !l.bullet && headingType(l.t);
      if (!l.type && l.head && words(l.t) <= 5 && !EMAIL.test(l.t)) l.type = 'custom';
      // PDFs often drop the bullet glyph: an indented, sentence-length line is a bullet
      if (!l.bullet && !l.type && l.ind && !l.multi && words(l.t) >= 5 && !RANGE.test(l.t)) l.bullet = true;
    }
    // headings in one document share a look; drop lookalikes (e.g. a skill group called "Languages")
    const cands = lines.filter(l => l.type && l.type !== 'custom');
    if (cands.length >= 3) {
      const up = l => /\p{L}/u.test(l.t) && l.t === l.t.toUpperCase();
      const nUp = cands.filter(up).length;
      const hs = cands.map(l => l.h).filter(Boolean).sort((a, c) => a - c), hMed = hs[Math.floor(hs.length / 2)];
      for (const l of cands) {
        if (nUp >= cands.length * .6 && nUp >= 2 && !up(l)) l.type = null;
        else if (hMed && l.h && Math.abs(l.h - hMed) > hMed * .15 && cands.filter(c => c.h && Math.abs(c.h - hMed) <= hMed * .15).length >= 2) l.type = null;
      }
    }
    // unknown ALL-CAPS short lines after the top block become custom sections
    const firstHead = lines.findIndex(l => l.type);
    lines.forEach((l, k) => {
      if (l.type || l.bullet || k < Math.max(3, firstHead)) return;
      const t = l.t.replace(/[:：]$/, '');
      if (t.length >= 4 && t.length <= 40 && /\p{Lu}/u.test(t) && t === t.toUpperCase() && !/\d/.test(t) && words(t) <= 4 && !SEP.test(t) && !LOC.test(t) && !RANGE.test(t)) l.type = 'custom';
    });

    // split into blocks
    const top = [], blocks = [];
    let cur = null;
    for (const l of lines) {
      if (l.colStart) cur = null;
      if (l.type) { cur ={ type: l.type, title: prettyHead(l.t), lines: [] }; blocks.push(cur); continue; }
      (cur ? cur.lines : top).push(l);
    }

    const r = RC.blankResume('Imported resume');
    r.sections = [];
    const b = r.basics;
    const extraSummary = [];
    contactFrom(top, b, extraSummary, true);
    for (const bl of blocks.filter(x => x.type === 'contact')) contactFrom(bl.lines, b, extraSummary, false);

    const add = (type, title, items) => {
      if (!items.length) return;
      const ex = type !== 'custom' && r.sections.find(s => s.type === type);
      if (ex) ex.items.push(...items.map(i => ({ id: uid(), ...i })));
      else r.sections.push({ id: uid(), type, title: title || RC.TYPES[type].label, hidden: false, items: items.map(i => ({ id: uid(), ...i })) });
    };
    if (extraSummary.length && !blocks.some(x => x.type === 'summary')) add('summary', 'Summary', [{ text: paragraph(extraSummary) }]);

    for (const bl of blocks) {
      const L = bl.lines;
      switch (bl.type) {
        case 'contact': break;
        case 'summary': add('summary', bl.title, L.length ? [{ text: paragraph(L.map(l => l.t)) }] : []); break;
        case 'experience': case 'volunteer': {
          const jobs = entries(L).map(e => toJob(e, bl.type)), org = bl.type === 'volunteer' ? 'org' : 'company';
          // several roles listed under one employer heading inherit it
          jobs.forEach((j, k) => { if (k && j.role && !j[org] && jobs[k - 1][org]) { j[org] = jobs[k - 1][org]; if (!j.location) j.location = jobs[k - 1].location; } });
          add(bl.type, bl.title, jobs); break;
        }
        case 'education': add('education', bl.title, entries(L).map(toEdu)); break;
        case 'projects': add('projects', bl.title, entries(L).map(toProject)); break;
        case 'skills': add('skills', bl.title, toSkills(L)); break;
        case 'languages': add('languages', bl.title, toLangs(L)); break;
        case 'interests': add('interests', bl.title, listItems(L).map(name => ({ name }))); break;
        case 'references': add('references', bl.title, toRefs(L)); break;
        case 'certifications': case 'awards': case 'publications':
          add(bl.type, bl.title, simpleItems(L, bl.type)); break;
        default: add('custom', bl.title, entries(L).map(toCustom));
      }
    }
    if (!r.sections.some(s => s.type === 'summary')) r.sections.unshift({ id: uid(), type: 'summary', title: 'Summary', hidden: false, items: [{ id: uid(), text: '' }] });
    else { const k = r.sections.findIndex(s => s.type === 'summary'); r.sections.unshift(...r.sections.splice(k, 1)); }
    r.name = (b.name ? b.name + ' — ' : '') + 'imported';
    return r;
  }

  function contactFrom(lines, b, extra, isTop) {
    const rest = [];
    for (const l of lines) {
      let t = l.t;
      const grab = (re, key, fix = x => x) => { const m = re.exec(t); if (m) { if (!b[key]) b[key] = fix(m[0]); t = t.replace(m[0], '   '); return true; } return false; };
      const strip = u => u.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[).,]+$/, '').replace(/\/$/, '');
      grab(EMAIL, 'email');
      grab(LINKEDIN, 'linkedin', strip);
      grab(GITHUB, 'github', strip);
      while (grab(PHONE, 'phone', x => x.trim())) { if (b.phone) break; }
      if (!EMAIL.test(t)) grab(URL, 'website', strip);
      t = t.replace(/\((linkedin|mobile|home|work|personal|portfolio|github)\)/gi, ' ');
      for (let p of t.split(SEP)) {
        p = p.replace(/^(e-?mail|phone|mobile|tel|cell|linkedin|github|website|portfolio|address|location|web)\s*[:：]\s*/i, '').replace(/^[,;:\s]+|[,;:\s]+$/g, '').trim();
        if (!p || /^(linkedin|github|portfolio|website)$/i.test(p)) continue;
        if (!b.location && LOC.test(p)) { b.location = p; continue; }
        rest.push({ t: p, h: l.h || 0 });
      }
    }
    if (!isTop) return;
    // name: biggest text among the first few short, letter-only pieces
    const cand = rest.slice(0, 8).filter(p => words(p.t) >= 1 && words(p.t) <= 5 && /^[\p{L} .'’\-,]+$/u.test(p.t) && !headingType(p.t));
    let name = cand.sort((a, c) => c.h - a.h)[0];
    if (cand.length && cand.every(c => !c.h)) name = cand[0];
    if (name && !b.name) { b.name = name.t === name.t.toUpperCase() ? titleCase(name.t) : name.t; rest.splice(rest.indexOf(name), 1); }
    const ti = rest.findIndex(p => words(p.t) <= 12 && !/[.!?]$/.test(p.t));
    if (ti >= 0 && !b.title && ti < 3) { b.title = rest[ti].t; rest.splice(ti, 1); }
    for (const p of rest) if (words(p.t) >= 10) extra.push(p.t);
  }

  const paragraph = arr => arr.join(' ').replace(/\s+/g, ' ').replace(/ - (?=\p{Ll})/gu, '').trim();
  function listItems(L) {
    return L.flatMap(l => l.t.split(/\s*[,•|·;]\s*|\s{3,}/)).map(s => s.replace(/^[\s\-–—]+|[\s.]+$/g, '').trim()).filter(s => s && s.length < 60);
  }

  // group lines into entries: header lines (title/company/date) then bullets
  function entries(L) {
    const out = []; let e = null;
    const fresh = l => { e = { head: [], bul: [], date: null, x: l ? l.x : 0 }; out.push(e); };
    for (const l of L) {
      const hasDate = RANGE.test(l.t) || (words(l.t.replace(DURATION, '')) <= 4 && SINGLE.test(l.t));
      if (l.bullet) {
        if (!e) fresh(l);
        e.bul.push(l.t); e.bx = l.x; e.para = false; continue;
      }
      if (e && e.bul.length) {
        const cont = !hasDate && !l.multi && (/^[\p{Ll}(&,]/u.test(l.t) || (l.x === undefined && !/[.!?:;)]$/.test(e.bul[e.bul.length - 1]) && words(l.t) > 6 && !e.para));
        if (cont && !e.para) { e.bul[e.bul.length - 1] += ' ' + l.t; continue; }
        if (e.para && !hasDate && words(l.t) > 6) {
          if (/[.!?]$/.test(e.bul[e.bul.length - 1])) e.bul.push(l.t); else e.bul[e.bul.length - 1] += ' ' + l.t;
          continue;
        }
        fresh(l);
      } else if (e && e.head.length) {
        if (hasDate && e.date && e.head.length >= 2) fresh(l);
        else if ((e.date || e.head.length >= 3) && words(l.t) > 8 && !l.multi && !/\s{3,}/.test(l.t)) { e.bul.push(l.t); e.para = true; continue; }
      } else if (!e) fresh(l);
      if (hasDate && !e.date) e.date = true;
      e.head.push(l.t);
    }
    return out.filter(x => x.head.length || x.bul.length);
  }
  // header lines → dates + ordered pieces + location
  function headerParts(e) {
    let date = null; const pieces = []; let loc = '', link = '';
    for (let t of e.head) {
      if (!date) { const d = takeDates(t, words(t.replace(DURATION, '')) <= 6 || SEP.test(t)); if (d) { date = d; t = d.rest; } }
      t = t.replace(DURATION, ' ');
      for (let p of t.split(SEP)) {
        p = clean(p); if (!p) continue;
        if (!link && URL.test(p) && !/\s/.test(p)) { link = p.replace(/^https?:\/\//, '').replace(/^www\./, ''); continue; }
        const at = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(p);
        if (at && !EMAIL.test(p)) { pieces.push(at[1], at[2]); continue; }
        if (!loc && LOC.test(p)) { loc = p; continue; }
        const lc = /^(.*\S)\s*,\s*((?:[A-Z][A-Za-z.'\-]+ ?){1,3},\s*(?:[A-Z]{2}|[A-Z][a-z]+))$/.exec(p);
        if (!loc && lc && LOC.test(lc[2])) { pieces.push(lc[1]); loc = lc[2]; continue; }
        pieces.push(p);
      }
    }
    return { date: date || { start: '', end: '', current: false }, pieces, loc, link };
  }
  const bullets = e => e.bul.map(b => b.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  function toJob(e, type) {
    const { date, pieces, loc } = headerParts(e);
    let [a = '', c = '', ...more] = pieces;
    if (!c && a.includes(',') && !LOC.test(a)) { const k = a.indexOf(','); c = a.slice(k + 1).trim(); a = a.slice(0, k).trim(); }
    const sc = x => (ROLE.test(x) ? 1 : 0) - (COMPANY.test(x) || SCHOOL.test(x) ? 1 : 0);
    if (c && sc(c) > sc(a)) [a, c] = [c, a];
    const extra = more.filter(Boolean).join(' · ');
    const desc = bullets(e);
    const o = { location: loc, start: date.start, end: date.end, current: date.current, bullets: extra ? (desc ? extra + '\n' + desc : extra) : desc };
    return type === 'volunteer' ? { role: a, org: c, ...o } : { role: a, company: c, ...o };
  }
  function toEdu(e) {
    const { date, pieces, loc } = headerParts(e);
    let degree = '', school = '', grade = ''; const other = [];
    const ps = pieces.flatMap(p => {
      if (!(DEGREE.test(p) && SCHOOL.test(p) && p.includes(','))) return [p];
      const parts = p.split(/,\s*/), k = parts.findIndex(x => SCHOOL.test(x) && !DEGREE.test(x));
      if (k < 0) return [p];
      return k === 0 ? [parts[0], parts.slice(1).join(', ')] : [parts.slice(0, k).join(', '), parts.slice(k).join(', ')];
    });
    for (const p of ps) {
      if (GRADE.test(p) && !DEGREE.test(p) && !SCHOOL.test(p)) grade = grade ? grade + ' · ' + p : p;
      else if (!school && SCHOOL.test(p) && !(DEGREE.test(p) && !SCHOOL.test(p.replace(DEGREE, '')))) school = p;
      else if (!degree && DEGREE.test(p)) degree = p;
      else other.push(p);
    }
    if (!degree && other.length) degree = other.shift();
    if (!school && other.length) school = other.shift();
    const bl = e.bul.filter(x => { if (!grade && GRADE.test(x) && words(x) <= 8) { grade = x; return false; } return true; });
    return { degree, school, location: loc, start: date.start, end: date.end, current: date.current, grade, bullets: [...other, ...bl].join('\n') };
  }
  function toProject(e) {
    const { date, pieces, link } = headerParts(e);
    const [name = '', ...more] = pieces;
    return { name, role: more.join(' · '), link, start: date.start, end: date.current ? '' : date.end, bullets: e.bul.join('\n') };
  }
  function toCustom(e) {
    const { date, pieces, loc } = headerParts(e);
    const [title = '', sub = '', ...more] = pieces;
    const d = [RC.fmtDate(date.start), date.current ? 'Present' : RC.fmtDate(date.end)].filter(Boolean).join(' – ');
    return { title, sub, meta: loc, date: d, bullets: [...more, ...e.bul].join('\n') };
  }
  const LEVELWORD = /^(associate|professional|expert|practitioner|foundations?|foundational|specialty|fundamentals|advanced|level \w+|part \w+|i{1,3}|\d)$/i;
  function simpleItems(L, type) {
    const out = [];
    for (const l of L) {
      const last = out[out.length - 1];
      if (!l.bullet && last && /^[\p{Ll}(&]/u.test(l.t)) { last.name += ' ' + l.t; continue; }
      const d = takeDates(l.t); let t = d ? d.rest : l.t;
      const date = d ? (d.end || d.start) : '';
      if (!t && date && last && !last.date) { last.date = date; continue; }
      if (!t) continue;
      // a short undated line under a dated item is that item's issuer
      if (!l.bullet && last && last.date && !last.by && !date && words(t) <= 6) { last.by = t; continue; }
      let link = ''; const um = URL.exec(t); if (um && !EMAIL.test(t)) { link = um[0].replace(/^https?:\/\//, ''); t = clean(t.replace(um[0], ' ')); }
      let parts = t.split(/\s*[|•·]\s*|\s{3,}/).map(clean).filter(Boolean);
      if (parts.length < 2) { const m = /^(.+?)(?:,\s+|\s+[–—-]\s+)([A-Z].*)$/.exec(t); if (m && !LEVELWORD.test(m[2].trim())) parts = [m[1], m[2]]; }
      let [name = t, by = ''] = parts;
      const issued = /^(.*?)\s*\((.+)\)$/.exec(name);
      if (issued && !by && !/^\d/.test(issued[2])) { name = issued[1]; by = issued[2]; }
      out.push({ name: clean(name), by: clean(by), date, link });
    }
    return out.filter(x => x.name).map(x =>
      type === 'certifications' ? { name: x.name, issuer: x.by, date: x.date, link: x.link }
        : type === 'awards' ? { title: x.name, issuer: x.by, date: x.date, bullets: '' }
          : { title: x.name, publisher: x.by, date: x.date, link: x.link, bullets: '' });
  }
  function toSkills(L) {
    const out = [], parts = L.flatMap(l => l.t.split(/\s{3,}/).map(t => t.trim()).filter(Boolean));
    const group = t => /^([^:,]{2,40})[:：]\s*(.+)$/.exec(t);
    const list = t => t.replace(/\s*[|•·;]\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
    for (let k = 0; k < parts.length; k++) {
      const t = parts[k], m = group(t), nx = parts[k + 1];
      if (m) { out.push({ name: m[1].trim(), detail: list(m[2]), level: 0 }); continue; }
      if (words(t) <= 3 && !/[,;|•·]/.test(t) && nx && /,/.test(nx) && !group(nx)) { out.push({ name: t, detail: list(nx), level: 0 }); k++; continue; }
      const last = out[out.length - 1];
      if (last && last.detail && /^\p{Ll}/u.test(t)) { last.detail += ' ' + t; continue; }
      for (const x of listItems([{ t }])) out.push({ name: x, detail: '', level: 0 });
    }
    return out;
  }
  const PROF = [[/native|mother|bilingual|first/i, 'Native'], [/fluent|full professional|c2|c1|advanced/i, 'Fluent'], [/professional|working|business|b2/i, 'Professional'], [/intermediate|limited|conversational|b1/i, 'Intermediate'], [/basic|elementary|beginner|a1|a2/i, 'Basic']];
  const LV = 'native|bilingual|mother tongue|first language|full professional(?: proficiency)?|professional working(?: proficiency)?|limited working(?: proficiency)?|elementary(?: proficiency)?|fluent|professional|intermediate|conversational|advanced|basic|beginner|working|[abc][12]';
  function toLangs(L) {
    const items = [];
    for (const l of L) for (const part of l.t.split(/\s*[,•|·;]\s*|\s{3,}/).filter(Boolean)) {
      const re = new RegExp(`([\\p{L}][\\p{L} ]*?)\\s*[(:–—-]?\\s*\\b(${LV})\\b\\)?`, 'giu');
      const ms = [...part.matchAll(re)];
      if (ms.length) {
        for (const m of ms) { const name = m[1].trim(); if (!name) { if (items.length && !items[items.length - 1].prof) items[items.length - 1].prof = (PROF.find(([r]) => r.test(m[2])) || [, ''])[1]; continue; } const f = PROF.find(([r]) => r.test(m[2])); items.push({ name, prof: f ? f[1] : '' }); }
      } else items.push({ name: part.replace(/[()]/g, '').trim(), prof: '' });
    }
    return items.filter(i => i.name && i.name.length < 30);
  }
  function toRefs(L) {
    if (L.some(l => /available|upon request|on request/i.test(l.t))) return [{ name: 'Available on request', role: '', contact: '' }];
    return entries(L).map(e => { const { pieces } = headerParts(e); const all = [...pieces, ...e.bul]; const c = all.find(x => EMAIL.test(x) || PHONE.test(x)) || ''; const rest = all.filter(x => x !== c); return { name: rest[0] || '', role: rest.slice(1).join(', '), contact: c }; });
  }

  // ---------- public ----------
  async function importFile(file) {
    const name = file.name.toLowerCase(), buf = await file.arrayBuffer();
    let lines;
    if (name.endsWith('.pdf') || file.type === 'application/pdf') {
      lines = await pdfLines(buf);
      if (lines.map(l => l.t).join('').replace(/\s/g, '').length < 40) throw new Error('This PDF has no selectable text (it looks like a scan or image). Export it again as a text PDF, or paste the text instead.');
    } else if (name.endsWith('.docx')) lines = await docxLines(buf);
    else if (name.endsWith('.doc')) throw new Error('Old .doc files can’t be read in the browser. Save it as .docx or PDF in Word and import that.');
    else if (/\.(txt|md|text|rtf)$/.test(name) || file.type.startsWith('text/')) lines = textLines(new TextDecoder().decode(buf).replace(/\{\\rtf[\s\S]*/, m => m.replace(/\\[a-z]+-?\d* ?|[{}]/g, '')));
    else throw new Error('Unsupported file. Use PDF, Word (.docx), text, or a ResumeCraft/JSON Resume .json file.');
    return finish(parse(lines), file.name.replace(/\.[^.]+$/, ''));
  }
  function importText(text) { return finish(parse(textLines(text)), ''); }
  function finish(r, fname) {
    if (fname && !r.basics.name) r.name = fname;
    const count = t => r.sections.filter(s => s.type === t).reduce((n, s) => n + s.items.length, 0);
    const found = [['experience', 'position'], ['education', 'education entry'], ['skills', 'skill'], ['projects', 'project'], ['certifications', 'certification'], ['languages', 'language']]
      .map(([t, w]) => [count(t), w]).filter(([n]) => n).map(([n, w]) => `${n} ${w}${n > 1 ? (w.endsWith('entry') ? '' : 's') : ''}`.replace('entry', n > 1 ? 'entries' : 'entry'));
    const sections = r.sections.filter(s => s.type !== 'summary' || (s.items[0] && s.items[0].text)).length;
    return { resume: r, found, sections };
  }
  Object.assign(RC, { importFile, importText, _parseLines: parse });
})();
