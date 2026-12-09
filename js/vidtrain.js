/* ---------- Videodan o'rgatish ----------
   Ishora videosi (rasmiy lug'at, tarjimon yoki tanishlar yuborgan video) kadrma-kadr tahlil qilinadi:
   har bir kadrdan qo'l nuqtalari olinadi va jonli kameradagi bilan AYNAN bir xil usulda namunaga aylanadi.
   Shunda odamlar bilan uchrashmasdan ham ko'p kishining ishorasini yig'ish mumkin.
   Video qurilmadan tashqariga yuborilmaydi. */
const VT_FPS=15,VT_MAXSEC=20;
let VT=null;   // {cancel:boolean} - jarayon ketayotganda
const labelFromFile=n=>uzNorm(n.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ')).trim().replace(/\s+/g,' ');

function waitEv(el,ev,ms=10000){return new Promise((ok,no)=>{
  const h=()=>{clearTimeout(t);el.removeEventListener(ev,h);ok()};
  const t=setTimeout(()=>{el.removeEventListener(ev,h);no(new Error(ev+' kutildi, kelmadi'))},ms);
  el.addEventListener(ev,h)})}
async function loadVideo(file){
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=URL.createObjectURL(file);
  try{await waitEv(v,'loadedmetadata');
    // Ba'zi .webm fayllarda davomiylik yozilmagan bo'ladi: oxiriga sakrab bilib olamiz
    if(!isFinite(v.duration)){const p=waitEv(v,'seeked');v.currentTime=1e9;await p;const q=waitEv(v,'seeked');v.currentTime=0;await q}
    if(!v.videoWidth||!isFinite(v.duration))throw new Error('video o\'qilmadi');
    return v}
  catch(e){URL.revokeObjectURL(v.src);throw e}}
async function seekTo(v,t){if(Math.abs(v.currentTime-t)<1e-3&&v.readyState>=2)return;const p=waitEv(v,'seeked');v.currentTime=t;await p}
// Videodagi odam ko'zgudagidek (mirrored) yozilgan bo'lsa: chap-o'ng almashtiriladi
const mirrorRes=r=>({multiHandLandmarks:(r.multiHandLandmarks||[]).map(h=>h.map(p=>({x:1-p.x,y:p.y,z:p.z}))),
  multiHandedness:(r.multiHandedness||[]).map(x=>({label:x.label==='Left'?'Right':'Left'}))});

/* 1) Kadrlarni o'qish: har bir kadr -> {f (qo'l holati belgilari), fr (harakat ma'lumoti)} yoki null (qo'l yo'q) */
// t0, t1: faqat shu oraliq (soniya) o'qiladi; ko'rsatilmasa, videoning boshidan VT_MAXSEC soniya
async function extractFrames(v,mirror,onProg,t0=0,t1=Math.min(v.duration,VT_MAXSEC)){
  const dur=Math.max(1e-3,t1-t0),out=[];let prev=null;
  for(let t=t0;t<=t1+1e-6;t+=1/VT_FPS){
    if(VT&&VT.cancel)throw new Error('cancel');
    await seekTo(v,Math.min(t,Math.max(0,v.duration-.01)));
    let r=await ENGINE.detect(v);if(mirror)r=mirrorRes(r);
    let L=r.multiHandLandmarks||[];
    if(!L.length){prev=null;out.push(null);onProg((t-t0)/dur);continue}
    // jonli rejimdagi kabi silliqlash (smoothL bilan bir xil)
    if(!prev||prev.length!==L.length)prev=L.map(h=>h.map(p=>({x:p.x,y:p.y,z:p.z})));
    else L.forEach((h,i)=>h.forEach((p,j)=>{const q=prev[i][j];q.x+=.6*(p.x-q.x);q.y+=.6*(p.y-q.y);q.z+=.6*(p.z-q.z)}));
    L=prev;const H=r.multiHandedness||[];
    const hs=L.map((q,i)=>({lm:q,h:H[i]?H[i].label:'Right'})).sort((a,b)=>a.lm[0].x-b.lm[0].x);
    const f=hs.length>1?feat(hs[0].lm,hs[0].h).concat(feat(hs[1].lm,hs[1].h)):feat(hs[0].lm,hs[0].h);
    out.push({f,fr:motionFrame(hs[0].lm,hs[0].h)});onProg((t-t0)/dur)}
  return out}

/* 2a) Qo'l holati: qo'l eng uzoq vaqt qimirlamay turgan qism olinadi */
function stillFrames(frames){
  let ev=0,last=null,run=[],best=[];
  for(const x of frames){
    if(!x){if(run.length>best.length)best=run;run=[];last=null;ev=0;continue}
    ev=.5*ev+.5*(last?Math.hypot(x.fr.x-last.x,x.fr.y-last.y)/x.fr.sc:0);last=x.fr;
    if(ev<S.mv*.5)run.push(x);else{if(run.length>best.length)best=run;run=[]}}
  if(run.length>best.length)best=run;
  return best.length>=6?pickEven(best,40).map(x=>x.f):null}

/* 2b) Harakatli ishora: jonli rejimdagi motion() bilan bir xil qoidalar bo'yicha bo'laklarga ajratiladi */
function motionSegments(frames){
  let mv=false,buf=[],still=0,ev=0,last=null;const segs=[];
  const close=()=>{const seg=buf.slice(0,buf.length-still);if(seg.length>=8)segs.push(seg);mv=false;still=0;ev=0;buf=[]};
  for(const x of frames){
    if(!x){if(mv)close();last=null;ev=0;continue}
    const fr=x.fr,pv=last;last=fr;
    ev=.5*ev+.5*(pv?Math.hypot(fr.x-pv.x,fr.y-pv.y)/fr.sc:0);
    if(!mv){if(ev>S.mv){mv=true;still=0;buf=[pv||fr,fr]}continue}
    buf.push(fr);still=ev<S.mv*.5?still+1:0;
    if(still>=5||buf.length>70)close()}
  if(mv)close();
  if(!segs.length)return null;
  // Asosiy ishora - eng uzun harakat. Qo'lni ko'tarish kabi qisqa "tayyorgarlik" harakatlari tashlanadi.
  const maxLen=Math.max(...segs.map(s=>s.length));
  return segs.filter(s=>s.length>=maxLen*.5).map(desc)}

/* 3) Saqlash */
async function saveFromVideo(l,type,frames){
  const sg=S.signer||'self',ss=uid();
  if(type==='st'){
    const fs=stillFrames(frames);if(!fs)return{ok:false,msg:'qo\'l harakatsiz turgan qism topilmadi ("Harakatli" turini sinab ko\'ring)'};
    const added=fs.map(f=>({id:uid(),l,f,sg,ss}));S.samples=S.samples.concat(added);
    const mine=S.samples.filter(q=>q.l===l&&(q.sg||'self')===sg),removed=mine.length>MAXS?mine.slice(0,mine.length-MAXS):[];
    if(removed.length){const rs=new Set(removed);S.samples=S.samples.filter(q=>!rs.has(q))}
    const rs2=new Set(removed);await saveSamples(added.filter(q=>!rs2.has(q)),removed);
    return{ok:true,msg:added.length+' ta qo\'l holati'}}
  const ds=motionSegments(frames);if(!ds)return{ok:false,msg:'harakat topilmadi ("Qo\'l holati" turini sinab ko\'ring)'};
  const added=ds.map(d=>({id:uid(),l,d,sg,ss}));S.dyn=S.dyn.concat(added);await saveDyn(added,[]);
  return{ok:true,msg:added.length+' ta harakat'}}

async function processVideos(files){
  if(VT){flash('Videolar allaqachon qayta ishlanmoqda.');return}
  const one=$('vtw').value.trim(),type=$('vtt').value,mirror=$('vtm').checked,attach=$('vta').checked;
  if(files.length>1&&one){flash('Bir nechta video tanlanganda so\'z maydonini bo\'sh qoldiring: so\'z fayl nomidan olinadi.');return}
  const jobs=files.map(f=>({f,l:files.length===1&&one?uzNorm(one).trim().replace(/\s+/g,' '):labelFromFile(f.name)}));
  const bad=jobs.filter(j=>!okLabel(j.l)||!/^video\//.test(j.f.type));
  if(bad.length){flash('Yaroqsiz fayl yoki so\'z: '+bad.map(j=>j.f.name).join(', '));return}
  VT={cancel:false};$('vtgo').disabled=true;$('vtx').hidden=false;
  const wasPaused=paused;paused=true;   // kamera yoqilgan bo'lsa, u vaqtincha to'xtab turadi
  const log=[];let okN=0;
  try{
    setTxt('vtmsg','Qo\'l aniqlash modeli yuklanmoqda...');await getEngine();
    for(let i=0;i<jobs.length&&!VT.cancel;i++){const {f,l}=jobs[i];let v=null;
      try{v=await loadVideo(f);
        const frames=await extractFrames(v,mirror,p=>setTxt('vtmsg',(i+1)+' / '+jobs.length+' · "'+l+'" · '+Math.round(p*100)+'%'));
        const seen=frames.filter(Boolean).length;
        if(seen<6){log.push('✗ '+l+': qo\'l deyarli ko\'rinmadi');continue}
        const r=await saveFromVideo(l,type,frames);
        if(r.ok){okN++;if(attach)await putVideo(l.toLowerCase(),f)}
        log.push((r.ok?'✓ ':'✗ ')+l+': '+r.msg+(v.duration>VT_MAXSEC?' (faqat birinchi '+VT_MAXSEC+' soniya)':''))}
      catch(e){if(e.message==='cancel')break;console.warn(e);log.push('✗ '+l+': '+(e.message||'xato'))}
      finally{if(v)URL.revokeObjectURL(v.src)}}}
  catch(e){console.warn(e);log.push('✗ Model yuklanmadi: internetni tekshiring.')}
  finally{const cancelled=VT.cancel;VT=null;paused=wasPaused;$('vtgo').disabled=false;$('vtx').hidden=true;
    $('vtmsg').textContent=(cancelled?'Bekor qilindi. ':'')+okN+' / '+jobs.length+' ta video o\'rgatildi.';
    $('vtlog').innerHTML=log.map(esc).join('<br>');
    if(okN){showVidCount();sgInfo();if(!$('lex').closest('[data-p]').hidden)lex()}}}
$('vtgo').onclick=()=>$('vtf').click();
$('vtf').onchange=e=>{const fs=[...e.target.files];e.target.value='';if(fs.length)processVideos(fs)};
$('vtx').onclick=()=>{if(VT)VT.cancel=true};
