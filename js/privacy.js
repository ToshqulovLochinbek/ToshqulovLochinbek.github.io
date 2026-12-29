/* ---------- Maxfiylik ----------
   - Birinchi ochilishda qisqa xabar (siyosat yangilansa, yana bir marta ko'rsatiladi)
   - Mikrofon birinchi marta yoqilganda: nutq brauzer xizmati orqali tanilishi haqida eslatma
   - "Barcha ma'lumotlarimni o'chirish": ishoralar, videolar, ishtirokchilar, sozlamalar */
const PRIVACY_VER=2;   // privacy.html versiyasi

function privacyNotice(){
  let seen=0;try{seen=+localStorage.getItem('ishora_pv')||0}catch(e){}
  if(seen>=PRIVACY_VER)return;
  const d=$('pv');if(!d||typeof d.showModal!=='function')return;
  d.showModal();
  $('pvok').onclick=()=>{try{localStorage.setItem('ishora_pv',String(PRIVACY_VER))}catch(e){}d.close()}}

let micNoted=false;
function micNote(){
  if(micNoted)return;micNoted=true;
  try{if(localStorage.getItem('ishora_mic'))return;localStorage.setItem('ishora_mic','1')}catch(e){}
  flash('Eslatma: nutqni brauzer taniydi. Chrome va Android\'da ovoz Google serverlariga yuboriladi.')}

const lsWipe=()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('ishora_')).forEach(k=>localStorage.removeItem(k))}catch(e){}};
async function wipeAll(){
  if(!confirm('Barcha ishoralar, videolar, ishtirokchilar va sozlamalar shu qurilmadan butunlay o\'chiriladi. Buni qaytarib bo\'lmaydi.\n\nAvval Eksport qilib qo\'yish tavsiya etiladi. Davom etasizmi?'))return;
  if(S.running)$('stop').click();
  if(srOn)srStop();
  Object.keys(VIDBLOB).forEach(vidForget);S.samples=[];S.dyn=[];S.signers=[];S.ver++;
  if(DB.db){try{DB.db.close()}catch(e){}}DB.ok=DB.ls=false;   // shundan keyin bu oyna hech narsa yozmaydi
  lsWipe();
  // Boshqa oynalar bazani yopadi va qayta ochiladi (onversionchange, js/db.js)
  const ok=await new Promise(res=>{
    if(!('indexedDB' in window))return res(true);
    const r=indexedDB.deleteDatabase('ishora');
    r.onsuccess=()=>res(true);r.onerror=()=>res(false);
    r.onblocked=()=>{flash('Ilova boshqa oynada ham ochiq. O\'sha oynani yoping.')}});
  lsWipe();   // boshqa oyna shu orada sozlamani qayta yozgan bo'lishi mumkin
  try{sessionStorage.clear()}catch(e){}
  if(!ok){flash('O\'chirishda xato. Brauzer sozlamalaridan sayt ma\'lumotlarini o\'chiring.');return}
  alert('Hammasi o\'chirildi. Ilova qayta ochiladi.');
  location.reload()}

$('wipe').onclick=wipeAll;
