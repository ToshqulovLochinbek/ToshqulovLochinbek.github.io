/* ---------- 5-bosqich: ishoralar to'plamini (dataset) yig'ish ----------
   1) Ishtirokchilar: kim ishora ko'rsatayotgani (ism emas, faqat kod: S01, S02...) va uning roziligi.
      Ikki xil rozilik bor: qo'l nuqtalari uchun (majburiy) va VIDEO saqlash uchun (alohida: videoda yuz ko'rinadi).
   2) Avtomatik sessiya: tanlangan guruhdagi so'zlar ketma-ket, har biri bir necha marta yoziladi.
   3) Aniqlik hisoboti: tizim BOSHQA odamning ishorasini qanchalik taniydi (eng muhim ko'rsatkich).
   Har bir namunada: sg = ishtirokchi id, ss = yozib olish seansi id. */

/* ===== 1. Ishtirokchilar ===== */
const EXP={ona:'Imo-ishora ona tili',tarj:'Tarjimon',org:'O\'rganuvchi'};
const okSigner=s=>!!s&&okId(s.id)&&typeof s.code==='string'&&/^[\w-]{1,20}$/.test(s.code)
  &&(s.hand==='R'||s.hand==='L')&&Object.keys(EXP).includes(s.exp)&&Number.isFinite(s.consent);
const sgPlain=({id,code,hand,exp,consent,video})=>({id,code,hand,exp,consent,...(video===true?{video:true}:{})});   // faqat ma'lum maydonlar
const signerName=id=>{if(!id||id==='self')return'Men (o\'zim)';const s=S.signers.find(x=>x.id===id);return s?s.code:'?'};
function nextCode(used=new Set(S.signers.map(s=>s.code))){let n=1;while(used.has('S'+String(n).padStart(2,'0')))n++;return'S'+String(n).padStart(2,'0')}

function sgRender(){const sel=$('sgsel');sel.innerHTML='';
  [{id:'self',code:'Men (o\'zim)'},...S.signers].forEach(s=>{const o=document.createElement('option');o.value=s.id;
    o.textContent=s.id==='self'?s.code:s.code+' · '+(s.hand==='L'?'chapaqay':'o\'naqay')+' · '+EXP[s.exp];sel.appendChild(o)});
  if(S.signer!=='self'&&!S.signers.some(s=>s.id===S.signer))S.signer='self';
  const s=S.signers.find(x=>x.id===S.signer);
  sel.value=S.signer;$('sgdel').hidden=$('sgvl').hidden=!s;$('sgv').checked=!!s&&s.video===true;vwhoRender();sgInfo()}
function sgInfo(){const sg=S.signer||'self',mine=q=>(q.sg||'self')===sg;
  const ls=new Set(S.samples.filter(mine).map(q=>q.l).concat(S.dyn.filter(mine).map(q=>q.l)));
  const s=S.signers.find(x=>x.id===sg),nv=vidsOf(sg).length;
  setTxt('sginfo',signerName(sg)+': '+ls.size+' ta ishora yozilgan'+(nv?', '+nv+' ta video saqlangan':'')+'.'+(s?' Rozilik: '+new Date(s.consent).toLocaleDateString('uz-UZ')+'.':''))}
$('sgsel').onchange=e=>{S.signer=e.target.value;saveSet();sgRender();if(wz)wzRender()};
$('sgnew').onclick=()=>{$('sgform').hidden=false;$('sgcode').value=nextCode();$('sgok').checked=$('sgvid').checked=false};
$('sgcancel').onclick=()=>{$('sgform').hidden=true};
$('sgsave').onclick=async()=>{
  if(sgBusy()){flash('Avval yozib olishni tugating yoki to\'xtating.');return}
  const code=$('sgcode').value.trim().toUpperCase();
  if(!/^[\w-]{1,20}$/.test(code)){flash('Kod faqat harf, raqam va "-" dan iborat bo\'lsin (ism yozmang).');return}
  if(S.signers.some(s=>s.code===code)){flash('Bu kod band. Boshqa kod tanlang.');return}
  if(!$('sgok').checked){flash('Ishtirokchining roziligisiz yozib bo\'lmaydi.');return}
  const sg={id:uid(),code,hand:$('sghand').value,exp:$('sgexp').value,consent:Date.now(),...($('sgvid').checked?{video:true}:{})};
  S.signers.push(sg);if(!await saveSigner(sg)){S.signers.pop();return}
  S.signer=sg.id;saveSet();$('sgform').hidden=true;sgRender();flash(code+' qo\'shildi. Endi yozilgan ishoralar unga tegishli bo\'ladi.')};
