import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
let sharp = null, subsetFont = null, simpleIcons = {};
try { sharp = (await import('sharp')).default; } catch {}
try { subsetFont = (await import('subset-font')).default; } catch {}
try { simpleIcons = await import('simple-icons'); } catch {}

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const profileDir = resolve(root, 'profile');
const config = JSON.parse(await readFile(resolve(profileDir, 'config.json'), 'utf8'));
const palette = {
  light: { bg: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', squares: ['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'], accent: '#E1141A' },
  dark: { bg: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', squares: ['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'], accent: '#FF5A5E' }
};
const sample = {
  stats: { commits: 128, pullRequests: 7, issues: 4, stars: 36, repositories: 12 },
  languages: [
    { name: 'TypeScript', color: '#3178c6', size: 42 }, { name: 'Python', color: '#3572A5', size: 28 },
    { name: 'JavaScript', color: '#f1e05a', size: 14 }, { name: 'Java', color: '#b07219', size: 9 },
    { name: 'CSS', color: '#663399', size: 7 }
  ],
  contributions: { total: 246, days: [] },
  repositories: [], commits: []
};
let github = null;
try { github = JSON.parse(await readFile(resolve(profileDir, 'data/github.json'), 'utf8')); } catch {}
const data = github ?? sample;
const isSample = !github;
await mkdir(resolve(profileDir, 'cards'), { recursive: true });

const escapeXml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const hash = str => [...str].reduce((h, c) => ((h * 31 + c.charCodeAt(0)) >>> 0), 2166136261).toString(16).slice(0, 7);
const short = (s, n=58) => String(s ?? '').length > n ? `${String(s).slice(0,n-1)}…` : String(s ?? '');
const sampleLabel = (p) => isSample ? `<text x="${p.w-22}" y="28" text-anchor="end" class="sample">SAMPLE DATA</text>` : '';
const fontChars = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,;:!?@#$%&*()[]{}+-_=/>|→←·—…');
const usedChars = new Set();
function noteText(...items) { for (const item of items) for (const c of String(item ?? '')) usedChars.add(c); }

const stackIconMap = {
  Python: 'siPython', Java: 'siOpenjdk', JavaScript: 'siJavascript', TypeScript: 'siTypescript', React: 'siReact', 'Next.js': 'siNextdotjs',
  'Node.js': 'siNodedotjs', FastAPI: 'siFastapi', PostgreSQL: 'siPostgresql', 'Tailwind CSS': 'siTailwindcss', Git: 'siGit', Docker: 'siDocker',
  Linux: 'siLinux', PyTorch: 'siPytorch', 'Three.js': 'siThreedotjs', Figma: 'siFigma', GitHub: 'siGithub', Instagram: 'siInstagram', LinkedIn: 'siLinkedin', Email: null
};
function iconSvg(name, x, y, size, color) {
  const icon = stackIconMap[name] ? simpleIcons[stackIconMap[name]] : null;
  if (icon?.path) return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24"><path fill="${color}" d="${icon.path}"/></svg>`;
  // Simple geometric line icon fallback; no external assets.
  return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 12h10M12 7v10"/></g>`;
}

const fontPath = resolve(profileDir, 'assets/JetBrainsMono-Regular.otf');
async function embeddedFont(text) {
  if (!fontPath || !subsetFont) return '';
  try {
    const source = await readFile(fontPath);
    const chars = [...new Set([...text].filter(c => c.charCodeAt(0) < 256))].join('') || 'ABCabc123';
    const result = await subsetFont(source, chars, { targetFormat: 'woff2' });
    return Buffer.from(result).toString('base64');
  } catch (error) {
    console.warn(`Font subsetting unavailable (${error.message}); using monospace fallback.`);
    return '';
  }
}
function svgStart(w, h, p, font64='') {
  const font = font64 ? `@font-face{font-family:JetBrainsMono;src:url(data:font/woff2;base64,${font64}) format('woff2');font-weight:400}` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><style>${font}
    *{box-sizing:border-box}.mono{font-family:JetBrainsMono,'SFMono-Regular',Consolas,monospace}.title{font-size:22px;font-weight:700;fill:${p.text}}.body{font-size:13px;fill:${p.text}}.muted{font-size:11px;fill:${p.muted}}.small{font-size:10px;fill:${p.muted}}.sample{font-family:JetBrainsMono,monospace;font-size:9px;letter-spacing:1px;fill:${p.muted}}.card{fill:${p.bg};stroke:${p.border};stroke-width:1.5}.tile{stroke:${p.border};stroke-width:.7;rx:2}.pop{animation:cycle 12s linear infinite;animation-delay:var(--d,0s)}.flip{transform-box:fill-box;transform-origin:center;animation:flip 12s ease-in-out infinite;animation-delay:var(--d,0s)}.glow{animation:sweep 12s ease-in-out infinite}@keyframes cycle{0%,74%{opacity:1;transform:translateY(0)}78%,84%{opacity:0;transform:translateY(-8px)}100%{opacity:1;transform:translateY(0)}}@keyframes flip{0%,76%{transform:rotateY(0deg)}80%{transform:rotateY(90deg)}100%{transform:rotateY(0deg)}}@keyframes sweep{0%,65%{transform:translateX(-300px);opacity:0}72%{opacity:.7}82%{transform:translateX(850px);opacity:0}100%{transform:translateX(850px);opacity:0}}@media(prefers-reduced-motion:reduce){.pop,.flip,.glow{animation:none!important;opacity:1!important;transform:none!important}}
    </style><linearGradient id="sweep"><stop stop-color="${p.accent}" stop-opacity="0"/><stop offset=".5" stop-color="${p.accent}" stop-opacity=".4"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></linearGradient></defs><rect class="card" x=".75" y=".75" width="${w-1.5}" height="${h-1.5}" rx="14"/>`;
}
function square(x,y,size,fill,delay=0,extra='') { return `<rect class="pop" style="--d:${delay.toFixed(2)}s" x="${x}" y="${y}" width="${size}" height="${size}" rx="2" fill="${fill}" ${extra}/>`; }
function svgEnd() { return '</svg>'; }
async function saveCard(file, w, h, build) {
  for (const theme of ['light','dark']) {
    const p = palette[theme];
    const body = await build(p, theme);
    const fullText = `${config.shortName} ${config.role} ${config.location} ${JSON.stringify(config.about)} ${config.stack.join(' ')} ${JSON.stringify(config.projects)} ${Object.keys(config.links).join(' ')} ${JSON.stringify(data.stats)} ${JSON.stringify(data.languages)}`;
    const font64 = await embeddedFont(fullText);
    const svg = svgStart(w,h,p,font64) + body + svgEnd();
    const path = resolve(profileDir, 'cards', `${file}-${theme}.svg`);
    await writeFile(path, svg);
    // Parse/decode check through sharp to catch malformed SVG and verify dimensions.
    if (sharp) { const meta = await sharp(Buffer.from(svg)).metadata(); if (meta.width !== w || meta.height !== h) throw new Error(`Unexpected dimensions in ${basename(path)}`); } else if (!svg.startsWith(`<svg`) || !svg.includes(`width="${w}" height="${h}"`)) throw new Error(`Malformed SVG dimensions in ${basename(path)}`);
  }
}

function pixelGlyph(ch) {
  const glyphs = {
    A:['01110','10001','10001','11111','10001','10001','10001'],R:['11110','10001','10001','11110','10100','10010','10001'],Y:['10001','10001','01010','00100','00100','00100','00100'],N:['10001','11001','10101','10011','10001','10001','10001'],
    B:['11110','10001','10001','11110','10001','10001','11110'],C:['01111','10000','10000','10000','10000','10000','01111'],D:['11110','10001','10001','10001','10001','10001','11110'],E:['11111','10000','10000','11110','10000','10000','11111'],F:['11111','10000','10000','11110','10000','10000','10000'],G:['01111','10000','10000','10111','10001','10001','01111'],H:['10001','10001','10001','11111','10001','10001','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],J:['00111','00010','00010','00010','10010','10010','01100'],K:['10001','10010','10100','11000','10100','10010','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],M:['10001','11011','10101','10101','10001','10001','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],P:['11110','10001','10001','11110','10000','10000','10000'],Q:['01110','10001','10001','10001','10101','10010','01101'],S:['01111','10000','10000','01110','00001','00001','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],U:['10001','10001','10001','10001','10001','10001','01110'],V:['10001','10001','10001','10001','10001','01010','00100'],W:['10001','10001','10001','10101','10101','10101','01010'],X:['10001','10001','01010','00100','01010','10001','10001'],Z:['11111','00001','00010','00100','01000','10000','11111']
  };
  return glyphs[ch.toUpperCase()] ?? ['00000','00000','00000','00000','00000','00000','00000'];
}

// Header: portrait is sampled into a 40x40 square mosaic; if no photo is supplied, a neutral face-shaped placeholder is shown.
async function portraitGrid(p, theme) {
  const photoPath = resolve(profileDir, config.photo ?? '');
  let pixels = null;
  try {
    if (!sharp) throw new Error('sharp is not installed; using placeholder mosaic');
    const { data: raw } = await sharp(photoPath).resize(40,40,{fit:'cover',position:'top'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    pixels = raw;
  } catch {}
  const cells = [];
  const shades = p.squares;
  for (let y=0;y<40;y++) for (let x=0;x<40;x++) {
    let level = 0;
    if (pixels) {
      const i=(y*40+x)*4, lum=(pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722)/255;
      if (pixels[i+3] < 48) { level = -1; }
      else if (theme === 'dark') { level = Math.max(1, Math.min(4, 1 + Math.round(lum*3))); }
      else { level = Math.max(1, Math.min(4, 1 + Math.round((1-lum)*3))); }
    } else {
      const dx=(x-20)/15, dy=(y-19)/19, face=dx*dx+dy*dy<1;
      const eyes=(y>=15&&y<=17&&(x===14||x===25)), mouth=(y>=26&&y<=28&&x>=16&&x<=23);
      level = face ? (eyes||mouth ? 4 : ((x+y)%7===0?3:2)) : 0;
    }
    if (level < 0) continue;
    const fill = shades[Math.max(1,level)];
    cells.push(`<rect x="${12+x*7}" y="${70+y*7}" width="5.5" height="5.5" rx="1.4" fill="${fill}"/>`);
  }
  const note = pixels ? '' : `<text x="152" y="365" text-anchor="middle" class="small">ADD YOUR PHOTO: ${escapeXml(config.photo)}</text>`;
  return `<rect x="10" y="62" width="294" height="294" rx="10" fill="none" stroke="${p.border}"/>${cells.join('')}${note}`;
}

await saveCard('header',1280,420, async (p,theme) => {
  const name = config.shortName.toUpperCase().slice(0,8); const cell=10, gap=3, startX=690, startY=100;
  let nameCells='';
  let idx=0;
  [...name].forEach((ch,ci)=>pixelGlyph(ch).forEach((row,ry)=>[...row].forEach((bit,rx)=>{
    const x=startX+ci*6*(cell+gap)+rx*(cell+gap), y=startY+ry*(cell+gap);
    const on=bit==='1'; const fill=on?p.accent:(((ci*13+ry*7+rx*5)%11)>7?p.squares[1]:p.squares[0]);
    nameCells += `<rect class="${on?'pop':''}" style="--d:${(idx++*.035)%3}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}"/>`;
  })));
  const words = String(config.role).split(' '), midpoint = Math.ceil(words.length/2); const roleA=escapeXml(words.slice(0,midpoint).join(' ')), roleB=escapeXml(words.slice(midpoint).join(' ')), location = escapeXml(config.location);
  return `<text x="38" y="38" class="small mono">@${escapeXml(config.githubUsername)} / PROFILE README</text>${await portraitGrid(p,theme)}<text x="38" y="395" class="muted">A little square at a time.</text>${nameCells}<rect class="glow" x="${startX-15}" y="88" width="170" height="120" fill="url(#sweep)"/><text x="690" y="252" class="title mono" font-size="18">${roleA}</text><text x="690" y="278" class="title mono" font-size="18">${roleB}</text><text x="690" y="320" class="muted mono">⌖ ${location}</text><text x="690" y="365" class="small mono">BUILDING IN PUBLIC · LEARNING BY SHIPPING</text>`;
});

await saveCard('about',1280,300,(p)=>{
  const rows=config.about.slice(0,4); let lines='';
  rows.forEach((item,i)=>{
    const h=hash(item.message+item.date), y=94+i*47;
    lines += `<path d="M48 ${y-14} V${y+25}" stroke="${p.accent}" stroke-width="2" fill="none" class="pop" style="--d:${i*.18}s"/><circle cx="48" cy="${y}" r="4" fill="${p.accent}" class="pop" style="--d:${i*.18}s"/><text x="68" y="${y-4}" class="small mono">${h}</text><text x="142" y="${y-4}" class="body mono">${escapeXml(short(item.message,105))}${i===0?'  (HEAD -&gt; main)':''}</text><text x="1195" y="${y-4}" text-anchor="end" class="muted mono">${escapeXml(item.date)}</text>`;
  });
  return `<text x="30" y="42" class="title mono">$ git log --graph --oneline</text>${lines}<text x="30" y="270" class="small mono">● newest commit  ── branch history</text>`;
});

await saveCard('stack',1280,260,(p)=>{
  const items=config.stack.slice(0,16); let tiles='';
  items.forEach((name,i)=>{
    const col=i%8,row=Math.floor(i/8),x=26+col*154,y=58+row*92;
    tiles += `<g class="flip" style="--d:${i*.09}s"><rect x="${x}" y="${y}" width="140" height="76" rx="9" fill="${p.bg}" stroke="${p.border}"/>${iconSvg(name,x+14,y+15,24,p.text)}<text x="${x+48}" y="${y+43}" class="body mono">${escapeXml(name)}</text></g>`;
  });
  return `<text x="28" y="36" class="title mono">$ cat stack.json</text>${tiles}`;
});

await saveCard('stats',630,300,(p)=>{
  const stats=data.stats; const labels=[['COMMITS',stats.commits],['PULL REQUESTS',stats.pullRequests],['ISSUES',stats.issues],['STARS',stats.stars],['REPOS',stats.repositories]];
  let towers='';
  labels.forEach(([label,value],i)=>{
    const x=34+i*116, height=Math.max(12,Math.round(Math.log10(Math.max(1,value)+1)*42)), base=240;
    for(let j=0;j<Math.ceil(height/17);j++) towers+=square(x,base-(j+1)*17,16,p.squares[Math.min(4,Math.floor((j/Math.max(1,height/17))*4)+1)],i*.13+j*.05);
    towers+=`<text x="${x+8}" y="${base-height-13}" text-anchor="middle" class="body mono">${value}</text><text x="${x+8}" y="270" text-anchor="middle" class="small mono">${label}</text>`;
  });
  return `<text x="26" y="38" class="title mono">$ git summary</text>${sampleLabel({w:630})}${towers}`;
});

await saveCard('languages',630,300,(p)=>{
  const all=data.languages, total=all.reduce((s,l)=>s+l.size,0)||1;
  const shares=all.map(lang=>({...lang,share:lang.size/total*100}));
  let grid='',legend='';
  for(let index=0;index<100;index++){
    const midpoint=index+.5; let cumulative=0, chosen=shares[shares.length-1];
    for(const lang of shares){cumulative+=lang.share;if(midpoint<=cumulative){chosen=lang;break;}}
    const x=28+(index%10)*19,y=72+Math.floor(index/10)*19;
    grid+=square(x,y,14,chosen?.color??p.squares[0],index*.012);
  }
  all.slice(0,5).forEach((lang,i)=>{
    legend+=`<rect x="${25+i*120}" y="264" width="9" height="9" rx="2" fill="${lang.color}"/><text x="${38+i*120}" y="273" class="small mono">${escapeXml(lang.name)}</text>`;
  });
  return `<text x="26" y="38" class="title mono">$ language --share</text>${sampleLabel({w:630})}${grid}${legend}`;
});

function streakInfo() {
  const source=data.contributions.days?.length ? data.contributions.days : Array.from({length:364},(_,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),contributionCount:(i*7+Math.floor(i/9))%6===0?3:((i*13)%7===0?1:0)}));
  const days=source.slice(-364); let longest=0,current=0,bestEnd=-1,run=0;
  for(let i=0;i<days.length;i++){if(days[i].contributionCount>0){run++;if(run>longest){longest=run;bestEnd=i;}}else run=0;}
  for(let i=days.length-1;i>=0&&days[i].contributionCount>0;i--)current++;
  return {days,longest,current,start:Math.max(0,bestEnd-longest+1),bestEnd};
}
await saveCard('streak',1280,340,(p)=>{
  const s=streakInfo(), days=s.days.slice(-364); let squares='';
  const max=Math.max(1,...days.map(d=>d.contributionCount));
  days.forEach((d,i)=>{
    const x=34+(i%52)*14.2,y=72+Math.floor(i/52)*17;
    const level=d.contributionCount===0?0:Math.min(4,Math.ceil(d.contributionCount/max*4));
    const highlight=i>=s.start&&i<=s.bestEnd;
    squares+=`<rect class="pop" style="--d:${(i%30)*.015}s" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${highlight?p.accent:p.squares[level]}"/>`;
  });
  const dates=s.longest?`${s.days[s.start]?.date ?? '—'} → ${s.days[s.bestEnd]?.date ?? '—'}`:'—';
  return `<text x="30" y="38" class="title mono">$ git streak --year</text>${sampleLabel({w:1280})}${squares}<text x="815" y="112" class="small mono">TOTAL CONTRIBUTIONS</text><text x="815" y="150" class="title mono">${data.contributions.total}</text><text x="815" y="190" class="small mono">CURRENT STREAK</text><text x="815" y="226" class="title mono">${s.current} days</text><text x="1015" y="190" class="small mono">LONGEST STREAK</text><text x="1015" y="226" class="title mono">${s.longest} days</text><text x="815" y="266" class="muted mono">${escapeXml(dates)}</text><text x="30" y="322" class="small mono">LESS  ▪ ▪ ▪ ▪  MORE</text>`;
});

