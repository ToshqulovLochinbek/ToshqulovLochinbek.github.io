/* ---------- PWA: service worker, o'rnatish tugmasi, yangilanish xabari ---------- */
const IS_IOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const IS_STANDALONE=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;

if('serviceWorker' in navigator&&location.protocol!=='file:'){
  const hadController=!!navigator.serviceWorker.controller;
  window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(e=>console.warn('SW:',e)));
  // Yangi versiya o'rnatilganda (birinchi o'rnatishda emas) foydalanuvchiga aytiladi
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController)flash('Ilova yangilandi.')});
}

// Android / kompyuter Chrome / Edge: o'rnatish tugmasi
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('inst').hidden=false});
$('inst').onclick=async()=>{
  if(installEvt){installEvt.prompt();const r=await installEvt.userChoice;installEvt=null;$('inst').hidden=true;
    if(r.outcome==='accepted')flash('Ilova o\'rnatilmoqda...');return}
  if(IS_IOS)flash('iPhone: pastdagi "Ulashish" (□↑) tugmasini bosing, so\'ng "Ekranga qo\'shish" ni tanlang.')};
window.addEventListener('appinstalled',()=>{$('inst').hidden=true;flash('Ishora tarjimon telefoningizga o\'rnatildi!')});
// iPhone'da beforeinstallprompt yo'q: tugma ko'rsatma beradi
if(IS_IOS&&!IS_STANDALONE)$('inst').hidden=false;