// Video uchun rozilik: keyin ham berish yoki qaytarib olish mumkin. Qaytarib olinsa, shu odam ko'ringan videolar o'chadi
$('sgv').onchange=async()=>{const s=S.signers.find(x=>x.id===S.signer),on=$('sgv').checked;if(!s)return;const vs=vidsOf(s.id);
  if(!on&&vs.length){
    if(!confirm(s.code+' ko\'ringan '+vs.length+' ta video o\'chiriladi: '+vs.slice(0,10).join(', ')+(vs.length>10?' ...':'')+'. Davom etasizmi?')){sgRender();return}
    if(!await dbPurge(()=>false,{video:r=>r.sg===s.id})){sgRender();flash('Videolar o\'chirilmadi, rozilik belgisi o\'zgarmadi.');return}}
  const was=s.video;s.video=on;if(!await saveSigner(sgPlain(s)))s.video=was;
  sgRender();showVidCount();flash(s.code+(s.video?': video saqlashga ham rozi.':': videosi saqlanmaydi.'))};
/* Rozilikni qaytarib olish: ishtirokchi, uning BARCHA yozuvlari, videolari va shulardan o'rgangan model o'chiriladi (eraseSigner, js/db.js) */
$('sgdel').onclick=async()=>{const id=S.signer,s=S.signers.find(x=>x.id===id);if(!s)return;
  if(sgBusy()){flash('Avval yozib olish sessiyasini yoki videodan o\'rgatishni to\'xtating.');return}
  const n=S.samples.filter(q=>q.sg===id).length+S.dyn.filter(q=>q.sg===id).length,vs=vidsOf(id),old=vidsOf(undefined);
  if(!confirm(s.code+' va uning barcha yozuvlari ('+n+' ta namuna, '+vs.length+' ta video) o\'chirilsinmi? Buni qaytarib bo\'lmaydi.'))return;
  // Eski versiya videoda kim ko'rinishini yozmagan: buni faqat foydalanuvchi biladi
  const extra=old.length&&confirm('Egasi yozilmagan eski videolar ham bor: '+old.slice(0,20).join(', ')+(old.length>20?' ...':'')+'.\n\nUlarda '+s.code+' ko\'rinadimi? OK: ular ham o\'chiriladi. Bekor qilish: qoladi.')?old:[];
  cancelCapture();fixForget();S.signer='self';   // yarim qolgan yozuv boshqa odamga yozilib qolmasin
  if(!await eraseSigner(id,extra)){S.signer=id;sgRender();flash(s.code+' o\'chirilmadi. Qayta urinib ko\'ring.');return}
  saveSet();sgRender();showVidCount();flash(s.code+' o\'chirildi: '+n+' ta namuna, '+(vs.length+extra.length)+' ta video. Eksport qilingan fayllarda nusxasi qolgan bo\'lsa, ularni ham o\'chiring.')};

/* ===== 2. Avtomatik yozib olish sessiyasi ===== */
let SESS=null;
// Sessiya yoki videodan o'rgatish ketayotganda ishtirokchini almashtirib bo'lmaydi: yozuv boshqa odamga yozilib qolmasin
const sgBusy=()=>!!(SESS||VT),sgLock=()=>{$('sgsel').disabled=$('sgnew').disabled=sgBusy()};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Shu ishtirokchi shu so'zni necha seansda yozgan
function repsDone(w,sg){const ss=new Set();
  S.samples.forEach(q=>{if(q.l===w&&(q.sg||'self')===sg)ss.add(q.ss||q.id)});
  S.dyn.forEach(q=>{if(q.l===w&&(q.sg||'self')===sg)ss.add(q.ss||q.id)});return ss.size}
