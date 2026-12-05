/* ---------- 8-bosqich: kar, eshitishi past va gapira olmaydigan foydalanuvchilar uchun qulaylik ----------
   Kar odam ovozli signalni eshitmaydi, shuning uchun har bir muhim hodisa KO'Z bilan
   (ramka yonib-o'chadi) va TERI bilan (titrash) ham bildiriladi. */
function notifyHit(){
  if(S.vibrate&&navigator.vibrate)try{navigator.vibrate(70)}catch(e){}
  const c=document.querySelector('.cam');c.classList.remove('hit');void c.offsetWidth;c.classList.add('hit');
  clearTimeout(notifyHit.t);notifyHit.t=setTimeout(()=>c.classList.remove('hit'),450)}
function applyA11y(){
  document.documentElement.dataset.hc=S.hc?'1':'';
  document.body.style.zoom=S.ts!==1?S.ts:'';
  $('vbk').checked=S.vibrate;$('hck').checked=S.hc;$('tsz').value=String(S.ts)}
$('vbk').onchange=e=>{S.vibrate=e.target.checked;if(S.vibrate&&navigator.vibrate)navigator.vibrate(70)};
$('hck').onchange=e=>{S.hc=e.target.checked;applyA11y()};
$('tsz').onchange=e=>{S.ts=+e.target.value;applyA11y()};
