/* ---------- Tana nuqtalari (pose): qo'l tananing QAYERIDA ----------
   Ko'p ishoralar qo'l shakli bir xil, faqat joyi bilan farq qiladi (ko'krak oldida, bosh yonida, iyak ostida).
   Qo'l nuqtalari buni bilmaydi: ular faqat barmoqlarning bir-biriga nisbatan holatini ko'radi.

   Yechim: MediaPipe PoseLandmarker (lite, ~5 MB) yelkalarni topadi. Qo'l kaftining markazi (9-nuqta)
   yelkalar o'rtasiga nisbatan, yelka kengligi birligida o'lchanadi: 2 ta son har bir qo'l uchun.
     x: tana o'rtasidan yon tomonga (chapaqaylar uchun ko'zgudagidek, qo'l nuqtalari kabi)
     y: yelka chizig'idan pastga (+) yoki tepaga (-): bosh atrofi taxminan -1, ko'krak +0.5
   Tana sekin qimirlaydi, shuning uchun model kamdan-kam ishlaydi: eng ko'pi soniyasiga 4 marta, sekin
   telefonda esa kamroq (tana modeli ish vaqtining ~20% idan ko'pini olmaydi). Qo'l tanish deyarli sekinlashmaydi.

   Ixtiyoriy (Sozlamalar), boshida o'chiq. Tasvir hech qayerga yuborilmaydi, faqat shu 2 ta son saqlanadi. */
const POSE_URL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
SRI[POSE_URL]='sha256-WZKeHR7pUodzXd2DOxnPSsRtKbx6/du/Z1PEWWkNV0o=';   // js/engine.js: tashqi fayllar yaxlitligi
const POSE={lm:null,t:0,last:0,eng:null,loading:null,every:250,cost:0};
const POSE_W=.5;      // eski usulda joy farqining og'irligi (1 yelka kengligi farqi = 0.5 masofa)
const POSE_MISS=.15;  // namunada joy yozilmagan bo'lsa qo'shiladigan o'rtacha jarima

async function makePoseEngine(){
  const[{tv,files},model]=await Promise.all([tasksLib(),trusted(POSE_URL)]);
  let pl=null,err;
  for(const delegate of['GPU','CPU']){
    try{pl=await tv.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate},runningMode:'VIDEO',
      numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});break}
    catch(e){err=e}}
  if(!pl)throw err;
  let lastTs=0;
  return{detect(video){const ts=Math.max(performance.now(),lastTs+1);lastTs=ts;
      const r=pl.detectForVideo(video,ts);return r.landmarks&&r.landmarks[0]||null},
    close(){try{pl.close()}catch(e){}}}}

function poseEnsure(){
  if(!S.pose||POSE.eng)return Promise.resolve(POSE.eng);
  if(POSE.loading)return POSE.loading;
  POSE.loading=makePoseEngine().then(e=>{POSE.eng=e;return e}).catch(e=>{console.warn('Tana modeli:',e);
      S.pose=false;$('pse').checked=false;saveSet();
      flash('Tana nuqtalari modeli yuklanmadi (internet yo\'q yoki brauzer qo\'llamaydi). Ilova faqat qo\'l nuqtalari bilan ishlayveradi.');return null})
    .finally(()=>{POSE.loading=null});
  return POSE.loading}

// Kamera har kadrda chaqiradi. Tana modeli bir marta qancha vaqt olsa, keyingisigacha shuning 4 barobari kutiladi
// (250 ms dan 1,5 soniyagacha): shunda u ish vaqtining ~20% idan ko'pini olmaydi
function poseTick(video,now){
  if(!S.pose||!POSE.eng||now-POSE.last<POSE.every)return;
  POSE.last=now;
  try{POSE.lm=POSE.eng.detect(video);POSE.t=now}catch(e){console.warn(e)}
  const c=performance.now()-now;POSE.cost=POSE.cost?POSE.cost*.7+c*.3:c;
  POSE.every=Math.min(1500,Math.max(250,POSE.cost*4))}
// Oxirgi topilgan tana nuqtalari, agar eskirmagan bo'lsa (keyingi yangilanish kechiksa ham)
function poseFresh(){return S.pose&&POSE.lm&&performance.now()-POSE.t<Math.max(700,POSE.every*2.5)?POSE.lm:null}

/* Qo'l kaftining yelkalarga nisbatan joyi: [x, y]. Yelkalar ko'rinmasa: null */
function bodyLoc(lm,hand,P=poseFresh()){
  if(!P)return null;const a=P[11],b=P[12];
  if(!a||!b||(a.visibility??1)<.5||(b.visibility??1)<.5)return null;
  const s=Math.hypot(a.x-b.x,a.y-b.y);if(s<.05)return null;
  const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,m=hand==='Left'?-1:1,p=lm[9];
  return[m*(p.x-cx)/s,(p.y-cy)/s]}
// Bir yoki ikki qo'l uchun (qo'l nuqtalari bilan bir xil tartibda); bitta qo'lning joyi topilmasa: null
function bodyLocs(hs){const out=[];for(const h of hs){const p=bodyLoc(h.lm,h.h);if(!p)return null;out.push(...p)}return out}
const okLoc=(p,len)=>Array.isArray(p)&&p.length===len/63*2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<20);
function locDist(a,b){let t=0;for(let i=0;i<a.length;i++){const d=a[i]-b[i];t+=d*d}return Math.sqrt(t/(a.length/2))}

// Skelet yoqilgan bo'lsa: yelkalar, qo'llar (tirsakkacha) va burun ko'rsatiladi
function poseDraw(ctx,W,H){const P=poseFresh();if(!P||!S.skel)return;
  ctx.lineWidth=3;ctx.strokeStyle='#22d3ee';ctx.beginPath();
  for(const[a,b]of[[11,12],[11,13],[13,15],[12,14],[14,16]]){if((P[a].visibility??1)<.5||(P[b].visibility??1)<.5)continue;
    ctx.moveTo(P[a].x*W,P[a].y*H);ctx.lineTo(P[b].x*W,P[b].y*H)}
  ctx.stroke();ctx.fillStyle='#22d3ee';ctx.beginPath();ctx.arc(P[0].x*W,P[0].y*H,5,0,7);ctx.fill()}

$('pse').onchange=e=>{S.pose=e.target.checked;
  if(S.pose){if(S.running)poseEnsure();flash('Tana nuqtalari yoqildi. Yelkalaringiz kadrga tushsin (kameradan sal uzoqroq turing). Eski ishoralarni qayta yozsangiz, joy ham hisobga olinadi.')}
  else POSE.lm=null};
