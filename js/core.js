const $=id=>document.getElementById(id);
const S={spell:false,mode:'both',words:[],samples:[],hold:500,thr:.8,auto:true,mv:.1,dr:null,dyn:[],skel:true,rate:.9,voice:null,running:false};
try{S.samples=JSON.parse(localStorage.getItem('ishora_samples')||'[]')}catch(e){}
try{S.dyn=JSON.parse(localStorage.getItem('ishora_dyn')||'[]')}catch(e){}
const save=()=>{try{localStorage.setItem('ishora_samples',JSON.stringify(S.samples))}catch(e){}};
const saveD=()=>{try{localStorage.setItem('ishora_dyn',JSON.stringify(S.dyn))}catch(e){}};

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
function uzHint(){$('vh').textContent=TTS.key&&TTS.reg?'Azure o\'zbekcha neyron ovozi yoqilgan.':voices.some(v=>/^uz/i.test(v.lang))?'Qurilmada o\'zbekcha ovoz topildi.':'Bu qurilmada o\'zbekcha ovoz yo\'q, gap boshqa tilda o\'qilishi mumkin. Azure kalitini kiriting yoki Edge / Android Chrome ishlating.'}
let voices=[];
function loadVoices(){voices=speechSynthesis.getVoices();const s=$('vo');s.innerHTML='';
  const pref=['uz','ru','tr','en'];
  voices.sort((a,b)=>{const f=v=>{const i=pref.findIndex(p=>v.lang.toLowerCase().startsWith(p));return i<0?9:i};return f(a)-f(b)});
  voices.forEach((v,i)=>{const o=document.createElement('option');o.value=i;o.textContent=v.name+' ('+v.lang+')';s.appendChild(o)});
  S.voice=voices[0]||null;uzHint()}
if('speechSynthesis' in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
$('vo').onchange=e=>S.voice=voices[+e.target.value];
function localSpeak(t,q){if(!t||!('speechSynthesis' in window))return;if(!q||speechSynthesis.pending>2)speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(t);if(S.voice){u.voice=S.voice;u.lang=S.voice.lang}else u.lang='uz-UZ';u.rate=S.rate;speechSynthesis.speak(u)}
const xe=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
let aq=Promise.resolve(),aud=null;
async function azure(t){const r=await fetch('https://'+TTS.reg+'.tts.speech.microsoft.com/cognitiveservices/v1',{method:'POST',
  headers:{'Ocp-Apim-Subscription-Key':TTS.key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3'},
  body:'<speak version="1.0" xml:lang="uz-UZ"><voice name="'+TTS.voice+'"><prosody rate="'+Math.round((S.rate-1)*100)+'%">'+xe(t)+'</prosody></voice></speak>'});
  if(!r.ok)throw 0;return URL.createObjectURL(await r.blob())}
function speak(t,q){if(!t)return;if(!(TTS.key&&TTS.reg)){localSpeak(t,q);return}
  if(!q){aq=Promise.resolve();if(aud)aud.pause()}
  aq=aq.then(()=>azure(t)).then(u=>new Promise(res=>{aud=new Audio(u);aud.onended=aud.onerror=res;aud.play().catch(res)}))
    .catch(()=>{flash('Azure ovozi ishlamadi (kalit yoki region), qurilma ovozi ishlatildi.');localSpeak(t,q)})}
/* ---------- Matn ---------- */
function render(){sugg();const o=$('out');
  if(S.mode==='voice'){o.innerHTML='<em>Faqat ovoz rejimi: matn yashirilgan. So\'zlar: '+S.words.length+'</em>'}
  else o.innerHTML=S.words.length?S.words.join(S.spell?'':' '):'<em>Tarjima shu yerda chiqadi</em>'}
function addWord(w){if(tst)tstCheck(w);if(S.spell&&/^[A-Z']{1,2}$/.test(w))w=w.toLowerCase();S.words.push(w);render();cap(w,true);
  if(S.auto&&S.mode!=='text'&&!S.spell)speak(w,true)}
function cap(w,fin){const c=$('cap');if(S.mode==='voice'){c.className='cap off';return}c.textContent=w;c.className='cap'+(fin?' fin':'');if(fin){clearTimeout(cap.t);cap.t=setTimeout(()=>c.className='cap off',2500)}}
$('say').onclick=()=>{if(S.mode==='text'){flash('Hozir faqat matn rejimi tanlangan.');return}speak(S.words.join(S.spell?'':' '))};
$('undo').onclick=()=>{S.words.pop();render()};
$('clr').onclick=()=>{S.words=[];render()};
$('big').onclick=()=>$('out').classList.toggle('big');
$('rt').oninput=e=>S.rate=+e.target.value;
$('hd').oninput=e=>{S.hold=e.target.value*1000;$('hdv').textContent=(+e.target.value).toFixed(1)};
$('sn').oninput=e=>S.thr=+e.target.value;
$('auto').onchange=e=>S.auto=e.target.checked;
$('sk').onchange=e=>S.skel=e.target.checked;
$('sp').onchange=e=>{S.spell=e.target.checked;render()};
$('mvs').oninput=e=>S.mv=+e.target.value;
const flash=t=>{$('msg').textContent=t;setTimeout(()=>{if($('msg').textContent===t)$('msg').textContent=''},4000)};

