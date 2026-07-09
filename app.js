/* ============================================================
   AUTOPARK — správa vozového parku (mobilní web app)
   Vanilla JS, bez závislostí. Databáze = .json soubor.
   ============================================================ */
'use strict';

/* ---------- Pomocné ---------- */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const nf = new Intl.NumberFormat('cs-CZ');
const fmtMoney = n => nf.format(Math.round(n||0)) + ' Kč';
const fmtKm = n => nf.format(Math.round(n||0)) + ' km';
const fmtDate = d => { if(!d) return '—'; const x=new Date(d); return x.toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric',year:'numeric'}); };
const fmtMonth = d => new Date(d).toLocaleDateString('cs-CZ',{month:'short',year:'2-digit'});
const todayISO = () => new Date().toISOString().slice(0,10);
const daysBetween = (a,b) => Math.round((new Date(b)-new Date(a))/864e5);

const CATEGORIES = {
  fuel:      {label:'Palivo',    emoji:'⛽', cls:'cat-fuel'},
  service:   {label:'Servis',    emoji:'🔧', cls:'cat-service'},
  insurance: {label:'Pojištění', emoji:'🛡️', cls:'cat-insurance'},
  tax:       {label:'Daň / STK', emoji:'📋', cls:'cat-tax'},
  tires:     {label:'Pneu',      emoji:'🛞', cls:'cat-tires'},
  buy:       {label:'Pořízení',  emoji:'🏷️', cls:'cat-buy'},
  other:     {label:'Ostatní',   emoji:'💳', cls:'cat-other'},
};
const CAT_COLORS = {fuel:'#4f8cff',service:'#ffb020',insurance:'#7c5cff',tax:'#00d0b0',tires:'#ff5470',buy:'#25d97a',other:'#8b96b8'};

const VTYPES = {
  car:   {label:'Auto',     emoji:'🚗'},
  moto:  {label:'Motorka',  emoji:'🏍️'},
  van:   {label:'Dodávka',  emoji:'🚐'},
  truck: {label:'Nákladní', emoji:'🚚'},
  other: {label:'Jiné',     emoji:'🚙'},
};
const COLORS = ['#4f8cff','#7c5cff','#00d0b0','#ffb020','#ff5470','#25d97a','#ff8a4c','#38bdf8','#e879f9','#a3a3a3'];

const carSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l1.5-4.5A2 2 0 0 1 6.4 7h11.2a2 2 0 0 1 1.9 1.5L21 13"/><path d="M3 13h18v4a1 1 0 0 1-1 1h-1a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H4a1 1 0 0 1-1-1z"/><circle cx="7" cy="17" r="1.3"/><circle cx="17" cy="17" r="1.3"/></svg>`;

/* ---------- Verze aplikace ---------- */
const APP_VERSION = '1.0.0';
const APP_DATE = '9. 7. 2026';
const APP_AUTHOR = 'Štěpán Kutlák';
const APP_MAIL = 'kutlaks@gmail.com';

function openAbout(){
  openModal('O aplikaci', `
    <div style="text-align:center;padding:8px 0 4px">
      <div class="logo-badge" style="width:78px;height:78px;border-radius:22px;margin:0 auto 14px">
        <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l1.5-4.5A2 2 0 0 1 6.4 7h11.2a2 2 0 0 1 1.9 1.5L21 13"/><path d="M3 13h18v4a1 1 0 0 1-1 1h-1a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H4a1 1 0 0 1-1-1z"/><circle cx="7" cy="17" r="1.3"/><circle cx="17" cy="17" r="1.3"/></svg>
      </div>
      <div style="font-size:22px;font-weight:800">Autopark</div>
      <div style="color:var(--muted);font-size:13px;margin-top:2px">Správa vozového parku</div>
    </div>
    <div class="card" style="margin-top:16px">
      <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span style="color:var(--muted)">Verze</span><span style="font-weight:650" class="mono">${APP_VERSION}</span></div>
      <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span style="color:var(--muted)">Datum vydání</span><span style="font-weight:650">${APP_DATE}</span></div>
      <div style="display:flex;justify-content:space-between;padding:10px 0"><span style="color:var(--muted)">Autor</span><span style="font-weight:650">${APP_AUTHOR}</span></div>
    </div>
    <a class="btn btn-ghost btn-block" style="margin-top:14px;text-decoration:none" href="mailto:${APP_MAIL}?subject=Autopark%20${APP_VERSION}%20—%20zpětná%20vazba">✉︎ Napsat autorovi</a>
    <div style="text-align:center;color:var(--muted2);font-size:11.5px;margin-top:14px;line-height:1.6">Data zůstávají ve vašem zařízení / souboru.<br>Aplikace nepotřebuje připojení.</div>
    <div class="form-actions"><button class="btn btn-primary" onclick="closeModal()">Zavřít</button></div>`);
}

/* ============================================================
   IndexedDB — jen pro uložení file-handle „nedávných" databází
   ============================================================ */
const idb = {
  db: null,
  open(){ return new Promise((res)=>{ if(this.db) return res(this.db);
    const r = indexedDB.open('autopark-handles',1);
    r.onupgradeneeded = () => r.result.createObjectStore('handles');
    r.onsuccess = () => { this.db = r.result; res(this.db); };
    r.onerror = () => res(null);
  });},
  async set(k,v){ const db=await this.open(); if(!db) return; return new Promise(r=>{const t=db.transaction('handles','readwrite');t.objectStore('handles').put(v,k);t.oncomplete=()=>r();t.onerror=()=>r();});},
  async get(k){ const db=await this.open(); if(!db) return null; return new Promise(r=>{const t=db.transaction('handles','readonly');const q=t.objectStore('handles').get(k);q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null);});},
  async del(k){ const db=await this.open(); if(!db) return; return new Promise(r=>{const t=db.transaction('handles','readwrite');t.objectStore('handles').delete(k);t.oncomplete=()=>r();t.onerror=()=>r();});},
};

/* ============================================================
   STAV
   ============================================================ */
const supportsFS = 'showSaveFilePicker' in window;
let DB = null;          // aktuální databáze (objekt)
let fileHandle = null;  // FileSystemFileHandle (desktop) nebo null
let storageKind = 'local'; // 'file' | 'local'
let dbKey = null;       // klíč v localStorage / idb
let saveTimer = null;
let currentView = 'dashboard';
let detailVehicleId = null;
let detailTab = 'costs';

const RECENT_KEY = 'autopark:recent';

function emptyDB(name){
  return {name, created:todayISO(), vehicles:[], expenses:[], services:[]};
}

/* ---------- Recent list ---------- */
function getRecent(){ try{ return JSON.parse(localStorage.getItem(RECENT_KEY))||[]; }catch{ return []; } }
function pushRecent(entry){
  let r = getRecent().filter(x => x.key !== entry.key);
  r.unshift(entry); r = r.slice(0,6);
  localStorage.setItem(RECENT_KEY, JSON.stringify(r));
}

/* ============================================================
   PERZISTENCE
   ============================================================ */
