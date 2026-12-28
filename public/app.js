const $ = (i) => document.getElementById(i);
const say = (t) => { $('msg').textContent = t; };
let sb, user = null, map_ = { title: '' }, people = [], been = new Set(), trips = new Map(), photos = new Map(), open = null;

// ---- The map: drawing, zooming and clicking
const map=$('map'),MW=975,MH=632,MAXZ=14;
let W=0,H=0,z=1,cx=MW/2,cy=MH/2,over=null,match=null,anim=0;
const base=()=>Math.min(W/MW,H/MH)*.97,at=id=>{const k=base()*z;return[(XY[id][0]-cx)*k+W/2,(XY[id][1]-cy)*k+H/2]};
$('marks').innerHTML=P.map(p=>`<g class="m" data-m="${p.id}"><path class="lead"/><path class="t" data-t="${p.id}" d="M0-50 11-32H6L16-17H9L20 0H3V7H-3V0H-20L-9-17H-16L-6-32H-11Z"/><text></text></g>`).join('');
const marks=Object.fromEntries([...document.querySelectorAll('[data-m]')].map(g=>[g.dataset.m,g]));
const pen=document.createElement('canvas').getContext('2d'),wide={};
const pt={};
// Visited trees that would cover each other are nudged apart; a line leads back to where the park really is
function spread(size){
  const a=P.filter(p=>been.has(p.id)).map(p=>({id:p.id,x:pt[p.id][0],y:pt[p.id][1]})),gx=27*size,gy=33*size;
  if(a.length>40)return;
  for(let n=0;n<60;n++){let hit=false;
    for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
      let dx=(a[j].x-a[i].x)/gx,dy=(a[j].y-a[i].y)/gy,d=Math.hypot(dx,dy);if(d>=.99)continue;hit=true;
      if(d<.01){dx=1;dy=0;d=1}
      const f=(1-Math.min(d,1)+.02)/2/d;a[i].x-=dx*f*gx;a[i].y-=dy*f*gy;a[j].x+=dx*f*gx;a[j].y+=dy*f*gy}
    if(!hit)break}
  a.forEach(p=>pt[p.id]=[p.x,p.y]);
}
function draw(){
  if(!W)return;
  z=Math.max(1,Math.min(MAXZ,z));
  const k=base()*z,hw=Math.min(MW/2,W/2/k),hh=Math.min(MH/2,H/2/k);
  cx=Math.max(hw,Math.min(MW-hw,cx));cy=Math.max(hh,Math.min(MH-hh,cy));
  $('geo').setAttribute('transform',`translate(${W/2-cx*k} ${H/2-cy*k}) scale(${k})`);
  map.classList.toggle('in',z>1.01);$('zo').disabled=$('zr').disabled=z<1.01;$('zi').disabled=z>MAXZ-.01;
  // Visited parks are big and in front, the rest small and faint, so on a phone the visited ones stand out
  const phone=W<640,size=(phone?.95:1.1)*Math.min(1.3,1+Math.log2(z)*.1),rest=(phone?.6:.85)*Math.min(1.7,1+Math.log2(z)*.25),taken=[];
  pen.font='600 13px "Source Sans 3",system-ui,sans-serif';
  for(const p of P)pt[p.id]=at(p.id);
  spread(size);
  for(const p of P){const[x,y]=pt[p.id],on=been.has(p.id),h=on?31*size:18*rest,m=marks[p.id],[tx,ty]=at(p.id),far=Math.hypot(x-tx,y-ty)>4;
    m.setAttribute('transform',`translate(${x} ${y})`);m.children[1].style.scale=on?size:rest;
    m.firstChild.setAttribute('d',far?`M0 0L${tx-x} ${ty-y}`:'');
    m.classList.toggle('dim',!!match&&!match.has(p.id));m.classList.toggle('hot',over===p.id);m.classList.toggle('been',on);taken.push([x-h*.35,y-h,x+h*.35,y+2,p.id])}
  // Name as many parks as fit without overlapping: hovered first, then visited
  const rank=p=>over===p.id?0:been.has(p.id)?1:2,quiet=phone&&z<1.6;
  [...P].sort((a,b)=>rank(a)-rank(b)).forEach(p=>{
    const t=marks[p.id].lastChild,[x,y]=pt[p.id],h=been.has(p.id)?31*size:18*rest,w=(wide[p.id]??=pen.measureText(p.name).width+4)*(over===p.id?1.2:1);
    t.textContent='';
    if(x<0||y<0||x>W||y>H||match&&!match.has(p.id)||quiet&&rank(p)===2)return;
    for(const[dx,dy]of[[h*.4+3,-h*.25],[-w-h*.4+1,-h*.25],[-w/2,14],[-w/2,-h-4],[h*.3+2,-h*.8],[-w-h*.3,-h*.8],[h*.2,12],[-w-h*.2+4,12]]){
      const q=[x+dx,y+dy-11,x+dx+w,y+dy+4];
      if(q[0]<2||q[2]>W-2||q[1]<2||q[3]>H-1)continue;
      if(over!==p.id&&taken.some(o=>o[4]!==p.id&&!(rank(p)===1&&o[4]&&!been.has(o[4]))&&q[0]<o[2]&&q[2]>o[0]&&q[1]<o[3]&&q[3]>o[1]))continue;
      t.setAttribute('x',dx);t.setAttribute('y',dy);t.textContent=p.name;taken.push(q);return}
  });
}
// Southern trees sit in front; the hovered one on top of all
const stack=()=>[...P].sort((a,b)=>been.has(a.id)-been.has(b.id)||XY[a.id][1]-XY[b.id][1]).forEach(p=>$('marks').append(marks[p.id]));
function fly(nz,nx,ny){
  cancelAnimationFrame(anim);nz=Math.max(1,Math.min(MAXZ,nz));
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){z=nz;cx=nx;cy=ny;draw();return}
  const a=[z,cx,cy],t0=performance.now(),go=t=>{const u=Math.min(1,(t-t0)/380),e=1-(1-u)**3;z=a[0]*(nz/a[0])**e;const f=nz===a[0]?e:(1/a[0]-1/z)/(1/a[0]-1/nz);cx=a[1]+(nx-a[1])*f;cy=a[2]+(ny-a[2])*f;draw();if(u<1)anim=requestAnimationFrame(go)};
  anim=requestAnimationFrame(go);
}
// Zoom while keeping the point under the pointer where it is
function zoomAt(nz,x,y){nz=Math.max(1,Math.min(MAXZ,nz));const k=base()*z,n=base()*nz,mx=cx+(x-W/2)/k,my=cy+(y-H/2)/k;z=nz;cx=mx-(x-W/2)/n;cy=my-(y-H/2)/n;draw()}
const near=(x,y,d)=>P.filter(p=>!match||match.has(p.id)).map(p=>{const[a,b]=pt[p.id];return[Math.hypot(x-a,y-b+9),p.id]}).filter(n=>n[0]<d).sort((a,b)=>a[0]-b[0]);
const spot=e=>{const b=map.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
const hover=id=>{if(over===id)return;over=id;map.classList.toggle('hit',!!id);if(id)$('marks').append(marks[id]);draw()};
const fingers=new Map();let moved=0,down=null,kind='mouse';
map.addEventListener('pointerdown',e=>{if(e.button)return;cancelAnimationFrame(anim);fingers.set(e.pointerId,spot(e));if(fingers.size===1){moved=0;down=spot(e)}else moved=99;map.setPointerCapture(e.pointerId)});
map.addEventListener('pointermove',e=>{
  const n=spot(e),o=fingers.get(e.pointerId);
  if(!o){if(e.pointerType==='mouse')hover(near(...n,24)[0]?.[1]||null);return}
  if(fingers.size===1){
    moved=Math.max(moved,Math.hypot(n[0]-down[0],n[1]-down[1]));
    if(moved>5&&z>1.01){const k=base()*z;cx-=(n[0]-o[0])/k;cy-=(n[1]-o[1])/k;draw()}
  }else if(fingers.size===2){
    const q=[...fingers].find(f=>f[0]!==e.pointerId)[1],d0=Math.hypot(o[0]-q[0],o[1]-q[1]),d1=Math.hypot(n[0]-q[0],n[1]-q[1]);
    if(d0>5)zoomAt(z*d1/d0,(n[0]+q[0])/2,(n[1]+q[1])/2);
  }
  fingers.set(e.pointerId,n);
});
map.addEventListener('pointerup',e=>{
  kind=e.pointerType;fingers.delete(e.pointerId);
});
// Opens on click, not pointerup: otherwise the click that follows a tap lands on the open panel and closes it
map.addEventListener('click',e=>{
  if(moved>8)return;
  const touch=kind!=='mouse',c=near(...spot(e),touch?30:24);if(!c.length)return;
  // A tap that could mean several parks zooms in on them instead
  // A tap right on a visited park's tree always opens it
  const sure=been.has(c[0][1])&&c[0][0]<15&&!(c[1]&&been.has(c[1][1])&&c[1][0]-c[0][0]<5);
  if(touch&&!sure&&c.length>1&&c[1][0]-c[0][0]<16&&z<MAXZ-.01){
    const a=c.map(n=>XY[n[1]]),xs=a.map(p=>p[0]),ys=a.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    fly(Math.max(z*1.8,Math.min(W*.6/(x1-x0+.1),H*.55/(y1-y0+.1))/base()),(x0+x1)/2,(y0+y1)/2);return}
  show(c[0][1]);
});
map.addEventListener('pointercancel',e=>fingers.delete(e.pointerId));
map.addEventListener('pointerleave',()=>hover(null));
map.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();cancelAnimationFrame(anim);zoomAt(z*Math.exp(-e.deltaY*.01),...spot(e))},{passive:false});
$('zi').onclick=()=>fly(z*2,cx,cy);$('zo').onclick=()=>fly(z/2,cx,cy);$('zr').onclick=()=>fly(1,MW/2,MH/2);

