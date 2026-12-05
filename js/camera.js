/* ---------- Kamera va MediaPipe ---------- */
const v=$('v'),cv=$('c'),ctx=cv.getContext('2d');let hands=null,stream=null,raf=0,busy=false;
const CON=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function draw(list){cv.width=v.videoWidth;cv.height=v.videoHeight;ctx.clearRect(0,0,cv.width,cv.height);if(list&&S.skel)list.forEach(drawOne)}
function drawOne(lm){
  if(!lm||!S.skel)return;const W=cv.width,H=cv.height;ctx.lineWidth=3;ctx.strokeStyle='#ffb703';ctx.fillStyle='#fff';
  CON.forEach(([a,b])=>{ctx.beginPath();ctx.moveTo(lm[a].x*W,lm[a].y*H);ctx.lineTo(lm[b].x*W,lm[b].y*H);ctx.stroke()});
  lm.forEach(p=>{ctx.beginPath();ctx.arc(p.x*W,p.y*H,4,0,7);ctx.fill()})}
function onRes(r){const L=smoothL(r.multiHandLandmarks||[]);draw(L);const lm=L[0];
  if(!lm){M.mv=false;M.buf=[];M.last=null;M.ev=0;hist.length=0;stabilize(null,0);$('st').textContent='Qo\'l ko\'rinmayapti';return}
  $('st').textContent=L.length+' qo\'l aniqlandi';
  const H=r.multiHandedness||[];const hs=L.map((q,i)=>({lm:q,h:H[i]?H[i].label:'Right'})).sort((a,b)=>a.lm[0].x-b.lm[0].x);const f=hs.length>1?feat(hs[0].lm,hs[0].h).concat(feat(hs[1].lm,hs[1].h)):feat(lm,hs[0].h);
  if(rec){rec.n++;rec.buf.push(f);return}
  {const mv=motion(hs[0].lm,hs[0].h);if(mv||S.dr){hist.length=0;stabilize(null,0);$('cur').textContent=mv?'Harakat aniqlanmoqda...':'Harakatli ishora yozilmoqda';return}}
  stabilize(vote(classify(f,lm,hs.length)),performance.now())}
async function loop(){if(!S.running)return;
  if(!busy&&v.readyState>=2){busy=true;try{await hands.send({image:v})}catch(e){}busy=false}
  raf=requestAnimationFrame(loop)}
$('go').onclick=async()=>{
  if(typeof Hands==='undefined'){flash('Kutubxona yuklanmadi. Internetni tekshiring va sahifani yangilang.');return}
  try{$('st').textContent='Yuklanmoqda...';
    stream=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,facingMode:'user'},audio:false});
    v.srcObject=stream;await v.play();$('ph').hidden=true;
    if(hands){try{hands.close()}catch(x){}hands=null}
    hands=new Hands({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/'+f});
    hands.setOptions({maxNumHands:2,modelComplexity:1,minDetectionConfidence:.6,minTrackingConfidence:.6});
    hands.onResults(onRes);S.running=true;$('go').hidden=true;$('stop').hidden=false;loop()
  }catch(e){$('st').textContent='Kamera xatosi';flash('Kameraga ruxsat bering (brauzer manzil satridagi qulf belgisi) va sahifani https yoki localhost orqali oching.')}};
$('stop').onclick=()=>{S.running=false;cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
  if(hands){try{hands.close()}catch(x){}hands=null}busy=false;cancelCapture();if(tst){clearTimeout(tst.t);tst=null;$('tsr').innerHTML=''}
  M.mv=false;M.buf=[];M.last=null;M.ev=0;hist.length=0;prevL=null;stabilize(null,0);
  $('go').hidden=false;$('stop').hidden=true;$('ph').hidden=false;$('st').textContent='Kamera o\'chiq';ctx.clearRect(0,0,cv.width,cv.height)};
/* ---------- Harakatli ishoralar ---------- */
const M={buf:[],ev:0,mv:false,still:0,last:null};
function motion(lm,h){
  const w=lm[0],sc=Math.hypot(w.x-lm[9].x,w.y-lm[9].y)||.1,m=h==='Left'?-1:1;
  const fr={x:w.x,y:w.y,sc,m,s:[4,8,12,16,20].flatMap(t=>[m*(lm[t].x-w.x)/sc,(lm[t].y-w.y)/sc])};
  const pv=M.last;M.last=fr;
  M.ev=.5*M.ev+.5*(pv?Math.hypot(fr.x-pv.x,fr.y-pv.y)/sc:0);
  if(!M.mv){if(M.ev>S.mv){M.mv=true;M.still=0;M.buf=[pv||fr,fr]}return M.mv}
  M.buf.push(fr);M.still=M.ev<S.mv*.5?M.still+1:0;
  if(M.still>=5||M.buf.length>70){const seg=M.buf.slice(0,M.buf.length-M.still);M.mv=false;M.still=0;M.ev=0;M.buf=[];if(seg.length>=8)segment(seg)}
  return M.mv}
function desc(seg){const N=12,sc=seg.reduce((a,f)=>a+f.sc,0)/seg.length,o=seg[0],d=[];
  for(let i=0;i<N;i++){const f=seg[Math.round(i*(seg.length-1)/(N-1))];d.push(f.m*(f.x-o.x)/sc,(f.y-o.y)/sc,...f.s.map(x=>x*.5))}return d}
const distD=(a,b)=>{let t=0;for(let i=0;i<a.length;i++){const e=a[i]-b[i];t+=e*e}return Math.sqrt(t/12)};
function segment(seg){const d=desc(seg),r=S.dr;
  if(r){S.dyn.push({l:r.l,d});r.n++;saveD();
    if(r.n>=r.max){S.dr=null;$('recmsg').textContent='"'+r.l+'" harakatli ishorasi saqlandi.'}else $('recmsg').textContent='Yozildi '+r.n+'/'+r.max+'. To\'xtab, yana takrorlang.';return}
  const sc={};S.dyn.forEach(q=>(sc[q.l]=sc[q.l]||[]).push(distD(d,q.d)));let b=null,sd=null;
  for(const l in sc){const a=sc[l].sort((x,y)=>x-y),m=a.slice(0,3).reduce((x,y)=>x+y,0)/Math.min(3,a.length);
    if(!b||m<b.d){sd=b;b={l,d:m}}else if(!sd||m<sd.d)sd={l,d:m}}
  if(b&&b.d<=S.thr*1.4&&!(sd&&b.d/sd.d>.9))addWord(b.l)}
$('rdyn').onclick=()=>{const l=readLabel();if(!l)return;
  if(!l){$('recmsg').textContent='Avval ishora ma\'nosini yozing.';return}
  if(!S.running){$('recmsg').textContent='Avval kamerani yoqing.';return}
  S.dr={l,n:0,max:6};$('recmsg').textContent='Ishorani to\'xtab-to\'xtab 6 marta bajaring: 0/6';
  setTimeout(()=>{if(S.dr&&S.dr.l===l){S.dr=null;$('recmsg').textContent='Vaqt tugadi, qayta urinib ko\'ring.'}},25000)};

/* ---------- Silliqlash ---------- */
let prevL=null;
function smoothL(L){if(!L.length){prevL=null;return L}
  if(!prevL||prevL.length!==L.length){prevL=L.map(h=>h.map(p=>({x:p.x,y:p.y,z:p.z})));return prevL}
  L.forEach((h,i)=>h.forEach((p,j)=>{const q=prevL[i][j];q.x+=.6*(p.x-q.x);q.y+=.6*(p.y-q.y);q.z+=.6*(p.z-q.z)}));return prevL}