function scheduleSave(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
  const dot = $('.db-dot'); if(dot) dot.style.background = 'var(--warn)';
}
async function saveNow(){
  if(!DB) return;
  const json = JSON.stringify(DB, null, 2);
  // mirror do localStorage vždy (záloha)
  try{ localStorage.setItem('autopark:data:'+dbKey, json); }catch{}
  if(storageKind==='file' && fileHandle){
    try{
      const w = await fileHandle.createWritable();
      await w.write(json); await w.close();
    }catch(e){ console.warn('Zápis do souboru selhal, ukládám lokálně', e); }
  }
  const dot = $('.db-dot'); if(dot) dot.style.background = 'var(--ok)';
}

/* ---------- Nová databáze ---------- */
async function createNewDB(){
  const name = prompt('Název nové databáze:', 'Můj autopark');
  if(name===null) return;
  const clean = (name.trim()||'Autopark');
  const db = emptyDB(clean);

  if(supportsFS){
    try{
      const handle = await window.showSaveFilePicker({
        suggestedName: slug(clean)+'.json',
        types:[{description:'Autopark databáze',accept:{'application/json':['.json']}}]
      });
      fileHandle = handle; storageKind='file'; dbKey = 'file:'+slug(clean);
      await idb.set(dbKey, handle);
    }catch(e){ if(e.name==='AbortError') return; storageKind='local'; dbKey='local:'+slug(clean); }
  } else {
    storageKind='local'; dbKey='local:'+slug(clean);
  }
  DB = db;
  pushRecent({key:dbKey, name:clean, kind:storageKind});
  await saveNow();
  enterApp();
  toast('Databáze vytvořena ✨');
}

/* ---------- Otevřít databázi ---------- */
async function openDB(){
  if(supportsFS){
    try{
      const [handle] = await window.showOpenFilePicker({
        types:[{description:'Autopark databáze',accept:{'application/json':['.json']}}]
      });
      const file = await handle.getFile();
      const data = JSON.parse(await file.text());
      fileHandle = handle; storageKind='file';
      const nm = data.name || file.name.replace(/\.json$/,'');
      dbKey = 'file:'+slug(nm);
      DB = normalizeDB(data, nm);
      await idb.set(dbKey, handle);
      pushRecent({key:dbKey, name:DB.name, kind:'file'});
      await saveNow(); enterApp(); toast('Databáze otevřena');
    }catch(e){ if(e.name!=='AbortError') toast('Nepodařilo se otevřít soubor'); }
  } else {
    $('#fileInput').onchange = async ev => {
      const file = ev.target.files[0]; if(!file) return;
      try{
        const data = JSON.parse(await file.text());
        const nm = data.name || file.name.replace(/\.json$/,'');
        storageKind='local'; fileHandle=null; dbKey='local:'+slug(nm);
        DB = normalizeDB(data, nm);
        pushRecent({key:dbKey, name:DB.name, kind:'local'});
        await saveNow(); enterApp(); toast('Databáze načtena');
      }catch{ toast('Neplatný soubor'); }
      ev.target.value='';
    };
    $('#fileInput').click();
  }
}

/* ---------- Otevřít nedávnou ---------- */
async function openRecent(entry){
  if(entry.kind==='file'){
    const handle = await idb.get(entry.key);
    if(handle){
      try{
        const perm = await handle.queryPermission?.({mode:'readwrite'});
        if(perm!=='granted'){ const req = await handle.requestPermission?.({mode:'readwrite'}); if(req!=='granted') throw 0; }
        const file = await handle.getFile();
        const data = JSON.parse(await file.text());
        fileHandle=handle; storageKind='file'; dbKey=entry.key;
        DB = normalizeDB(data, entry.name);
        pushRecent({key:dbKey, name:DB.name, kind:'file'});
        await saveNow(); enterApp(); return;
      }catch{ /* spadneme na lokální kopii */ }
    }
  }
  // lokální kopie
  const raw = localStorage.getItem('autopark:data:'+entry.key);
  if(raw){
    try{
      DB = normalizeDB(JSON.parse(raw), entry.name);
      storageKind = entry.kind==='file' ? 'local' : entry.kind; // fallback bez handle
      fileHandle=null; dbKey=entry.key;
      enterApp();
      if(entry.kind==='file') toast('Otevřeno z lokální zálohy (soubor nedostupný)');
      return;
    }catch{}
  }
  toast('Databázi se nepodařilo otevřít');
}

function normalizeDB(data, fallbackName){
  const db = emptyDB(data.name||fallbackName||'Autopark');
  db.created = data.created || todayISO();
  db.vehicles = Array.isArray(data.vehicles) ? data.vehicles : [];
  db.expenses = Array.isArray(data.expenses) ? data.expenses : [];
  db.services = Array.isArray(data.services) ? data.services : [];
  // doplnění id
  db.vehicles.forEach(v=>{v.id=v.id||uid();});
  db.expenses.forEach(e=>{e.id=e.id||uid();});
  db.services.forEach(s=>{s.id=s.id||uid();});
  return db;
}

const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'db';

