/* ResumeCraft — application: storage, history, editor, design, review, preview and export. */
'use strict';
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { esc, uid, TYPES, TEMPLATES } = RC;

  // ---------- icons ----------
  const I = {
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    download: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>', upload: '<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',
    pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6m-3-3 3 3 3-3"/>',
    chev: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-1-1.6-1-2.6c0-1 .8-1.9 2-1.9h2a4 4 0 0 0 4-4C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', alert: '<path d="M12 7v6M12 17v.01"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
  };
  const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;
  $$('[data-i]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)));

  const VERBS = ['Led', 'Built', 'Launched', 'Delivered', 'Increased', 'Reduced', 'Designed', 'Improved', 'Managed', 'Created', 'Streamlined', 'Negotiated', 'Mentored', 'Automated'];
  const LEVELS = ['Not shown', 'Beginner', 'Elementary', 'Intermediate', 'Advanced', 'Expert'];
  const MM = 96 / 25.4;

  // ---------- storage ----------
  const KEY = 'resumecraft.v1';
  let docs = [], cur = null;
  const ui = { tab: 'content', open: new Set(['basics']), zoom: 'fit', jd: '', pages: 1 };

  function normalize(r) {
    const base = RC.blankResume();
    r.id = r.id || uid(); r.name = r.name || 'Untitled resume'; r.updated = r.updated || Date.now();
    if (!TEMPLATES[r.template]) r.template = 'professional';
    r.design = { ...RC.DEFAULT_DESIGN, ...(r.design || {}) };
    r.basics = { ...base.basics, ...(r.basics || {}) };
    r.sections = (Array.isArray(r.sections) ? r.sections : base.sections).filter(s => s && TYPES[s.type]);
    for (const s of r.sections) {
      s.id = s.id || uid(); s.title = s.title ?? TYPES[s.type].label; s.hidden = !!s.hidden;
      s.items = (Array.isArray(s.items) ? s.items : []).map(i => ({ ...i, id: i.id || uid() }));
      if (s.type === 'summary' && !s.items.length) s.items.push({ id: uid(), text: '' });
    }
    return r;
  }
  function load() {
    try { docs = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { docs = []; }
    if (!Array.isArray(docs)) docs = [];
    docs.forEach(normalize);
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(docs)); return true; }
    catch { toast('Could not save: browser storage is full or blocked. Export a JSON backup.'); return false; }
  }
  let saveTimer = 0;
  function scheduleSave() {
    $('#saveState').textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 350);
  }
  function flushSave() {
    clearTimeout(saveTimer); saveTimer = 0;
    if (cur) cur.updated = Date.now();
    if (persist()) $('#saveState').textContent = 'Saved';
  }
  window.addEventListener('beforeunload', () => { if (saveTimer) flushSave(); });

  // ---------- history ----------
  let hist = [], hi = -1, histTimer = 0;
  const snap = () => JSON.stringify({ ...cur, updated: 0 });
  function resetHistory() { hist = [snap()]; hi = 0; updUndo(); }
  function pushHist() {
    clearTimeout(histTimer); histTimer = 0;
    const s = snap();
    if (s === hist[hi]) return;
    hist = hist.slice(0, hi + 1); hist.push(s);
    if (hist.length > 150) hist.shift();
    hi = hist.length - 1; updUndo();
  }
  function commit(o = {}) {
    scheduleSave(); renderPreview();
    if (o.form) renderTab();
    if (o.typing) { clearTimeout(histTimer); histTimer = setTimeout(pushHist, 600); } else pushHist();
  }
  function restore() {
    const o = normalize(JSON.parse(hist[hi]));
    const k = docs.findIndex(d => d.id === o.id);
    if (k >= 0) docs[k] = o;
    cur = o; $('#docName').value = cur.name;
    renderTab(); renderPreview(); scheduleSave(); updUndo();
  }
  function undo() { if (histTimer) pushHist(); if (hi > 0) { hi--; restore(); } }
  function redo() { if (hi < hist.length - 1) { hi++; restore(); } }
  function updUndo() { $('#undoBtn').disabled = hi <= 0; $('#redoBtn').disabled = hi >= hist.length - 1; }

  // ---------- routing ----------
  function route() {
    const m = /^r-([a-z0-9]+)$/.exec(location.hash.slice(1));
    const d = m && docs.find(x => x.id === m[1]);
    if (d) openEditor(d); else showHome();
  }
  window.addEventListener('hashchange', route);
  const go = id => { location.hash = id ? 'r-' + id : ''; if (!id) showHome(); };

  // ---------- home ----------
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function showHome() {
    if (saveTimer) flushSave();
    cur = null;
    $('#home').hidden = false; $('#editor').hidden = true;
    $$('.ed-only').forEach(e => e.hidden = true);
    renderHome();
  }
  function renderHome() {
    const sorted = [...docs].sort((a, b) => b.updated - a.updated);
    $('#docGrid').innerHTML = sorted.map(d => `
      <div class="doc-card" data-id="${d.id}">
        <button class="doc-open" data-h="open" aria-label="Open ${esc(d.name)}"><div class="thumb"><div class="thumb-in">${RC.renderResume(d)}</div></div></button>
        <div class="doc-meta"><div><b>${esc(d.name)}</b><span>${esc(TEMPLATES[d.template].name)} · edited ${ago(d.updated)}</span></div>
          <div class="menu-wrap"><button class="icon-btn sm" data-h="more" aria-label="More actions for ${esc(d.name)}">${icon('more')}</button>
            <div class="menu" hidden><button data-h="open"><b>Open</b></button><button data-h="rename"><b>Rename</b></button><button data-h="dup"><b>Duplicate</b></button><button data-h="json"><b>Download backup</b></button><button data-h="del"><b style="color:var(--bad)">Delete</b></button></div>
          </div></div>
      </div>`).join('') + `<button class="doc-new" data-h="new">${icon('plus')}New resume</button>`;
    requestAnimationFrame(() => fitThumbs($('#docGrid')));
  }
  function fitThumbs(root) {
    for (const th of $$('.thumb', root)) {
      const pg = $('.page', th), inn = $('.thumb-in', th);
      if (!pg) continue;
      const s = th.clientWidth / pg.offsetWidth;
      const h = parseFloat(getComputedStyle(pg).minHeight) || pg.offsetHeight;
      inn.style.transform = `scale(${s})`;
      th.style.height = (h * s) + 'px';
    }
  }
  $('#docGrid').addEventListener('click', async e => {
    const b = e.target.closest('[data-h]'); if (!b) return;
    const card = b.closest('.doc-card'), d = card && docs.find(x => x.id === card.dataset.id), h = b.dataset.h;
    if (h === 'new') return newResume();
    if (h === 'more') { e.stopPropagation(); return toggleMenu(b.nextElementSibling, b); }
    closeMenus();
    if (!d) return;
    if (h === 'open') go(d.id);
    else if (h === 'rename') {
      const v = await dialog({ title: 'Rename resume', body: `<label class="fld"><span>Name</span><input class="inp" id="dlgIn" value="${esc(d.name)}"></label>`, actions: [['Cancel'], ['Rename', 'ok', 'primary']], focus: '#dlgIn', value: () => $('#dlgIn').value });
      if (v && v.trim()) { d.name = v.trim(); persist(); renderHome(); }
    } else if (h === 'dup') {
      const c = normalize(JSON.parse(JSON.stringify(d))); c.id = uid(); c.name = d.name + ' (copy)'; c.updated = Date.now();
      docs.push(c); persist(); renderHome(); toast('Duplicated');
    } else if (h === 'json') downloadJSON(d);
    else if (h === 'del') {
      const ok = await dialog({ title: 'Delete this resume?', body: `<p>“${esc(d.name)}” will be removed from this browser. This can’t be undone.</p>`, actions: [['Cancel'], ['Delete', 'ok', 'danger']] });
      if (ok) { docs = docs.filter(x => x !== d); persist(); renderHome(); toast('Resume deleted'); }
    }
  });
  async function newResume() {
    const v = await dialog({
      title: 'New resume',
      body: `<p>How would you like to start?</p><div class="choice">
        <button data-v="import">${icon('upload')}<div><b>Import my existing resume</b><span>Upload a PDF, Word (.docx) or text file, or paste the text. We fill in the sections for you.</span></div></button>
        <button data-v="sample">${icon('sparkle')}<div><b>From an example</b><span>A complete sample resume to edit. Quickest way to see every feature.</span></div></button>
        <button data-v="blank">${icon('file')}<div><b>Blank</b><span>Empty sections for summary, experience, education and skills.</span></div></button></div>`,
      actions: [['Cancel']]
    });
    if (!v) return;
    if (v === 'import') return openImport();
    const r = v === 'sample' ? RC.sampleResume() : RC.blankResume();
    if (v === 'blank') ui.open = new Set(['basics']);
    docs.push(r); persist(); go(r.id);
  }
  $('#newBtn').onclick = newResume;
  $('#homeBtn').onclick = () => go('');
  $('#importBtn').onclick = openImport;

  // ---------- import an existing resume ----------
  const ACCEPT = '.pdf,.docx,.doc,.txt,.md,.rtf,.json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,application/json';
  let pickedFile = null;
  async function openImport() {
    pickedFile = null; pasted = '';
    const v = await dialog({
      title: 'Import your resume',
      body: `<p>We read your file in this browser (nothing is uploaded) and fill in ResumeCraft’s sections. Check the result afterwards: layouts vary and automatic reading isn’t perfect.</p>
        <label class="drop" id="drop"><input type="file" id="impFile" accept="${ACCEPT}" hidden>${icon('upload')}<b>Choose a file or drop it here</b><span>PDF, Word (.docx), text, or a ResumeCraft / JSON Resume backup</span></label>
        <details class="paste"><summary>Or paste the text of your resume</summary><textarea class="inp area" id="impText" rows="7" placeholder="Paste everything from your resume or LinkedIn profile here…"></textarea></details>`,
      actions: [['Cancel'], ['Import pasted text', 'text', 'primary']]
    });
    if (v === 'file' && pickedFile) return importAny(pickedFile);
    if (v === 'text') {
      const t = pasted.trim();
      if (!t) return toast('Paste your resume text first.');
      try { finishImport(RC.importText(t)); } catch (err) { toast('Could not read that text.'); }
    }
  }
  let pasted = '';
  $('#dialog').addEventListener('input', e => { if (e.target.id === 'impText') pasted = e.target.value; });
  $('#dialog').addEventListener('change', e => { if (e.target.id === 'impFile' && e.target.files[0]) { pickedFile = e.target.files[0]; dlgDone && dlgDone('file'); } });
  $('#dialog').addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('#drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  $('#dialog').addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#drop'); if (d) d.classList.remove('over'); });
  $('#dialog').addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#drop'); if (d && e.dataTransfer.files[0]) { e.preventDefault(); pickedFile = e.dataTransfer.files[0]; dlgDone && dlgDone('file'); } });
  // drop a file anywhere on the home page
  $('#home').addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('#home').classList.add('dropping'); } });
  $('#home').addEventListener('dragleave', e => { if (e.target === $('#home')) $('#home').classList.remove('dropping'); });
  $('#home').addEventListener('drop', e => { $('#home').classList.remove('dropping'); const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); importAny(f); } });

  async function importAny(f) {
    if (/\.json$/i.test(f.name) || f.type === 'application/json') {
      try {
        const list = importJSON(JSON.parse(await f.text()));
        list.forEach(r => { r.id = docs.some(d => d.id === r.id) ? uid() : r.id; docs.push(r); });
        persist();
        toast(`Imported ${list.length} resume${list.length > 1 ? 's' : ''}`);
        return list.length === 1 ? go(list[0].id) : renderHome();
      } catch { return toast('That file is not a ResumeCraft backup or JSON Resume file.'); }
    }
    toast('Reading your resume…');
    try { finishImport(await RC.importFile(f)); }
    catch (err) { toast(err && err.message && !/^[A-Z][a-z]+Error/.test(err.message) ? err.message : 'Could not read that file. Try another format, or paste the text.'); console.error(err); }
  }
  function finishImport({ resume, found }) {
    normalize(resume);
    docs.push(resume); persist();
    ui.open = new Set(['basics', ...resume.sections.map(s => s.id)]);
    ui.importNote = found.length ? `Found ${found.join(', ')}.` : 'We could not recognise many sections, so most text may need placing by hand.';
    ui.tab = 'content';
    go(resume.id);
    toast('Resume imported. Check each section against your original.');
  }

  // ---------- import (ResumeCraft backup or jsonresume.org schema) ----------
  function importJSON(j) {
    if (j && j.app === 'ResumeCraft') return (j.resumes || [j.resume]).filter(Boolean).map(normalize);
    if (j && Array.isArray(j.sections) && j.basics) return [normalize(j)];
    if (j && (j.basics || j.work)) return [fromJsonResume(j)];
    throw new Error('unknown');
  }
  function fromJsonResume(j) {
    const b = j.basics || {}, r = RC.blankResume((b.name || 'Imported') + ' resume');
    const strip = u => String(u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    const ym = s => String(s || '').slice(0, 7);
    const loc = b.location || {};
    Object.assign(r.basics, { name: b.name || '', title: b.label || '', email: b.email || '', phone: b.phone || '', website: strip(b.url || b.website), location: [loc.city, loc.region || loc.countryCode].filter(Boolean).join(', ') });
    for (const p of b.profiles || []) {
      const n = String(p.network || '').toLowerCase();
      if (n.includes('linkedin')) r.basics.linkedin = strip(p.url) || p.username || '';
      if (n.includes('github')) r.basics.github = strip(p.url) || p.username || '';
    }
    const sec = (type, items) => items.length && r.sections.push({ id: uid(), type, title: TYPES[type].label, hidden: false, items: items.map(i => ({ id: uid(), ...i })) });
    const span = x => ({ start: ym(x.startDate), end: ym(x.endDate), current: !!x.startDate && !x.endDate });
    const bl = (x, extra = []) => [x.summary, ...(x.highlights || []), ...extra].filter(Boolean).join('\n');
    r.sections = [];
    sec('summary', [{ text: b.summary || '' }]);
    sec('experience', (j.work || []).map(w => ({ role: w.position || '', company: w.name || w.company || '', location: w.location || '', ...span(w), bullets: bl(w) })));
    sec('education', (j.education || []).map(e => ({ degree: [e.studyType, e.area].filter(Boolean).join(', '), school: e.institution || '', location: '', ...span(e), grade: e.score || '', bullets: (e.courses || []).join(', ') })));
    const lv = s => ({ master: 5, expert: 5, advanced: 4, intermediate: 3, beginner: 1 })[String(s || '').toLowerCase()] || 0;
    sec('skills', (j.skills || []).map(s => ({ name: s.name || '', detail: (s.keywords || []).join(', '), level: lv(s.level) })));
    sec('projects', (j.projects || []).map(p => ({ name: p.name || '', role: (p.roles || []).join(', '), link: strip(p.url), start: ym(p.startDate), end: ym(p.endDate), bullets: bl({ summary: p.description, highlights: p.highlights }) })));
    sec('certifications', (j.certificates || []).map(c => ({ name: c.name || '', issuer: c.issuer || '', date: ym(c.date), link: strip(c.url) })));
    sec('awards', (j.awards || []).map(a => ({ title: a.title || '', issuer: a.awarder || '', date: ym(a.date), bullets: a.summary || '' })));
    sec('volunteer', (j.volunteer || []).map(v => ({ role: v.position || '', org: v.organization || '', location: '', ...span(v), bullets: bl(v) })));
    sec('publications', (j.publications || []).map(p => ({ title: p.name || '', publisher: p.publisher || '', date: ym(p.releaseDate), link: strip(p.url), bullets: p.summary || '' })));
    sec('languages', (j.languages || []).map(l => ({ name: l.language || '', prof: l.fluency || '' })));
    sec('interests', (j.interests || []).map(i => ({ name: i.name || '' })));
    sec('references', (j.references || []).map(x => ({ name: x.name || '', role: x.reference || '', contact: '' })));
    if (!r.sections.some(s => s.type === 'summary')) r.sections.unshift({ id: uid(), type: 'summary', title: 'Summary', hidden: false, items: [{ id: uid(), text: '' }] });
    return normalize(r);
  }

  // ---------- editor ----------
  const tabBody = $('#tabBody');
  function openEditor(d) {
    if (cur !== d) { if (cur) ui.importNote = ''; cur = d; ui.open = ui.open.size ? ui.open : new Set(['basics']); resetHistory(); }
    $('#home').hidden = true; $('#editor').hidden = false;
    $$('.ed-only').forEach(e => e.hidden = false);
    $('#docName').value = cur.name; $('#saveState').textContent = 'Saved';
    if (!$('#editor').dataset.mv) $('#editor').dataset.mv = 'edit';
    renderTab(); renderPreview();
  }
  $('#docName').addEventListener('input', e => { cur.name = e.target.value || 'Untitled resume'; commit({ typing: true }); });

  $$('.tabs [data-tab]').forEach(b => b.onclick = () => { ui.tab = b.dataset.tab; tabBody.scrollTop = 0; renderTab(); });
  function renderTab() {
    if (!cur) return;
    $$('.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
    const y = tabBody.scrollTop;
    tabBody.innerHTML = ui.tab === 'design' ? designHTML() : ui.tab === 'review' ? reviewHTML() : contentHTML();
    tabBody.scrollTop = y;
    if (ui.tab === 'design') requestAnimationFrame(() => fitThumbs(tabBody));
    updScorePill();
  }

  // ----- content tab -----
  const btn = (a, ic, label, extra = '') => `<button type="button" class="icon-btn sm" data-a="${a}" ${extra} title="${label}" aria-label="${label}">${icon(ic)}</button>`;
  function contentHTML() {
    const b = cur.basics, open = ui.open.has('basics');
    const fld = (k, l, type = 'text', ph = '') => `<label class="fld"><span>${l}</span><input type="${type}" data-p="b.${k}" value="${esc(b[k])}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
    let h = ui.importNote ? `<div class="note">${icon('check')}<div><b>Imported.</b> ${esc(ui.importNote)} Review each section below: fix anything placed wrongly, and use the arrows or drag to reorder.</div><button class="icon-btn sm" data-a="note-x" aria-label="Dismiss">${icon('x')}</button></div>` : '';
    h += `<div class="card${open ? ' open' : ''}" data-card="basics">
      <div class="card-h"><span class="grip" style="cursor:default">${icon('user')}</span><button class="card-t" data-a="toggle" data-id="basics"><span>Personal details</span><span class="cnt">${esc(b.name)}</span><span class="chev">${icon('chev')}</span></button></div>
      ${open ? `<div class="card-b">
        <div class="photo-row"><div class="avatar">${b.photo ? `<img src="${esc(b.photo)}" alt="Your photo">` : icon('user')}</div>
          <div><div class="acts"><label class="btn sm">${icon('upload')}${b.photo ? 'Change photo' : 'Add photo'}<input type="file" id="photoFile" accept="image/*" hidden></label>${b.photo ? `<button class="btn sm ghost" data-a="photo-del">Remove</button>` : ''}</div>
          <p class="hint">Optional. Usually left off for US, UK and Canadian applications.</p></div></div>
        <div class="grid2">${fld('name', 'Full name', 'text', 'Alex Morgan')}${fld('title', 'Headline / target role', 'text', 'Senior Software Engineer')}
        ${fld('email', 'Email', 'email', 'you@example.com')}${fld('phone', 'Phone', 'text', '+1 555 000 0000')}
        ${fld('location', 'City, region', 'text', 'Seattle, WA')}${fld('website', 'Website / portfolio', 'text', 'yourname.com')}
        ${fld('linkedin', 'LinkedIn', 'text', 'linkedin.com/in/you')}${fld('github', 'GitHub', 'text', 'github.com/you')}</div>
      </div>` : ''}</div>`;
    h += cur.sections.map((s, k) => sectionCard(s, k)).join('');
    const avail = Object.entries(TYPES).filter(([k]) => k === 'custom' || !cur.sections.some(s => s.type === k));
    h += `<div class="add-sec menu-wrap"><button class="btn" data-a="add-menu">${icon('plus')}Add section</button>
      <div class="menu add" hidden>${avail.map(([k, T]) => `<button data-a="add-sec" data-type="${k}"><b>${T.label}</b></button>`).join('')}</div></div>
      <p class="hint" style="margin-top:14px">Drag sections by the handle to reorder. Hidden sections stay saved but are left off the page.</p>`;
    return h;
  }
  function sectionCard(s, k) {
    const T = TYPES[s.type], open = ui.open.has(s.id), n = cur.sections.length;
    const cnt = T.single ? '' : `${s.items.length} ${s.items.length === 1 ? 'entry' : 'entries'}`;
    let body = '';
    if (open) {
      body = `<div class="card-b"><div class="sec-title-row"><label class="fld"><span>Section heading</span><input type="text" data-p="s.${s.id}.title" value="${esc(s.title)}"></label></div>`;
      if (T.single) {
        const it = s.items[0];
        body += `<label class="fld full"><span>${T.fields[0].l}</span><textarea data-p="i.${s.id}.${it.id}.text" rows="6" placeholder="${esc(T.fields[0].ph)}">${esc(it.text)}</textarea></label>
          <p class="hint"><span id="sumCount">${words(it.text)}</span> words · aim for 40–80. Write in the first person without “I”.</p>`;
      } else {
        body += s.items.length ? s.items.map((it, j) => itemHTML(s, it, j)).join('') : `<div class="empty">Nothing here yet.</div>`;
        body += `<div class="add-row"><button class="btn sm" data-a="item-add" data-sec="${s.id}">${icon('plus')}${T.add}</button></div>`;
      }
      body += '</div>';
    }
    return `<div class="card${open ? ' open' : ''}${s.hidden ? ' off' : ''}" data-sec="${s.id}">
      <div class="card-h"><button class="grip" type="button" title="Drag to reorder" aria-label="Drag to reorder">${icon('grip')}</button>
        <button class="card-t" data-a="toggle" data-id="${s.id}"><span>${esc(s.title) || T.label}</span><span class="cnt">${cnt}</span><span class="chev">${icon('chev')}</span></button>
        ${btn('sec-hide', s.hidden ? 'eyeOff' : 'eye', s.hidden ? 'Show on resume' : 'Hide from resume')}
        ${btn('sec-up', 'up', 'Move up', k === 0 ? 'disabled' : '')}${btn('sec-down', 'down', 'Move down', k === n - 1 ? 'disabled' : '')}
        ${btn('sec-del', 'trash', 'Delete section')}</div>${body}</div>`;
  }
  function itemSub(s, it) {
    const T = TYPES[s.type];
    if (s.type === 'skills') return [it.detail, it.level ? LEVELS[it.level] : ''].filter(Boolean).join(' · ');
    if (s.type === 'languages') return it.prof || '';
    if (T.list) return '';
    RC.setDateFmt(cur.design.dateFmt);
    return T.view(it).date || '';
  }
  function itemHTML(s, it, j) {
    const T = TYPES[s.type], open = ui.open.has(it.id), n = s.items.length;
    const fields = open ? `<div class="item-b"><div class="grid2">${T.fields.map(f => fieldHTML(`i.${s.id}.${it.id}.${f.k}`, f, it[f.k], it)).join('')}</div></div>` : '';
    return `<div class="item${open ? ' open' : ''}${it.hidden ? ' off' : ''}" data-item="${it.id}" data-sec="${s.id}">
      <div class="item-h"><button class="item-t" data-a="toggle" data-id="${it.id}"><b>${esc(T.name(it)) || '<span class="muted">Untitled</span>'}</b><span>${esc(itemSub(s, it))}</span></button>
      ${btn('item-hide', it.hidden ? 'eyeOff' : 'eye', it.hidden ? 'Show on resume' : 'Hide from resume')}${btn('item-up', 'up', 'Move up', j === 0 ? 'disabled' : '')}${btn('item-down', 'down', 'Move down', j === n - 1 ? 'disabled' : '')}${btn('item-dup', 'copy', 'Duplicate')}${btn('item-del', 'trash', 'Delete')}</div>${fields}</div>`;
  }
  function fieldHTML(p, f, v, it) {
    const id = 'f-' + p.replace(/\./g, '-');
    const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
    switch (f.t) {
      case 'area': return `<label class="fld full"><span>${f.l}</span><textarea id="${id}" data-p="${p}" rows="4"${ph}>${esc(v)}</textarea></label>`;
      case 'bullets': return `<div class="fld full"><label for="${id}"><span class="muted" style="font-size:12.5px;font-weight:500">${f.l}</span></label><textarea id="${id}" data-p="${p}" rows="5" placeholder="One achievement per line. Start with a strong verb and add a number where you can.">${esc(v)}</textarea>
        <div class="verbs" aria-label="Insert an action verb">${VERBS.map(w => `<button type="button" data-verb="${w}" data-for="${id}">${w}</button>`).join('')}</div><p class="hint">One bullet per line · **bold** for emphasis</p></div>`;
      case 'month': return `<label class="fld"><span>${f.l}</span><input type="${!v || /^\d{4}-\d{2}$/.test(v) ? 'month' : 'text'}" id="${id}" data-p="${p}" value="${esc(v)}"${f.k === 'end' && it.current ? ' disabled' : ''}></label>`;
      case 'check': return `<label class="check"><input type="checkbox" data-p="${p}"${v ? ' checked' : ''}>${f.l}</label>`;
      case 'level': return `<div class="fld"><span>${f.l}</span><div class="lvl" data-lvl="${p}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-lv="${n}" class="${n <= (+v || 0) ? 'on' : ''}" aria-label="${LEVELS[n]}" title="${LEVELS[n]}">${n}</button>`).join('')}<span class="lvl-l">${LEVELS[+v || 0]}</span></div></div>`;
      case 'select': return `<label class="fld"><span>${f.l}</span><select data-p="${p}">${f.opts.map(o => `<option value="${esc(o)}"${o === (v || '') ? ' selected' : ''}>${o || 'Choose…'}</option>`).join('')}</select></label>`;
      default: return `<label class="fld${f.full ? ' full' : ''}"><span>${f.l}</span><input type="text" id="${id}" data-p="${p}" value="${esc(v)}"${ph} autocomplete="off"></label>`;
    }
  }
  const words = s => (String(s || '').match(/[\p{L}\p{N}'’-]+/gu) || []).length;
  const secById = id => cur.sections.find(s => s.id === id);

  function setPath(p, v) {
    const [k, a, b, c] = p.split('.');
    if (k === 'b') { cur.basics[a] = v; return; }
    const s = secById(a); if (!s) return;
    if (k === 's') { s[b] = v; return; }
    const it = s.items.find(x => x.id === b); if (it) it[c] = v;
  }

  tabBody.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.d !== undefined) return onDesign(el);
    if (el.id === 'jd') { ui.jd = el.value; $('#kwOut').innerHTML = keywordHTML(); return; }
    if (!el.dataset.p) return;
    const v = el.type === 'checkbox' ? el.checked : el.value;
    setPath(el.dataset.p, v);
    const parts = el.dataset.p.split('.');
    if (parts[0] === 'i') {
      const s = secById(parts[1]), it = s && s.items.find(x => x.id === parts[2]);
      const row = el.closest('.item');
      if (row && it) { $('.item-t b', row).innerHTML = esc(TYPES[s.type].name(it)) || '<span class="muted">Untitled</span>'; $('.item-t span', row).textContent = itemSub(s, it); }
      if (parts[3] === 'current' && row) { const end = $(`[data-p="i.${parts[1]}.${parts[2]}.end"]`, row); if (end) end.disabled = el.checked; }
      if (s && s.type === 'summary' && $('#sumCount')) $('#sumCount').textContent = words(v);
    }
    if (parts[0] === 's') { const t = $(`.card[data-sec="${parts[1]}"] > .card-h .card-t span`); if (t) t.textContent = v; }
    if (parts[0] === 'b' && parts[1] === 'name') { const c = $('[data-card=basics] .cnt'); if (c) c.textContent = v; }
    commit({ typing: el.type !== 'checkbox' && el.tagName !== 'SELECT' });
  });
  tabBody.addEventListener('change', e => {
    if (e.target.id === 'photoFile' && e.target.files[0]) loadPhoto(e.target.files[0]);
  });

  tabBody.addEventListener('click', e => {
    const verb = e.target.closest('[data-verb]');
    if (verb) return insertVerb(verb);
    const lv = e.target.closest('[data-lv]');
    if (lv) {
      const p = lv.parentElement.dataset.lvl, n = +lv.dataset.lv;
      const [, a, b] = p.split('.'); const it = secById(a).items.find(x => x.id === b);
      setPath(p, (+it.level || 0) === n ? 0 : n);
      return commit({ form: true });
    }
    const tpl = e.target.closest('[data-tpl]');
    if (tpl) { cur.template = tpl.dataset.tpl; return commit({ form: true }); }
    const sw = e.target.closest('[data-sw]');
    if (sw) { cur.design.accent = sw.dataset.sw; return commit({ form: true }); }
    const seg = e.target.closest('[data-seg]');
    if (seg) { cur.design[seg.dataset.seg] = seg.dataset.v; return commit({ form: true }); }
    const goTo = e.target.closest('[data-goto]');
    if (goTo) return jumpTo(goTo.dataset.goto);
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, card = b.closest('[data-sec]'), s = card && secById(card.dataset.sec);
    const itemEl = b.closest('[data-item]'), it = itemEl && s && s.items.find(x => x.id === itemEl.dataset.item);
    const move = (arr, x, d) => { const i = arr.indexOf(x), j = i + d; if (j < 0 || j >= arr.length) return; arr.splice(i, 1); arr.splice(j, 0, x); };
    switch (a) {
      case 'toggle': { const id = b.dataset.id; ui.open.has(id) ? ui.open.delete(id) : ui.open.add(id); renderTab(); break; }
      case 'add-menu': e.stopPropagation(); toggleMenu(b.nextElementSibling, b); break;
      case 'add-sec': {
        const type = b.dataset.type, ns = { id: uid(), type, title: TYPES[type].label, hidden: false, items: type === 'summary' ? [{ id: uid(), text: '' }] : [] };
        if (!TYPES[type].single) { const ni = { id: uid() }; ns.items.push(ni); ui.open.add(ni.id); }
        cur.sections.push(ns); ui.open.add(ns.id); closeMenus(); commit({ form: true });
        requestAnimationFrame(() => { const c = $(`.card[data-sec="${ns.id}"]`); c && c.scrollIntoView({ block: 'start' }); const f = c && $('.item-b input, textarea', c); f && f.focus({ preventScroll: true }); });
        break;
      }
      case 'photo-del': cur.basics.photo = ''; commit({ form: true }); break;
      case 'sec-hide': s.hidden = !s.hidden; commit({ form: true }); break;
      case 'sec-up': move(cur.sections, s, -1); commit({ form: true }); break;
      case 'sec-down': move(cur.sections, s, 1); commit({ form: true }); break;
      case 'sec-del': cur.sections = cur.sections.filter(x => x !== s); commit({ form: true }); toast(`“${s.title}” deleted`, 'Undo', undo); break;
      case 'item-add': { const ni = { id: uid() }; s.items.push(ni); ui.open.add(ni.id); commit({ form: true });
        requestAnimationFrame(() => { const f = $(`[data-item="${ni.id}"] .item-b input, [data-item="${ni.id}"] .item-b textarea`); if (f) { f.focus({ preventScroll: true }); f.closest('.item').scrollIntoView({ block: 'nearest' }); } }); break; }
      case 'item-hide': it.hidden = !it.hidden; commit({ form: true }); break;
      case 'item-up': move(s.items, it, -1); commit({ form: true }); break;
      case 'item-down': move(s.items, it, 1); commit({ form: true }); break;
      case 'item-dup': { const c = { ...JSON.parse(JSON.stringify(it)), id: uid() }; s.items.splice(s.items.indexOf(it) + 1, 0, c); ui.open.add(c.id); commit({ form: true }); break; }
      case 'item-del': s.items = s.items.filter(x => x !== it); commit({ form: true }); toast('Entry deleted', 'Undo', undo); break;
      case 'note-x': ui.importNote = ''; renderTab(); break;
      case 'accent-reset': cur.design.accent = ''; commit({ form: true }); break;
    }
  });
  function insertVerb(b) {
    const ta = document.getElementById(b.dataset.for); if (!ta) return;
    const v = ta.value, pre = v && !v.endsWith('\n') ? '\n' : '';
    ta.value = v + pre + b.dataset.verb + ' ';
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function jumpTo(where) {
    ui.tab = 'content';
    const [kind, id] = where.split(':');
    if (kind === 'basics') ui.open.add('basics');
    else { const s = cur.sections.find(x => x.type === id || x.id === id); if (s) { ui.open.add(s.id); s.items.forEach(i => ui.open.add(i.id)); } }
    renderTab();
    requestAnimationFrame(() => {
      const s = kind === 'basics' ? $('[data-card=basics]') : $(`.card[data-sec="${(cur.sections.find(x => x.type === id || x.id === id) || {}).id}"]`);
      s && s.scrollIntoView({ block: 'start' });
    });
  }

  // drag to reorder sections
  let dragId = null;
  tabBody.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); const c = g && g.closest('.card[data-sec]'); if (c) c.draggable = true; });
  tabBody.addEventListener('dragstart', e => {
    const c = e.target.closest && e.target.closest('.card[data-sec]'); if (!c || !c.draggable) return;
    dragId = c.dataset.sec; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId);
  });
  tabBody.addEventListener('dragover', e => {
    if (!dragId) return; const c = e.target.closest('.card[data-sec]'); if (!c) return;
    e.preventDefault(); $$('.drag-over', tabBody).forEach(x => x !== c && x.classList.remove('drag-over')); c.classList.add('drag-over');
  });
  tabBody.addEventListener('drop', e => {
    const c = e.target.closest('.card[data-sec]'); if (!dragId || !c) return; e.preventDefault();
    const from = cur.sections.findIndex(s => s.id === dragId), to = cur.sections.findIndex(s => s.id === c.dataset.sec);
    if (from >= 0 && to >= 0 && from !== to) { const [m] = cur.sections.splice(from, 1); cur.sections.splice(to, 0, m); commit({ form: true }); }
  });
  tabBody.addEventListener('dragend', () => { dragId = null; $$('.card', tabBody).forEach(c => { c.draggable = false; c.classList.remove('dragging', 'drag-over'); }); });

  function loadPhoto(file) {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const n = Math.min(img.width, img.height), S = Math.min(480, n), cv = document.createElement('canvas');
      cv.width = cv.height = S;
      cv.getContext('2d').drawImage(img, (img.width - n) / 2, (img.height - n) / 2, n, n, 0, 0, S, S);
      cur.basics.photo = cv.toDataURL('image/jpeg', .86); URL.revokeObjectURL(url);
      commit({ form: true });
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('That image could not be read. Try a JPG or PNG.'); };
    img.src = url;
  }

  // ----- design tab -----
  function designHTML() {
    const d = cur.design, { t, accent, font } = RC.resolve(cur);
    const range = (k, l, min, max, step, fmt) => `<div class="row"><span>${l}</span><div class="range"><input type="range" data-d="${k}" min="${min}" max="${max}" step="${step}" value="${d[k]}" aria-label="${l}"><output id="o-${k}">${fmt(d[k])}</output></div></div>`;
    const sel = (k, l, opts) => `<div class="row"><span>${l}</span><select class="sel" data-d="${k}" aria-label="${l}">${Object.entries(opts).map(([v, n]) => `<option value="${esc(v)}"${v === String(d[k]) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    const tog = (k, l) => `<div class="row"><span>${l}</span><label class="switch"><input type="checkbox" data-d="${k}"${d[k] ? ' checked' : ''} aria-label="${l}"><span></span></label></div>`;
    const fonts = { '': `Template default (${t.font})`, ...Object.fromEntries(RC.FONTS.map(f => [f, f])) };
    return `
    <div class="d-group"><h3>Template <span class="muted" style="font-weight:400;font-size:12.5px">${esc(t.desc)}</span></h3>
      <div class="tpl-grid">${Object.entries(TEMPLATES).map(([k, T]) => `<button class="tpl${k === cur.template ? ' on' : ''}" data-tpl="${k}" aria-pressed="${k === cur.template}"><div class="thumb"><div class="thumb-in">${RC.renderResume({ ...cur, template: k })}</div></div><div class="tpl-name">${T.name}${T.ats ? '<em>ATS-friendly</em>' : ''}</div></button>`).join('')}</div></div>
    <div class="d-group"><h3>Accent colour ${d.accent ? '<button class="linkish" data-a="accent-reset">Use template colour</button>' : ''}</h3>
      <div class="swatches">${RC.ACCENTS.map(c => `<button class="sw${c === accent ? ' on' : ''}" data-sw="${c}" style="background:${c}" aria-label="Accent ${c}"></button>`).join('')}
      <label class="sw-custom" title="Custom colour"><input type="color" data-d="accent" value="${accent}" aria-label="Custom accent colour"></label></div></div>
    <div class="d-group"><h3>Typography</h3>
      ${sel('font', 'Font', fonts)}
      ${range('size', 'Font size', 8.5, 12, .5, v => v + ' pt')}
      ${range('lh', 'Line height', 1.15, 1.75, .05, v => (+v).toFixed(2))}</div>
    <div class="d-group"><h3>Layout</h3>
      <div class="row"><span>Page size</span><div class="seg">${Object.entries(RC.PAGES).map(([k, p]) => `<button data-seg="page" data-v="${k}" class="${d.page === k ? 'on' : ''}">${p.label}</button>`).join('')}</div></div>
      ${range('margin', 'Page margins', 8, 26, 1, v => v + ' mm')}
      ${range('spacing', 'Section spacing', .6, 1.8, .1, v => Math.round(v * 100) + '%')}
      ${sel('dateFmt', 'Date format', RC.DATE_FMTS)}
      ${sel('skillStyle', 'Skills display', RC.SKILL_STYLES)}</div>
    <div class="d-group"><h3>Options</h3>${tog('icons', 'Icons next to contact details')}${tog('photo', 'Show photo (when added)')}</div>`;
  }
  function onDesign(el) {
    const k = el.dataset.d, d = cur.design;
    let v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    d[k] = v;
    const o = $('#o-' + k);
    if (o) o.textContent = k === 'size' ? v + ' pt' : k === 'lh' ? v.toFixed(2) : k === 'margin' ? v + ' mm' : Math.round(v * 100) + '%';
    if (k === 'accent') { $$('.sw', tabBody).forEach(s => s.classList.toggle('on', s.dataset.sw === v)); }
    commit({ typing: el.type === 'range' || el.type === 'color', form: el.tagName === 'SELECT' || el.type === 'checkbox' });
  }

  // ----- review tab -----
  const WEAK = /^(responsible for|worked on|helped|assisted|duties (included|were)|tasked with|participated in|involved in|in charge of)\b/i;
  function allBullets() {
    const out = [];
    for (const s of cur.sections) if (!s.hidden && ['experience', 'projects', 'volunteer'].includes(s.type))
      for (const it of s.items) if (!it.hidden) RC.lines(it.bullets).forEach(l => out.push({ l: l.replace(/\*+/g, ''), s }));
    return out;
  }
  function resumeText() { return RC.toText(cur).toLowerCase(); }
  function analyse() {
    const b = cur.basics, C = [], vis = t => cur.sections.find(s => s.type === t && !s.hidden);
    const add = (w, st, title, tip, go) => C.push({ w, st, title, tip, go });
    const miss = ['name', 'email', 'phone'].filter(k => !b[k]);
    add(10, !miss.length ? 'ok' : (b.name && b.email) ? 'warn' : 'bad', 'Contact details', miss.length ? `Add your ${miss.join(', ')}.` : 'Name, email and phone are all there.', 'basics:');
    add(5, b.title ? 'ok' : 'warn', 'Headline', b.title ? `“${esc(b.title)}” tells readers what you do at a glance.` : 'Add a headline such as your target job title.', 'basics:');
    add(5, (b.linkedin || b.website || b.github) ? 'ok' : 'warn', 'Online presence', (b.linkedin || b.website || b.github) ? 'Includes a LinkedIn, portfolio or GitHub link.' : 'Add a LinkedIn profile or portfolio link.', 'basics:');
    const sum = vis('summary'), sw = sum ? words(sum.items[0] && sum.items[0].text) : 0;
    add(10, sw >= 25 && sw <= 100 ? 'ok' : sw ? 'warn' : 'bad', 'Summary', !sw ? 'Add a short summary: it is the first thing recruiters read.' : sw < 25 ? `Only ${sw} words. Aim for 40–80.` : sw > 100 ? `${sw} words is long. Aim for 40–80.` : `${sw} words, a good length.`, 'sec:summary');
    const exp = vis('experience'), jobs = exp ? exp.items.filter(i => !i.hidden) : [];
    const noDates = jobs.filter(j => !j.start), thin = jobs.filter(j => RC.lines(j.bullets).length < 2);
    const bad = jobs.filter(j => j.start && j.end && !j.current && j.end < j.start);
    add(15, !jobs.length ? 'bad' : (noDates.length || bad.length) ? 'warn' : 'ok', 'Work experience', !jobs.length ? 'Add at least one position.' : bad.length ? `End date is before the start date for “${esc(bad[0].role || bad[0].company)}”.` : noDates.length ? `${noDates.length} position${noDates.length > 1 ? 's are' : ' is'} missing dates.` : `${jobs.length} position${jobs.length > 1 ? 's' : ''} with dates.`, 'sec:experience');
    add(10, jobs.length && !thin.length ? 'ok' : 'warn', 'Detail under each role', !jobs.length ? 'Add positions with 3–5 bullets each.' : thin.length ? `“${esc(thin[0].role || thin[0].company || 'A position')}” has fewer than 2 bullets.` : 'Every position has at least 2 bullets.', 'sec:experience');
    const bl = allBullets(), q = bl.filter(x => /\d/.test(x.l)).length, qr = bl.length ? q / bl.length : 0;
    add(15, qr >= .4 ? 'ok' : qr >= .2 ? 'warn' : 'bad', 'Measurable results', !bl.length ? 'No bullets yet.' : `${q} of ${bl.length} bullets include a number. ${qr >= .4 ? 'Strong.' : 'Add figures: %, $, time saved, team size, users.'}`, 'sec:experience');
    const weak = bl.filter(x => WEAK.test(x.l));
    add(10, weak.length ? 'warn' : 'ok', 'Strong action verbs', weak.length ? `${weak.length} bullet${weak.length > 1 ? 's start' : ' starts'} weakly, e.g. <q>${esc(weak[0].l.slice(0, 60))}…</q> Start with what you did: Led, Built, Cut…` : 'Bullets start with what you did.', 'sec:experience');
    const long = bl.filter(x => words(x.l) > 35);
    add(5, long.length ? 'warn' : 'ok', 'Concise bullets', long.length ? `${long.length} bullet${long.length > 1 ? 's are' : ' is'} over 35 words. Split or trim.` : 'All bullets are under 35 words.', 'sec:experience');
    const fp = bl.filter(x => /\b(I|me|my|myself)\b/.test(x.l));
    add(5, fp.length ? 'warn' : 'ok', 'No first person', fp.length ? `${fp.length} bullet${fp.length > 1 ? 's use' : ' uses'} “I”, “me” or “my”. Drop the pronoun.` : 'No “I”, “me” or “my” in bullets.', 'sec:experience');
    const sk = vis('skills'), nsk = sk ? sk.items.filter(i => !i.hidden).reduce((n, i) => n + Math.max(1, String(i.detail || '').split(',').filter(x => x.trim()).length), 0) : 0;
    add(10, nsk >= 6 ? 'ok' : nsk ? 'warn' : 'bad', 'Skills', !nsk ? 'Add a skills section: tracking systems match on it.' : nsk < 6 ? `${nsk} skills listed. Add a few more relevant ones.` : `${nsk} skills listed.`, 'sec:skills');
    const ed = vis('education');
    add(5, ed && ed.items.some(i => !i.hidden) ? 'ok' : 'warn', 'Education', ed && ed.items.length ? 'Included.' : 'Add your highest qualification.', 'sec:education');
    add(5, ui.pages <= 2 ? 'ok' : 'warn', 'Length', ui.pages <= 2 ? `${ui.pages} page${ui.pages > 1 ? 's' : ''}.` : `${ui.pages} pages. Most recruiters expect 1–2: trim older roles or tighten spacing in Design.`, '');
    const { t, d } = RC.resolve(cur);
    if (b.photo && d.photo) add(0, 'warn', 'Photo', 'Photos are common in parts of Europe and Asia but usually left off in the US, UK and Canada.', 'basics:');
    if (!t.ats) add(0, 'warn', 'Layout and tracking systems', `${t.name} uses ${t.layout === 'single' ? 'decorative elements' : 'two columns'}. Most systems read it, but for online applications Classic, Professional, Minimal, Elegant or Technical is safest.`, '');
    const tw = C.reduce((n, c) => n + c.w, 0), got = C.reduce((n, c) => n + c.w * (c.st === 'ok' ? 1 : c.st === 'warn' ? .5 : 0), 0);
    return { score: Math.round(got / tw * 100), checks: C, bullets: bl.length };
  }
  function updScorePill() {
    if (!cur) return;
    const { score } = analyse(), p = $('#scorePill');
    p.textContent = score; p.className = 'pill ' + (score >= 80 ? 'good' : score >= 60 ? 'mid' : '');
  }
  function reviewHTML() {
    const A = analyse(), sc = A.score, col = sc >= 80 ? 'var(--ok)' : sc >= 60 ? 'var(--warn)' : 'var(--bad)';
    const verdict = sc >= 90 ? 'Ready to send' : sc >= 80 ? 'Strong, a few touches left' : sc >= 60 ? 'Getting there' : 'Needs work';
    const C = 2 * Math.PI * 42, tw = words(RC.toText(cur));
    const sorted = [...A.checks].sort((a, b) => ({ bad: 0, warn: 1, ok: 2 })[a.st] - ({ bad: 0, warn: 1, ok: 2 })[b.st]);
    return `<div class="score"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--sub)" stroke-width="9"/><circle cx="50" cy="50" r="42" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - sc / 100)}"/></svg><b>${sc}</b></div>
      <div><h3>${verdict}</h3><p>Score from ${A.checks.filter(c => c.w).length} checks recruiters and tracking systems care about. Click a check to jump to the fix.</p></div></div>
      <div class="stats"><div class="stat"><b>${ui.pages}</b><span>page${ui.pages > 1 ? 's' : ''}</span></div><div class="stat"><b>${tw}</b><span>words</span></div><div class="stat"><b>${A.bullets}</b><span>bullets</span></div><div class="stat"><b>${cur.sections.filter(s => !s.hidden).length}</b><span>sections</span></div></div>
      <ul class="checks">${sorted.map(c => `<li class="${c.st}"${c.go ? ` data-goto="${c.go}" style="cursor:pointer"` : ''}><span class="dot">${icon(c.st === 'ok' ? 'check' : c.st === 'bad' ? 'x' : 'alert')}</span><div><b>${c.title}</b><span>${c.tip}</span></div></li>`).join('')}</ul>
      <div class="d-group" style="border:0"><h3>Match a job description</h3>
        <p class="hint" style="margin:-6px 0 10px">Paste the job advert. ResumeCraft lists its key terms and shows which ones your resume already uses.</p>
        <textarea id="jd" class="inp area" rows="6" placeholder="Paste the job description here…">${esc(ui.jd)}</textarea>
        <div id="kwOut">${keywordHTML()}</div></div>`;
  }
  const STOP = new Set(('a about above across after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours ' +
    'ability able across advantage applicants apply candidate candidates company degree environment equal etc excellent experience experienced including job looking must new opportunity plus position preferred qualifications related required requirements responsibilities role skills strong team teams work working year years well within world help join make provide ensure across using use per based like who will want day days across great good best key highly').split(/\s+/));
  function keywordsOf(t) {
    const f = new Map();
    for (const w of String(t).toLowerCase().match(/[a-z][a-z0-9+#.\-/]*[a-z0-9+#]|[a-z]/g) || []) {
      if (w.length < 3 && !/^(go|ai|ml|ui|ux|qa|bi|r|c#|c\+\+)$/.test(w)) continue;
      if (STOP.has(w)) continue;
      f.set(w, (f.get(w) || 0) + 1);
    }
    return [...f.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 30).map(x => x[0]);
  }
  function keywordHTML() {
    if (!ui.jd.trim()) return '';
    const kws = keywordsOf(ui.jd), txt = resumeText();
    const has = w => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(txt);
    const hit = kws.filter(has), miss = kws.filter(w => !has(w)), pct = kws.length ? Math.round(hit.length / kws.length * 100) : 0;
    return `<div class="row" style="margin-top:14px"><span>Keyword match</span><b>${pct}%</b></div><div class="meter"><span style="width:${pct}%"></span></div>
      <p class="hint">${hit.length} of ${kws.length} key terms found. Work the missing ones in where they are true for you.</p>
      <div class="kw">${hit.map(w => `<span class="hit">${esc(w)}</span>`).join('')}${miss.map(w => `<span class="miss">${esc(w)}</span>`).join('')}</div>`;
  }

  // ---------- preview ----------
  const canvas = $('#canvas'), sheet = $('#sheet'), wrap = $('#sheetWrap');
  let pvRaf = 0;
  function renderPreview() {
    cancelAnimationFrame(pvRaf);
    pvRaf = requestAnimationFrame(() => { if (!cur) return; sheet.innerHTML = RC.renderResume(cur); layoutPreview(); if (ui.tab !== 'review') updScorePill(); });
  }
  function layoutPreview() {
    const page = $('.page', sheet); if (!page || !cur || $('#editor').hidden) return;
    const { pg, d } = RC.resolve(cur);
    const W = pg.w * MM, H = pg.h * MM, m = d.margin * MM, ch = page.offsetHeight;
    const avail = canvas.clientWidth - (innerWidth < 900 ? 24 : 48);
    const z = ui.zoom === 'fit' ? Math.max(.25, Math.min(1, avail / W)) : ui.zoom;
    sheet.style.transform = `scale(${z})`;
    wrap.style.width = W * z + 'px'; wrap.style.height = ch * z + 'px';
    const ys = []; for (let y = H - m; y < ch - m - 1; y += H - 2 * m) ys.push(y);
    const pages = ys.length + 1, changed = pages !== ui.pages;
    ui.pages = pages;
    $('#breaks').innerHTML = ys.map((y, k) => `<div class="brk" style="top:${y * z}px"><span>Page ${k + 2}</span></div>`).join('');
    $('#pvInfo').innerHTML = `${pg.label} · ${pages > 2 ? `<span class="over">${pages} pages</span>` : `<b>${pages} page${pages > 1 ? 's' : ''}</b>`} · ${esc(TEMPLATES[cur.template].name)}`;
    $('#zoomFit').textContent = Math.round(z * 100) + '%';
    if (changed && ui.tab === 'review') renderTab();
  }
  const ro = new ResizeObserver(() => layoutPreview()); ro.observe(canvas);
  $('#zoomIn').onclick = () => { ui.zoom = Math.min(2, curZoom() + .1); layoutPreview(); };
  $('#zoomOut').onclick = () => { ui.zoom = Math.max(.3, curZoom() - .1); layoutPreview(); };
  $('#zoomFit').onclick = () => { ui.zoom = 'fit'; layoutPreview(); };
  const curZoom = () => parseFloat($('#zoomFit').textContent) / 100 || 1;
  if (document.fonts) { document.fonts.ready.then(layoutPreview); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', () => layoutPreview()); }
  $$('.mobile-switch [data-mv]').forEach(b => b.onclick = () => {
    $('#editor').dataset.mv = b.dataset.mv; $$('.mobile-switch button').forEach(x => x.classList.toggle('on', x === b));
    requestAnimationFrame(layoutPreview);
  });

  // ---------- export ----------
  const fileBase = r => ((r.basics.name || r.name || 'resume').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_') || 'resume') + '_Resume';
  function download(name, data, type) {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function downloadJSON(r) { download(fileBase(r) + '.json', JSON.stringify({ app: 'ResumeCraft', version: 1, resume: r }, null, 2), 'application/json'); }
  function exportPDF() {
    const { pg, d, t } = RC.resolve(cur);
    $('#pageRule').textContent = `@page{size:${pg.w}mm ${pg.h}mm;margin:${d.margin}mm 0}` + (t.bleed ? '@page:first{margin-top:0}' : '') +
      `@media print{#printRoot .page.bleed{min-height:calc(${pg.h}mm - ${d.margin}mm - 1.5mm)}}`;
    $('#printRoot').innerHTML = RC.renderResume(cur);
    const old = document.title; document.title = fileBase(cur);
    const run = () => { window.print(); document.title = old; };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(run, 50));
    try { if (!localStorage.getItem('resumecraft.pdftip')) { localStorage.setItem('resumecraft.pdftip', '1'); toast('In the print window choose “Save as PDF” and turn off “Headers and footers”.'); } } catch { }
  }
  async function doExport(kind) {
    closeMenus();
    if (kind === 'pdf') return exportPDF();
    if (kind === 'doc') { download(fileBase(cur) + '.doc', RC.toWord(cur), 'application/msword'); return toast('Word file downloaded'); }
    if (kind === 'txt') { download(fileBase(cur) + '.txt', RC.toText(cur), 'text/plain;charset=utf-8'); return toast('Text file downloaded'); }
    if (kind === 'json') { downloadJSON(cur); return toast('Backup downloaded. Import it from the Your resumes page.'); }
    if (kind === 'copy') {
      try { await navigator.clipboard.writeText(RC.toText(cur)); toast('Resume copied as plain text'); }
      catch { toast('Copy was blocked by the browser. Use Plain text instead.'); }
    }
  }
  $('#pdfBtn').onclick = exportPDF;
  $('#exportBtn').onclick = e => { e.stopPropagation(); toggleMenu($('#exportMenu'), e.currentTarget); };
  $('#exportMenu').addEventListener('click', e => { const b = e.target.closest('[data-exp]'); if (b) doExport(b.dataset.exp); });
  $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;

  // ---------- menus, dialog, toast ----------
  function toggleMenu(m, opener) {
    const was = !m.hidden; closeMenus();
    if (!was) { m.hidden = false; opener && opener.setAttribute('aria-expanded', 'true'); const f = $('button', m); f && f.focus({ preventScroll: true }); }
  }
  function closeMenus() { $$('.menu').forEach(m => m.hidden = true); $$('[aria-expanded=true]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
  document.addEventListener('click', e => { if (!e.target.closest('.menu')) closeMenus(); });

  let dlgDone = null;
  function dialog({ title, body, actions = [], focus, value }) {
    $('#dlgTitle').textContent = title; $('#dlgBody').innerHTML = body;
    $('#dlgActs').innerHTML = actions.map(([l, v, cls]) => `<button class="btn ${cls || ''}" data-dv="${v || ''}">${l}</button>`).join('');
    $('#dialog').hidden = false;
    const f = focus ? $(focus) : $('#dlgActs .primary, #dlgActs .danger, #dlgBody button'); f && f.focus();
    if (focus && f && f.select) f.select();
    return new Promise(res => { dlgDone = v => { $('#dialog').hidden = true; dlgDone = null; res(v === 'ok' && value ? value() : v); }; });
  }
  $('#dialog').addEventListener('click', e => {
    if (e.target.id === 'dialog') return dlgDone && dlgDone(null);
    const b = e.target.closest('[data-dv],[data-v]'); if (!b || !dlgDone) return;
    dlgDone(b.dataset.dv !== undefined ? (b.dataset.dv || null) : b.dataset.v);
  });
  $('#dialog').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') dlgDone && dlgDone('ok'); });

  let toastT = 0;
  function toast(msg, act, fn) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button>${esc(act)}</button>` : ''}`;
    if (act) $('button', t).onclick = () => { t.classList.remove('show'); fn(); };
    t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), act ? 6000 : 3500);
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeMenus(); if (dlgDone) dlgDone(null); return; }
    if (!cur || !(e.metaKey || e.ctrlKey)) return;
    const k = e.key.toLowerCase(), typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (k === 'p') { e.preventDefault(); exportPDF(); }
    else if (k === 's') { e.preventDefault(); flushSave(); toast('Saved'); }
    else if (!typing && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (!typing && k === 'y') { e.preventDefault(); redo(); }
  });
  window.addEventListener('afterprint', () => { $('#printRoot').innerHTML = ''; });

  // ---------- start ----------
  load();
  if (!docs.length) { const r = RC.sampleResume(); docs.push(r); persist(); history.replaceState(null, '', '#r-' + r.id); }
  route();
  window.__rc = { get docs() { return docs; }, get cur() { return cur; }, ui, analyse, undo, redo };
}