// ---- Tree colors: one stripe, always in the same order, for each person who has been on any visit
function stripes(id) {
  const went = new Set((trips.get(id) || []).flatMap((t) => [...t.who]));
  const a = people.filter((p) => went.has(p.id)).map((p) => p.color);
  if (!a.length) return '';
  const g = 'g-' + a.join('-');
  if (!$(g)) {
    const stop = (c, i) => [i, i + 1].map((n) => `<stop offset="${n / a.length}" style="stop-color:var(--c${c})"/>`).join('');
    $('defs').insertAdjacentHTML('beforeend', `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1">${a.map(stop).join('')}</linearGradient>`);
  }
  return `url(#${g})`;
}
const TREE = 'M0-50 11-32H6L16-17H9L20 0H3V7H-3V0H-20L-9-17H-16L-6-32H-11Z';
function key() {
  const rows = [...people.map((p) => [`--c${p.color}`, p.name]), ['--sap', 'Not visited']];
  $('key').replaceChildren(...rows.map(([c, name]) => {
    const li = document.createElement('li');
    li.innerHTML = `<svg viewBox="-22 -52 44 54" aria-hidden="true"><path fill="var(${c})" d="${TREE}"/></svg>`;
    li.append(name);
    return li;
  }));
}

// ---- Drawing: paint() updates in place, list() rebuilds the cards
const mode = () => document.body.dataset.mode;
const own = () => mode() === 'own';
const pick = (n) => document.querySelector(`[name=${n}]:checked`).value;
const MON = 'January February March April May June July August September October November December'.split(' ');
const when = (t) => (t.m ? MON[t.m - 1].slice(0, 3) + ' ' : '') + t.y;
const parkName = (id) => P.find((p) => p.id === id).name;