/* ---------- Export ---------- */
async function exportDB(){
  const json = JSON.stringify(DB, null, 2);
  const blob = new Blob([json], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = slug(DB.name)+'-'+todayISO()+'.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
  toast('Soubor exportován ⤓');
}

/* ============================================================
   PŘECHODY OBRAZOVEK
   ============================================================ */
function enterApp(){
  $('#welcome').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#dbName').textContent = DB.name;
  switchView('dashboard');
}
function backToWelcome(){
  $('#app').classList.add('hidden');
  $('#welcome').classList.remove('hidden');
  renderRecent();
}

/* ============================================================
   VÝPOČTY
   ============================================================ */
function vehicleExpenses(vid){ return DB.expenses.filter(e=>e.vehicleId===vid); }
function vehicleTotal(vid){ return vehicleExpenses(vid).reduce((s,e)=>s+(+e.amount||0),0); }
function totalCosts(){ return DB.expenses.reduce((s,e)=>s+(+e.amount||0),0); }

// průměrný nájezd km/den z odečtů km ve výdajích + nákupu
function avgKmPerDay(v){
  const reads = vehicleExpenses(v.id).filter(e=>e.mileage>0).map(e=>({d:e.date,km:+e.mileage}));
  if(v.mileage>0 && v.mileageDate) reads.push({d:v.mileageDate,km:+v.mileage});
  reads.sort((a,b)=>new Date(a.d)-new Date(b.d));
  if(reads.length>=2){
    const first=reads[0], last=reads[reads.length-1];
    const dd=daysBetween(first.d,last.d), dk=last.km-first.km;
    if(dd>=7 && dk>0) return dk/dd;
  }
  return 33; // fallback ~1000 km/měsíc
}

// stav servisu jako v motoparku
function serviceDue(v, s){
  const km = +v.mileage||0;
  let dueDate=null, dueKm=null, kmRem=null, dRem=null;
  if(s.intervalMonths>0 && s.lastDoneDate){
    dueDate = new Date(s.lastDoneDate); dueDate.setMonth(dueDate.getMonth()+ +s.intervalMonths);
    dRem = daysBetween(todayISO(), dueDate.toISOString().slice(0,10));
  }
  if(s.intervalKm>0 && s.lastDoneKm>=0){
    dueKm = (+s.lastDoneKm)+(+s.intervalKm);
    kmRem = dueKm - km;
  }
  // odhad dne dosažení km
  let estKmDate=null;
  if(kmRem!=null){ const per=avgKmPerDay(v); if(per>0){ estKmDate=new Date(); estKmDate.setDate(estKmDate.getDate()+Math.round(kmRem/per)); } }
  let status='ok';
  const soon = (dRem!=null && dRem<=30) || (kmRem!=null && kmRem<=500);
  const over = (dRem!=null && dRem<0) || (kmRem!=null && kmRem<0);
  if(over) status='due'; else if(soon) status='soon';
  return {dueDate,dueKm,kmRem,dRem,estKmDate,status};
}
function vehicleWorstStatus(v){
  const svcs = DB.services.filter(s=>s.vehicleId===v.id);
  let worst='ok';
  for(const s of svcs){ const st=serviceDue(v,s).status; if(st==='due') return 'due'; if(st==='soon') worst='soon'; }
  return worst;
}
const STATUS_LABEL = {ok:'V pořádku',soon:'Blíží se',due:'Po termínu'};

/* ============================================================
   ROUTER / VIEWS
   ============================================================ */
function switchView(v){
  currentView = v;
  $$('.view').forEach(el=>el.classList.remove('active'));
  const target = v==='detail' ? $('#view-detail') : v==='search' ? $('#view-search') : $('#view-'+v);
  target.classList.add('active');
  $$('.tab').forEach(t=>t.classList.toggle('active', t.dataset.view===v));
  const fab = $('#fab');
  fab.style.display = (v==='search') ? 'none' : 'grid';
  if(v==='dashboard') renderDashboard();
  else if(v==='vehicles') renderVehicles();
  else if(v==='costs') renderCosts();
  else if(v==='detail') renderDetail();
  else if(v==='search') renderSearch();
  $('#views').scrollTop = 0; window.scrollTo(0,0);
}

/* ---------- Dashboard ---------- */
function renderDashboard(){
  const el = $('#view-dashboard');
  const total = totalCosts();
  const now = new Date();
  const thisMonth = DB.expenses.filter(e=>{const d=new Date(e.date);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();}).reduce((s,e)=>s+(+e.amount||0),0);
  const nVeh = DB.vehicles.length;

  // nadcházející servisy
  const upcoming = [];
  DB.vehicles.forEach(v=>DB.services.filter(s=>s.vehicleId===v.id).forEach(s=>{
    const due=serviceDue(v,s); if(due.status!=='ok') upcoming.push({v,s,due});
  }));
  upcoming.sort((a,b)=> (a.due.status==='due'?-1:1) - (b.due.status==='due'?-1:1) || (a.due.dRem??1e9)-(b.due.dRem??1e9));

  let html = `<h1 class="view-title">Přehled</h1>`;

  if(nVeh===0){
    html += emptyState('🚗','Vítejte v Autoparku','Přidejte první vozidlo tlačítkem <b>+</b> dole a začněte sledovat náklady i servisní intervaly.');
    html += `<button class="btn btn-primary btn-block btn-lg" onclick="openVehicleForm()" style="margin-top:18px">Přidat vozidlo</button>
             <button class="btn btn-ghost btn-block" onclick="loadDemo()" style="margin-top:10px">Vyzkoušet s ukázkovými daty</button>`;
    el.innerHTML = html; return;
  }

  html += `<div class="grid2">
    <div class="stat" style="animation-delay:.02s"><div class="s-label">Celkové náklady</div><div class="s-value mono">${fmtMoney(total)}</div><div class="s-sub">${DB.expenses.length} záznamů</div></div>
    <div class="stat g2" style="animation-delay:.08s"><div class="s-label">Tento měsíc</div><div class="s-value mono">${fmtMoney(thisMonth)}</div><div class="s-sub">${now.toLocaleDateString('cs-CZ',{month:'long'})}</div></div>
  </div>`;

  // graf posledních 6 měsíců
  html += monthlyChart();

  // rozpad podle kategorií (donut)
  html += categoryDonut();

  // nadcházející servis
  if(upcoming.length){
    html += `<div class="section-title">Servis <span>${upcoming.length}</span></div><div class="card" style="padding:6px 14px">`;
    upcoming.slice(0,5).forEach(({v,s,due})=>{
      html += serviceReminderRow(v,s,due);
    });
    html += `</div>`;
  }

  // vozidla přehled
  html += `<div class="section-title">Vozidla <span class="link" onclick="switchView('vehicles')">Vše →</span></div>`;
  DB.vehicles.slice().sort((a,b)=>vehicleTotal(b.id)-vehicleTotal(a.id)).slice(0,3).forEach((v,i)=>{
    html += vehicleCard(v,i);
  });

  el.innerHTML = html;
}

function serviceReminderRow(v,s,due){
  const st=due.status;
  let sub = [];
  if(due.dRem!=null) sub.push(due.dRem<0?`před ${-due.dRem} dny`:`za ${due.dRem} dní`);
  if(due.kmRem!=null) sub.push(due.kmRem<0?`${fmtKm(-due.kmRem)} po`:`${fmtKm(due.kmRem)} zbývá`);
  return `<div class="lrow" onclick="openDetail('${v.id}','services')">
    <div class="lico cat-service">🔧</div>
    <div class="lmeta"><div class="ltitle">${esc(s.name)}</div><div class="lsub">${esc(v.name)} · ${sub.join(' · ')}</div></div>
    <span class="badge ${st}"><span class="badge-dot ${st==='due'?'pulse':''}"></span>${STATUS_LABEL[st]}</span>
  </div>`;
}

/* ---------- Vozidla ---------- */
function renderVehicles(){
  const el = $('#view-vehicles');
  let html = `<h1 class="view-title">Vozidla</h1>`;
  if(!DB.vehicles.length){
    html += emptyState('🚗','Zatím žádná vozidla','Přidejte vozidlo tlačítkem +.');
    el.innerHTML = html; return;
  }
  DB.vehicles.forEach((v,i)=> html += vehicleCard(v,i));
  el.innerHTML = html;
}

function vehicleCard(v,i=0){
  const total = vehicleTotal(v.id);
  const st = vehicleWorstStatus(v);
  const type = VTYPES[v.type]||VTYPES.other;
  const color = v.color||COLORS[i%COLORS.length];
  const badge = st!=='ok' ? `<span class="badge ${st}"><span class="badge-dot ${st==='due'?'pulse':''}"></span>${STATUS_LABEL[st]}</span>` : '';
  return `<div class="vcard" style="animation-delay:${i*.04}s" onclick="openDetail('${v.id}')">
    <div class="vavatar" style="background:linear-gradient(135deg,${color},${shade(color,-30)})">${carGlyph(v.type)}</div>
    <div class="vmeta">
      <div class="vname">${esc(v.name)}</div>
      <div class="vsub">
        ${v.plate?`<span class="vplate">${esc(v.plate)}</span>`:''}
        <span>${type.emoji} ${v.brand?esc(v.brand)+' ':''}${v.model?esc(v.model):type.label}</span>
        ${v.mileage?`<span>· ${fmtKm(v.mileage)}</span>`:''}
      </div>
    </div>
    <div class="vright">
      <div class="amt mono">${fmtMoney(total)}</div>
      ${badge||`<div class="amt-sub">${vehicleExpenses(v.id).length} nákladů</div>`}
    </div>
  </div>`;
}
function carGlyph(type){
  const m={car:'🚗',moto:'🏍️',van:'🚐',truck:'🚚',other:'🚙'};
  return `<span style="font-size:24px">${m[type]||'🚗'}</span>`;
}

/* ---------- Náklady ---------- */
let costFilter = 'all';
function renderCosts(){
  const el = $('#view-costs');
  let html = `<h1 class="view-title">Náklady</h1>`;

  if(!DB.expenses.length){
    html += emptyState('💳','Žádné náklady','Přidejte první náklad tlačítkem + a sledujte výdaje na vozidla.');
    el.innerHTML = html; return;
  }

  // filtry podle kategorií
  html += `<div class="chips">
    <div class="chip ${costFilter==='all'?'active':''}" onclick="setCostFilter('all')">Vše</div>`;
  Object.entries(CATEGORIES).forEach(([k,c])=>{
    if(DB.expenses.some(e=>e.category===k))
      html += `<div class="chip ${costFilter===k?'active':''}" onclick="setCostFilter('${k}')">${c.emoji} ${c.label}</div>`;
  });
  html += `</div>`;

  let list = DB.expenses.slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
  if(costFilter!=='all') list = list.filter(e=>e.category===costFilter);
  const sum = list.reduce((s,e)=>s+(+e.amount||0),0);

  html += `<div class="stat" style="margin-bottom:14px"><div class="s-label">${costFilter==='all'?'Celkem':CATEGORIES[costFilter].label}</div><div class="s-value mono">${fmtMoney(sum)}</div><div class="s-sub">${list.length} záznamů</div></div>`;

  // seskupení podle měsíce
  const groups = {};
  list.forEach(e=>{ const k=e.date.slice(0,7); (groups[k]=groups[k]||[]).push(e); });
  Object.keys(groups).sort().reverse().forEach(mk=>{
    const d=new Date(mk+'-01');
    const mSum = groups[mk].reduce((s,e)=>s+(+e.amount||0),0);
    html += `<div class="section-title">${d.toLocaleDateString('cs-CZ',{month:'long',year:'numeric'})} <span>${fmtMoney(mSum)}</span></div><div class="card" style="padding:2px 14px">`;
    groups[mk].forEach((e,i)=> html += expenseRow(e,i));
    html += `</div>`;
  });

  el.innerHTML = html;
}
function setCostFilter(f){ costFilter=f; renderCosts(); }

function expenseRow(e,i=0){
  const c = CATEGORIES[e.category]||CATEGORIES.other;
  const v = DB.vehicles.find(x=>x.id===e.vehicleId);
  return `<div class="lrow" style="animation-delay:${Math.min(i*.03,.3)}s" onclick="openExpenseForm('${e.id}')">
    <div class="lico ${c.cls}">${c.emoji}</div>
    <div class="lmeta">
      <div class="ltitle">${esc(e.note||c.label)}</div>
      <div class="lsub">${v?esc(v.name)+' · ':''}${fmtDate(e.date)}${e.mileage?' · '+fmtKm(e.mileage):''}</div>
    </div>
    <div class="lamt mono">${fmtMoney(e.amount)}</div>
  </div>`;
}

/* ---------- Detail vozidla ---------- */
function openDetail(id, tab){ detailVehicleId=id; detailTab=tab||'costs'; switchView('detail'); }
function renderDetail(){
  const el = $('#view-detail');
  const v = DB.vehicles.find(x=>x.id===detailVehicleId);
  if(!v){ switchView('vehicles'); return; }
  const color = v.color||COLORS[0];
  const total = vehicleTotal(v.id);
  const exps = vehicleExpenses(v.id);
  const type = VTYPES[v.type]||VTYPES.other;

  let html = `<button class="back-btn" onclick="switchView('vehicles')">‹ Vozidla</button>`;

  html += `<div class="detail-hero" style="background:linear-gradient(135deg,${color},${shade(color,-40)})">
    <div class="dh-icon">${carSVG}</div>
    <div class="dh-name">${esc(v.name)}</div>
    <div class="dh-sub">${v.brand?esc(v.brand)+' ':''}${esc(v.model||type.label)}${v.year?' · '+v.year:''}${v.plate?' · '+esc(v.plate):''}</div>
    <div class="dh-stats">
      <div class="dh-stat"><div class="n mono">${fmtMoney(total)}</div><div class="l">Náklady celkem</div></div>
      <div class="dh-stat"><div class="n mono">${v.mileage?nf.format(v.mileage):'—'}</div><div class="l">Nájezd (km)</div></div>
      <div class="dh-stat"><div class="n">${exps.length}</div><div class="l">Záznamů</div></div>
    </div>
  </div>`;

  html += `<div class="pill-tabs">
    <div class="pill-tab ${detailTab==='costs'?'active':''}" onclick="setDetailTab('costs')">Náklady</div>
    <div class="pill-tab ${detailTab==='services'?'active':''}" onclick="setDetailTab('services')">Servis</div>
    <div class="pill-tab ${detailTab==='info'?'active':''}" onclick="setDetailTab('info')">Info</div>
  </div>`;

  if(detailTab==='costs'){
    // mini graf
    if(exps.length) html += vehicleCategoryDonut(v.id);
    html += `<button class="btn btn-ghost btn-block" onclick="openExpenseForm(null,'${v.id}')" style="margin:6px 0 12px">+ Přidat náklad</button>`;
    if(exps.length){
      html += `<div class="card" style="padding:2px 14px">`;
      exps.slice().sort((a,b)=>new Date(b.date)-new Date(a.date)).forEach((e,i)=>html+=expenseRow(e,i));
      html += `</div>`;
    } else html += emptyState('💳','Žádné náklady','Zatím jste nepřidali žádný náklad.');
  }
  else if(detailTab==='services'){
    const svcs = DB.services.filter(s=>s.vehicleId===v.id);
    html += `<button class="btn btn-ghost btn-block" onclick="openServiceForm(null,'${v.id}')" style="margin:6px 0 12px">+ Přidat servisní interval</button>`;
    if(svcs.length){
      svcs.forEach((s,i)=>{ html += serviceCard(v,s,i); });
    } else html += emptyState('🔧','Žádné servisní intervaly','Přidejte interval (např. výměna oleje po 15 000 km nebo 12 měsících) a hlídejte termíny.');
  }
  else {
    html += vehicleInfoCard(v);
  }

  html += `<div class="spacer"></div>
    <button class="btn btn-danger btn-block" onclick="deleteVehicle('${v.id}')" style="margin-top:8px">Smazat vozidlo</button>`;

  el.innerHTML = html;
}
function setDetailTab(t){ detailTab=t; renderDetail(); }

function serviceCard(v,s,i){
  const due = serviceDue(v,s);
  const st = due.status;
  let sub=[];
  if(s.intervalMonths>0) sub.push(`${s.intervalMonths} měs.`);
  if(s.intervalKm>0) sub.push(`${nf.format(s.intervalKm)} km`);
  let detail=[];
  if(due.dueDate) detail.push(`Termín ${fmtDate(due.dueDate)}${due.dRem!=null?` (${due.dRem<0?'před '+(-due.dRem)+' dny':'za '+due.dRem+' dní'})`:''}`);
  if(due.dueKm!=null) detail.push(`Při ${fmtKm(due.dueKm)}${due.kmRem!=null?` (${due.kmRem<0?fmtKm(-due.kmRem)+' po':'zbývá '+fmtKm(due.kmRem)})`:''}`);
  if(due.estKmDate && due.kmRem>0) detail.push(`Odhad dle nájezdu: ${fmtDate(due.estKmDate)}`);
  return `<div class="card" style="margin-bottom:12px;animation:cardin .4s ${i*.05}s both">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">
      <div style="flex:1;min-width:0">
        <div style="font-weight:720;font-size:16px">${esc(s.name)}</div>
        <div style="font-size:12.5px;color:var(--muted);margin-top:3px">Interval: ${sub.join(' / ')||'—'}</div>
      </div>
      <span class="badge ${st}"><span class="badge-dot ${st==='due'?'pulse':''}"></span>${STATUS_LABEL[st]}</span>
    </div>
    <div style="font-size:12.5px;color:var(--muted2);margin-top:10px;line-height:1.7">${detail.map(esc).join('<br>')||'Zadejte poslední provedení'}</div>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn btn-primary" style="flex:1;padding:10px" onclick="markServiceDone('${s.id}')">✓ Provedeno</button>
      <button class="btn btn-ghost" style="flex:none;padding:10px 14px" onclick="openServiceForm('${s.id}')">Upravit</button>
    </div>
  </div>`;
}

function vehicleInfoCard(v){
  const rows=[
    ['Typ', (VTYPES[v.type]||VTYPES.other).label],
    ['Značka', v.brand||'—'],
    ['Model', v.model||'—'],
    ['SPZ', v.plate||'—'],
    ['Rok', v.year||'—'],
    ['VIN', v.vin||'—'],
    ['Nájezd', v.mileage?fmtKm(v.mileage)+(v.mileageDate?' ('+fmtDate(v.mileageDate)+')':''):'—'],
    ['Pořízeno', v.purchaseDate?fmtDate(v.purchaseDate):'—'],
    ['Poř. cena', v.purchasePrice?fmtMoney(v.purchasePrice):'—'],
  ];
  let html = `<div class="card">`;
  rows.forEach(([k,val],i)=>{
    html += `<div style="display:flex;justify-content:space-between;padding:11px 0;${i<rows.length-1?'border-bottom:1px solid rgba(255,255,255,.06)':''}">
      <span style="color:var(--muted);font-size:14px">${k}</span><span style="font-weight:600;font-size:14px;text-align:right">${esc(val)}</span></div>`;
  });
  html += `</div>`;
  if(v.note) html += `<div class="card" style="margin-top:12px;color:var(--muted);font-size:14px;line-height:1.6">${esc(v.note)}</div>`;
  html += `<button class="btn btn-ghost btn-block" onclick="openVehicleForm('${v.id}')" style="margin-top:12px">Upravit údaje</button>`;
  return html;
}

/* ---------- Vyhledávání (fulltext) ---------- */
function renderSearch(){ renderSearchResults($('#searchInput').value); }
function renderSearchResults(q){
  const el = $('#view-search');
  q = (q||'').trim().toLowerCase();
  if(!q){ el.innerHTML = `<div class="empty" style="padding-top:70px"><div class="empty-ico">🔍</div><h4>Hledejte v celém autoparku</h4><p>Vozidla, náklady, poznámky, servis, SPZ…</p></div>`; return; }
  const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const nq = norm(q);
  const match = s => norm(s).includes(nq);

  const veh = DB.vehicles.filter(v=> [v.name,v.brand,v.model,v.plate,v.vin,v.note,(VTYPES[v.type]||{}).label].some(match));
  const exp = DB.expenses.filter(e=>{ const v=DB.vehicles.find(x=>x.id===e.vehicleId); return [e.note,(CATEGORIES[e.category]||{}).label,v&&v.name,e.amount].some(match); });
  const svc = DB.services.filter(s=>{ const v=DB.vehicles.find(x=>x.id===s.vehicleId); return [s.name,v&&v.name].some(match); });

  let html = '';
  const totalRes = veh.length+exp.length+svc.length;
  if(!totalRes){ el.innerHTML = `<div class="empty" style="padding-top:70px"><div class="empty-ico">🤷</div><h4>Nic nenalezeno</h4><p>Zkuste jiný výraz.</p></div>`; return; }

  if(veh.length){
    html += `<div class="section-title">Vozidla <span>${veh.length}</span></div>`;
    veh.forEach((v,i)=>html+=vehicleCard(v,i));
  }
  if(svc.length){
    html += `<div class="section-title">Servis <span>${svc.length}</span></div><div class="card" style="padding:2px 14px">`;
    svc.forEach(s=>{ const v=DB.vehicles.find(x=>x.id===s.vehicleId); const due=v?serviceDue(v,s):{status:'ok'};
      html += `<div class="lrow" onclick="openDetail('${s.vehicleId}','services')"><div class="lico cat-service">🔧</div><div class="lmeta"><div class="ltitle">${esc(s.name)}</div><div class="lsub">${v?esc(v.name):''}</div></div><span class="badge ${due.status}">${STATUS_LABEL[due.status]}</span></div>`;
    });
    html += `</div>`;
  }
  if(exp.length){
    html += `<div class="section-title">Náklady <span>${exp.length}</span></div><div class="card" style="padding:2px 14px">`;
    exp.sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,50).forEach((e,i)=>html+=expenseRow(e,i));
    html += `</div>`;
  }
  el.innerHTML = html;
}

