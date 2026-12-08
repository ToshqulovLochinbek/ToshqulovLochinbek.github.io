/* ---------- IndexedDB: ishoralar ombori ----------
   localStorage faqat ~5 MB (≈27 ishora) sig'dirardi. IndexedDB yuzlab MB saqlaydi.

   Jadvallar (object stores):
     samples { id, l, f: Float32Array }   - qo'l holati namunalari   (index: l)
     dyn     { id, l, d: Float32Array }   - harakatli ishoralar      (index: l)
     videos  { w, blob }                  - so'zga biriktirilgan ishora videolari
     meta    { k, v }                     - xizmat ma'lumotlari (masalan, ko'chirish bajarilganmi)

   Xotirada (S.samples, S.dyn) oddiy massivlar turadi: tanish (classify) ular bilan eng tez ishlaydi.
   Bazaga faqat O'ZGARGAN qism yoziladi (qo'shilgan yoki o'chirilgan namunalar), hammasi qayta yozilmaydi.
   IndexedDB ishlamasa (juda eski brauzer), localStorage'ga qaytiladi. */
const DB={ok:false,db:null};
let _uidN=0;
const uid=()=>Date.now().toString(36)+'-'+(_uidN++).toString(36)+'-'+Math.random().toString(36).slice(2,6);

function idbReq(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function idbTx(stores,mode,fn){return new Promise((ok,no)=>{
  const t=DB.db.transaction(stores,mode);let out;
  t.oncomplete=()=>ok(out);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||new Error('abort'));
  out=fn(t)})}
function dbOpen(){return new Promise((ok,no)=>{
  if(!('indexedDB' in window))return no(new Error('IndexedDB yo\'q'));
  const r=indexedDB.open('ishora',2);   // 2-versiya: signers jadvali qo'shildi
  r.onupgradeneeded=()=>{const d=r.result;
    if(!d.objectStoreNames.contains('samples'))d.createObjectStore('samples',{keyPath:'id'}).createIndex('l','l');
    if(!d.objectStoreNames.contains('dyn'))d.createObjectStore('dyn',{keyPath:'id'}).createIndex('l','l');
    if(!d.objectStoreNames.contains('videos'))d.createObjectStore('videos',{keyPath:'w'});
    if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta',{keyPath:'k'});
    if(!d.objectStoreNames.contains('signers'))d.createObjectStore('signers',{keyPath:'id'})};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('Baza band (boshqa oynada ochiq)'))})}

// p: qo'lning tanaga nisbatan joyi (ixtiyoriy, js/pose.js)
const toRow=(q,key)=>({id:q.id,l:q.l,[key]:Float32Array.from(q[key]),...(key==='f'&&okLoc(q.p,q.f.length)?{p:Float32Array.from(q.p)}:{}),...ids(q)});
const fromRow=(r,key)=>({id:r.id,l:r.l,[key]:Array.from(r[key]),...(r.p?{p:Array.from(r.p)}:{}),...ids(r)});

function dbError(e){console.warn(e);
  const full=e&&(e.name==='QuotaExceededError');
  flash(full?'Xotira to\'ldi! Oxirgi o\'zgarish saqlanmadi. Keraksiz ishoralarni o\'chiring.'
            :'Saqlashda xato: '+(e&&e.name||'noma\'lum')+'. Ma\'lumotni Eksport qilib qo\'ying.')}

/* Ishoralarni saqlash: added - yangi namunalar, removed - o'chirilgan namunalar (id lari bilan) */
function saveRows(store,key,list,added=[],removed=[]){
  if(store==='samples')S.ver++;
  if(!DB.ok)return Promise.resolve(store==='samples'?store_ls('ishora_samples',S.samples):store_ls('ishora_dyn',S.dyn));
  if(!added.length&&!removed.length)return Promise.resolve(true);
  return idbTx([store],'readwrite',t=>{const os=t.objectStore(store);
      removed.forEach(q=>q.id&&os.delete(q.id));added.forEach(q=>os.put(toRow(q,key)))})
    .then(()=>true,e=>{dbError(e);return false})}
const saveSamples=(added,removed)=>saveRows('samples','f',S.samples,added,removed);
const saveDyn=(added,removed)=>saveRows('dyn','d',S.dyn,added,removed);
function store_ls(k,v){return store(k,v)}

/* Videolar: Blob sifatida saqlanadi va internetsiz ham o'ynaydi */
const VIDBLOB={};   // so'z -> object URL (faqat shu sessiya uchun)
async function putVideo(w,blob){
  if(!DB.ok){flash('Video saqlash uchun brauzer IndexedDB\'ni qo\'llab-quvvatlashi kerak.');return false}
  try{await idbTx(['videos'],'readwrite',t=>t.objectStore('videos').put({w,blob}));
    if(VIDBLOB[w])URL.revokeObjectURL(VIDBLOB[w]);VIDBLOB[w]=URL.createObjectURL(blob);VID[w]=VIDBLOB[w];return true}
  catch(e){dbError(e);return false}}