await saveCard('projects-heading',1280,100,(p)=>`<text x="30" y="42" class="title mono">$ ls ./projects</text><text x="30" y="72" class="muted mono">Selected builds · source code and experiments</text>`);

for (let i=0;i<4;i++) {
  const project=config.projects[i] ?? {name:`Project ${i+1}`,url:'#',description:'Project description goes here.',language:'Code',tags:['Build','Open source']};
  await saveCard(`project-${i+1}`,630,220,(p)=>{
    const langColor=({TypeScript:'#3178c6',Python:'#3572A5',JavaScript:'#f1e05a',Java:'#b07219',CSS:'#663399'})[project.language]??p.accent;
    const tags=project.tags.slice(0,3).map((tag,j)=>`<rect x="28" y="164" width="${Math.max(66,tag.length*7+18)}" height="25" rx="6" fill="${p.squares[0]}" stroke="${p.border}"/><text x="${37}" y="181" class="small mono">${escapeXml(tag)}</text>`).join('');
    return `<text x="28" y="43" class="title mono">${escapeXml(short(project.name,28))}</text><text x="28" y="78" class="body">${escapeXml(short(project.description,75))}</text><circle cx="34" cy="117" r="5" fill="${langColor}"/><text x="48" y="121" class="muted mono">${escapeXml(project.language)}</text>${tags}<text x="600" y="198" text-anchor="end" class="small mono">VIEW REPOSITORY ↗</text>`;
  });
}