let stacked = null;
function paint() {
  $('n').textContent = been.size;
  for (const e of document.querySelectorAll('[data-t]')) {
    const on = been.has(e.dataset.t), f = on ? stripes(e.dataset.t) : '';
    e.classList.toggle('on', on);
    if (e.dataset.fill !== f) { e.dataset.fill = f; e.style.fill = f; }
  }
  for (const e of document.querySelectorAll('[data-p]')) { e.checked = been.has(e.dataset.p); e.disabled = !own(); }
  document.querySelectorAll('[data-f]').forEach(face);
  for (const e of document.querySelectorAll('[data-w]')) {
    const a = trips.get(e.dataset.w) || [];
    e.textContent = (a.length > 3 ? `${a.length - 3} earlier, ` : '') + a.slice(-3).map(when).join(', ');
  }
  for (const e of document.querySelectorAll('[data-s]')) {
    const a = P.filter((p) => p.states.includes(e.dataset.s));
    e.textContent = `${a.filter((p) => been.has(p.id)).length} of ${a.length}`;
  }
  const order = [...been].sort().join();
  if (order !== stacked) { stacked = order; stack(); }
  if (open) $('dlg').classList.toggle('todo', !been.has(open));
  draw();
}
function list() {
  const q = plain($('q').value.trim()), show = pick('show'), by = pick('by');
  const a = P.filter((p) => plain(p.name + ' ' + p.st).includes(q) && (show === 'all' || been.has(p.id) === (show === 'been')));
  match = a.length === P.length ? null : new Set(a.map((p) => p.id));
  const row = (p) => `<div class="p"><label><input type="checkbox" data-p="${p.id}"><span><b>${p.name}</b><small>${p.st}${p.note ? ` (${p.note})` : ''}</small><small class="w8" data-w="${p.id}"></small></span></label><button class="f" type="button" data-f="${p.id}"></button></div>`;
  const grid = (x) => `<div class="g">${x.map(row).join('')}</div>`;
  $('list').classList.toggle('big', show === 'been');
  $('list').innerHTML = !a.length
    ? `<p class="none">${q ? 'No parks match that search.' : show === 'been' ? 'No parks ticked yet.' : 'Every park has been visited.'}</p>`
    : by === 'az' ? grid(a)
    : [...new Set(a.flatMap((p) => p.states))].sort().map((s) => `<h2>${s}<small data-s="${s}"></small></h2>` + grid(a.filter((p) => p.states.includes(s)))).join('');
  paint();
}
function render() {
  $('title').textContent = map_.title;
  document.title = map_.title;
  key(); list(); panel(); peopleRows(); shareBox();
}