function capStatic(w){return new Promise(res=>{capture(w,res);if(!busy2)res(false)})}
// Harakatli ishora: S.dr tugaguncha kutiladi (segment() uni null qiladi)
async function capDynamic(w,n){
  if(!S.running)return false;
  S.dr={l:w,n:0,max:n,ss:uid(),sg:S.signer||'self'};const dr=S.dr;$('recmsg').textContent='Ishorani to\'xtab-to\'xtab '+n+' marta bajaring: 0/'+n;
  const t0=Date.now();
  while(S.dr===dr&&Date.now()-t0<12000*n&&SESS&&!SESS.stop)await sleep(200);
  const ok=dr.n>=n;if(S.dr===dr)S.dr=null;return ok}

function sessRender(){const el=$('sess');if(!SESS){el.innerHTML='';return}
  const L=SESS.list,w=L[SESS.i]||'';
  el.innerHTML='<div class="out" style="min-height:0;margin-top:10px;text-align:center">'+esc(w)+'</div>'
    +'<p class="msg">So\'z '+Math.min(SESS.i+1,L.length)+' / '+L.length+' · takror '+SESS.r+' / '+SESS.reps+' · '+esc(signerName(S.signer))
    +' · <a href="https://imo-ishora.uz/dictionary" target="_blank" rel="noopener" style="color:var(--acc)">Rasmiy lug\'at ↗</a></p>'
    +'<div class="bar"><i style="width:'+Math.round(100*SESS.i/L.length)+'%"></i></div>'
    +'<div class="row"><button class="btn ghost" id="sskip">O\'tkazib yuborish</button><button class="btn ghost" id="sstop">To\'xtatish</button></div>';
  $('sskip').onclick=()=>{SESS.skip=true;cancelCapture()};
  $('sstop').onclick=()=>{SESS.stop=true;cancelCapture()}}

async function runSession(){
  if(SESS){flash('Sessiya allaqachon ketyapti.');return}
  if(!S.running){flash('Avval kamerani yoqing.');return}
  const k=$('pk').value,reps=+$('sreps').value,dyn=$('stype').value==='dyn',sg=S.signer||'self';
  const list=PACK[k].filter(w=>repsDone(w,sg)<reps);
  if(!list.length){flash('Bu guruhdagi barcha so\'zlar '+signerName(sg)+' uchun allaqachon yozilgan.');return}
  SESS={list,i:0,r:0,reps,stop:false,skip:false,ok:0,fail:0};$('sstart').disabled=true;sgLock();
  try{
    for(SESS.i=0;SESS.i<list.length&&!SESS.stop;SESS.i++){
      const w=list[SESS.i];SESS.skip=false;SESS.r=repsDone(w,sg);let fails=0;
      if(dyn){sessRender();if(await capDynamic(w,reps-SESS.r))SESS.ok++;else SESS.fail++;continue}
      while(SESS.r<reps&&!SESS.stop&&!SESS.skip){
        sessRender();
        if(!S.running){SESS.stop=true;break}
        const ok=await capStatic(w);
        if(ok){SESS.r++;SESS.ok++;fails=0}else if(!SESS.skip&&!SESS.stop){SESS.fail++;if(++fails>=3){flash('"'+w+'" 3 marta yozilmadi, keyingisiga o\'tildi.');break}}
        if(S.vibrate!==false&&navigator.vibrate)navigator.vibrate(ok?60:[40,60,40]);
        await sleep(700)}}
    const msg='Sessiya tugadi: '+SESS.ok+' ta yozuv saqlandi'+(SESS.fail?', '+SESS.fail+' ta muvaffaqiyatsiz':'')+'.';
    $('recmsg').textContent=msg;flash(msg)}
  finally{SESS=null;sessRender();$('sstart').disabled=false;sgLock();sgInfo();if(wz)wzRender()}}
$('sstart').onclick=runSession;

/* ===== 3. Aniqlik hisoboti =====
   Ikki yoki undan ko'p ishtirokchi bo'lsa: "bir kishini chetda qoldirish" (leave-one-signer-out).
   Tizim X dan boshqa hammaning namunalari bilan o'rganadi va X ning ishoralarini taniydi.
   Bu "tizim yangi odamni qanchalik taniydi" degan savolga javob beradi.
   Bitta ishtirokchi bo'lsa: har bir ishoraning oxirgi seansi sinov uchun ajratiladi (natija optimistik). */
