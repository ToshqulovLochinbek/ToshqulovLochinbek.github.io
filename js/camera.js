/* ---------- Kamera ---------- */
const v=$('v'),cv=$('c'),ctx=cv.getContext('2d');let stream=null,raf=0,busy=false,paused=false;
const CON=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

/* Tezlik boshqaruvi (adaptive FPS):
   - kadrlar orasida kamida PERF.ms millisekund kutiladi (telefonda ~15 FPS, kompyuterda ~30 FPS)
   - bitta kadrni qayta ishlash sekin bo'lsa, oraliq avtomatik uzayadi, tez bo'lsa qisqaradi */
const PERF={min:IS_MOBILE?66:33,max:160,ms:IS_MOBILE?66:33,avg:0,last:0,n:0,t0:0,fps:0};
function tunePerf(cost){
  PERF.avg=PERF.avg?PERF.avg*.9+cost*.1:cost;
  if(PERF.avg>PERF.ms*.8)PERF.ms=Math.min(PERF.max,PERF.ms+8);
  else if(PERF.avg<PERF.ms*.4)PERF.ms=Math.max(PERF.min,PERF.ms-4);
  PERF.n++;const now=performance.now();
  if(now-PERF.t0>=1000){PERF.fps=Math.round(PERF.n*1000/(now-PERF.t0));PERF.n=0;PERF.t0=now;
    setTxt('fps',S.fps?PERF.fps+' FPS · '+Math.round(PERF.avg)+' ms · '+(ENGINE?ENGINE.name:''):'')}}

function draw(list){
  // canvas o'lchami faqat o'zgarganda belgilanadi (har kadrda qayta yaratilmaydi)
  if(cv.width!==v.videoWidth||cv.height!==v.videoHeight){cv.width=v.videoWidth;cv.height=v.videoHeight}
  ctx.clearRect(0,0,cv.width,cv.height);if(list&&S.skel)list.forEach(drawOne);poseDraw(ctx,cv.width,cv.height)}
function drawOne(lm){
  if(!lm||!S.skel)return;const W=cv.width,H=cv.height;ctx.lineWidth=3;ctx.strokeStyle='#ffb703';ctx.fillStyle='#fff';
  ctx.beginPath();for(const [a,b] of CON){ctx.moveTo(lm[a].x*W,lm[a].y*H);ctx.lineTo(lm[b].x*W,lm[b].y*H)}ctx.stroke();
  ctx.beginPath();for(const p of lm){ctx.moveTo(p.x*W+4,p.y*H);ctx.arc(p.x*W,p.y*H,4,0,7)}ctx.fill()}
function onRes(r){const L=smoothL(r.multiHandLandmarks||[]);draw(L);const lm=L[0];
  if(!lm){M.mv=false;M.buf=[];M.last=null;M.ev=0;hist.length=0;stabilize(null,0);setTxt('st','Qo\'l ko\'rinmayapti');return}
  setTxt('st',L.length+' qo\'l aniqlandi'+(S.pose?(poseFresh()?' · tana ✓':' · tana ko\'rinmayapti'):''));
  const H=r.multiHandedness||[];const hs=L.map((q,i)=>({lm:q,h:H[i]?H[i].label:'Right'})).sort((a,b)=>a.lm[0].x-b.lm[0].x);const f=hs.length>1?feat(hs[0].lm,hs[0].h).concat(feat(hs[1].lm,hs[1].h)):feat(lm,hs[0].h);
  const p=S.pose?bodyLocs(hs):null;
  if(rec){rec.n++;rec.buf.push(f);rec.pb.push(p);rec.q.push(handQ(hs[0].lm));return}
  {const mv=motion(hs[0].lm,hs[0].h);if(mv||S.dr){hist.length=0;stabilize(null,0);setTxt('cur',mv?'Harakat aniqlanmoqda...':'Harakatli ishora yozilmoqda');return}}
  fixFrame(f,p);
  stabilize(vote(classify(f,lm,hs.length,p)),performance.now())}