// ---- Loading and saving. Writes go out one at a time, in order; if one fails, the saved state is loaded again
let queue = Promise.resolve(), edits = 0, waiting = 0, loadedAt = 0;
const must = ({ data, error }) => { if (error) throw error; return data; };
function save(write) {
  edits++; waiting++; say('Saving…');
  const job = queue.then(async () => must(await write())).then(
    () => { waiting--; if (!waiting) say('Saved'); return true; },
    async (e) => {
      waiting--; console.error(e);
      const text = /limit reached/.test(e.message) ? 'This map is full: that’s the most it can hold.' : 'That didn’t save. Please try again.';
      say(text); note(text);
      await load().catch(() => {});
      return false;
    });
  queue = job;
  return job;
}
async function load() {
  const uid = user.id;
  let row = must(await sb.from('maps').select('id,title,share_token,share_photos').maybeSingle());
  const fresh = !row;
  if (fresh) {
    must(await sb.from('maps').upsert({ owner: uid }, { onConflict: 'owner', ignoreDuplicates: true }));
    row = must(await sb.from('maps').select('id,title,share_token,share_photos').single());
  }
  for (;;) {
    const at = edits;
    const [pp, vv, tt, ff] = (await Promise.all([
      sb.from('people').select('id,name,color,sort').eq('map_id', row.id).order('sort'),
      sb.from('visited').select('park').eq('map_id', row.id),
      sb.from('trips').select('id,park,y,m,trip_people(person_id)').eq('map_id', row.id),
      sb.from('photos').select('id,park').eq('map_id', row.id).order('added_at'),
    ])).map(must);
    if (user?.id !== uid) return;
    if (at !== edits && waiting) { await queue; continue; } // something was ticked meanwhile: read again once it is saved
    map_ = row;
    fill(pp, vv.map((v) => v.park), tt.map((t) => ({ ...t, who: t.trip_people.map((w) => w.person_id) })), ff);
    break;
  }
  loadedAt = Date.now();
  await sign([...photos.values()].flat(), 'thumb');
  document.body.dataset.mode = 'own';
  render();
  return fresh;
}
function fill(pp, vv, tt, ff) {
  const old = new Map([...photos.values()].flat().map((x) => [x.id, x]));
  people = pp;
  been = new Set(vv.filter((i) => ids.has(i)));
  trips = new Map(); photos = new Map();
  for (const t of tt) if (ids.has(t.park)) group(trips, { id: t.id, park: t.park, y: t.y, m: t.m, who: new Set(t.who) });
  trips.forEach((a) => a.sort(byDate));
  for (const f of ff) if (ids.has(f.park)) group(photos, Object.assign(old.get(f.id) || {}, f));
}
const group = (m, x) => (m.has(x.park) ? m.get(x.park).push(x) : m.set(x.park, [x]));
const byDate = (a, b) => a.y - b.y || a.m - b.m;

// Photo files are private; these links to them work for 12 hours
const file = (x, size) => `${map_.id}/${x.id}${size === 'thumb' ? '-t' : ''}.jpg`;
async function sign(a, size) {
  a = a.filter((x) => !x[size] || Date.now() - x[size + 'At'] > 6 * 3600e3);
  for (let i = 0; i < a.length; i += 100) {
    const part = a.slice(i, i + 100), { data } = await sb.storage.from('photos').createSignedUrls(part.map((x) => file(x, size)), 12 * 3600);
    data?.forEach((d, j) => { if (d.signedUrl) { part[j][size] = d.signedUrl; part[j][size + 'At'] = Date.now(); } });
  }
}

// ---- Ticking parks
document.addEventListener('change', (e) => {
  const id = e.target.dataset?.p;
  if (!id || !own()) return;
  const on = e.target.checked, m = map_.id;
  on ? been.add(id) : been.delete(id);
  paint();
  save(() => on
    ? sb.from('visited').upsert({ map_id: m, park: id }, { onConflict: 'map_id,park', ignoreDuplicates: true })
    : sb.from('visited').delete().eq('map_id', m).eq('park', id))
    .then((ok) => { if (ok && !on && !waiting && (photos.has(id) || trips.has(id))) say('Saved. Its photos and dates are kept, and come back if you tick it again.'); });
});
for (const i of ['q', 'show', 'by']) $(i).addEventListener('input', list);