function pickEven(a,n){if(a.length<=n)return a;const r=[];for(let i=0;i<n;i++)r.push(a[Math.floor(i*a.length/n)]);return r}
let DYN_D=Infinity;   // oxirgi tekshiruvda eng yaqin harakatli ishoragacha masofa (neyron model uchun "bu umuman ishorami?")
function classifyDynWith(pool,d){const sc=dict();pool.forEach(q=>(sc[q.l]=sc[q.l]||[]).push(distD(d,q.d)));let b=null,sd=null;
  for(const l in sc){const a=sc[l].sort((x,y)=>x-y),m=a.slice(0,3).reduce((x,y)=>x+y,0)/Math.min(3,a.length);
    if(!b||m<b.d){sd=b;b={l,d:m}}else if(!sd||m<sd.d)sd={l,d:m}}
  DYN_D=b?b.d:Infinity;
  return b&&b.d<=S.thr*1.4&&!(sd&&b.d/sd.d>.9)?b.l:null}

// O'rgatish/sinov bo'linmalari: har bir ishtirokchi navbat bilan chetda qoldiriladi (yoki bitta odam bo'lsa, oxirgi seans)
function makeFolds(){
  const sgOf=q=>q.sg||'self',all=S.samples,dy=S.dyn;
  const people=[...new Set(all.map(sgOf).concat(dy.map(sgOf)))];
  const folds=[];   // {name, train:[], test:[], dtrain:[], dtest:[]}
  if(people.length>=2){
    people.forEach(p=>folds.push({name:signerName(p),train:all.filter(q=>sgOf(q)!==p),test:all.filter(q=>sgOf(q)===p),
      dtrain:dy.filter(q=>sgOf(q)!==p),dtest:dy.filter(q=>sgOf(q)===p)}))}
  else{
    // har bir ishora uchun oxirgi seans -> sinov, qolgani -> o'rgatish
    const lastSess=arr=>{const m=dict();arr.forEach(q=>{if(q.ss)m[q.l]=q.ss});return m};   // namunalar vaqt tartibida
    const ls=lastSess(all),ld=lastSess(dy);
    const multi=arr=>{const c=dict();arr.forEach(q=>{(c[q.l]=c[q.l]||new Set()).add(q.ss||'-')});return c};
    const ms=multi(all),md=multi(dy);
    folds.push({name:signerName(people[0]||'self'),
      train:all.filter(q=>!(ms[q.l].size>1&&q.ss===ls[q.l])),test:all.filter(q=>ms[q.l].size>1&&q.ss===ls[q.l]),
      dtrain:dy.filter(q=>!(md[q.l].size>1&&q.ss===ld[q.l])),dtest:dy.filter(q=>md[q.l].size>1&&q.ss===ld[q.l])})}
  return{folds,people}}
// Sinov kadrlari: har bir (ishora, seans) dan 8 ta, bitta uzun yozuv natijani buzib yubormasin
function testGroups(test){const g=dict();test.forEach(q=>{const k=q.l+'|'+(q.ss||'');(g[k]=g[k]||[]).push(q)});return Object.values(g).map(qs=>pickEven(qs,8))}

function evaluate(){
  const sgOf=q=>q.sg||'self',all=S.samples,dy=S.dyn;
  const{folds,people}=makeFolds();
  const per=dict(),conf=dict();let ok=0,tot=0,none=0,untrained=0;const byFold=[];
  const add=(truth,pred)=>{const p=per[truth]=per[truth]||{ok:0,n:0};p.n++;tot++;
    if(pred===truth){p.ok++;ok++}else if(!pred)none++;else{const k=truth+' → '+pred;conf[k]=(conf[k]||0)+1}};
  for(const f of folds){let fo=0,fn=0;
    const idx=buildIndex(f.train),known=new Set(f.train.map(q=>q.l).concat(f.dtrain.map(q=>q.l)));
    // har bir (ishora, seans) dan 8 ta kadr tekshiriladi: bitta uzun yozuv natijani buzib yubormasin
    const g=dict();f.test.forEach(q=>{const k=q.l+'|'+(q.ss||'');(g[k]=g[k]||[]).push(q)});
    for(const k in g){const qs=g[k],l=qs[0].l;if(!known.has(l)){untrained++;continue}
      for(const q of pickEven(qs,8)){const r=classifyWith(idx,q.f,null,1,false,q.p),pred=r?r.l:null;add(l,pred);fn++;if(pred===l)fo++}}
    for(const q of f.dtest){if(!known.has(q.l)){untrained++;continue}const pred=classifyDynWith(f.dtrain,q.d);add(q.l,pred);fn++;if(pred===q.l)fo++}
    if(fn)byFold.push({name:f.name,acc:fo/fn,n:fn})}
  // faqat bitta odam yozgan ishoralar (boshqa odamda sinab bo'lmaydi)
  const who=dict();all.concat(dy).forEach(q=>{(who[q.l]=who[q.l]||new Set()).add(sgOf(q))});
  const solo=Object.keys(who).filter(l=>who[l].size<2).sort((a,b)=>a.localeCompare(b,'uz'));
  return{solo,mode:people.length>=2?'cross':'self',people:people.length,acc:tot?ok/tot:null,tot,none,untrained,byFold,
    worst:Object.entries(per).map(([l,p])=>({l,acc:p.ok/p.n,n:p.n})).sort((a,b)=>a.acc-b.acc).slice(0,8),
    conf:Object.entries(conf).sort((a,b)=>b[1]-a[1]).slice(0,6)}}

