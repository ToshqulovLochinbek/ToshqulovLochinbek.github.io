/* ---------- Yo'nalish: ishora -> o'zbekcha / o'zbekcha -> ishora ---------- */
function setMode(m){document.querySelector('main').classList.toggle('mb',m==='b');
  document.querySelectorAll('.modes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  let first=null;document.querySelectorAll('.tabs button').forEach(b=>{const ok=b.dataset.g.includes(m);b.hidden=!ok;if(ok&&!first)first=b});
  if(m==='b'&&S.running)$('stop').click();first.click()}
document.querySelectorAll('.modes button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
// Ombor o'qilgandan keyin (yoki boshqa oynada ma'lumot o'zgarganda) ekrandagi hamma ro'yxat yangilanadi
function dataShow(){
  // Tanlangan ishtirokchi boshqa oynada o'chirilgan bo'lsa, undan yozib olish ham darhol to'xtaydi
  if(!sgKnown({sg:S.signer})){cancelCapture();fixForget();if(SESS)SESS.stop=true;if(VT)VT.cancel=true}
  nnLoad();showVidCount();sgRender();if(!$('lex').closest('[data-p]').hidden)lex()}
body($('tcv').getContext('2d'),480);loadSet();applyA11y();$('srv').value=S.server;srvCheck();setMode(new URLSearchParams(location.search).get('m')==='b'?'b':'a');voiceSync();
render();privacyNotice();
dbInit().catch(e=>{console.warn(e);flash('Ishoralar omborini ochib bo\'lmadi: '+(e&&e.message||e))})
  .finally(dataShow);
