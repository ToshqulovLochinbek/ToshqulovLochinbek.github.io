/* ---------- Tez iboralar ---------- */
['Salom','Rahmat','Yordam kerak','Men eshitmayman','Sekinroq gapiring','Iltimos, yozib bering','Ha','Yo\'q'].forEach(t=>{
  const b=document.createElement('button');b.className='btn ghost';b.textContent=t;b.onclick=()=>addWord(t);$('qp').appendChild(b)});

/* ---------- Suhbat: nutq -> matn ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let sr=null,on=false,base='';
$('hc').onclick=()=>{base='';$('hear').innerHTML='<em>Gap shu yerda ko\'rinadi</em>'};
$('lis').onclick=()=>{
  if(!SR){$('hear').textContent='Bu brauzer nutqni tanimaydi. Chrome yoki Edge ishlating.';return}
  if(on){on=false;sr.stop();$('lis').textContent='Tinglashni boshlash';return}
  sr=new SR();sr.lang=$('sl').value;sr.continuous=true;sr.interimResults=true;
  sr.onresult=e=>{let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript+' ';$('hear').textContent=(base+t).trim().slice(-400)};
  sr.onend=()=>{base=$('hear').textContent+' ';if(on)try{sr.start()}catch(x){}};
  sr.onerror=e=>{if(e.error==='not-allowed'){on=false;$('hear').textContent='Mikrofonga ruxsat bering.';$('lis').textContent='Tinglashni boshlash'}};
  on=true;sr.start();$('lis').textContent='Tinglashni to\'xtatish'};