async function delVideo(w){
  if(VIDBLOB[w]){URL.revokeObjectURL(VIDBLOB[w]);delete VIDBLOB[w];delete VID[w]}
  if(DB.ok)try{await idbTx(['videos'],'readwrite',t=>t.objectStore('videos').delete(w))}catch(e){dbError(e)}}
async function saveVidLinks(){   // tashqi havolali videolar (JSON orqali ulangan)
  const links={};for(const w in VID)if(!VIDBLOB[w])links[w]=VID[w];
  if(!DB.ok)return store('ishora_vid',links);
  try{await idbTx(['meta'],'readwrite',t=>t.objectStore('meta').put({k:'vidLinks',v:links}))}catch(e){dbError(e)}}

/* Ishga tushirish: bazani ochish, kerak bo'lsa localStorage'dan ko'chirish, hammasini xotiraga yuklash */
async function dbInit(){
  try{DB.db=await dbOpen();DB.ok=true;
    // Boshqa oynada baza yangilansa, bu oyna ulanishni yopadi (aks holda u yerda baza "band" bo'lib qoladi)
    DB.db.onversionchange=()=>{DB.db.close();DB.ok=false;flash('Ilova boshqa oynada yangilandi. Sahifani yangilang.')}}
  catch(e){console.warn('IndexedDB ishlamadi, localStorage ishlatiladi:',e);
    S.samples=cleanS(loadJSON('ishora_samples',[])).map(q=>({id:uid(),...q}));
    S.dyn=cleanD(loadJSON('ishora_dyn',[])).map(q=>({id:uid(),...q}));
    addVid(loadJSON('ishora_vid',{}));S.signers=(loadJSON('ishora_signers',[])||[]).filter(okSigner);S.ver++;
    flash('Diqqat: brauzer IndexedDB\'ni qo\'llamaydi, faqat ~27 ta ishora saqlanadi.');return}

  // 1) Bir martalik ko'chirish (migration): localStorage -> IndexedDB
  const meta=await idbTx(['meta'],'readonly',t=>idbReq(t.objectStore('meta').get('migrated')));
  if(!meta){
    const s=cleanS(loadJSON('ishora_samples',[])).map(q=>({id:uid(),...q}));
    const d=cleanD(loadJSON('ishora_dyn',[])).map(q=>({id:uid(),...q}));
    const vl=loadJSON('ishora_vid',{});
    await idbTx(['samples','dyn','meta'],'readwrite',t=>{
      s.forEach(q=>t.objectStore('samples').put(toRow(q,'f')));
      d.forEach(q=>t.objectStore('dyn').put(toRow(q,'d')));
      t.objectStore('meta').put({k:'vidLinks',v:vl&&typeof vl==='object'?vl:{}});
      t.objectStore('meta').put({k:'migrated',v:Date.now()})});
    // Faqat bazaga muvaffaqiyatli yozilgandan KEYIN eski nusxa o'chiriladi
    ['ishora_samples','ishora_dyn','ishora_vid'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
    if(s.length||d.length)flash('Ishoralaringiz yangi omborga ko\'chirildi: '+(s.length+d.length)+' ta namuna.')}

  // 2) Hammasini xotiraga yuklash
  const [rs,rd,rv,links,sgs]=await idbTx(['samples','dyn','videos','meta','signers'],'readonly',t=>Promise.all([
    idbReq(t.objectStore('samples').getAll()),idbReq(t.objectStore('dyn').getAll()),
    idbReq(t.objectStore('videos').getAll()),idbReq(t.objectStore('meta').get('vidLinks')),
    idbReq(t.objectStore('signers').getAll())]));
  S.signers=sgs.filter(okSigner);
  S.samples=rs.map(r=>fromRow(r,'f')).filter(okSample);
  S.dyn=rd.map(r=>fromRow(r,'d')).filter(okDyn);
  addVid(links&&links.v||{});
  rv.forEach(r=>{if(r.blob){VIDBLOB[r.w]=URL.createObjectURL(r.blob);VID[r.w]=VIDBLOB[r.w]}});
  showVidCount();S.ver++;

  // 3) Brauzerdan ma'lumotni "o'chirib yubormaslik"ni so'rash
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}

/* Ishtirokchilar (ishora ko'rsatuvchilar) */
async function saveSigner(sg){
  if(!DB.ok)return store('ishora_signers',S.signers);
  try{await idbTx(['signers'],'readwrite',t=>t.objectStore('signers').put(sg));return true}catch(e){dbError(e);return false}}
async function removeSigner(id){
  if(!DB.ok)return store('ishora_signers',S.signers);
  try{await idbTx(['signers'],'readwrite',t=>t.objectStore('signers').delete(id));return true}catch(e){dbError(e);return false}}

async function storageInfo(){
  if(!(navigator.storage&&navigator.storage.estimate))return'';
  const e=await navigator.storage.estimate(),mb=x=>(x/1048576).toFixed(1);
  return'Band: '+mb(e.usage||0)+' MB / '+(e.quota?mb(e.quota)+' MB':'?')}