// ---- One park's panel
const note = (t) => { $('dmsg').textContent = t; };
function show(id) {
  if (mode() === 'out') { say('Create an account to start your own map.'); $('un').focus(); return; }
  const p = P.find((p) => p.id === id);
  open = id;
  $('dn').textContent = p.name; $('ds').textContent = p.st; $('dv').dataset.p = id;
  $('tm').value = '0'; $('ty').value = ''; note('');
  $('dtodo').textContent = own() ? 'Not visited yet. Tick “We’ve been here” when you’ve been, and you can add dates and photos.' : 'Not visited yet.';
  $('pics').dataset.k = '';
  panel(); paint();
  if (!$('dlg').open) $('dlg').showModal();
}
function panel() { if (open) { dates(); gallery(); } }
$('list').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) show(b.dataset.f); });
$('dlg').addEventListener('close', () => { open = null; });
for (const d of document.querySelectorAll('dialog')) {
  if (d.id === 'cdlg') continue; // closes only once the code is saved
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.querySelector('.shut').onclick = () => d.close();
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function dates() {
  const a = trips.get(open) || [], focus = document.activeElement?.dataset?.at;
  $('nopeople').hidden = !own() || people.length > 0;
  $('when').classList.toggle('empty', !a.length);
  $('trips').replaceChildren(...a.map((t) => {
    const g = el('div', { className: 'who' });
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Who was there, ' + when(t));
    for (const p of people) {
      if (!own()) { if (t.who.has(p.id)) { const s = el('span', { className: 'tag' }, p.name); s.style.setProperty('--c', `var(--c${p.color})`); g.append(s); } continue; }
      const c = el('input', { type: 'checkbox', checked: t.who.has(p.id), onchange: () => setWho(t, p, c.checked) });
      c.dataset.at = t.id + p.id; c.style.setProperty('--c', `var(--c${p.color})`);
      g.append(el('label', {}, c, p.name));
    }
    const li = el('li', {}, el('strong', {}, when(t)), g);
    if (own()) { const b = el('button', { type: 'button', onclick: () => dropTrip(t) }, '×'); b.setAttribute('aria-label', 'Remove ' + when(t)); li.append(b); }
    return li;
  }));
  if (focus) document.querySelector(`[data-at="${focus}"]`)?.focus();
}
function setWho(t, p, on) {
  const m = map_.id;
  on ? t.who.add(p.id) : t.who.delete(p.id);
  paint();
  save(() => on
    ? sb.from('trip_people').upsert({ map_id: m, trip_id: t.id, person_id: p.id }, { onConflict: 'trip_id,person_id', ignoreDuplicates: true })
    : sb.from('trip_people').delete().eq('trip_id', t.id).eq('person_id', p.id));
}
function dropTrip(t) {
  const left = trips.get(t.park).filter((x) => x !== t);
  left.length ? trips.set(t.park, left) : trips.delete(t.park);
  dates(); paint(); note(`Removed ${when(t)}.`);
  save(() => sb.from('trips').delete().eq('id', t.id));
}
MON.forEach((m, i) => $('tm').add(new Option(m, i + 1)));
$('tf').addEventListener('submit', (e) => {
  e.preventDefault();
  const y = +$('ty').value.trim(), m = +$('tm').value, now = new Date(), bad = (t) => { note(t); $('ty').focus(); };
  if (!open || !own()) return;
  if (!Number.isInteger(y) || y < 1900 || y > now.getFullYear()) return bad(`Enter the year with four digits, up to ${now.getFullYear()}.`);
  if (y === now.getFullYear() && m > now.getMonth() + 1) return bad('That month hasn’t happened yet.');
  if ((trips.get(open) || []).some((t) => t.y === y && t.m === m)) return bad(`${when({ y, m })} is already listed.`);
  const t = { id: crypto.randomUUID(), park: open, y, m, who: new Set() }, map_id = map_.id;
  group(trips, t); trips.get(open).sort(byDate);
  $('tm').value = '0'; $('ty').value = '';
  dates(); paint(); note(`Added ${when(t)}.${people.length ? ' Now tick who was there.' : ''}`);
  save(() => sb.from('trips').insert({ id: t.id, map_id, park: t.park, y, m }));
});

// ---- Photos
const CAM = '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h5l2-3h8l2 3h5v14H3Z"/><circle cx="14" cy="15.5" r="4.5"/></svg><span>Add photos</span>';
function face(b) {
  const a = photos.get(b.dataset.f) || [], k = a.length ? a[0].id + a.length + !!a[0].thumb : 'none' + own();
  if (b.dataset.k === k) return;
  b.dataset.k = k;
  b.classList.toggle('off', !a.length && !own());
  b.setAttribute('aria-label', a.length ? `See ${a.length} photo${a.length > 1 ? 's' : ''} of ${parkName(b.dataset.f)}` : `Add photos of ${parkName(b.dataset.f)}`);
  if (!a.length) { b.innerHTML = CAM; return; }
  const m = el('img', { alt: '', loading: 'lazy' });
  m.onerror = () => m.remove();
  if (a[0].thumb) m.src = a[0].thumb;
  b.replaceChildren(m, el('i', {}, String(a.length)));
}
async function gallery() {
  const park = open, a = photos.get(park) || [], k = park + own() + a.map((x) => x.id);
  if ($('pics').dataset.k === k) return;
  $('pics').dataset.k = k;
  if (own()) { await sign(a, 'full').catch(() => {}); if ($('pics').dataset.k !== k) return; }
  $('pics').replaceChildren(...a.map((x) => {
    const m = el('img', { alt: 'Photo at ' + parkName(park), loading: 'lazy' }), f = el('figure', {}, m);
    m.onerror = () => m.replaceWith(el('p', {}, 'This photo can’t be shown. Reload the page to try again.'));
    m.src = x.full || x.thumb || 'data:,';
    if (own()) {
      const b = el('button', { type: 'button' }, 'Remove');
      b.onclick = () => {
        if (b.className) return dropPhoto(x);
        b.className = 'sure'; b.textContent = 'Remove for good?';
        setTimeout(() => { b.className = ''; b.textContent = 'Remove'; }, 4000);
      };
      f.append(b);
    }
    return f;
  }));
}
function dropPhoto(x) {
  const left = photos.get(x.park).filter((y) => y !== x), files = [file(x, 'full'), file(x, 'thumb')];
  left.length ? photos.set(x.park, left) : photos.delete(x.park);
  panel(); paint();
  save(async () => { must(await sb.storage.from('photos').remove(files)); return sb.from('photos').delete().eq('id', x.id); });
}
// Shrinks to a JPEG, which also strips the location data phones put in photos
async function shrink(img, max, q) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no({ code: 'decode' })), 'image/jpeg', q));
}
async function addOne(f, park, m) {
  const u = URL.createObjectURL(f), img = new Image(), x = { id: crypto.randomUUID(), park }, box = sb.storage.from('photos');
  const paths = [`${m}/${x.id}.jpg`, `${m}/${x.id}-t.jpg`], type = { contentType: 'image/jpeg' };
  try {
    img.src = u;
    try { await img.decode(); } catch { throw { code: 'decode' }; }
    const big = await shrink(img, 2000, 0.86), small = await shrink(img, 640, 0.8);
    try {
      must(await box.upload(paths[0], big, type));
      must(await box.upload(paths[1], small, type));
      must(await sb.from('photos').insert({ id: x.id, map_id: m, park }));
    } catch (e) { box.remove(paths).catch(() => {}); throw e; }
  } finally { URL.revokeObjectURL(u); }
  if (map_?.id !== m) return;
  edits++; group(photos, x);
  await sign([x], 'thumb').catch(() => {});
  panel(); paint();
}
let uploads = Promise.resolve();
function addPhotos(files, park) {
  if (files.length && park && own()) { const m = map_.id; uploads = uploads.then(() => addAll(files, park, m)).catch(console.error); }
}
async function addAll(files, park, m) {
  const tell = (t) => { if (open === park) note(t); say(t); }, bad = [];
  let done = 0, why = '';
  for (const [i, f] of files.entries()) {
    tell(`Adding photo ${i + 1} of ${files.length} to ${parkName(park)}…`);
    try { await addOne(f, park, m); done++; } catch (e) {
      if (e.code === 'decode') { bad.push(f.name); continue; }
      console.error(e);
      why = /limit reached|row-level security/.test(e.message) ? 'This map is full: it can hold 300 photos.' : 'The connection failed. Please try the rest again.';
      break;
    }
  }
  tell([`${done} photo${done === 1 ? '' : 's'} added.`, bad.length && `This browser couldn’t open ${bad.join(', ')}. Try saving as JPEG first.`, why].filter(Boolean).join(' '));
}
$('file').addEventListener('change', () => { const f = [...$('file').files]; $('file').value = ''; addPhotos(f, open); });
$('paste').addEventListener('beforeinput', (e) => e.preventDefault());
$('paste').addEventListener('drop', (e) => e.preventDefault());
document.addEventListener('paste', (e) => {
  if (!own()) return;
  const c = e.clipboardData, f = [...(c?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (!open) { if (f.length) { e.preventDefault(); say('Open a park first, then paste the photo there.'); } return; }
  e.preventDefault();
  if (!been.has(open)) return;
  if (f.length) addPhotos(f, open);
  else note(/<img/i.test(c?.getData('text/html') || '')
    ? 'Only a link to the photo was copied. Open the photo, right-click it and choose “Copy image”, then paste again.'
    : 'There’s no photo on the clipboard. Copy the photo itself, then paste again.');
});

// ---- People and map name
const MAXP = 8;
function peopleRows() {
  $('mapname').value = map_.title;
  $('plist').replaceChildren(...people.map((p) => {
    const i = el('input', { value: p.name, maxLength: 30, onchange: () => rename(p, i) });
    i.setAttribute('aria-label', 'Name');
    const dot = el('span', { className: 'dot' }); dot.style.background = `var(--c${p.color})`;
    const b = el('button', { type: 'button' }, '×'); b.setAttribute('aria-label', 'Remove ' + p.name);
    b.onclick = () => {
      const n = [...trips.values()].flat().filter((t) => t.who.has(p.id)).length;
      if (n && !b.className) { b.className = 'sure'; b.textContent = `Remove from ${n} visit${n > 1 ? 's' : ''}?`; setTimeout(() => { b.className = ''; b.textContent = '×'; }, 4000); return; }
      people = people.filter((x) => x !== p);
      trips.forEach((a) => a.forEach((t) => t.who.delete(p.id)));
      render(); save(() => sb.from('people').delete().eq('id', p.id));
    };
    return el('li', {}, dot, i, b);
  }));
  $('pf').hidden = people.length >= MAXP;
  $('pfull').hidden = people.length < MAXP;
}
function rename(p, i) {
  const name = i.value.trim();
  if (!name || name === p.name) { i.value = p.name; return; }
  p.name = name; key(); panel();
  save(() => sb.from('people').update({ name }).eq('id', p.id));
}
$('pf').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('pn').value.trim(), map_id = map_.id;
  if (!name || people.length >= MAXP) return;
  const color = [...Array(MAXP).keys()].find((c) => !people.some((p) => p.color === c));
  const p = { id: crypto.randomUUID(), name, color, sort: Math.max(0, ...people.map((p) => p.sort)) + 1 };
  people.push(p); $('pn').value = ''; render(); $('pn').focus();
  save(() => sb.from('people').insert({ ...p, map_id }));
});
$('mapname').addEventListener('change', () => {
  const title = $('mapname').value.trim(), id = map_.id;
  if (!title || title === map_.title) { $('mapname').value = map_.title; return; }
  map_.title = title; $('title').textContent = document.title = title;
  save(() => sb.from('maps').update({ title }).eq('id', id));
});
const openPeople = (first) => { $('ptitle').textContent = first ? 'Who goes to parks with you?' : 'People and map name'; $('pdlg').showModal(); $('pn').focus(); };
$('b-people').onclick = () => openPeople(false);
$('nopeople').onclick = () => openPeople(false);

