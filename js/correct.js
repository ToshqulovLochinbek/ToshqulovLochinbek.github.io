/* ---------- "Noto'g'ri tanildi": tanishni bir bosishda tuzatish ----------
   Ilova ishorani so'zga aylantirganda, shu so'zni bergan qo'l holatlari (yoki harakatli ishora izi)
   va eng yaqin boshqa variantlar eslab qolinadi (FIX.last).
   Foydalanuvchi "Noto'g'ri tanildi" ni bossa:
     - oxirgi so'z to'g'risiga almashtiriladi (yoki umuman o'chiriladi);
     - xohlasa (belgi qo'yilgan bo'lsa), o'sha qo'l holatlari TO'G'RI nom bilan yangi namuna sifatida
       SHU QURILMADA saqlanadi. Keyingi safar ilova bu ishorani to'g'ri taniydi.
   Hech narsa serverga yuborilmaydi. */
const FIX={last:null,frames:[],n:0};
const FIX_MAXF=30;   // bitta tuzatishdan eng ko'pi 30 ta namuna

// Kamera har kadrda chaqiradi: oxirgi kadrlar belgilari (2 soniyagacha) eslab turiladi
function fixFrame(f,p){const t=performance.now();FIX.frames.push({f,p,t});
  while(FIX.frames.length&&t-FIX.frames[0].t>2000)FIX.frames.shift()}
function fixReset(){FIX.frames=[]}

// Har bir ishora nomi bo'yicha o'rtacha masofa: eng yaqinlari birinchi
function rankStatic(fs){const idx=sampleIndex(),sum={};
  for(const f of fs){const list=idx.get(f.length);if(!list)continue;const norm=Math.sqrt(f.length/3);
    for(const e of list){let a=Infinity;for(const r of e.a){let t=0;for(let i=0;i<f.length;i++){const x=f[i]-r[i];t+=x*x}if(t<a)a=t}
      sum[e.l]=(sum[e.l]||0)+Math.sqrt(a)/norm}}
  return Object.keys(sum).sort((a,b)=>sum[a]-sum[b])}
function rankDyn(d){const m={};S.dyn.forEach(q=>{const x=distD(d,q.d);if(!(q.l in m)||x<m[q.l])m[q.l]=x});
  return Object.keys(m).sort((a,b)=>m[a]-m[b])}

/* Tanilgan so'z gapga qo'shilgandan keyin chaqiriladi.
   kind: 'static' (qo'l holati) yoki 'dyn' (harakatli ishora); data: kadrlar ({f, p} yoki faqat f) yoki harakat izi */
function fixNote(kind,word,data){
  const i=S.words.length-1;if(i<0||S.words[i]!==word){FIX.last=null;fixShow();return}
  let feats=null,d=null,alts=[];
  if(kind==='static'){feats=data.slice(-FIX_MAXF).map(x=>Array.isArray(x)?{f:x,p:null}:x);if(feats.length)alts=rankStatic(feats.slice(-5).map(x=>x.f))}
  else{d=data;alts=rankDyn(d)}
  FIX.last={i,word,kind,feats,d,alts:alts.filter(l=>l!==word).slice(0,4)};fixShow()}

// Tugma faqat oxirgi so'z tanilgan ishora bo'lsa va hali o'zgarmagan bo'lsa ko'rinadi
function fixOk(){const L=FIX.last;return!!L&&S.words.length-1===L.i&&S.words[L.i]===L.word}
function fixShow(){const b=$('fix');if(b)b.hidden=!fixOk()}

function knownLabels(){const s=new Set();S.samples.forEach(q=>s.add(q.l));S.dyn.forEach(q=>s.add(q.l));
  if(typeof PACK!=='undefined')Object.values(PACK).forEach(g=>g.forEach(w=>s.add(w)));
  return[...s].sort((a,b)=>a.localeCompare(b))}

function fixOpen(){if(!fixOk())return;const L=FIX.last,dlg=$('fixd');
  $('fixw').textContent=L.word;
  const box=$('fixa');box.innerHTML='';
  L.alts.forEach(l=>{const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=l;b.onclick=()=>fixApply(l);box.appendChild(b)});
  $('fixan').hidden=!L.alts.length;
  const dl=$('fixl');dl.innerHTML='';knownLabels().forEach(l=>{const o=document.createElement('option');o.value=l;dl.appendChild(o)});
  $('fixi').value='';$('fixm').textContent='';$('fixs').checked=S.fixsave;
  $('fixs').disabled=!(L.kind==='static'?L.feats&&L.feats.length:L.d);
  if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')}
function fixClose(){const d=$('fixd');if(d.close)d.close();else d.removeAttribute('open')}

function fixApply(label){
  if(!fixOk()){fixClose();return}
  const L=FIX.last,l=uzNorm(label).trim().replace(/\s+/g,' ');
  if(!l){$('fixm').textContent='To\'g\'ri so\'zni yozing yoki tanlang.';return}
  if(l.length>MAXLABEL){$('fixm').textContent='So\'z juda uzun (eng ko\'pi '+MAXLABEL+' belgi).';return}
  if(l===L.word){fixClose();return}
  S.words[L.i]=l;FIX.last=null;FIX.n++;render();cap(l,true);
  let saved=0;
  if($('fixs').checked){const sg=S.signer||'self',ss=uid();
    if(L.kind==='static'&&L.feats){
      const added=L.feats.map(({f,p})=>({id:uid(),l,f,...(okLoc(p,f.length)?{p}:{}),sg,ss}));S.samples=S.samples.concat(added);
      const mine=S.samples.filter(q=>q.l===l&&(q.sg||'self')===sg),removed=mine.length>MAXS?mine.slice(0,mine.length-MAXS):[];
      if(removed.length){const rs=new Set(removed);S.samples=S.samples.filter(q=>!rs.has(q))}
      const rs2=new Set(removed);saveSamples(added.filter(q=>!rs2.has(q)),removed);saved=added.length}
    else if(L.d){const q={id:uid(),l,d:L.d,sg,ss};S.dyn.push(q);saveDyn([q]);saved=1}}
  fixClose();
  flash('"'+L.word+'" o\'rniga "'+l+'" yozildi.'+(saved?' Ilova bundan o\'rgandi: keyingi safar yaxshiroq taniydi.':''));
  if(S.auto&&S.mode!=='text'&&!S.spell)speak(l,true)}

function fixRemove(){if(!fixOk()){fixClose();return}
  const L=FIX.last;S.words.splice(L.i,1);FIX.last=null;FIX.n++;render();fixClose();
  flash('"'+L.word+'" o\'chirildi.')}

$('fix').onclick=fixOpen;
$('fixf').onsubmit=e=>{e.preventDefault();fixApply($('fixi').value)};
$('fixx').onclick=fixRemove;
$('fixc').onclick=fixClose;
$('fixs').onchange=e=>{S.fixsave=e.target.checked};
