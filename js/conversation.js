/* ---------- Tez iboralar ---------- */
['Salom','Rahmat','Yordam kerak','Men eshitmayman','Sekinroq gapiring','Iltimos, yozib bering','Ha','Yo\'q'].forEach(t=>{
  const b=document.createElement('button');b.className='btn ghost';b.textContent=t;b.onclick=()=>addWord(t);$('qp').appendChild(b)});

/* ---------- Suhbat: nutq -> matn ----------
   Bitta tinglovchi ikki joyda ishlatiladi: "Suhbat" bo'limi va kamera ustidagi "🎙 Nutqni matnga" tugmasi.
   Ilova o'zi gapirayotganda (yoki gapirib bo'lgach 0.5 s) kelgan natijalar tashlab yuboriladi,
   aks holda mikrofon ilovaning ovozini ham matnga aylantirib qo'yadi. */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let sr=null,srOn=false,heard='';
const ttsBusy=()=>(('speechSynthesis' in window)&&speechSynthesis.speaking)||(typeof aud!=='undefined'&&aud&&!aud.paused&&!aud.ended)||performance.now()-lastSpeakEnd<500;
// heard: oxirgi tugallangan gap (kamera ustidagi subtitr uchun); tugallangan gaplar suhbat oynasiga tushadi
function hearShow(interim){const t=(heard+' '+(interim||'')).replace(/\s+/g,' ').trim();
  setTxt('hear',interim?'🗣 '+interim.trim()+' …':(srOn?'🎙 Tinglanmoqda…':''));setTxt('sub',t.slice(-140)||(srOn?'🎙 Tinglanmoqda…':''))}
/* Mikrofon yoqilganda buni HAR DOIM ko'rsatib turadigan tugma (hamma bo'limda, tepada). Bosilsa, mikrofon o'chadi.
   MIC.one: "Matn→ishora" bo'limidagi bir martalik tinglash */
const MIC={one:null,hid:0};
function micShow(){$('micon').hidden=!srOn&&!MIC.one}
function micOne(onText){
  if(MIC.one){MIC.one.stop();return}
  if(!SR){flash('Brauzer nutqni tanimaydi (Chrome kerak).');return}
  micNote();if(srOn)srStop();
  const r=MIC.one=new SR(),end=()=>{if(MIC.one===r){MIC.one=null;micShow()}};r.lang=$('sl').value;
  r.onresult=e=>onText(e.results[0][0].transcript);
  r.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')flash('Mikrofonga ruxsat bering.');end()};r.onend=end;
  micShow();try{r.start()}catch(x){end()}}
const micCut=r=>{try{r.abort?r.abort():r.stop()}catch(x){}};
$('micon').onclick=()=>{if(srOn)srStop();if(MIC.one)MIC.one.stop()};
/* Ilova fonga o'tsa (ekran o'chsa, boshqa ilova ochilsa), mikrofon ham o'chadi: ekran ko'rinmay turganda hech narsa tinglanmaydi.
   Bir daqiqa ichida qaytilsa, suhbat davom etadi; undan keyin o'zi yoqilmaydi */
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(MIC.one)micCut(MIC.one);if(srOn){const r=sr;srStop();micCut(r);MIC.hid=Date.now()}return}
  if(!MIC.hid)return;const soon=Date.now()-MIC.hid<60000;MIC.hid=0;
  if(soon)srStart();else flash('🎙 Ilova fonda turganda mikrofon o\'chirildi. Kerak bo\'lsa, qayta yoqing.')});
function syncMic(){micShow();$('lis').textContent=srOn?'⏹ Tinglashni to\'xtatish':'🎙 Tinglashni boshlash';hearShow('');
  $('lmic').textContent=srOn?'🔴 Tinglanmoqda':'🎙 Nutqni matnga';$('lmic').setAttribute('aria-pressed',srOn);$('sub').hidden=!srOn}
function srStart(){
  if(!SR){flash('Bu brauzer nutqni tanimaydi. Chrome yoki Edge ishlating.');$('hear').textContent='Bu brauzer nutqni tanimaydi. Chrome yoki Edge ishlating.';return}
  micNote();
  sr=new SR();sr.lang=$('sl').value;sr.continuous=true;sr.interimResults=true;
  sr.onresult=e=>{let interim='';
    for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(ttsBusy())continue;
      if(r.isFinal){const t=r[0].transcript.trim();if(t){heard=t;chatAdd('voice',t)}}else interim+=r[0].transcript}
    hearShow(interim)};
  sr.onend=()=>{if(srOn)try{sr.start()}catch(x){}};
  sr.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){srStop();flash('Mikrofonga ruxsat bering.')}};
  srOn=true;try{sr.start()}catch(x){}syncMic()}
function srStop(){srOn=false;if(sr)try{sr.stop()}catch(x){}syncMic()}
const srToggle=()=>srOn?srStop():srStart();
$('lis').onclick=srToggle;$('lmic').onclick=srToggle;
$('hc').onclick=()=>{heard='';hearShow('');chatClear()};