// ---- Share link
function shareBox() {
  const t = map_.share_token;
  $('s-off').hidden = !!t; $('s-on').hidden = !t;
  $('s-url').value = t ? `${location.origin}/m/${t}` : '';
  $('s-photos').checked = !!map_.share_photos;
}
const setShare = (change) => { const id = map_.id; Object.assign(map_, change); shareBox(); $('s-msg').textContent = ''; return save(() => sb.from('maps').update(change).eq('id', id)); };
$('b-share').onclick = () => { $('s-msg').textContent = ''; $('sdlg').showModal(); };
$('s-make').onclick = () => setShare({ share_token: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22) });
$('s-stop').onclick = () => setShare({ share_token: null }).then((ok) => { if (ok) $('s-msg').textContent = 'The old link no longer works.'; });
$('s-photos').onchange = () => setShare({ share_photos: $('s-photos').checked });
$('s-copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('s-url').value); $('s-msg').textContent = 'Copied.'; } catch { $('s-url').select(); $('s-msg').textContent = 'Press Ctrl+C or ⌘C to copy.'; }
};

// ---- Account
$('b-account').onclick = () => { $('a-email').textContent = shownName(); $('a-code').hidden = shownName() === user.email; $('a-del').hidden = true; $('a-msg').textContent = ''; $('a-word').value = ''; $('adlg').showModal(); };
$('a-out').onclick = async () => { await Promise.all([queue, uploads]); await sb.auth.signOut({ scope: 'local' }); };
$('a-ask').onclick = () => { $('a-del').hidden = false; $('a-word').focus(); };
$('a-del').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('a-word').value.trim().toLowerCase() !== 'delete') { $('a-msg').textContent = 'Type the word delete to confirm.'; return; }
  $('a-go').disabled = true; $('a-msg').textContent = 'Deleting…';
  try {
    await Promise.all([queue, uploads]);
    const { data } = await sb.auth.getSession();
    const r = await fetch(CONFIG.url + '/functions/v1/delete-account', { method: 'POST', headers: { apikey: CONFIG.key, Authorization: 'Bearer ' + data.session.access_token } });
    if (!r.ok) throw new Error(r.status);
    await sb.auth.signOut({ scope: 'local' });
    gate('up', 'Your account and everything in it has been deleted.');
  } catch (e) { console.error(e); $('a-msg').textContent = 'That didn’t work. Please try again.'; }
  $('a-go').disabled = false;
});