// requestVideoFrameCallback: faqat kameradan YANGI kadr kelganda chaqiriladi (bo'sh ishlamaydi)
const hasRVFC='requestVideoFrameCallback' in HTMLVideoElement.prototype;
function schedule(){if(!S.running)return;raf=hasRVFC?v.requestVideoFrameCallback(loop):requestAnimationFrame(loop)}
// Bitta kadrdagi xato zarar qilmaydi, lekin ketma-ket xatolar tanish ishlamayotganini bildiradi: jim yutilmaydi, aytiladi
let loopErr=0;
function loopFail(e){if(++loopErr===5)flash('Ishorani tanishda xato: '+(e&&e.message||e)+'. Sahifani yangilang; takrorlansa, Sozlamalar → Fikr bildirish orqali yozing.')}
async function loop(){
  if(!S.running)return;
  const now=performance.now();
  if(!paused&&!busy&&ENGINE&&v.readyState>=2&&now-PERF.last>=PERF.ms){
    busy=true;PERF.last=now;
    try{const r=await ENGINE.detect(v);poseTick(v,performance.now());if(S.running)onRes(r);loopErr=0}
    catch(e){console.warn(e);loopFail(e)}
    tunePerf(performance.now()-now);busy=false}
  schedule()}
function cancelLoop(){if(hasRVFC&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(raf);cancelAnimationFrame(raf)}

$('go').onclick=async()=>{
  $('go').disabled=true;
  try{setTxt('st','Kamera yoqilmoqda...');
    // Telefonda kichikroq o'lcham: qo'l aniqlash uchun yetarli, lekin 2 barobar tez
    const size=IS_MOBILE?{width:{ideal:480},height:{ideal:360}}:{width:{ideal:640},height:{ideal:480}};
    stream=await navigator.mediaDevices.getUserMedia({video:{...size,frameRate:{ideal:30,max:30},facingMode:'user'},audio:false});
    v.srcObject=stream;await v.play();$('ph').hidden=true;
    setTxt('st','Model yuklanmoqda...');
    await Promise.all([getEngine(),poseEnsure()]);
    if(!stream)return;   // yuklanayotganda "To'xtatish" bosilgan bo'lsa
    PERF.ms=PERF.min;PERF.avg=0;PERF.t0=performance.now();PERF.n=0;
    S.running=true;$('go').hidden=true;$('stop').hidden=false;schedule()
  }catch(e){console.warn(e);
    const cam=e&&(e.name==='NotAllowedError'||e.name==='NotFoundError'||e.name==='NotReadableError'||e.name==='OverconstrainedError');
    stopCamera();setTxt('st',cam?'Kamera xatosi':'Model yuklanmadi');
    flash(cam?'Kameraga ruxsat bering (brauzer manzil satridagi qulf belgisi) va sahifani https yoki localhost orqali oching.'
             :'Qo\'l aniqlash modeli yuklanmadi. Internetni tekshiring va sahifani yangilang.')}
  finally{$('go').disabled=false}};
function stopCamera(){S.running=false;cancelLoop();if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;v.srcObject=null;
  busy=false;paused=false;cancelCapture();if(tst){clearTimeout(tst.t);tst=null;$('tsr').innerHTML=''}
  M.mv=false;M.buf=[];M.last=null;M.ev=0;hist.length=0;prevL=null;stabilize(null,0);setTxt('fps','');
  $('go').hidden=false;$('stop').hidden=true;$('ph').hidden=false;setTxt('st','Kamera o\'chiq');ctx.clearRect(0,0,cv.width,cv.height)}
$('stop').onclick=stopCamera;
// Ilova fonga o'tsa (boshqa ilova ochilsa) - qayta ishlash to'xtaydi, batareya tejaladi.
// Qaytganda avtomatik davom etadi.
document.addEventListener('visibilitychange',()=>{
  if(!stream)return;paused=document.hidden;stream.getVideoTracks().forEach(t=>t.enabled=!paused);
  if(paused){cancelCapture();hist.length=0;prevL=null;stabilize(null,0)}
  else if(S.running){cancelLoop();schedule()}});
/* ---------- Harakatli ishoralar ---------- */
const M={buf:[],ev:0,mv:false,still:0,last:null};
// Bitta kadrdan harakat uchun ma'lumot: bilak joyi, qo'l kattaligi va barmoq uchlari (videodan o'rgatishda ham ishlatiladi)
function motionFrame(lm,h){const w=lm[0],sc=Math.hypot(w.x-lm[9].x,w.y-lm[9].y)||.1,m=h==='Left'?-1:1;
  return{x:w.x,y:w.y,sc,m,s:[4,8,12,16,20].flatMap(t=>[m*(lm[t].x-w.x)/sc,(lm[t].y-w.y)/sc])}}
function motion(lm,h){
  const fr=motionFrame(lm,h);
  const pv=M.last;M.last=fr;
  M.ev=.5*M.ev+.5*(pv?Math.hypot(fr.x-pv.x,fr.y-pv.y)/fr.sc:0);
  if(!M.mv){if(M.ev>S.mv){M.mv=true;M.still=0;M.buf=[pv||fr,fr]}return M.mv}
  M.buf.push(fr);M.still=M.ev<S.mv*.5?M.still+1:0;
  if(M.still>=5||M.buf.length>70){const seg=M.buf.slice(0,M.buf.length-M.still);M.mv=false;M.still=0;M.ev=0;M.buf=[];if(seg.length>=8)segment(seg)}
  return M.mv}
function desc(seg){const N=12,sc=seg.reduce((a,f)=>a+f.sc,0)/seg.length,o=seg[0],d=[];
  for(let i=0;i<N;i++){const f=seg[Math.round(i*(seg.length-1)/(N-1))];d.push(f.m*(f.x-o.x)/sc,(f.y-o.y)/sc,...f.s.map(x=>x*.5))}return d}
const distD=(a,b)=>{let t=0;for(let i=0;i<a.length;i++){const e=a[i]-b[i];t+=e*e}return Math.sqrt(t/12)};
// Yozilgan harakat faqat bazaga saqlangandan keyin hisobga olinadi
async function segSave(r,q){
  if(!await addDyn([q])){if(S.dr===r)S.dr=null;$('recmsg').textContent=NOSAVE;return}
  r.n++;
  if(r.n>=r.max){if(S.dr===r)S.dr=null;$('recmsg').textContent='"'+r.l+'" harakatli ishorasi saqlandi.'}
  else if(S.dr===r)$('recmsg').textContent='Yozildi '+r.n+'/'+r.max+'. To\'xtab, yana takrorlang.'}
function segment(seg){const d=desc(seg),r=S.dr;
  if(r){segSave(r,{id:uid(),l:r.l,d,sg:r.sg||S.signer||'self',ss:r.ss});return}
  // eski usul + (tanlangan bo'lsa) neyron model: js/nn.js
  const l=classifyDynFull(S.dyn,nnActive('dyn'),d);
  if(l){addWord(l);if(typeof fixNote==='function')fixNote('dyn',S.words[S.words.length-1],d);notifyHit()}}
$('rdyn').onclick=()=>{const l=readLabel();if(!l)return;
  if(!S.running){$('recmsg').textContent='Avval kamerani yoqing.';return}
  S.dr={l,n:0,max:6,ss:uid(),sg:S.signer||'self'};$('recmsg').textContent='Ishorani to\'xtab-to\'xtab 6 marta bajaring: 0/6';
  setTimeout(()=>{if(S.dr&&S.dr.l===l){S.dr=null;$('recmsg').textContent='Vaqt tugadi, qayta urinib ko\'ring.'}},25000)};

/* ---------- Silliqlash ---------- */
let prevL=null;
function smoothL(L){if(!L.length){prevL=null;return L}
  if(!prevL||prevL.length!==L.length){prevL=L.map(h=>h.map(p=>({x:p.x,y:p.y,z:p.z})));return prevL}
  L.forEach((h,i)=>h.forEach((p,j)=>{const q=prevL[i][j];q.x+=.6*(p.x-q.x);q.y+=.6*(p.y-q.y);q.z+=.6*(p.z-q.z)}));return prevL}

