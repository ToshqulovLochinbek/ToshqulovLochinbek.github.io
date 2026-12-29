/* ---------- Aniqlik sinovi ---------- */
let tst=null;
$('ts').onclick=()=>{const w=[...new Set(S.samples.concat(S.dyn).map(q=>q.l))];
  if(w.length<2){$('tsr').innerHTML='<p class="msg">Sinov uchun kamida 2 ta ishora o\'rgating.</p>';return}
  if(!S.running){$('tsr').innerHTML='<p class="msg">Avval kamerani yoqing.</p>';return}
  w.sort(()=>Math.random()-.5);tst={w:w.slice(0,10),i:0,ok:0,res:[],t:0};tstNext()};
function tstNext(){clearTimeout(tst.t);const el=$('tsr');
  if(tst.i>=tst.w.length){const p=Math.round(100*tst.ok/tst.w.length);
    el.innerHTML='<div class="out" style="min-height:0">Natija: '+p+'%</div><p class="msg">'+tst.ok+' / '+tst.w.length+' to\'g\'ri<br>'+tst.res.map(esc).join('<br>')+'</p>';tst=null;return}
  el.innerHTML='<div class="out" style="min-height:0">'+esc(tst.w[tst.i])+'</div><p class="msg">Shu ishorani ko\'rsating ('+(tst.i+1)+' / '+tst.w.length+')</p>';
  tst.t=setTimeout(()=>{tst.res.push('✗ '+tst.w[tst.i]+' (topilmadi)');tst.i++;tstNext()},8000)}
function tstCheck(w){const t=tst.w[tst.i];tst.res.push(w===t?'✓ '+t:'✗ '+t+' → '+w);if(w===t)tst.ok++;tst.i++;tstNext()}

/* ---------- To'liq ekran, nusxa, tugmalar ---------- */
$('fs').onclick=()=>{const e=document.querySelector('.cam');if(document.fullscreenElement)document.exitFullscreen();else if(e.requestFullscreen)e.requestFullscreen()};
$('cp').onclick=()=>{const t=S.words.join(S.spell?'':' ');if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>flash('Matn nusxalandi.'))};
document.addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(e.code==='Space'){e.preventDefault();$('say').click()}else if(e.code==='Backspace')$('undo').click();else if(e.code==='Delete')$('clr').click()});

/* ---------- Sozlamalarni eslab qolish ---------- */
function saveSet(){store('ishora_set',{mode:S.mode,hold:S.hold,thr:S.thr,auto:S.auto,skel:S.skel,rate:S.rate,mv:S.mv,spell:S.spell,fps:S.fps,builtin:S.builtin,signer:S.signer,vibrate:S.vibrate,hc:S.hc,ts:S.ts,server:S.server,fixsave:S.fixsave,rec:S.rec,pose:S.pose,netvoice:S.netvoice})}
function loadSet(){try{const o=JSON.parse(localStorage.getItem('ishora_set')||'null');if(!o)return;['mode','hold','thr','auto','skel','rate','mv','spell','fps','builtin','signer','vibrate','hc','ts','server','fixsave','rec','pose','netvoice'].forEach(k=>{if(k in o&&typeof o[k]===typeof S[k])S[k]=o[k]});
  $('hd').value=S.hold/1000;$('hdv').textContent=(S.hold/1000).toFixed(1);$('sn').value=S.thr;$('auto').checked=S.auto;$('sk').checked=S.skel;$('rt').value=S.rate;$('mvs').value=S.mv;$('sp').checked=S.spell;$('fpsk').checked=S.fps;$('bik').checked=S.builtin;$('pse').checked=S.pose;
  Object.keys(modes).forEach(k=>$(k).setAttribute('aria-pressed',modes[k]===S.mode))}catch(e){}}
document.addEventListener('input',saveSet);document.addEventListener('change',saveSet);
document.querySelector('.seg').addEventListener('click',saveSet);
/* ---------- O'zbekcha so'z bazasi (harflab yozish) ---------- */
let DICT=[];
const parseWords=t=>t.split(/\r?\n/).map(x=>x.split('/')[0].trim().toLowerCase()).filter(x=>/^[a-z'’ʻ-]{2,24}$/.test(x));
function setDict(a){const seed=[].concat(...Object.values(PACK)).filter(x=>x.length>2).map(x=>x.toLowerCase());
  DICT=[...new Set(seed.concat(a))];$('dn').textContent=a.length?'So\'z bazasi: '+DICT.length+' ta so\'z faollashdi.':'So\'z bazasi yuklanmadi (faqat tayyor so\'zlar). Faylni "yuklash" tugmasi orqali qo\'shing.';sugg()}
fetch('data/uz-words.txt').then(r=>r.ok?r.text():Promise.reject()).then(t=>setDict(parseWords(t))).catch(()=>setDict([]));
$('dimp').onclick=()=>$('dfile').click();
$('dfile').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>setDict(DICT.concat(parseWords(r.result)));r.readAsText(f)};
function sugg(){const el=$('sg');el.innerHTML='';if(!S.spell)return;
  const i=S.words.lastIndexOf(' '),buf=S.words.slice(i+1).join('').toLowerCase();if(!buf)return;
  const r=[];for(const w of DICT){if(w.length>buf.length&&w.startsWith(buf)){r.push(w);if(r.length>=6)break}}
  r.forEach(w=>{const b=document.createElement('button');b.className='chip';b.textContent=w;b.onclick=()=>pick(w,i);el.appendChild(b)})}
function pick(w,i){S.words.length=i+1;S.words.push(i<0?w.charAt(0).toUpperCase()+w.slice(1):w,' ');render();cap(w,true);if(S.mode!=='text')speak(w,true)}
$('spc').onclick=()=>{if(!S.spell){flash('Probel harflab yozish rejimida kerak (Sozlamalar).');return}
  if(!S.words.length||S.words[S.words.length-1]===' ')return;
  const i=S.words.lastIndexOf(' '),w=S.words.slice(i+1).join('');S.words.push(' ');render();if(S.mode!=='text')speak(w,true)};
/* ---------- Mavzu ---------- */
$('th').onclick=()=>{const d=document.documentElement,l=d.dataset.theme==='light'?'dark':'light';d.dataset.theme=l;try{localStorage.setItem('ishora_theme',l)}catch(e){}};
try{const t=localStorage.getItem('ishora_theme');if(t)document.documentElement.dataset.theme=t}catch(e){}
$('lq').oninput=()=>{const q=$('lq').value.toLowerCase();document.querySelectorAll('#lex li').forEach(li=>li.style.display=q&&!li.textContent.toLowerCase().includes(q)?'none':'')};