/* ============================================================
   GRAFY (vlastní SVG)
   ============================================================ */
function monthlyChart(){
  const months=[]; const now=new Date();
  for(let i=5;i>=0;i--){ const d=new Date(now.getFullYear(),now.getMonth()-i,1); months.push({k:d.toISOString().slice(0,7),d}); }
  const vals = months.map(m=> DB.expenses.filter(e=>e.date.slice(0,7)===m.k).reduce((s,e)=>s+(+e.amount||0),0));
  const max = Math.max(...vals,1);
  if(vals.every(v=>v===0)) return '';
  let bars='';
  months.forEach((m,i)=>{
    const h = Math.max(vals[i]/max*100, vals[i]>0?4:0);
    bars += `<div class="bar-col">
      <div class="bar-val mono">${vals[i]?Math.round(vals[i]/1000)+'k':''}</div>
      <div class="bar-track"><div class="bar-fill" style="height:${h}%;animation-delay:${i*.08}s"></div></div>
      <div class="bar-label">${m.d.toLocaleDateString('cs-CZ',{month:'short'})}</div>
    </div>`;
  });
  const sum6=vals.reduce((a,b)=>a+b,0);
  return `<div class="chart-card"><div class="chart-head"><h4>Náklady po měsících</h4><span class="ch-sub">6 měs · ${fmtMoney(sum6)}</span></div><div class="bars">${bars}</div></div>`;
}