// ---- Signing in, with a username and password. Supabase wants an email for every login, so each username
// gets a placeholder that can never receive mail. The `account` Edge Function builds the same one
const login = (name) => (name.includes('@') ? name : name.toLowerCase() + '@users.parks.invalid');
const shownName = () => user.email.replace(/@users\.parks\.invalid$/, '');
const GATE = {
  up: ['Create your map', 'Create account', 'Password', 'new-password'],
  in: ['Sign in', 'Sign in', 'Password', 'current-password'],
  recover: ['Reset your password', 'Set new password', 'New password', 'new-password'],
};
let step = 'up';
function gate(s, text = '') {
  step = s;
  const [head, go, label, auto] = GATE[s];
  document.body.dataset.gate = s;
  $('gh').textContent = head; $('g-go').textContent = go; $('pwl').textContent = label; $('g-msg').textContent = text;
  $('pw').autocomplete = auto; $('pw').value = ''; $('rc').value = ''; $('rc').required = s === 'recover';
}
for (const b of document.querySelectorAll('[data-to]')) b.onclick = () => gate(b.dataset.to);
const WHY = {
  invalid_credentials: 'That username and password don’t match.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes.',
  taken: 'That username is taken. Try another.',
  bad_username: 'Usernames are 3 to 20 characters: letters, numbers, - or _.',
  bad_password: 'Passwords need 8 to 72 characters.',
  no_match: 'That username and recovery code don’t match.',
  too_many: 'Too many tries. Wait an hour and try again.',
};
async function account(body, token) {
  const r = await fetch(CONFIG.url + '/functions/v1/account', {
    method: 'POST',
    headers: { apikey: CONFIG.key, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw { code: d.error, message: d.message };
  return d.code;
}
$('gate').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('un').value.trim(), password = $('pw').value, s = step;
  if (s !== 'in' && !/^[\w-]{3,20}$/.test(name)) { $('g-msg').textContent = WHY.bad_username; return; }
  if (s !== 'in' && password.length < 8) { $('g-msg').textContent = WHY.bad_password; return; }
  $('g-go').disabled = true; $('g-msg').textContent = 'One moment…';
  try {
    if (s !== 'in') showCode(await account({ action: s === 'up' ? 'signup' : 'recover', username: name, password, code: $('rc').value }), name.toLowerCase());
    const { error } = await sb.auth.signInWithPassword({ email: login(name), password });
    if (error) { if (s !== 'in') gate('in', 'Now sign in with your username and password.'); throw error; }
    if (s === 'recover') await sb.auth.signOut({ scope: 'others' }); // anyone still signed in elsewhere is signed out
  } catch (e) {
    console.error(e);
    $('g-msg').textContent = WHY[e.code] || (e.code === 'weak_password' ? e.message : 'That didn’t work. Check your connection and try again.');
  }
  $('g-go').disabled = false;
});

// The recovery code is shown once; only its hash is kept. Setting up people waits until it has been saved
let afterCode = null;
function showCode(code, name) {
  $('c-name').textContent = name; $('c-code').value = code; $('c-msg').textContent = ''; $('c-ok').checked = false; $('c-done').disabled = true;
  if (!$('cdlg').open) $('cdlg').showModal();
}
$('cdlg').addEventListener('cancel', (e) => e.preventDefault());
$('c-ok').onchange = () => { $('c-done').disabled = !$('c-ok').checked; };
$('c-done').onclick = () => { $('cdlg').close(); $('c-code').value = ''; const f = afterCode; afterCode = null; f?.(); };
$('c-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(`National parks map (${location.host})\nUsername: ${$('c-name').textContent}\nRecovery code: ${$('c-code').value}`); $('c-msg').textContent = 'Copied. Paste it somewhere safe.'; }
  catch { $('c-code').select(); $('c-msg').textContent = 'Press Ctrl+C or ⌘C to copy.'; }
};
$('a-code').onclick = async () => {
  $('a-code').disabled = true; $('a-msg').textContent = 'One moment…';
  try {
    const { data } = await sb.auth.getSession(), code = await account({ action: 'newcode' }, data.session.access_token);
    $('adlg').close(); showCode(code, shownName());
  } catch (e) { console.error(e); $('a-msg').textContent = 'That didn’t work. Please try again.'; }
  $('a-code').disabled = false;
};

async function enter(u) {
  if (user?.id === u.id) return;
  user = u;
  say('Loading your map…');
  try {
    const fresh = await load();
    if (!waiting) say('Click a park on the map, or tick it below. It saves by itself.');
    if (fresh || (!people.length && !been.size)) { if ($('cdlg').open) afterCode = () => openPeople(true); else openPeople(true); }
  } catch (e) {
    console.error(e); user = null;
    document.body.dataset.mode = 'out';
    gate('in', 'Your map couldn’t be loaded. Check your connection and reload the page.');
  }
}
function leave() {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  user = null; map_ = { title: 'National parks map' }; people = []; been = new Set(); trips = new Map(); photos = new Map();
  document.body.dataset.mode = 'out';
  $('q').value = ''; $('s-all').checked = $('b-az').checked = true;
  say(''); render();
}

async function visit(token) {
  document.body.dataset.mode = 'shared';
  say('Loading this map…');
  try {
    const r = await fetch(`${CONFIG.url}/functions/v1/share?token=${encodeURIComponent(token)}`, { headers: { apikey: CONFIG.key } });
    if (r.status === 404) { map_ = { title: 'National parks map' }; render(); say('This link doesn’t work any more. Ask for a new one.'); return; }
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    map_ = { title: d.title };
    fill(d.people, d.visited, d.trips, d.photos);
    render(); say('Click a park on the map to see more about it.');
  } catch (e) { console.error(e); say('This map couldn’t be loaded. Check your connection and reload the page.'); }
}

// ---- Start
const ro = new ResizeObserver(() => { W = map.clientWidth; H = map.clientHeight; draw(); });
ro.observe(map);
document.fonts?.ready.then(() => { for (const k in wide) delete wide[k]; draw(); });
leave();
gate('up');
const token = location.pathname.match(/^\/m\/([\w-]{22})\/?$/)?.[1];
if (token) visit(token);
else {
  sb = supabase.createClient(CONFIG.url, CONFIG.key);
  // Supabase calls made inside this callback can lock up, so they wait until it has returned
  sb.auth.onAuthStateChange((_, session) => setTimeout(() => {
    if (session) enter(session.user); else if (user) { leave(); gate('in'); }
  }));
  // Coming back to the tab picks up changes made on another device
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && own() && !waiting && Date.now() - loadedAt > 30000 && !document.querySelector('dialog[open]')) load().catch(console.error);
  });
}
