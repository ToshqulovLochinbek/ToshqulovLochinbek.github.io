/* ---------- Ilova serveri (ixtiyoriy) ----------
   Server (server/ papkasi, Cloudflare Worker) maxfiy kalitlarni o'zida saqlaydi:
     /health    -> {tts:true|false, sentence:true|false}  - qaysi xizmatlar yoqilgan
     /tts       -> Azure o'zbekcha neyron ovozi (kalit brauzerga hech qachon kelmaydi)
     /sentence  -> ishoralar ketma-ketligidan AI yordamida tabiiy gap
   Server ko'rsatilmasa yoki ishlamasa, ilova avvalgidek ishlayveradi (qurilma ovozi, qoidalar bilan gap). */
const SRV={ok:false,tts:false,sentence:false,checking:null};
const srvBase=()=>String(S.server||'').trim().replace(/\/+$/,'');
/* Faqat Cloudflare Worker manzili. index.html dagi himoya qoidasi (CSP, connect-src) boshqa saytlarga ulanishni baribir to'xtatadi.
   O'z domeningizni ishlatmoqchi bo'lsangiz, ikkala joyga ham qo'shing */
const SRV_URL_MSG='Manzil https://….workers.dev ko\'rinishida bo\'lishi kerak.';
function okServerUrl(u){try{const x=new URL(u);return x.protocol==='https:'&&x.hostname.endsWith('.workers.dev')&&!x.port&&!x.username&&!x.password}catch(e){return false}}

function srvFetch(path,body,timeout=15000){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),timeout);
  return fetch(srvBase()+path,{method:body?'POST':'GET',signal:c.signal,
    headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
    .finally(()=>clearTimeout(t))}

function srvShow(msg){const e=$('srvst');if(!e)return;
  e.textContent=msg||(!srvBase()?'Server ulanmagan: qurilma ovozi va qoidalar bilan gap tuzish ishlatiladi.'
    :SRV.ok?'Server ulandi. Ovoz: '+(SRV.tts?'bor':'yo\'q')+', AI gap: '+(SRV.sentence?'bor':'yo\'q')+'.'
    :'Server javob bermadi. Ilova serversiz ishlayapti.');uzHint()}

async function srvCheck(){
  Object.assign(SRV,{ok:false,tts:false,sentence:false});
  if(!srvBase()){srvShow();return}
  if(!okServerUrl(srvBase())){srvShow(SRV_URL_MSG);return}
  srvShow('Tekshirilmoqda...');
  try{const r=await srvFetch('/health',null,6000),j=await r.json();
    if(r.ok&&j&&j.app==='ishora-tarjimon')Object.assign(SRV,{ok:true,tts:!!j.tts,sentence:!!j.sentence})}
  catch(e){console.warn('Server:',e)}
  srvShow()}

/* Server orqali ovoz: matn yuboriladi, mp3 qaytadi */
async function serverTTS(t){
  const r=await srvFetch('/tts',{text:t,voice:TTS.voice,rate:S.rate});
  if(!r.ok)throw new Error('tts '+r.status);
  return URL.createObjectURL(await r.blob())}

$('srv').addEventListener('change',()=>{const v=$('srv').value.trim();
  if(v&&!okServerUrl(v)){srvShow(SRV_URL_MSG);return}
  S.server=v;saveSet();srvCheck()});
$('srvt').onclick=srvCheck;
