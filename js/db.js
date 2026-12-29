/* ---------- IndexedDB: ishoralar ombori ----------
   localStorage faqat ~5 MB (≈27 ishora) sig'dirardi. IndexedDB yuzlab MB saqlaydi.

   Jadvallar (object stores):
     samples { id, l, f: Float32Array }   - qo'l holati namunalari   (index: l)
     dyn     { id, l, d: Float32Array }   - harakatli ishoralar      (index: l)
     videos  { w, blob, sg }              - so'zga biriktirilgan ishora videolari (sg: videoda kim ko'rsatgani)
     signers { id, code, ... }            - ishtirokchilar va ularning roziligi
     meta    { k, v }                     - xizmat ma'lumotlari (video havolalar, neyron model, importlar, o'chirilgan ishtirokchilar)

   Xotirada (S.samples, S.dyn) oddiy massivlar turadi: tanish (classify) ular bilan eng tez ishlaydi.
   Bazaga faqat O'ZGARGAN qism yoziladi (qo'shilgan yoki o'chirilgan namunalar), hammasi qayta yozilmaydi.
   IndexedDB ishlamasa (juda eski brauzer), localStorage'ga qaytiladi (DB.ls).

   Qoida: "saqlandi" yoki "o'chirildi" faqat baza tasdiqlagandan KEYIN aytiladi. Saqlanmasa, xotiradagi
   o'zgarish ham qaytariladi: ekrandagi holat doim bazadagi holatga teng bo'ladi. */
const DB={ok:false,db:null,ls:false,w:0};   // w: shu oynada nechta yozish boshlangani (dbLoad uchun)
/* Ilova bir nechta oynada ochiq bo'lishi mumkin. Bittasida ma'lumot o'zgarsa, qolganlari bazani qayta o'qiydi: aks holda
   o'chirilgan ishoralar o'sha oynaning xotirasida qolib, keyin yana ishlatilardi. */
const TABS='BroadcastChannel' in window?new BroadcastChannel('ishora'):null;
if(TABS)TABS.onmessage=e=>{if(e.data!=='ochirildi'&&e.data!=='qoshildi')return;
  if(!DB.ok){tabReset();return}
  if(e.data==='ochirildi')NN.gen++;
  dbLoad().then(dataShow).catch(tabReset)};
const tabsTell=m=>{if(TABS)TABS.postMessage(m)};
function tabReset(){S.samples=[];S.dyn=[];S.signers=[];DB.ok=DB.ls=false;location.reload()}
let _uidN=0;
const uid=()=>Date.now().toString(36)+'-'+(_uidN++).toString(36)+'-'+Math.random().toString(36).slice(2,6);