function evalRender(){const el=$('evr');
  if(!S.samples.length&&!S.dyn.length){el.innerHTML='<p class="msg">Hali yozilgan ishora yo\'q.</p>';return}
  el.innerHTML='<p class="msg">Hisoblanmoqda...</p>';
  setTimeout(()=>{const r=evaluate();
    if(r.acc===null){el.innerHTML='<p class="msg">Sinov uchun ma\'lumot yetarli emas. '+(r.people<2
      ?'Har bir ishorani kamida 2 ta alohida seansda yozing yoki ikkinchi ishtirokchini qo\'shing.'
      :'Har bir ishorani kamida 2 kishi yozishi kerak. Faqat bitta kishi yozgan ishoralar: '+esc(r.solo.slice(0,15).join(', '))+(r.solo.length>15?' ...':'')+'.')+'</p>';return}
    const pct=x=>Math.round(x*100)+'%',goal=r.mode==='cross'?.85:.95;
    el.innerHTML='<div class="out" style="min-height:0">'+pct(r.acc)+' <small style="font-size:15px;font-weight:400">'
      +(r.mode==='cross'?'yangi odamda':'o\'z ishoralarida')+'</small></div>'
      +'<p class="msg">'+(r.mode==='cross'
        ?'Usul: har bir ishtirokchi navbatma-navbat chetda qoldirildi, tizim uni qolganlardan o\'rganib tanidi ('+r.people+' kishi). Maqsad: ≥ 85%.'
        :'Faqat bitta ishtirokchi bor: natija haddan tashqari yaxshi ko\'rinishi mumkin. Haqiqiy baho uchun boshqa odamlarni ham yozing.')
      +' '+(r.acc>=goal?'✅ Maqsadga erishildi.':'⚠️ Maqsaddan past.')+'</p>'
      +(r.mode==='cross'&&r.solo.length?'<p class="msg">Faqat bitta kishi yozgani uchun hisobga olinmadi ('+r.solo.length+' ta): '+esc(r.solo.slice(0,12).join(', '))+(r.solo.length>12?' ...':'')+'</p>':'')
      +'<p class="msg">Tekshirildi: '+r.tot+' · javob berilmadi: '+r.none+(r.untrained?' · o\'rgatilmagan (hisobga olinmadi): '+r.untrained:'')+'</p>'
      +(r.byFold.length>1?'<p class="msg"><b>Ishtirokchilar bo\'yicha:</b><br>'+r.byFold.map(f=>esc(f.name)+': '+pct(f.acc)+' ('+f.n+')').join('<br>')+'</p>':'')
      +'<p class="msg"><b>Eng qiyin ishoralar:</b><br>'+r.worst.map(w=>esc(w.l)+': '+pct(w.acc)).join('<br>')+'</p>'
      +(r.conf.length?'<p class="msg"><b>Ko\'p adashtiriladigan juftliklar</b> (bularni ko\'proq yozing):<br>'+r.conf.map(([k,n])=>esc(k)+' ('+n+')').join('<br>')+'</p>':'')},30)}
$('evb').onclick=evalRender;
