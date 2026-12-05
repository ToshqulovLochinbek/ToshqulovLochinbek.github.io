/* ---------- Qo'l aniqlash dvigateli (engine) ----------
   1-urinish: MediaPipe Tasks HandLandmarker, GPU orqali (eng tez)
   2-urinish: HandLandmarker, CPU orqali
   3-urinish: eski @mediapipe/hands kutubxonasi (eski brauzerlar uchun zaxira)

   Har uch variant ham bir xil natija qaytaradi:
   { multiHandLandmarks: [[{x,y,z} x 21], ...], multiHandedness: [{label:'Left'|'Right'}, ...] }

   MUHIM, chap/o'ng qo'l: eski kutubxona tasvirni "ko'zgudagidek" (mirrored) deb hisoblaydi.
   HandLandmarker esa qo'lni odamning o'z nuqtai nazaridan nomlaydi. Bitta kadrda ular
   TESKARI javob beradi. Saqlangan namunalar eski usulda yozilgani uchun HandLandmarker
   javobini eski usulga o'giramiz (SWAP_TASKS_HAND). Shunda eski namunalar ishlayveradi. */
const TASKS_URL='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0';
const HAND_MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const LEGACY_URL='https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/';
const SWAP_TASKS_HAND=true;
const IS_MOBILE=matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad/i.test(navigator.userAgent);
const DET_OPT={numHands:2,det:.6,track:.6};

async function makeTasksEngine(delegate){
  const tv=await import(TASKS_URL+'/vision_bundle.mjs');
  const files=await tv.FilesetResolver.forVisionTasks(TASKS_URL+'/wasm');
  const hl=await tv.HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:HAND_MODEL,delegate},
    runningMode:'VIDEO',numHands:DET_OPT.numHands,
    minHandDetectionConfidence:DET_OPT.det,minHandPresenceConfidence:DET_OPT.det,minTrackingConfidence:DET_OPT.track});
  let lastTs=0;
  const swap=l=>SWAP_TASKS_HAND?(l==='Left'?'Right':'Left'):l;
  return{name:'HandLandmarker ('+delegate+')',
    detect(video){
      const ts=Math.max(performance.now(),lastTs+1);lastTs=ts;   // vaqt doim o'sib borishi shart
      const r=hl.detectForVideo(video,ts);
      return{multiHandLandmarks:r.landmarks||[],
        multiHandedness:(r.handedness||r.handednesses||[]).map(c=>({label:swap(c&&c[0]?c[0].categoryName:'Right')}))}},
    close(){try{hl.close()}catch(e){}}}}

function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
async function makeLegacyEngine(){
  if(typeof Hands==='undefined')await loadScript(LEGACY_URL+'hands.js');
  const h=new Hands({locateFile:f=>LEGACY_URL+f});
  h.setOptions({maxNumHands:DET_OPT.numHands,modelComplexity:IS_MOBILE?0:1,minDetectionConfidence:DET_OPT.det,minTrackingConfidence:DET_OPT.track});
  let last=null;h.onResults(r=>last=r);
  await h.initialize();
  return{name:'Hands (eski)',
    async detect(video){last=null;await h.send({image:video});
      const r=last||{};return{multiHandLandmarks:r.multiHandLandmarks||[],multiHandedness:(r.multiHandedness||[]).map(x=>({label:x.label}))}},
    close(){try{h.close()}catch(e){}}}}

// Dvigatel bir marta yaratiladi va kamera qayta yoqilganda qayta ishlatiladi (xotira tejaladi)
let ENGINE=null,enginePromise=null;
function getEngine(){
  if(ENGINE)return Promise.resolve(ENGINE);
  if(enginePromise)return enginePromise;
  enginePromise=(async()=>{
    const tries=[()=>makeTasksEngine('GPU'),()=>makeTasksEngine('CPU'),makeLegacyEngine];
    let err;for(const t of tries){try{ENGINE=await t();return ENGINE}catch(e){err=e;console.warn('Dvigatel ishlamadi:',e)}}
    throw err})().finally(()=>enginePromise=null);
  return enginePromise}
