/* ResumeCraft — turns resume data into the printable page, plain text and Word. */
'use strict';
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // **bold** and *italic* inside bullets, after escaping.
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, '$1<i>$2</i>');
  const lines = s => String(s || '').split('\n').map(l => l.replace(/^\s*[-•*·]\s+/, '').trim()).filter(Boolean);
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let dateFmt = 'MMM YYYY';

  function fmtDate(v) {
    if (!v) return '';
    const m = /^(\d{4})-(\d{2})$/.exec(String(v).trim());
    if (!m) return String(v);
    const y = m[1], mo = +m[2];
    switch (dateFmt) {
      case 'MMMM YYYY': return `${MON[mo - 1]} ${y}`;
      case 'MM/YYYY': return `${m[2]}/${y}`;
      case 'YYYY': return y;
      default: return `${MON[mo - 1].slice(0, 3)} ${y}`;
    }
  }
  function range(i) {
    const a = fmtDate(i.start), b = i.current ? 'Present' : fmtDate(i.end);
    if (a && b) return a === b ? a : `${a} – ${b}`;
    return a || b || '';
  }

  const ICON = {
    email: '<path d="M3 5h18v14H3z"/><path d="m3 6 9 7 9-7"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
    location: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
    github: '<path d="M9 19c-4 1.3-4-2-6-2.5m12 5v-3.5a3 3 0 0 0-.9-2.3c3-.3 6-1.5 6-6.6a5 5 0 0 0-1.4-3.6 4.7 4.7 0 0 0-.1-3.6s-1.1-.3-3.7 1.4a12.6 12.6 0 0 0-6.6 0C5.7 2.6 4.6 2.9 4.6 2.9a4.7 4.7 0 0 0-.1 3.6A5 5 0 0 0 3 10.1c0 5.1 3 6.3 6 6.6a3 3 0 0 0-.9 2.3V22"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const CONTACT = ['email', 'phone', 'location', 'website', 'linkedin', 'github'];

  function contactHTML(b, d, vertical) {
    const items = CONTACT.filter(k => b[k]).map(k => `<span class="r-ci">${d.icons ? icon(k) : ''}<span>${esc(b[k])}</span></span>`);
    if (!items.length) return '';
    return `<div class="r-contact${vertical ? ' r-contact-v' : ''}${d.icons ? '' : ' r-noicon'}">${items.join(vertical || d.icons ? '' : '<span class="r-sep">·</span>')}</div>`;
  }
  const photoHTML = (b, d) => (d.photo && b.photo) ? `<img class="r-photo" src="${esc(b.photo)}" alt="">` : '';
  const idHTML = b => `<div class="r-id"><h1 class="r-name">${esc(b.name) || 'Your name'}</h1>${b.title ? `<div class="r-title">${esc(b.title)}</div>` : ''}</div>`;

  function skillItems(sec, style) {
    const items = sec.items.filter(i => !i.hidden && (i.name || i.detail));
    if (style === 'tags') return `<div class="r-tags">${items.map(i => `<span class="r-tag">${esc(i.name)}${i.detail ? `<span class="r-tag-d">: ${esc(i.detail)}</span>` : ''}</span>`).join('')}</div>`;
    if (style === 'bars' || style === 'dots') {
      return `<div class="r-levels r-${style}">${items.map(i => {
        const lv = +i.level || 0;
        const meter = !lv ? '' : style === 'bars'
          ? `<span class="r-bar"><span style="width:${lv * 20}%"></span></span>`
          : `<span class="r-dotrow">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= lv ? 'on' : ''}"></i>`).join('')}</span>`;
        return `<div class="r-lv"><div class="r-lv-n">${esc(i.name)}${meter}</div>${i.detail ? `<div class="r-lv-d">${esc(i.detail)}</div>` : ''}</div>`;
      }).join('')}</div>`;
    }
    if (style === 'list') return `<div class="r-glist">${items.map(i => `<div class="r-gi"><b>${esc(i.name)}</b>${i.detail ? `<span>${esc(i.detail)}</span>` : ''}</div>`).join('')}</div>`;
    // inline: groups with details become their own line; bare skills join into one comma list
    const grouped = items.filter(i => i.detail), bare = items.filter(i => !i.detail);
    return `<div class="r-inline">${grouped.map(i => `<div><b>${esc(i.name)}:</b> ${esc(i.detail)}</div>`).join('')}${bare.length ? `<div>${bare.map(i => esc(i.name)).join(', ')}</div>` : ''}</div>`;
  }

  function entryHTML(v, o) {
    const head = `<div class="r-row"><span class="r-t">${inline(v.title || '')}</span>${!o.dateLeft && v.date ? `<span class="r-dt">${esc(v.date)}</span>` : ''}</div>`
      + ((v.sub || v.meta) ? `<div class="r-row r-row2"><span class="r-s">${esc(v.sub || '')}</span>${v.meta ? `<span class="r-m">${esc(v.meta)}</span>` : ''}</div>` : '');
    const ul = v.bullets && v.bullets.length ? `<ul class="r-ul">${v.bullets.map(l => `<li>${inline(l)}</li>`).join('')}</ul>` : '';
    return `<div class="r-ent">${o.dateLeft ? `<div class="r-ent-d">${esc(v.date || '')}</div>` : ''}<div class="r-ent-b">${head}${ul}</div></div>`;
  }

  function sectionHTML(sec, o) {
    const T = RC.TYPES[sec.type];
    if (!T) return '';
    let body = '';
    if (sec.type === 'summary') {
      const txt = sec.items[0] && sec.items[0].text;
      if (!txt || !txt.trim()) return '';
      body = `<div class="r-text">${txt.trim().split(/\n{2,}/).map(p => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>`;
    } else {
      const items = sec.items.filter(i => !i.hidden);
      if (!items.length) return '';
      if (sec.type === 'skills') body = skillItems(sec, o.skills);
      else if (sec.type === 'languages') body = `<div class="r-langs">${items.filter(i => i.name).map(i => `<div class="r-lang"><b>${esc(i.name)}</b>${i.prof ? `<span>${esc(i.prof)}</span>` : ''}</div>`).join('')}</div>`;
      else if (sec.type === 'interests') body = (o.skills === 'tags' || o.side) ? `<div class="r-tags">${items.filter(i => i.name).map(i => `<span class="r-tag">${esc(i.name)}</span>`).join('')}</div>` : `<div class="r-inline">${items.map(i => esc(i.name)).filter(Boolean).join(', ')}</div>`;
      else body = items.map(i => entryHTML(T.view(i), o)).join('');
      if (!body.replace(/<[^>]+>/g, '').trim()) return '';
    }
    return `<section class="r-sec r-sec-${sec.type}"><h2 class="r-h"><span>${esc(sec.title)}</span></h2>${body}</section>`;
  }

  // Everything the page needs: template, effective design values and sizes.
  function resolve(r) {
    const t = RC.TEMPLATES[r.template] || RC.TEMPLATES.professional;
    const d = { ...RC.DEFAULT_DESIGN, ...r.design };
    const font = d.font || t.font, accent = d.accent || t.accent;
    const pg = RC.PAGES[d.page] || RC.PAGES.A4;
    return { t, d, font, accent, pg };
  }

  function renderResume(r) {
    const { t, d, font, accent, pg } = resolve(r);
    dateFmt = d.dateFmt;
    const b = r.basics, secs = r.sections.filter(s => !s.hidden);
    const o = { skills: d.skillStyle || t.skills, dateLeft: !!t.dateLeft };
    const fam = `'${font}', ${RC.SERIF.has(font) ? 'Georgia, serif' : 'system-ui, Helvetica, Arial, sans-serif'}`;
    const style = `--accent:${accent};--font:${fam};--fs:${d.size}pt;--lh:${d.lh};--m:${d.margin}mm;--sp:${d.spacing};--pw:${pg.w}mm;--ph:${pg.h}mm`;
    let inner;
    if (t.layout === 'single') {
      const head = `<header class="r-head">${photoHTML(b, d)}${idHTML(b)}${contactHTML(b, d, false)}</header>`;
      inner = `${head}<div class="r-body">${secs.map(s => sectionHTML(s, o)).join('')}</div>`;
    } else {
      const side = secs.filter(s => RC.SIDE.has(s.type)), main = secs.filter(s => !RC.SIDE.has(s.type));
      const so = { ...o, side: true, skills: d.skillStyle || t.skills };
      let sideTop = '', mainTop = '', top = '';
      if (t.head === 'side') {
        sideTop = photoHTML(b, d) + (t.nameIn === 'side' ? idHTML(b) : '') + contactHTML(b, d, true);
        if (t.nameIn === 'main') mainTop = `<header class="r-head">${idHTML(b)}</header>`;
      } else {
        top = `<header class="r-head">${photoHTML(b, d)}${idHTML(b)}${contactHTML(b, d, false)}</header>`;
      }
      const sideCol = `<aside class="r-side">${sideTop}${side.map(s => sectionHTML(s, so)).join('')}</aside>`;
      const mainCol = `<div class="r-main">${mainTop}${main.map(s => sectionHTML(s, o)).join('')}</div>`;
      inner = `${top}<div class="r-grid">${t.layout === 'side-left' ? sideCol + mainCol : mainCol + sideCol}</div>`;
    }
    return `<article class="page tpl-${esc(r.template)}${t.bleed ? ' bleed' : ''}" style="${style}">${inner}</article>`;
  }

  // ---------- plain text (ATS) ----------
  function toText(r) {
    dateFmt = (r.design && r.design.dateFmt) || 'MMM YYYY';
    const b = r.basics, out = [];
    out.push((b.name || '').toUpperCase());
    if (b.title) out.push(b.title);
    const c = CONTACT.map(k => b[k]).filter(Boolean);
    if (c.length) out.push(c.join(' | '));
    for (const s of r.sections.filter(s => !s.hidden)) {
      const T = RC.TYPES[s.type]; const items = s.items.filter(i => !i.hidden);
      let body = [];
      if (s.type === 'summary') { if (items[0] && items[0].text) body.push(items[0].text.trim()); }
      else if (s.type === 'skills') body = items.map(i => i.detail ? `${i.name}: ${i.detail}` : i.name).filter(Boolean);
      else if (s.type === 'languages') body = items.map(i => [i.name, i.prof].filter(Boolean).join(' – '));
      else if (s.type === 'interests') body.push(items.map(i => i.name).filter(Boolean).join(', '));
      else for (const i of items) {
        const v = T.view(i);
        body.push([v.title, v.sub].filter(Boolean).join(', ') + (v.date ? `  (${v.date})` : ''));
        if (v.meta) body.push(v.meta);
        for (const l of v.bullets || []) body.push('  - ' + l.replace(/\*+/g, ''));
        body.push('');
      }
      body = body.filter((x, k, a) => x || (k && a[k - 1]));
      if (!body.join('').trim()) continue;
      out.push('', s.title.toUpperCase(), '-'.repeat(Math.min(40, s.title.length + 4)), ...body);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  // ---------- Word (.doc as HTML, single column so it edits cleanly) ----------
  function toWord(r) {
    const { font, accent } = resolve(r);
    dateFmt = r.design.dateFmt || 'MMM YYYY';
    const b = r.basics;
    const h2 = t => `<h2 style="font-size:12pt;color:${accent};border-bottom:1px solid ${accent};margin:14pt 0 6pt;padding-bottom:2pt;text-transform:uppercase;letter-spacing:1pt">${esc(t)}</h2>`;
    let html = `<h1 style="font-size:22pt;margin:0">${esc(b.name)}</h1>${b.title ? `<p style="font-size:12pt;color:${accent};margin:2pt 0">${esc(b.title)}</p>` : ''}<p style="color:#444;margin:4pt 0 0">${CONTACT.map(k => esc(b[k])).filter(Boolean).join(' &nbsp;|&nbsp; ')}</p>`;
    for (const s of r.sections.filter(s => !s.hidden)) {
      const T = RC.TYPES[s.type]; const items = s.items.filter(i => !i.hidden);
      let body = '';
      if (s.type === 'summary') body = items[0] && items[0].text ? `<p>${inline(items[0].text).replace(/\n/g, '<br>')}</p>` : '';
      else if (s.type === 'skills') body = items.filter(i => i.name).map(i => `<p style="margin:2pt 0">${i.detail ? `<b>${esc(i.name)}:</b> ${esc(i.detail)}` : esc(i.name)}</p>`).join('');
      else if (s.type === 'languages') body = `<p>${items.filter(i => i.name).map(i => esc([i.name, i.prof].filter(Boolean).join(' – '))).join(' &nbsp;·&nbsp; ')}</p>`;
      else if (s.type === 'interests') body = `<p>${items.map(i => esc(i.name)).filter(Boolean).join(', ')}</p>`;
      else body = items.map(i => {
        const v = T.view(i);
        return `<table width="100%" style="border-collapse:collapse;margin-top:6pt"><tr><td><b>${inline(v.title || '')}</b>${v.sub ? `, ${esc(v.sub)}` : ''}</td><td align="right" style="color:#555;white-space:nowrap">${esc(v.date || '')}</td></tr></table>`
          + (v.meta ? `<p style="margin:0;color:#555"><i>${esc(v.meta)}</i></p>` : '')
          + (v.bullets && v.bullets.length ? `<ul style="margin:3pt 0">${v.bullets.map(l => `<li>${inline(l)}</li>`).join('')}</ul>` : '');
      }).join('');
      if (body.replace(/<[^>]+>/g, '').trim()) html += h2(s.title) + body;
    }
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(b.name)}</title><style>@page{margin:2cm}body{font-family:'${font}',Calibri,Arial,sans-serif;font-size:10.5pt;line-height:1.35;color:#1b1f24}</style></head><body>${html}</body></html>`;
  }

  Object.assign(RC, { esc, inline, lines, fmtDate, range, renderResume, resolve, toText, toWord, setDateFmt: f => { dateFmt = f; } });
})();
