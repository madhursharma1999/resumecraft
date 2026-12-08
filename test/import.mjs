// Imports each fixture through the real UI and prints what landed in each section.
const { chromium } = await import(process.env.PW || 'playwright');
const dir = process.argv[2];
const b = await chromium.launch({ channel: 'chrome' });
// a third-party style PDF (company/location then title/dates rows, like a common LaTeX template)
const mk = await b.newPage();
await mk.setContent(`<style>body{font:11pt Georgia;margin:40px}h1{text-align:center;margin:0}h2{border-bottom:1px solid;font-size:12pt;font-variant:small-caps}.r{display:flex;justify-content:space-between}ul{margin:2px 0 8px}</style>
<h1>Jordan Lee</h1><p style="text-align:center">555-123-4567 | jordan.lee@example.com | linkedin.com/in/jordanlee | github.com/jlee</p>
<h2>Education</h2><div class="r"><b>Southwestern University</b><span>Georgetown, TX</span></div><div class="r"><i>Bachelor of Arts in Computer Science, Minor in Business</i><i>Aug. 2018 – May 2021</i></div>
<h2>Experience</h2><div class="r"><b>Undergraduate Research Assistant</b><span>June 2020 – Present</span></div><div class="r"><i>Texas A&amp;M University</i><i>College Station, TX</i></div>
<ul><li>Developed a REST API using FastAPI and PostgreSQL to store data from learning management systems</li><li>Developed a full-stack web application using Flask, React, PostgreSQL and Docker to analyze GitHub data, deployed to 1,200 students across the department this year</li></ul>
<div class="r"><b>Information Technology Support Specialist</b><span>Sep. 2018 – Present</span></div><div class="r"><i>Southwestern University</i><i>Georgetown, TX</i></div>
<ul><li>Communicate with managers to set up campus computers used on campus</li></ul>
<h2>Projects</h2><div class="r"><span><b>Gitlytics</b> | <i>Python, Flask, React, PostgreSQL, Docker</i></span><span>June 2020 – Present</span></div><ul><li>Developed a full-stack web application using with Flask serving a REST API with React as the frontend</li></ul>
<h2>Technical Skills</h2><p><b>Languages</b>: Java, Python, C/C++, SQL, JavaScript<br><b>Frameworks</b>: React, Node.js, Flask, FastAPI</p>`);
await mk.pdf({ path: `${dir}/jordan-latex.pdf`, format: 'Letter' });
await mk.close();

const pg = await b.newPage({ viewport: { width: 1400, height: 950 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
await pg.goto('http://localhost:4700/'); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForTimeout(500);
for (const f of ['alex-single.pdf', 'alex-twocol.pdf', 'jordan-latex.pdf', 'priya.docx', 'rahul.txt']) {
  await pg.click('#homeBtn'); await pg.click('#importBtn');
  await pg.setInputFiles('#impFile', `${dir}/${f}`);
  await pg.waitForFunction(() => window.__rc.cur && /imported/.test(window.__rc.cur.name) || document.querySelector('.note'), null, { timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => window.__rc.cur);
  console.log(`\n===== ${f}`);
  if (!r) { console.log('NOT IMPORTED', await pg.textContent('#toast')); continue; }
  console.log(JSON.stringify(r.basics));
  for (const s of r.sections) console.log(`-- [${s.type}] ${s.title}\n` + s.items.map(i => '   ' + JSON.stringify(Object.fromEntries(Object.entries(i).filter(([k, v]) => k !== 'id' && v !== '' && v !== false && v !== 0)))).join('\n'));
  await pg.screenshot({ path: `${dir}/shot-${f}.png` });
}
// paste path
await pg.click('#homeBtn'); await pg.click('#importBtn');
await pg.click('.paste summary'); await pg.fill('#impText', 'Sam Patel\nNurse\nsam@example.com\n\nExperience\nRegistered Nurse, St Mary Hospital  2019 - Present\n- Cared for 20 patients per shift\n\nSkills\nTriage, Patient care, EPIC');
await pg.click('[data-dv=text]'); await pg.waitForTimeout(400);
console.log('\n===== pasted', JSON.stringify((await pg.evaluate(() => window.__rc.cur)).sections.map(s => [s.type, s.items.length])));
console.log('errors:', errs);
await b.close();
