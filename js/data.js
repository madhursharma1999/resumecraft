/* ResumeCraft — section types, templates, fonts and sample content. */
'use strict';
window.RC = window.RC || {};

(() => {
  const F = (k, l, t = 'text', o = {}) => ({ k, l, t, ...o });

  // Every section type: its form fields, and how an item reads on the page.
  const TYPES = {
    summary: { label: 'Summary', single: true, fields: [F('text', 'Professional summary', 'area', { ph: 'Two to four sentences: who you are, what you are best at, and the role you want next.' })] },
    experience: {
      label: 'Experience', add: 'Add position',
      fields: [F('role', 'Job title'), F('company', 'Company'), F('location', 'Location'), F('start', 'Start date', 'month'), F('end', 'End date', 'month'), F('current', 'I currently work here', 'check'), F('bullets', 'Achievements and responsibilities', 'bullets')],
      view: i => ({ title: i.role, sub: i.company, meta: i.location, date: RC.range(i), bullets: RC.lines(i.bullets) }),
      name: i => [i.role, i.company].filter(Boolean).join(' at ')
    },
    education: {
      label: 'Education', add: 'Add education',
      fields: [F('degree', 'Degree and field'), F('school', 'School'), F('location', 'Location'), F('start', 'Start date', 'month'), F('end', 'End date', 'month'), F('current', 'I currently study here', 'check'), F('grade', 'Grade / GPA / honours'), F('bullets', 'Details (optional)', 'bullets')],
      view: i => ({ title: i.degree, sub: i.school, meta: [i.location, i.grade].filter(Boolean).join(' · '), date: RC.range(i), bullets: RC.lines(i.bullets) }),
      name: i => [i.degree, i.school].filter(Boolean).join(', ')
    },
    projects: {
      label: 'Projects', add: 'Add project',
      fields: [F('name', 'Project name'), F('role', 'Your role or stack'), F('link', 'Link'), F('start', 'Start date', 'month'), F('end', 'End date', 'month'), F('bullets', 'Description', 'bullets')],
      view: i => ({ title: i.name, sub: i.role, meta: i.link, date: RC.range(i), bullets: RC.lines(i.bullets) }),
      name: i => i.name
    },
    skills: {
      label: 'Skills', add: 'Add skill', list: true,
      fields: [F('name', 'Skill or group'), F('detail', 'Details (optional)', 'text', { ph: 'e.g. React, Vue, Svelte' }), F('level', 'Level', 'level')],
      name: i => i.name
    },
    languages: {
      label: 'Languages', add: 'Add language', list: true,
      fields: [F('name', 'Language'), F('prof', 'Proficiency', 'select', { opts: ['', 'Native', 'Fluent', 'Professional', 'Intermediate', 'Basic'] })],
      name: i => i.name
    },
    certifications: {
      label: 'Certifications', add: 'Add certification',
      fields: [F('name', 'Certification'), F('issuer', 'Issuer'), F('date', 'Date', 'month'), F('link', 'Credential link')],
      view: i => ({ title: i.name, sub: i.issuer, meta: i.link, date: RC.fmtDate(i.date) }),
      name: i => i.name
    },
    awards: {
      label: 'Awards', add: 'Add award',
      fields: [F('title', 'Award'), F('issuer', 'Awarded by'), F('date', 'Date', 'month'), F('bullets', 'Details (optional)', 'bullets')],
      view: i => ({ title: i.title, sub: i.issuer, date: RC.fmtDate(i.date), bullets: RC.lines(i.bullets) }),
      name: i => i.title
    },
    volunteer: {
      label: 'Volunteering', add: 'Add role',
      fields: [F('role', 'Role'), F('org', 'Organisation'), F('location', 'Location'), F('start', 'Start date', 'month'), F('end', 'End date', 'month'), F('current', 'Ongoing', 'check'), F('bullets', 'Description', 'bullets')],
      view: i => ({ title: i.role, sub: i.org, meta: i.location, date: RC.range(i), bullets: RC.lines(i.bullets) }),
      name: i => [i.role, i.org].filter(Boolean).join(', ')
    },
    publications: {
      label: 'Publications', add: 'Add publication',
      fields: [F('title', 'Title'), F('publisher', 'Publisher or venue'), F('date', 'Date', 'month'), F('link', 'Link'), F('bullets', 'Summary (optional)', 'bullets')],
      view: i => ({ title: i.title, sub: i.publisher, meta: i.link, date: RC.fmtDate(i.date), bullets: RC.lines(i.bullets) }),
      name: i => i.title
    },
    references: {
      label: 'References', add: 'Add reference',
      fields: [F('name', 'Name'), F('role', 'Job title and company'), F('contact', 'Email or phone')],
      view: i => ({ title: i.name, sub: i.role, meta: i.contact }),
      name: i => i.name
    },
    interests: { label: 'Interests', add: 'Add interest', list: true, fields: [F('name', 'Interest')], name: i => i.name },
    custom: {
      label: 'Custom section', add: 'Add entry',
      fields: [F('title', 'Title'), F('sub', 'Subtitle'), F('meta', 'Location or note'), F('date', 'Date or period', 'text', { ph: 'e.g. 2021 – 2023' }), F('bullets', 'Description', 'bullets')],
      view: i => ({ title: i.title, sub: i.sub, meta: i.meta, date: i.date, bullets: RC.lines(i.bullets) }),
      name: i => i.title
    }
  };

  // Sections that move into the narrow column on two-column templates.
  const SIDE = new Set(['skills', 'languages', 'interests', 'certifications', 'awards', 'references']);

  const TEMPLATES = {
    classic:      { name: 'Classic',      desc: 'Centred, single column. Safest for applicant tracking systems.', layout: 'single', head: 'center', skills: 'inline', font: 'Source Serif 4', accent: '#1d3557', ats: true },
    professional: { name: 'Professional', desc: 'Name left, contact right, crisp rule under the header.', layout: 'single', head: 'split', skills: 'tags', font: 'Inter', accent: '#0f4c81', ats: true },
    modern:       { name: 'Modern',       desc: 'Tinted sidebar for contact and skills, roomy main column.', layout: 'side-left', head: 'side', nameIn: 'main', skills: 'bars', font: 'Inter', accent: '#1f6f78', bleed: true },
    executive:    { name: 'Executive',    desc: 'Full-width colour band with a serif name. For senior roles.', layout: 'single', head: 'band', skills: 'inline', font: 'Libre Caslon Text', accent: '#14213d', bleed: true },
    minimal:      { name: 'Minimal',      desc: 'Dates in a margin column, lots of white space.', layout: 'single', head: 'left', dateLeft: true, skills: 'inline', font: 'Work Sans', accent: '#222222', ats: true },
    timeline:     { name: 'Timeline',     desc: 'Career shown as a connected timeline.', layout: 'single', head: 'left', timeline: true, skills: 'tags', font: 'Lato', accent: '#b0413e' },
    compact:      { name: 'Compact',      desc: 'Two columns, tight spacing. Fits a long career on one page.', layout: 'side-right', head: 'left', skills: 'tags', font: 'Source Sans 3', accent: '#2a6f4e', bleed: true },
    creative:     { name: 'Creative',     desc: 'Bold colour sidebar with photo. For design and media roles.', layout: 'side-left', head: 'side', nameIn: 'side', skills: 'dots', font: 'Lato', accent: '#283c63', bleed: true },
    elegant:      { name: 'Elegant',      desc: 'Classic serif, centred headings between fine rules.', layout: 'single', head: 'center', skills: 'inline', font: 'EB Garamond', accent: '#5a4632', ats: true },
    tech:         { name: 'Technical',    desc: 'Clean sans with grouped skills. For engineering roles.', layout: 'single', head: 'split', skills: 'list', font: 'IBM Plex Sans', accent: '#0b6e99', ats: true }
  };

  const FONTS = ['Inter', 'Lato', 'Roboto', 'Source Sans 3', 'IBM Plex Sans', 'Work Sans', 'Source Serif 4', 'Merriweather', 'Lora', 'EB Garamond', 'Libre Caslon Text'];
  const SERIF = new Set(['Source Serif 4', 'Merriweather', 'Lora', 'EB Garamond', 'Libre Caslon Text']);
  const ACCENTS = ['#1d3557', '#0f4c81', '#0b6e99', '#1f6f78', '#2a6f4e', '#283c63', '#5a4632', '#b0413e', '#8a3b6e', '#222222'];
  const PAGES = { A4: { w: 210, h: 297, label: 'A4' }, Letter: { w: 215.9, h: 279.4, label: 'US Letter' } };
  const DATE_FMTS = { 'MMM YYYY': 'Jan 2024', 'MMMM YYYY': 'January 2024', 'MM/YYYY': '01/2024', 'YYYY': '2024' };
  const SKILL_STYLES = { '': 'Template default', tags: 'Tags', bars: 'Bars', dots: 'Dots', inline: 'Comma list', list: 'Grouped list' };

  const DEFAULT_DESIGN = { accent: '', font: '', size: 10, lh: 1.4, margin: 16, spacing: 1, page: 'A4', dateFmt: 'MMM YYYY', skillStyle: '', icons: true, photo: true };

  const uid = () => Math.random().toString(36).slice(2, 10);

  function blankResume(name = 'Untitled resume') {
    const sec = (type, items = []) => ({ id: uid(), type, title: TYPES[type].label, hidden: false, items });
    return {
      id: uid(), name, updated: Date.now(), template: 'professional',
      design: { ...DEFAULT_DESIGN },
      basics: { name: '', title: '', email: '', phone: '', location: '', website: '', linkedin: '', github: '', photo: '' },
      sections: [sec('summary', [{ id: uid(), text: '' }]), sec('experience'), sec('education'), sec('skills')]
    };
  }

  function sampleResume() {
    const it = o => ({ id: uid(), ...o });
    const sec = (type, items, title) => ({ id: uid(), type, title: title || TYPES[type].label, hidden: false, items: items.map(it) });
    return {
      id: uid(), name: 'Example — Software engineer', updated: Date.now(), template: 'professional',
      design: { ...DEFAULT_DESIGN, size: 9.5, margin: 14, spacing: .9 },
      basics: { name: 'Alex Morgan', title: 'Senior Software Engineer', email: 'alex.morgan@example.com', phone: '+1 (555) 014-2290', location: 'Seattle, WA', website: 'alexmorgan.dev', linkedin: 'linkedin.com/in/alexmorgan', github: 'github.com/alexmorgan', photo: '' },
      sections: [
        sec('summary', [{ text: 'Senior software engineer with 8 years of experience building reliable, high-traffic web platforms. Leads small teams through ambiguous problems, ships in small steps, and cares about the people who use the product. Looking for a staff-level role on a product with real-world impact.' }]),
        sec('experience', [
          { role: 'Senior Software Engineer', company: 'Northwind Logistics', location: 'Seattle, WA', start: '2021-03', end: '', current: true, bullets: 'Led a team of 5 to rebuild the shipment-tracking platform, cutting page load time by **62%** and support tickets by 30%\nDesigned an event-driven pricing service in Go handling 4,000 requests per second at 99.98% uptime\nIntroduced trunk-based development and feature flags, raising deploy frequency from weekly to 15 times a day\nMentored 4 engineers, two of whom were promoted to senior within 18 months' },
          { role: 'Software Engineer', company: 'Brightline Health', location: 'Portland, OR', start: '2018-06', end: '2021-02', current: false, bullets: 'Built the patient scheduling app in React and TypeScript used by 120 clinics and 400,000 patients\nReduced cloud spend by $180K a year by right-sizing services and moving batch jobs to spot instances\nPartnered with design to run 20+ usability sessions, lifting appointment completion by 18%' },
          { role: 'Junior Developer', company: 'Lumen Analytics', location: 'Portland, OR', start: '2016-08', end: '2018-05', current: false, bullets: 'Shipped dashboard features in Python and D3 for 60 enterprise customers\nAutomated nightly data quality checks, catching 95% of ingestion errors before customers saw them' }
        ]),
        sec('education', [{ degree: 'B.S. Computer Science', school: 'Oregon State University', location: 'Corvallis, OR', start: '2012-09', end: '2016-06', grade: 'GPA 3.8 · Magna cum laude', bullets: '' }]),
        sec('skills', [
          { name: 'Languages', detail: 'TypeScript, Go, Python, SQL', level: 5 },
          { name: 'Frontend', detail: 'React, Next.js, accessibility, design systems', level: 5 },
          { name: 'Backend', detail: 'Node.js, gRPC, PostgreSQL, Kafka, Redis', level: 4 },
          { name: 'Cloud', detail: 'AWS, Terraform, Kubernetes, GitHub Actions', level: 4 },
          { name: 'Leadership', detail: 'Mentoring, hiring, technical roadmaps', level: 4 }
        ]),
        sec('projects', [{ name: 'Open-source rate limiter', role: 'Creator · Go', link: 'github.com/alexmorgan/ratekit', start: '2022-01', end: '', bullets: 'Token-bucket rate limiting library with 1,900 GitHub stars and 40 contributors' }]),
        sec('certifications', [{ name: 'AWS Certified Solutions Architect – Associate', issuer: 'Amazon Web Services', date: '2023-04', link: '' }]),
        sec('languages', [{ name: 'English', prof: 'Native' }, { name: 'Spanish', prof: 'Professional' }])
      ]
    };
  }

  Object.assign(RC, { TYPES, SIDE, TEMPLATES, FONTS, SERIF, ACCENTS, PAGES, DATE_FMTS, SKILL_STYLES, DEFAULT_DESIGN, uid, blankResume, sampleResume });
})();