function catTotals(expenses){
  const t={}; expenses.forEach(e=>{ t[e.category]=(t[e.category]||0)+(+e.amount||0); });
  return Object.entries(t).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
}
function donutSVG(entries, centerLabel){
  const total = entries.reduce((s,[,v])=>s+v,0)||1;
  const R=52, C=2*Math.PI*R; let off=0;
  let circles='';
  entries.forEach(([k,v])=>{
    const frac=v/total, len=frac*C;
    circles += `<circle cx="65" cy="65" r="${R}" fill="none" stroke="${CAT_COLORS[k]||'#8b96b8'}" stroke-width="17" stroke-dasharray="${len} ${C-len}" stroke-dashoffset="${-off}" transform="rotate(-90 65 65)" stroke-linecap="butt"/>`;
    off+=len;
  });
  let legend='';
  entries.forEach(([k,v])=>{
    const c=CATEGORIES[k]||CATEGORIES.other;
    legend += `<div class="legend-item"><span class="legend-dot" style="background:${CAT_COLORS[k]||'#8b96b8'}"></span><span class="legend-name">${c.emoji} ${c.label}</span><span class="legend-val mono">${fmtMoney(v)}</span></div>`;
  });
  return `<div class="donut-wrap">
    <svg class="donut" viewBox="0 0 130 130">${circles}
      <text x="65" y="61" text-anchor="middle" class="donut-center" fill="#eaf0ff">${fmtMoney(total).replace(' Kč','')}</text>
      <text x="65" y="76" text-anchor="middle" fill="#8b96b8" font-size="9">Kč</text>
    </svg>
    <div class="legend">${legend}</div></div>`;
}
function categoryDonut(){
  const entries = catTotals(DB.expenses);
  if(!entries.length) return '';
  return `<div class="chart-card"><div class="chart-head"><h4>Rozdělení nákladů</h4><span class="ch-sub">dle kategorie</span></div>${donutSVG(entries)}</div>`;
}
function vehicleCategoryDonut(vid){
  const entries = catTotals(vehicleExpenses(vid));
  if(!entries.length) return '';
  return `<div class="chart-card"><div class="chart-head"><h4>Rozdělení nákladů</h4><span class="ch-sub">${vehicleExpenses(vid).length} záznamů</span></div>${donutSVG(entries)}</div>`;
}