function idbReq(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function idbTx(stores,mode,fn){return new Promise((ok,no)=>{
  if(mode==='readwrite')DB.w++;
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
function dbClosed(){flash('Saqlanmadi: ombor yopiq. Sahifani yangilang.');return false}
function saveRows(store,key,list,added=[],removed=[]){
  if(store==='samples')S.ver++;
  if(!DB.ok)return Promise.resolve(!DB.ls?dbClosed():store==='samples'?store_ls('ishora_samples',S.samples):store_ls('ishora_dyn',S.dyn));
  if(!added.length&&!removed.length)return Promise.resolve(true);
  return idbTx([store],'readwrite',t=>{const os=t.objectStore(store);
      removed.forEach(q=>q.id&&os.delete(q.id));added.forEach(q=>os.put(toRow(q,key)))})
    .then(()=>true,e=>{dbError(e);return false})}
const saveSamples=(added,removed)=>saveRows('samples','f',S.samples,added,removed);
const saveDyn=(added,removed)=>saveRows('dyn','d',S.dyn,added,removed);
function store_ls(k,v){return store(k,v)}

/* Yangi namunalar qo'shish (kamera, video va tuzatish uchun umumiy).
   Har bir ishora uchun har bir ishtirokchidan eng ko'pi MAXS ta qo'l holati saqlanadi: eng eskilari o'chadi.
   Natija: true - bazaga yozildi; false - yozilmadi va xotiradagi o'zgarish ham bekor qilindi.
   Roziligi yozilmagan (yoki rozilikni qaytarib olgan) odamning namunasi hech qachon saqlanmaydi. */
const sgKnown=q=>!q.sg||q.sg==='self'||S.signers.some(s=>s.id===q.sg);
async function addSamples(added){
  if(!added.every(sgKnown))return false;
  const l=added[0].l,sg=added[0].sg||'self';S.samples=S.samples.concat(added);
  const mine=S.samples.filter(q=>q.l===l&&(q.sg||'self')===sg),old=new Set(mine.slice(0,Math.max(0,mine.length-MAXS)));
  if(old.size)S.samples=S.samples.filter(q=>!old.has(q));
  if(await saveSamples(added.filter(q=>!old.has(q)),[...old]))return true;
  const bad=new Set(added);S.samples=[...old].filter(q=>!bad.has(q)).concat(S.samples.filter(q=>!bad.has(q)));S.ver++;return false}
async function addDyn(added){if(!added.every(sgKnown))return false;S.dyn=S.dyn.concat(added);
  if(await saveDyn(added,[]))return true;
  const bad=new Set(added);S.dyn=S.dyn.filter(q=>!bad.has(q));return false}
const NOSAVE='SAQLANMADI: xotira to\'lgan, ombor yopiq yoki ishtirokchi o\'chirilgan. Keraksiz ishoralarni o\'chiring yoki sahifani yangilang.';

/* Bir nechta jadvaldan BITTA amalda o'chirish: yo hammasi o'chadi, yo hech biri (yarmi qolib ketmaydi).
   match(qator) xotiradan emas, bazaning o'zidan qidiradi: boshqa oynada qo'shilgan yozuvlar ham topiladi.
   label berilsa, faqat shu so'zning qatorlari ko'riladi (tezroq). nn: neyron model ham o'chadi (u shu ma'lumotdan o'rgangan). */
const ERASED=new Set();   // rozilikni qaytarib olgan ishtirokchilar (faqat tasodifiy id): eski zaxiradan ham qaytib kelmaydi
const delWhere=(src,match,range)=>{src.openCursor(range).onsuccess=e=>{const c=e.target.result;if(!c)return;if(match(c.value))c.delete();c.continue()}};
async function dbPurge(match,{label,signers=[],video=()=>false,nn=false,imports,links,erased}={}){
  if(!DB.ok&&!DB.ls)return dbClosed();
  const meta=Object.entries({imports,links:links&&{...links},erased:erased&&[...ERASED,erased]}).filter(x=>x[1]).map(([k,v])=>({k:k==='links'?'vidLinks':k,v}));
  if(DB.ok)try{await idbTx(['samples','dyn','videos','signers','meta'],'readwrite',t=>{
      for(const n of['samples','dyn'])label===undefined?delWhere(t.objectStore(n),match):delWhere(t.objectStore(n).index('l'),match,IDBKeyRange.only(label));
      delWhere(t.objectStore('videos'),video);
      signers.forEach(id=>t.objectStore('signers').delete(id));if(nn)t.objectStore('meta').delete('nn');meta.forEach(m=>t.objectStore('meta').put(m))})}
    catch(e){dbError(e);return false}
  S.samples=S.samples.filter(q=>!match(q));S.dyn=S.dyn.filter(q=>!match(q));S.signers=S.signers.filter(s=>!signers.includes(s.id));S.ver++;
  Object.keys(VIDBLOB).forEach(w=>{if(video({w,sg:VIDSG[w]}))vidForget(w)});
  if(links)linksSet(links);if(erased)ERASED.add(erased);
  NN.gen++;if(nn){NN.models=NN.info=null;nnStatus()}   // gen: ayni paytda o'rgatilayotgan model ham saqlanmaydi
  const ok=DB.ok||[['ishora_samples',S.samples],['ishora_dyn',S.dyn],['ishora_signers',S.signers],['ishora_vid',LINKS],['ishora_erased',[...ERASED]],...(imports?[['ishora_imports',imports]]:[])].every(([k,v])=>store(k,v));
  tabsTell('ochirildi');return ok}

/* Import: hammasi BITTA amalda yoziladi (yo hammasi, yo hech narsa) */
async function dbImport({s=[],d=[],signers=[],imports,links}){
  if(!DB.ok&&!DB.ls)return dbClosed();
  if(DB.ok)try{await idbTx(['samples','dyn','signers','meta'],'readwrite',t=>{
      s.forEach(q=>t.objectStore('samples').put(toRow(q,'f')));d.forEach(q=>t.objectStore('dyn').put(toRow(q,'d')));
      signers.forEach(x=>t.objectStore('signers').put(x));
      t.objectStore('meta').put({k:'imports',v:imports});t.objectStore('meta').put({k:'vidLinks',v:{...links}})})}
    catch(e){dbError(e);return false}
  else{
    const all=[['ishora_samples',S.samples.concat(s)],['ishora_dyn',S.dyn.concat(d)],['ishora_signers',S.signers.concat(signers)],['ishora_imports',imports],['ishora_vid',links]],
      old=all.map(([k])=>[k,localStorage.getItem(k)]);
    if(!all.every(([k,v])=>store(k,v))){old.forEach(([k,v])=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}});return false}}
  S.samples=S.samples.concat(s);S.dyn=S.dyn.concat(d);S.signers=S.signers.concat(signers);S.ver++;linksSet(links);
  tabsTell('qoshildi');return true}

/* Videolar: Blob sifatida saqlanadi va internetsiz ham o'ynaydi */
const VIDBLOB=Object.create(null);   // so'z -> object URL (faqat shu sessiya uchun)
const VIDSG=Object.create(null);     // so'z -> videoda kim ko'rsatgani (ishtirokchi id, 'self' yoki undefined: eski yozuv, egasi noma'lum)
const MAXVID=60*1024*1024;
// Boshqa odamning videosi faqat uning ALOHIDA roziligi bilan saqlanadi: videoda yuz ko'rinadi, qo'l nuqtalarida esa yo'q
const videoOk=sg=>!sg||sg==='self'||S.signers.some(s=>s.id===sg&&s.video===true);
/* Videoni so'zga biriktirish. Qaytaradi: '' (saqlandi) yoki nima uchun saqlanmagani */
async function attachVideo(w,f,sg){
  if(f.size>MAXVID)return'60 MB dan katta';
  if(!videoOk(sg))return signerName(sg)+' video saqlashga rozilik bermagan';
  return await putVideo(w.toLowerCase(),f,sg)?'':'xotiraga yozilmadi'}
async function putVideo(w,blob,sg='self'){
  if(!DB.ok){if(DB.ls)flash('Video saqlash uchun brauzer IndexedDB\'ni qo\'llab-quvvatlashi kerak.');else dbClosed();return false}
  try{await idbTx(['videos'],'readwrite',t=>t.objectStore('videos').put({w,blob,sg}));
    if(VIDBLOB[w])URL.revokeObjectURL(VIDBLOB[w]);VIDBLOB[w]=URL.createObjectURL(blob);VIDSG[w]=sg;return true}
  catch(e){dbError(e);return false}}
function vidForget(w){if(!VIDBLOB[w])return;URL.revokeObjectURL(VIDBLOB[w]);delete VIDBLOB[w];delete VIDSG[w]}
// Shu ishtirokchi ko'ringan videolar; egasi yozilmagan eski videolar uchun: vidsOf(undefined)
const vidsOf=sg=>Object.keys(VIDBLOB).filter(w=>VIDSG[w]===sg);
function linksSet(m){Object.keys(LINKS).forEach(w=>delete LINKS[w]);vidPairs(m).forEach(([w,u])=>{LINKS[w]=u})}

/* Ishga tushirish: bazani ochish, kerak bo'lsa localStorage'dan ko'chirish, hammasini xotiraga yuklash */
async function dbInit(){
  try{DB.db=await dbOpen();DB.ok=true;
    // Boshqa oynada baza yangilansa, bu oyna ulanishni yopadi (aks holda u yerda baza "band" bo'lib qoladi)
    // newVersion yo'q bo'lsa, boshqa oynada baza O'CHIRILYAPTI: bu oyna xotirasidagi nusxa ham ketishi shart
    DB.db.onversionchange=e=>{DB.db.close();DB.ok=false;
      if(e.newVersion===null)tabReset();else flash('Ilova boshqa oynada yangilandi. Sahifani yangilang.')}}
  catch(e){console.warn('IndexedDB ishlamadi, localStorage ishlatiladi:',e);DB.ls=true;
    S.samples=cleanS(loadJSON('ishora_samples',[])).map(q=>({id:uid(),...q}));
    S.dyn=cleanD(loadJSON('ishora_dyn',[])).map(q=>({id:uid(),...q}));
    linksSet(loadJSON('ishora_vid',{}));S.signers=(loadJSON('ishora_signers',[])||[]).filter(okSigner);impsLoad(loadJSON('ishora_imports',[]));
    (loadJSON('ishora_erased',[])||[]).forEach(id=>ERASED.add(id));S.ver++;
    flash('Diqqat: brauzer IndexedDB\'ni qo\'llamaydi, faqat ~27 ta ishora saqlanadi.');return}

  // 1) Ko'chirish (migration): localStorage'da yozuv qolgan bo'lsa (eski versiyadan yoki IndexedDB vaqtincha ochilmagan paytdan)
  const keys=['samples','dyn','signers','vid','imports','erased'].map(k=>'ishora_'+k).filter(k=>loadJSON(k,null)!==null);
  if(keys.length){
    const arr=k=>{const a=loadJSON('ishora_'+k,[]);return Array.isArray(a)?a:[]};
    const s=cleanS(arr('samples')).map(q=>({id:uid(),...q})),d=cleanD(arr('dyn')).map(q=>({id:uid(),...q})),vl=loadJSON('ishora_vid',{});
    await idbTx(['samples','dyn','signers','meta'],'readwrite',t=>{const m=t.objectStore('meta');
      const join=(k,f)=>{m.get(k).onsuccess=e=>m.put({k,v:f((e.target.result||{}).v)})};   // bazada bor ro'yxatga qo'shiladi
      s.forEach(q=>t.objectStore('samples').put(toRow(q,'f')));
      d.forEach(q=>t.objectStore('dyn').put(toRow(q,'d')));
      arr('signers').filter(okSigner).forEach(x=>t.objectStore('signers').put(x));
      join('vidLinks',old=>({...(vl&&typeof vl==='object'?vl:{}),...(old||{})}));
      join('imports',old=>(old||[]).concat(arr('imports')));join('erased',old=>[...new Set((old||[]).concat(arr('erased')))])});
    // Faqat bazaga muvaffaqiyatli yozilgandan KEYIN eski nusxa o'chiriladi
    keys.forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
    if(s.length||d.length)flash('Ishoralaringiz yangi omborga ko\'chirildi: '+(s.length+d.length)+' ta namuna.')}

  // 2) Hammasini xotiraga yuklash
  await dbLoad();

  // 3) Brauzerdan ma'lumotni "o'chirib yubormaslik"ni so'rash
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}

// Bazadagi holatni xotiraga o'qish (ishga tushganda va boshqa oynada ma'lumot o'chirilganda)
async function dbLoad(){let w,all;
  // O'qish paytida shu oynada yozish boshlangan bo'lsa, qayta o'qiladi: hozirgina yozilgan namuna xotiradan tushib qolmasin
  do{w=DB.w;all=await idbTx(['samples','dyn','videos','meta','signers'],'readonly',t=>Promise.all([
    idbReq(t.objectStore('samples').getAll()),idbReq(t.objectStore('dyn').getAll()),
    idbReq(t.objectStore('videos').getAll()),idbReq(t.objectStore('meta').get('vidLinks')),
    idbReq(t.objectStore('signers').getAll()),idbReq(t.objectStore('meta').get('imports')),idbReq(t.objectStore('meta').get('erased'))]))}while(w!==DB.w);
  const[rs,rd,rv,links,sgs,imps,er]=all;
  S.signers=sgs.filter(okSigner);
  S.samples=rs.map(r=>fromRow(r,'f')).filter(okSample);
  S.dyn=rd.map(r=>fromRow(r,'d')).filter(okDyn);
  linksSet(links&&links.v||{});
  Object.keys(VIDBLOB).forEach(vidForget);
  rv.forEach(r=>{if(r.blob){VIDBLOB[r.w]=URL.createObjectURL(r.blob);VIDSG[r.w]=r.sg}});
  ERASED.clear();((er&&er.v)||[]).forEach(id=>ERASED.add(id));
  impsLoad(imps&&imps.v);S.ver++}

/* Ishtirokchilar (ishora ko'rsatuvchilar) */
async function saveSigner(sg){
  if(!DB.ok)return DB.ls?store('ishora_signers',S.signers):dbClosed();
  try{await idbTx(['signers'],'readwrite',t=>t.objectStore('signers').put(sg));tabsTell('qoshildi');return true}catch(e){dbError(e);return false}}
/* Rozilik qaytarilganda: ishtirokchining HAMMA narsasi bitta amalda o'chadi: namunalar, videolar, o'zi haqidagi yozuv va
   uning ma'lumotidan o'rgangan neyron model. extra: egasi yozilmagan eski videolar (so'zlar ro'yxati) */
const eraseSigner=(id,extra=[])=>dbPurge(q=>q.sg===id,{signers:[id],video:r=>r.sg===id||extra.includes(r.w),nn:true,erased:id});

async function storageInfo(){
  if(!(navigator.storage&&navigator.storage.estimate))return'';
  const e=await navigator.storage.estimate(),mb=x=>(x/1048576).toFixed(1),keep=navigator.storage.persisted?await navigator.storage.persisted():null;
  return'Band: '+mb(e.usage||0)+' MB / '+(e.quota?mb(e.quota)+' MB':'?')+(keep===false?' · ⚠️ telefonda joy tugasa, brauzer ma\'lumotni o\'chirib yuborishi mumkin':'')}
/* Zaxira nusxa eslatmasi: haqiqiy odamlardan yig'ilgan ishoralar faqat shu qurilmada turadi, telefon yo'qolsa qayta yig'ib bo'lmaydi */
function backupNote(){const n=S.samples.length+S.dyn.length,last=loadJSON('ishora_exp',null);if(n<50)return'';
  if(!last)return' ⚠️ Zaxira nusxa hali olinmagan: pastdagi "Eksport (JSON)" ni bosing.';
  const add=n-last.n;return add>=100?' ⚠️ Oxirgi eksportdan keyin '+add+' ta yangi namuna qo\'shildi: yana eksport qiling.':''}
