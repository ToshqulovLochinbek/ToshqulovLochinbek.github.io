const $=id=>document.getElementById(id);
const S={spell:false,mode:'both',words:[],samples:[],hold:500,thr:.8,auto:true,mv:.1,dr:null,dyn:[],skel:true,rate:.9,voice:null,running:false,fps:false,ver:0,builtin:true,signers:[],signer:'self',vibrate:true,hc:false,ts:1,server:'',fixsave:true,rec:'auto',pose:false};
let lastSpeakEnd=-Infinity;   // ilova ovozi tugagan vaqt: mikrofon o'z ovozimizni yozib olmasligi uchun
// DOM'ga faqat qiymat o'zgarganda yoziladi (har kadrda qayta chizish bo'lmaydi)
const _txt={};function setTxt(id,t){if(_txt[id]!==t){_txt[id]=t;$(id).textContent=t}}
const _w={};function setW(id,p){const w=Math.round(p*100)+'%';if(_w[id]!==w){_w[id]=w;$(id).style.width=w}}
/* ---------- Xavfsiz matn (XSS himoyasi) ---------- */
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

/* ---------- O'zbek lotin alifbosi: tutuq belgisini bir xil qilish ---------- */
// oʻ, o‘, o’, o` va ʼ (tutuq) -> oddiy apostrof '
const uzNorm=t=>String(t).normalize('NFC').replace(/[\u02BB\u02BC\u2018\u2019`\u00B4]/g,"'");

/* ---------- Ma'lumotni tekshirish (import va saqlangan ma'lumot uchun) ---------- */
const MAXLABEL=60;
const okLabel=l=>typeof l==='string'&&l.trim().length>0&&l.length<=MAXLABEL;
const okNums=(a,lens)=>Array.isArray(a)&&lens.includes(a.length)&&a.every(Number.isFinite);
const okSample=q=>q&&okLabel(q.l)&&okNums(q.f,[63,126]);   // 1 yoki 2 qo'l: 21 nuqta x 3
const okDyn=q=>q&&okLabel(q.l)&&okNums(q.d,[144]);          // 12 kadr x 12 son
// sg - kim ko'rsatgani (ishtirokchi id), ss - qaysi yozib olish seansida yozilgani
const okId=x=>typeof x==='string'&&/^[\w-]{1,40}$/.test(x);
const ids=q=>Object.assign(okId(q.sg)?{sg:q.sg}:{},okId(q.ss)?{ss:q.ss}:{});
const cleanS=a=>Array.isArray(a)?a.filter(okSample).map(q=>({l:uzNorm(q.l).trim(),f:q.f,...(okLoc(q.p,q.f.length)?{p:q.p}:{}),...ids(q)})):[];
const cleanD=a=>Array.isArray(a)?a.filter(okDyn).map(q=>({l:uzNorm(q.l).trim(),d:q.d,...ids(q)})):[];

/* ---------- Saqlash: xato bo'lsa foydalanuvchiga aytiladi ---------- */
function store(key,val){
  try{localStorage.setItem(key,JSON.stringify(val));return true}
  catch(e){
    const full=e&&(e.name==='QuotaExceededError'||e.code===22);
    flash(full?'Xotira to\'ldi! Oxirgi ishora saqlanmadi. Lug\'atdan keraksiz ishoralarni o\'chiring yoki Eksport qiling.'
              :'Saqlashda xato yuz berdi: '+(e&&e.name||'noma\'lum'));
    return false}}
function loadJSON(key,def){try{return JSON.parse(localStorage.getItem(key)||'null')??def}catch(e){return def}}
// Ishoralar IndexedDB'dan yuklanadi va saqlanadi: js/db.js (dbInit, saveSamples, saveDyn)

/* ---------- Menyu: chiqarish usuli ---------- */
const modes={mText:'text',mVoice:'voice',mBoth:'both'};
Object.keys(modes).forEach(id=>$(id).onclick=()=>{S.mode=modes[id];Object.keys(modes).forEach(k=>$(k).setAttribute('aria-pressed',k===id));render()});
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));
  document.querySelectorAll('[data-p]').forEach(p=>p.hidden=p.dataset.p!==b.dataset.t);
  if(b.dataset.t==='lx')lex();
});

/* ---------- Ovoz ---------- */
const TTS={key:'',reg:'',voice:'uz-UZ-MadinaNeural'};
try{Object.assign(TTS,JSON.parse(localStorage.getItem('ishora_tts')||'{}'))}catch(e){}
const srvTTS=()=>typeof SRV!=='undefined'&&SRV.ok&&SRV.tts;
function uzHint(){$('vh').textContent=srvTTS()?'Server orqali o\'zbekcha neyron ovozi yoqilgan.':TTS.key&&TTS.reg?'Azure o\'zbekcha neyron ovozi yoqilgan.':voices.some(v=>/^uz/i.test(v.lang))?'Qurilmada o\'zbekcha ovoz topildi.':'Bu qurilmada o\'zbekcha ovoz yo\'q, gap boshqa tilda o\'qilishi mumkin. Azure kalitini kiriting yoki Edge / Android Chrome ishlating.'}
let voices=[];
function loadVoices(){voices=speechSynthesis.getVoices();const s=$('vo');s.innerHTML='';
  const pref=['uz','ru','tr','en'];
  voices.sort((a,b)=>{const f=v=>{const i=pref.findIndex(p=>v.lang.toLowerCase().startsWith(p));return i<0?9:i};return f(a)-f(b)});
  voices.forEach((v,i)=>{const o=document.createElement('option');o.value=i;o.textContent=v.name+' ('+v.lang+')';s.appendChild(o)});
  S.voice=voices[0]||null;uzHint()}
if('speechSynthesis' in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
$('vo').onchange=e=>S.voice=voices[+e.target.value];
function localSpeak(t,q){if(!t||!('speechSynthesis' in window))return;if(!q||speechSynthesis.pending>2)speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(t);if(S.voice){u.voice=S.voice;u.lang=S.voice.lang}else u.lang='uz-UZ';u.rate=S.rate;u.onend=u.onerror=()=>{lastSpeakEnd=performance.now()};speechSynthesis.speak(u)}
const xe=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
let aq=Promise.resolve(),aud=null;
async function azure(t){const r=await fetch('https://'+TTS.reg+'.tts.speech.microsoft.com/cognitiveservices/v1',{method:'POST',
  headers:{'Ocp-Apim-Subscription-Key':TTS.key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3'},
  body:'<speak version="1.0" xml:lang="uz-UZ"><voice name="'+TTS.voice+'"><prosody rate="'+Math.round((S.rate-1)*100)+'%">'+xe(t)+'</prosody></voice></speak>'});
  if(!r.ok)throw 0;return URL.createObjectURL(await r.blob())}
/* Ovoz tartibi: 1) server (kalit serverda)  2) o'z Azure kalitingiz (faqat sinov uchun)  3) qurilma ovozi */
function speak(t,q){if(!t)return;const viaSrv=srvTTS();if(!viaSrv&&!(TTS.key&&TTS.reg)){localSpeak(t,q);return}
  if(!q){aq=Promise.resolve();if(aud)aud.pause()}
  aq=aq.then(()=>viaSrv?serverTTS(t):azure(t)).then(u=>new Promise(res=>{aud=new Audio(u);aud.onended=aud.onerror=()=>{lastSpeakEnd=performance.now();res()};aud.play().catch(res)}))
    .catch(()=>{flash(viaSrv?'Server ovozi ishlamadi, qurilma ovozi ishlatildi.':'Azure ovozi ishlamadi (kalit yoki region), qurilma ovozi ishlatildi.');localSpeak(t,q)})}
/* ---------- Matn ---------- */
function render(){sugg();if(typeof gapShow==='function')gapShow();if(typeof fixShow==='function')fixShow();const o=$('out');
  if(S.mode==='voice'){o.innerHTML='<em>Faqat ovoz rejimi: matn yashirilgan. So\'zlar: '+S.words.length+'</em>'}
  else if(S.words.length)o.textContent=S.words.join(S.spell?'':' ');
  else o.innerHTML='<em>Tarjima shu yerda chiqadi</em>'}
function addWord(w){if(tst)tstCheck(w);if(S.spell&&/^[A-Z']{1,2}$/.test(w))w=w.toLowerCase();S.words.push(w);render();cap(w,true);
  if(S.auto&&S.mode!=='text'&&!S.spell)speak(w,true)}
function cap(w,fin){const c=$('cap');if(S.mode==='voice'){c.className='cap off';return}const cl='cap'+(fin?' fin':'');if(c.textContent!==w)c.textContent=w;if(c.className!==cl)c.className=cl;if(fin){clearTimeout(cap.t);cap.t=setTimeout(()=>c.className='cap off',2500)}}
$('say').onclick=()=>{if(S.mode==='text'){flash('Hozir faqat matn rejimi tanlangan.');return}const t=(typeof gapCurrent==='function'&&gapCurrent())||S.words.join(S.spell?'':' ').trim();if(!t)return;speak(t);if(typeof chatAdd==='function')chatAdd(S.spell?'text':'sign',t)};
$('undo').onclick=()=>{S.words.pop();render()};
$('clr').onclick=()=>{S.words=[];render()};
$('big').onclick=()=>$('out').classList.toggle('big');
$('rt').oninput=e=>S.rate=+e.target.value;
$('hd').oninput=e=>{S.hold=e.target.value*1000;$('hdv').textContent=(+e.target.value).toFixed(1)};
$('sn').oninput=e=>S.thr=+e.target.value;
$('auto').onchange=e=>S.auto=e.target.checked;
$('sk').onchange=e=>S.skel=e.target.checked;
$('bik').onchange=e=>{S.builtin=e.target.checked};
$('fpsk').onchange=e=>{S.fps=e.target.checked;if(!S.fps)setTxt('fps','')};
$('sp').onchange=e=>{S.spell=e.target.checked;render()};
$('mvs').oninput=e=>S.mv=+e.target.value;
function flash(t){$('msg').textContent=t;setTimeout(()=>{if($('msg').textContent===t)$('msg').textContent=''},6000)}

