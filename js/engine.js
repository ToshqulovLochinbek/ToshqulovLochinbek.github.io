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

/* ---------- Tashqi fayllar yaxlitligi (integrity) ----------
   Kutubxona va modellar boshqa saytlardan keladi. U yerda fayl almashtirib qo'yilsa, begona kod ilovaning ichida,
   kamera va ma'lumotlaringiz yonida ishlab ketardi. Shuning uchun har bir faylning SHA-256 izi shu yerda turadi:
   brauzer faylni olgach izni solishtiradi, mos kelmasa faylni rad etadi va kamera yoqilmaydi.
   Ro'yxatda yo'q fayl umuman yuklanmaydi. Versiyani o'zgartirsangiz, izlarni ham yangilang: npm run check:cdn */
const SRI={
  [TASKS_URL+'/vision_bundle.mjs']:'sha256-P6/YbVcWMLOcoE25tMhueLCM7lqt6IlvZ+atyAbAWPY=',
  [TASKS_URL+'/wasm/vision_wasm_internal.js']:'sha256-Y8zaYmeOE9UHDWOOBnQGcXwpmm5yk2l518bvxK6cJy0=',
  [TASKS_URL+'/wasm/vision_wasm_internal.wasm']:'sha256-wXw4W/wAAIUtrPNQ+SwZoOS8NTwuF9lqhmJZvJ9o/o4=',
  [HAND_MODEL]:'sha256-+8KjAIDDxVcJO13fwzRpgTLrNBBEzO4yLM+LzzYHzeE=',
  [LEGACY_URL+'hands.js']:'sha256-poshyVU9YUOE9/RZYi5G4C48nP33OSkVovodYV4zhHM=',
  [LEGACY_URL+'hands_solution_packed_assets_loader.js']:'sha256-0FwHOmKgyNLSHBi8jxWEJOzgB46gCmNulScIOxDKHhc=',
  [LEGACY_URL+'hands_solution_packed_assets.data']:'sha256-vc57Zr/Fs5uoakd3XJjgsYb+c/gwjCJ5+FKvTIn/30I=',
  [LEGACY_URL+'hands_solution_simd_wasm_bin.js']:'sha256-dyAXLgd1Y25klV+xCRlYyClOAaoQDDJytZsqVDwCjLU=',
  [LEGACY_URL+'hands_solution_simd_wasm_bin.wasm']:'sha256-eO9+uG68ZCSsBrE/ibmh/AH/NeB1ION96YiHz4jAZlM=',
  [LEGACY_URL+'hands_solution_wasm_bin.js']:'sha256-Lh+qmWWof0ljFuhXMcQb3h2bB91Ej2zTD1wiYrzTXik=',
  [LEGACY_URL+'hands_solution_wasm_bin.wasm']:'sha256-TnDq+AY+DprBDmgtnWtVwI0HiPCo1Jkl4uSEY2Um4Vc=',
  [LEGACY_URL+'hands.binarypb']:'sha256-q3bEIV/KmcwtsbWIXLg5jSEOWevmhSRfcuaStLWEIeQ=',
  [LEGACY_URL+'hand_landmark_full.tflite']:'sha256-jAJogsnsBZzg+OdSZr7lqaI8NBpA4AAN91U3TT0bm2g=',
  [LEGACY_URL+'hand_landmark_lite.tflite']:'sha256-1/3orBH4zgP4Zjd1v8Mj9PyfKjgGK09O+hQodO9bKkg='};
// Keshdagi nusxa buzilgan bo'lsa, o'chiriladi (aks holda kamera har safar yiqilardi)
async function dropBadCache(url,integrity){if(!('caches' in window))return;
  for(const k of(await caches.keys()).filter(k=>k.startsWith('ishora-'))){const c=await caches.open(k),r=await c.match(url);if(!r)continue;
    const h=new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()));
    if('sha256-'+btoa(String.fromCharCode(...h))!==integrity)await c.delete(url)}}
// Faylni olib, izini tekshiradi va mazmunini (ArrayBuffer) qaytaradi
async function trusted(url){
  const integrity=SRI[url];if(!integrity)throw new Error('Ro\'yxatda yo\'q tashqi fayl: '+url);
  const get=cache=>fetch(url,{integrity,cache,mode:'cors',credentials:'omit'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()});
  try{return await get('default')}
  catch(e){await dropBadCache(url,integrity).catch(()=>{});return get('reload').catch(()=>{throw new Error('Fayl yuklanmadi yoki izi mos kelmadi: '+url.split('/').pop())})}}
/* Kutubxonaga fayl manzili emas, TEKSHIRILGAN MAZMUNI beriladi (blob: manzil). Shunda "tekshirilgan" va "ishga tushgan" fayl
   doim bitta narsa bo'ladi, CSP esa (index.html) begona saytdan to'g'ridan-to'g'ri dastur yuklashni butunlay taqiqlaydi */
const TRUSTED=new Map();   // manzil -> Promise<blob: manzil>
const mimeOf=u=>/\.m?js$/.test(u)?'text/javascript':/\.wasm$/.test(u)?'application/wasm':'application/octet-stream';
function trustedURL(url){
  if(!TRUSTED.has(url))TRUSTED.set(url,trusted(url).then(b=>URL.createObjectURL(new Blob([b],{type:mimeOf(url)}))).catch(e=>{TRUSTED.delete(url);throw e}));
  return TRUSTED.get(url)}

// MediaPipe Tasks kutubxonasi: qo'l va tana modellari uchun umumiy, bir marta yuklanadi
let TASKS=null;
const tasksLib=()=>TASKS||(TASKS=(async()=>{
  const wasm=TASKS_URL+'/wasm/vision_wasm_internal';
  const[tv,wasmLoaderPath,wasmBinaryPath]=await Promise.all([trustedURL(TASKS_URL+'/vision_bundle.mjs').then(u=>import(u)),trustedURL(wasm+'.js'),trustedURL(wasm+'.wasm')]);
  return{tv,files:{wasmLoaderPath,wasmBinaryPath}}})().catch(e=>{TASKS=null;throw e}));

async function makeTasksEngine(delegate){
  const[{tv,files},model]=await Promise.all([tasksLib(),trusted(HAND_MODEL)]);
  const hl=await tv.HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate},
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

function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
// Brauzer SIMD'ni biladimi: eski kutubxona ham aynan shu kichik modul bilan tekshirib, kerakli faylni tanlaydi
const hasSimd=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,9,1,7,0,65,0,253,15,26,11]))}catch(e){return false}};
async function makeLegacyEngine(){
  const bin='hands_solution_'+(hasSimd()?'simd_':'')+'wasm_bin',need=['hands_solution_packed_assets_loader.js','hands_solution_packed_assets.data',
    bin+'.js',bin+'.wasm','hands.binarypb','hand_landmark_'+(IS_MOBILE?'lite':'full')+'.tflite'];
  const urls=new Map(await Promise.all(need.map(async f=>[f,await trustedURL(LEGACY_URL+f)])));
  if(typeof Hands==='undefined')await loadScript(await trustedURL(LEGACY_URL+'hands.js'));
  const h=new Hands({locateFile:f=>{if(!urls.has(f))throw new Error('Tekshirilmagan fayl: '+f);return urls.get(f)}});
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