for (const [name,url] of Object.entries(config.links)) {
  await saveCard(`link-${name.toLowerCase()}`,300,100,(p)=>`<rect x="15" y="15" width="270" height="70" rx="10" fill="${p.bg}" stroke="${p.border}"/>${iconSvg(name,35,37,26,p.text)}<text x="78" y="58" class="body mono">${escapeXml(name)}</text><text x="266" y="58" text-anchor="end" class="small">↗</text>`);
}

await saveCard('footer',1280,110,(p)=>{
  let bar=''; for(let i=0;i<42;i++) bar+=`<rect class="pop" style="--d:${i*.04}s" x="${34+i*19}" y="48" width="13" height="13" rx="2" fill="${p.squares[Math.min(4,Math.floor(i/10)+1)]}"/>`;
  return `<text x="30" y="30" class="body mono">$ git push origin main</text>${bar}<text x="30" y="88" class="muted mono">Everything up-to-date</text>`;
});

function picture(card,alt,width,href=null) {
  const inner=`<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${card}-dark.svg"><img src="profile/cards/${card}-light.svg" alt="${escapeXml(alt)}" width="${width}" style="max-width:100%;height:auto"></picture>`;
  return href ? `<a href="${escapeXml(href)}">${inner}</a>` : inner;
}
let readme=`<!-- Generated by profile/render.mjs. Edit profile/config.json, then run npm run render. -->\n# ${config.shortName}\n\n${picture('header',`${config.shortName} — ${config.role}, ${config.location}`,1280)}\n\n${picture('about','About me, shown as a git commit log',1280)}\n\n${picture('stack','Technology stack tiles',1280)}\n\n<table><tr><td width="49%">${picture('stats','GitHub activity statistics',630)}</td><td width="49%">${picture('languages','Programming language distribution',630)}</td></tr></table>\n\n${picture('streak','Full year contribution graph and streak summary',1280)}\n\n${picture('projects-heading','Selected projects heading',1280)}\n\n<table><tr><td width="49%">${picture('project-1',`${config.projects[0].name}: ${config.projects[0].description}`,630,config.projects[0].url)}</td><td width="49%">${picture('project-2',`${config.projects[1].name}: ${config.projects[1].description}`,630,config.projects[1].url)}</td></tr><tr><td width="49%">${picture('project-3',`${config.projects[2].name}: ${config.projects[2].description}`,630,config.projects[2].url)}</td><td width="49%">${picture('project-4',`${config.projects[3].name}: ${config.projects[3].description}`,630,config.projects[3].url)}</td></tr></table>\n\n<table><tr>${Object.entries(config.links).map(([name,url])=>`<td width="23%">${picture(`link-${name.toLowerCase()}`,`${name} link`,300,url)}</td>`).join('')}</tr></table>\n\n${picture('footer','Git push status: Everything up-to-date',1280)}\n`;
await writeFile(resolve(root,'README.md'),readme);
console.log(`Rendered ${2*(1+1+1+1+1+1+1+4+4+1)} SVG files (light + dark) and README.md${isSample?' using clearly labelled sample activity data':''}.`);