/* ============================================================
   MODAL / FORMULÁŘE
   ============================================================ */
function openModal(title, bodyHTML){
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = bodyHTML;
  $('#modal').classList.remove('hidden');
}
function closeModal(){ $('#modal').classList.add('hidden'); $('#modalBody').innerHTML=''; }

/* ---- vozidlo ---- */
let formVType='car', formVColor=COLORS[0];
function openVehicleForm(id){
  const v = id ? DB.vehicles.find(x=>x.id===id) : null;
  formVType = v?.type||'car';
  formVColor = v?.color||COLORS[0];
  const seg = Object.entries(VTYPES).map(([k,t])=>`<div class="seg-opt ${formVType===k?'active':''}" data-vtype="${k}"><span class="seg-emo">${t.emoji}</span>${t.label}</div>`).join('');
  const colors = COLORS.map(c=>`<div class="color-dot ${formVColor===c?'active':''}" data-color="${c}" style="background:${c}"></div>`).join('');
  openModal(v?'Upravit vozidlo':'Nové vozidlo', `
    <div class="field"><label>Název *</label><input id="f_name" value="${esc(v?.name||'')}" placeholder="např. Škoda Superb"></div>
    <div class="field"><label>Typ</label><div class="seg" id="f_type">${seg}</div></div>
    <div class="field-row">
      <div class="field"><label>Značka</label><input id="f_brand" value="${esc(v?.brand||'')}" placeholder="Škoda"></div>
      <div class="field"><label>Model</label><input id="f_model" value="${esc(v?.model||'')}" placeholder="Superb"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>SPZ</label><input id="f_plate" value="${esc(v?.plate||'')}" placeholder="1AB 2345"></div>
      <div class="field"><label>Rok</label><input id="f_year" type="number" inputmode="numeric" value="${esc(v?.year||'')}" placeholder="2020"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Nájezd (km)</label><input id="f_mileage" type="number" inputmode="numeric" value="${esc(v?.mileage||'')}" placeholder="120000"></div>
      <div class="field"><label>VIN</label><input id="f_vin" value="${esc(v?.vin||'')}" placeholder="nepovinné"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Datum pořízení</label><input id="f_pdate" type="date" value="${esc(v?.purchaseDate||'')}"></div>
      <div class="field"><label>Pořizovací cena</label><input id="f_pprice" type="number" inputmode="numeric" value="${esc(v?.purchasePrice||'')}" placeholder="0"></div>
    </div>
    <div class="field"><label>Barva</label><div class="color-row" id="f_color">${colors}</div></div>
    <div class="field"><label>Poznámka</label><textarea id="f_note" placeholder="poznámky…">${esc(v?.note||'')}</textarea></div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Zrušit</button>
      <button class="btn btn-primary" onclick="saveVehicle('${id||''}')">Uložit</button>
    </div>`);
  $$('#f_type .seg-opt').forEach(o=>o.onclick=()=>{formVType=o.dataset.vtype;$$('#f_type .seg-opt').forEach(x=>x.classList.remove('active'));o.classList.add('active');});
  $$('#f_color .color-dot').forEach(o=>o.onclick=()=>{formVColor=o.dataset.color;$$('#f_color .color-dot').forEach(x=>x.classList.remove('active'));o.classList.add('active');});
}
function saveVehicle(id){
  const name = $('#f_name').value.trim();
  if(!name){ toast('Zadejte název'); return; }
  const data = {
    name, type:formVType, color:formVColor,
    brand:$('#f_brand').value.trim(), model:$('#f_model').value.trim(),
    plate:$('#f_plate').value.trim().toUpperCase(), year:$('#f_year').value.trim(),
    vin:$('#f_vin').value.trim(), mileage:+$('#f_mileage').value||0,
    purchaseDate:$('#f_pdate').value, purchasePrice:+$('#f_pprice').value||0,
    note:$('#f_note').value.trim(),
  };
  if(id){ const v=DB.vehicles.find(x=>x.id===id); const oldKm=v.mileage; Object.assign(v,data); if(data.mileage!==oldKm) v.mileageDate=todayISO(); }
  else { data.id=uid(); data.mileageDate=data.mileage?todayISO():''; DB.vehicles.push(data); }
  scheduleSave(); closeModal();
  if(currentView==='detail') renderDetail(); else if(currentView==='dashboard') renderDashboard(); else renderVehicles();
  toast(id?'Uloženo':'Vozidlo přidáno 🚗');
}
function deleteVehicle(id){
  if(!confirm('Smazat vozidlo včetně jeho nákladů a servisů?')) return;
  DB.vehicles = DB.vehicles.filter(v=>v.id!==id);
  DB.expenses = DB.expenses.filter(e=>e.vehicleId!==id);
  DB.services = DB.services.filter(s=>s.vehicleId!==id);
  scheduleSave(); switchView('vehicles'); toast('Vozidlo smazáno');
}

