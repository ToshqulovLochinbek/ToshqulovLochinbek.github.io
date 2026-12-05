/* ---------- Fikr bildirish ----------
   Ilova hech narsani o'zi yubormaydi: foydalanuvchi matnni o'zi ko'radi va o'zi jo'natadi
   (email ilovasi orqali yoki nusxa olib, istalgan joyga). */
const APP_VERSION='1.0.0';
const FEEDBACK_EMAIL='';   // ← o'z manzilingizni yozing, masalan 'ishora.tarjimon@example.com'
const FB_KIND={bug:'Xato',idea:'Taklif',sign:'Ishora noto\'g\'ri tanildi',other:'Boshqa'};

function fbText(){
  const k=$('fbk').value,t=$('fbt').value.trim();
  let s='['+FB_KIND[k]+'] '+t;
  if($('fbd').checked){
    const ua=navigator.userAgent,os=/Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+|Linux/.exec(ua),br=/(Edg|Chrome|Firefox|Version)\/[\d.]+/.exec(ua);
    s+='\n\n---\nIlova: '+APP_VERSION+' · Dvigatel: '+(typeof ENGINE!=='undefined'&&ENGINE?ENGINE.name:'yoqilmagan')
      +' · Tizim: '+(os?os[0]:'?')+' · Brauzer: '+(br?br[0]:'?')+' · Ekran: '+screen.width+'x'+screen.height
      +' · Ishoralar: '+new Set(S.samples.map(q=>q.l)).size}
  return s}
function fbReady(){if($('fbt').value.trim().length<3){flash('Avval fikringizni yozing.');return false}return true}

$('fbv').textContent='Versiya '+APP_VERSION;
$('fbm').hidden=!FEEDBACK_EMAIL;
$('fbm').onclick=()=>{if(!fbReady())return;
  location.href='mailto:'+FEEDBACK_EMAIL+'?subject='+encodeURIComponent('Ishora tarjimon: '+FB_KIND[$('fbk').value])+'&body='+encodeURIComponent(fbText())};
$('fbc').onclick=async()=>{if(!fbReady())return;
  try{await navigator.clipboard.writeText(fbText());flash('Nusxa olindi. Uni Telegram yoki email orqali yuboring.')}
  catch(e){flash('Nusxa olib bo\'lmadi. Matnni qo\'lda belgilab oling.')}};