/* ---- náklad ---- */
let formECat='fuel';
function openExpenseForm(id, presetVehicle){
  if(!DB.vehicles.length){ toast('Nejdřív přidejte vozidlo'); openVehicleForm(); return; }
  const e = id ? DB.expenses.find(x=>x.id===id) : null;
  formECat = e?.category||'fuel';
  const vid = e?.vehicleId || presetVehicle || DB.vehicles[0].id;
  const vopts = DB.vehicles.map(v=>`<option value="${v.id}" ${v.id===vid?'selected':''}>${esc(v.name)}</option>`).join('');
  const seg = Object.entries(CATEGORIES).map(([k,c])=>`<div class="seg-opt ${formECat===k?'active':''}" data-cat="${k}"><span class="seg-emo">${c.emoji}</span>${c.label}</div>`).join('');
  openModal(e?'Upravit náklad':'Nový náklad', `
    <div class="field"><label>Částka (Kč) *</label><input id="e_amount" type="number" inputmode="decimal" value="${esc(e?.amount||'')}" placeholder="0" autofocus></div>
    <div class="field"><label>Kategorie</label><div class="seg" id="e_cat">${seg}</div></div>
    <div class="field"><label>Vozidlo</label><select id="e_veh">${vopts}</select></div>
    <div class="field-row">
      <div class="field"><label>Datum</label><input id="e_date" type="date" value="${esc(e?.date||todayISO())}"></div>
      <div class="field"><label>Stav km</label><input id="e_km" type="number" inputmode="numeric" value="${esc(e?.mileage||'')}" placeholder="nepovinné"></div>
    </div>
    <div class="field"><label>Poznámka</label><input id="e_note" value="${esc(e?.note||'')}" placeholder="např. Natankováno, Výměna oleje…"></div>
    <div class="form-actions">
      ${id?`<button class="btn btn-danger" onclick="deleteExpense('${id}')">Smazat</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Zrušit</button>
      <button class="btn btn-primary" onclick="saveExpense('${id||''}')">Uložit</button>
    </div>`);
  $$('#e_cat .seg-opt').forEach(o=>o.onclick=()=>{formECat=o.dataset.cat;$$('#e_cat .seg-opt').forEach(x=>x.classList.remove('active'));o.classList.add('active');});
}
function saveExpense(id){
  const amount = +$('#e_amount').value;
  if(!amount){ toast('Zadejte částku'); return; }
  const vid = $('#e_veh').value;
  const km = +$('#e_km').value||0;
  const data = {vehicleId:vid, category:formECat, amount, date:$('#e_date').value||todayISO(), mileage:km, note:$('#e_note').value.trim()};
  if(id) Object.assign(DB.expenses.find(x=>x.id===id), data);
  else { data.id=uid(); DB.expenses.push(data); }
  // aktualizace nájezdu vozidla
  if(km>0){ const v=DB.vehicles.find(x=>x.id===vid); if(v && km>=(v.mileage||0)){ v.mileage=km; v.mileageDate=data.date; } }
  scheduleSave(); closeModal();
  rerenderAfterMutation();
  toast(id?'Uloženo':'Náklad přidán 💳');
}
function deleteExpense(id){
  DB.expenses = DB.expenses.filter(e=>e.id!==id);
  scheduleSave(); closeModal(); rerenderAfterMutation(); toast('Náklad smazán');
}

/* ---- servis ---- */
function openServiceForm(id, presetVehicle){
  const s = id ? DB.services.find(x=>x.id===id) : null;
  const vid = s?.vehicleId || presetVehicle || DB.vehicles[0]?.id;
  const v = DB.vehicles.find(x=>x.id===vid);
  openModal(s?'Upravit interval':'Nový servisní interval', `
    <div class="field"><label>Název úkonu *</label><input id="s_name" value="${esc(s?.name||'')}" placeholder="např. Výměna oleje"></div>
    <div class="field-row">
      <div class="field"><label>Interval (měsíce)</label><input id="s_months" type="number" inputmode="numeric" value="${esc(s?.intervalMonths||'')}" placeholder="12"></div>
      <div class="field"><label>Interval (km)</label><input id="s_km" type="number" inputmode="numeric" value="${esc(s?.intervalKm||'')}" placeholder="15000"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Naposledy dne</label><input id="s_ldate" type="date" value="${esc(s?.lastDoneDate||todayISO())}"></div>
      <div class="field"><label>Naposledy při km</label><input id="s_lkm" type="number" inputmode="numeric" value="${esc(s?.lastDoneKm ?? (v?.mileage||''))}" placeholder="${v?.mileage||0}"></div>
    </div>
    <p style="font-size:12px;color:var(--muted2);line-height:1.6;margin:-4px 0 10px">Vyplňte alespoň jeden interval. Termín se spočítá podle času i nájezdu — platí, co nastane dřív.</p>
    <div class="form-actions">
      ${id?`<button class="btn btn-danger" onclick="deleteService('${id}')">Smazat</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Zrušit</button>
      <button class="btn btn-primary" onclick="saveService('${id||''}','${vid}')">Uložit</button>
    </div>`);
}
function saveService(id, vid){
  const name = $('#s_name').value.trim();
  if(!name){ toast('Zadejte název'); return; }
  const data = {vehicleId:vid, name,
    intervalMonths:+$('#s_months').value||0, intervalKm:+$('#s_km').value||0,
    lastDoneDate:$('#s_ldate').value, lastDoneKm:+$('#s_lkm').value||0};
  if(!data.intervalMonths && !data.intervalKm){ toast('Zadejte alespoň jeden interval'); return; }
  if(id) Object.assign(DB.services.find(x=>x.id===id), data);
  else { data.id=uid(); DB.services.push(data); }
  scheduleSave(); closeModal(); renderDetail(); toast(id?'Uloženo':'Interval přidán 🔧');
}
function deleteService(id){ DB.services = DB.services.filter(s=>s.id!==id); scheduleSave(); closeModal(); renderDetail(); toast('Interval smazán'); }
function markServiceDone(id){
  const s = DB.services.find(x=>x.id===id);
  const v = DB.vehicles.find(x=>x.id===s.vehicleId);
  s.lastDoneDate = todayISO();
  s.lastDoneKm = v?.mileage||s.lastDoneKm;
  scheduleSave(); renderDetail(); toast('Servis zaznamenán ✓');
}

function rerenderAfterMutation(){
  if(currentView==='detail') renderDetail();
  else if(currentView==='costs') renderCosts();
  else if(currentView==='dashboard') renderDashboard();
  else if(currentView==='vehicles') renderVehicles();
  else if(currentView==='search') renderSearch();
}

/* ============================================================
   POMOCNÉ UI
   ============================================================ */
function emptyState(ico,title,text){
  return `<div class="empty"><div class="empty-ico">${ico}</div><h4>${title}</h4><p>${text}</p></div>`;
}
let toastTimer=null;
function toast(msg){
  const t=$('#toast'); t.textContent=msg; t.classList.remove('hidden');
  t.style.animation='none'; void t.offsetWidth; t.style.animation='';
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.add('hidden'),2200);
}
function shade(hex,pct){
  const n=parseInt(hex.slice(1),16); let r=(n>>16)+pct, g=((n>>8)&255)+pct, b=(n&255)+pct;
  r=Math.max(0,Math.min(255,r)); g=Math.max(0,Math.min(255,g)); b=Math.max(0,Math.min(255,b));
  return '#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');
}

/* ---------- FAB kontext ---------- */
function fabAction(){
  if(currentView==='vehicles') openVehicleForm();
  else if(currentView==='costs') openExpenseForm();
  else if(currentView==='detail') { detailTab==='services'?openServiceForm(null,detailVehicleId):openExpenseForm(null,detailVehicleId); }
  else { // dashboard – nabídka
    if(!DB.vehicles.length) openVehicleForm(); else openExpenseForm();
  }
}

/* ---------- Recent na úvodu ---------- */
function renderRecent(){
  const recent = getRecent();
  const wrap = $('#recentWrap'), list = $('#recentList');
  if(!recent.length){ wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  list.innerHTML = recent.map(r=>`<div class="recent-item" data-key="${r.key}">
    <div class="ri-ico">📁</div>
    <div style="flex:1;min-width:0"><div class="ri-name">${esc(r.name)}</div><div class="ri-sub">${r.kind==='file'?'Soubor':'V zařízení'}</div></div>
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#8b96b8" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>
  </div>`).join('');
  $$('.recent-item', list).forEach(el=>el.onclick=()=>{ const r=recent.find(x=>x.key===el.dataset.key); openRecent(r); });
}

/* ---------- Demo data ---------- */
function loadDemo(){
  if(DB.vehicles.length && !confirm('Přidat ukázková data k existujícím?')) return;
  const now=new Date();
  const iso=(dOff)=>{const d=new Date(now);d.setDate(d.getDate()-dOff);return d.toISOString().slice(0,10);};
  const v1={id:uid(),name:'Škoda Superb',type:'car',brand:'Škoda',model:'Superb III',plate:'1AB 2345',year:'2019',vin:'TMBAK7NP',mileage:142000,mileageDate:iso(2),color:'#4f8cff',purchaseDate:iso(1200),purchasePrice:520000,note:'Rodinné kombi, 2.0 TDI'};
  const v2={id:uid(),name:'Yamaha FZ6',type:'moto',brand:'Yamaha',model:'FZ6 S2',plate:'2CD 6789',year:'2008',vin:'',mileage:26500,mileageDate:iso(5),color:'#ff5470',purchaseDate:iso(400),purchasePrice:99000,note:'Motorka na léto'};
  const v3={id:uid(),name:'Octavia (žena)',type:'car',brand:'Škoda',model:'Octavia III',plate:'3EF 1122',year:'2016',mileage:98000,mileageDate:iso(10),color:'#00d0b0',purchaseDate:iso(1500),purchasePrice:247000,note:''};
  DB.vehicles.push(v1,v2,v3);
  const E=(vid,cat,amt,dOff,km,note)=>DB.expenses.push({id:uid(),vehicleId:vid,category:cat,amount:amt,date:iso(dOff),mileage:km||0,note});
  E(v1.id,'fuel',1650,3,142000,'Natankováno Diesel');E(v1.id,'fuel',1720,18,141200,'Diesel');E(v1.id,'fuel',1600,33,140400,'Diesel');
  E(v1.id,'service',8400,25,141000,'Velký servis + olej');E(v1.id,'insurance',9200,60,0,'Povinné + havarijní');E(v1.id,'tax',1200,90,0,'STK + emise');E(v1.id,'tires',12000,120,139000,'Zimní pneu Continental');
  E(v2.id,'fuel',480,5,26500,'Natankováno');E(v2.id,'fuel',450,20,26200,'Natankováno');E(v2.id,'service',3200,40,26000,'Výměna oleje a filtru');E(v2.id,'insurance',3400,70,0,'Pojištění moto');E(v2.id,'tires',6800,150,25000,'Nová zadní pneu');
  E(v3.id,'fuel',1400,7,98000,'Benzín');E(v3.id,'fuel',1380,22,97400,'Benzín');E(v3.id,'service',5600,50,97000,'Servisní prohlídka');E(v3.id,'insurance',7800,80,0,'Pojištění');
  DB.services.push(
    {id:uid(),vehicleId:v1.id,name:'Výměna oleje',intervalMonths:12,intervalKm:15000,lastDoneDate:iso(25),lastDoneKm:141000},
    {id:uid(),vehicleId:v1.id,name:'STK',intervalMonths:24,intervalKm:0,lastDoneDate:iso(400),lastDoneKm:0},
    {id:uid(),vehicleId:v2.id,name:'Výměna oleje',intervalMonths:12,intervalKm:6000,lastDoneDate:iso(40),lastDoneKm:26000},
    {id:uid(),vehicleId:v2.id,name:'Kontrola řetězu',intervalMonths:0,intervalKm:3000,lastDoneDate:iso(60),lastDoneKm:25800},
  );
  scheduleSave(); switchView('dashboard'); toast('Ukázková data přidána ✨');
}

/* ============================================================
   UDÁLOSTI
   ============================================================ */
$('#btnNewDb').onclick = createNewDB;
$('#btnOpenDb').onclick = openDB;
$('#fab').onclick = fabAction;
$('#modalClose').onclick = closeModal;
$('.modal-backdrop').onclick = closeModal;
$$('.tab').forEach(t=>t.onclick=()=>switchView(t.dataset.view));

// Vyhledávání
$('#searchToggle').onclick = ()=>{
  const bar=$('#searchBar');
  if(bar.classList.contains('hidden')){ bar.classList.remove('hidden'); switchView('search'); setTimeout(()=>$('#searchInput').focus(),50); }
  else { bar.classList.add('hidden'); switchView('dashboard'); }
};
$('#searchInput').oninput = ()=>{ if(currentView!=='search') switchView('search'); renderSearchResults($('#searchInput').value); };
$('#searchClear').onclick = ()=>{ $('#searchInput').value=''; renderSearchResults(''); $('#searchInput').focus(); };

// DB sheet
$('#dbMenuBtn').onclick = ()=>$('#dbSheet').classList.remove('hidden');
$('.sheet-backdrop').onclick = ()=>$('#dbSheet').classList.add('hidden');
$('.sheet-cancel').onclick = ()=>$('#dbSheet').classList.add('hidden');
$('#dbExport').onclick = ()=>{ $('#dbSheet').classList.add('hidden'); exportDB(); };
$('#dbSwitch').onclick = ()=>{ $('#dbSheet').classList.add('hidden'); backToWelcome(); };
$('#dbDemo').onclick = ()=>{ $('#dbSheet').classList.add('hidden'); loadDemo(); };
$('#dbAbout').onclick = ()=>{ $('#dbSheet').classList.add('hidden'); openAbout(); };

// zavření modalu Esc
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ closeModal(); $('#dbSheet').classList.add('hidden'); }});

// před zavřením uložit
window.addEventListener('beforeunload',()=>{ if(DB){ clearTimeout(saveTimer); try{localStorage.setItem('autopark:data:'+dbKey, JSON.stringify(DB));}catch{} }});

// zpřístupnit funkce z inline onclick
Object.assign(window,{switchView,openDetail,openVehicleForm,saveVehicle,deleteVehicle,openExpenseForm,saveExpense,deleteExpense,openServiceForm,saveService,deleteService,markServiceDone,setDetailTab,setCostFilter,closeModal,loadDemo,openAbout});

// Service worker (offline / PWA)
if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{})); }

// Start
renderRecent();
