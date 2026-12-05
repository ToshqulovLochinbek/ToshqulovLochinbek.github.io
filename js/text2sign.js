/* ---------- Matn -> ishora ---------- */
let VID={},tpl=null;
const okUrl=u=>typeof u==='string'&&/^(https:\/\/|data\/|\.\/|videos\/)/i.test(u);
function addVid(j){const a=Array.isArray(j)?j.map(x=>[x.w||x.word||x.text,x.v||x.video||x.url]):Object.entries(j);
  a.forEach(([w,u])=>{if(okLabel(w)&&okUrl(u))VID[uzNorm(w).toLowerCase().trim()]=u});showVidCount()}
function showVidCount(){setTxt('vn','Video lug\'at: '+Object.keys(VID).length+' ta so\'z ('+Object.keys(VIDBLOB).length+' tasi qurilmada saqlangan)')}
/* So'zga ishora videosini biriktirish (masalan, tarjimon yozib bergan video) */
const MAXVID=60*1024*1024;
$('vadd').onclick=()=>{const w=uzNorm($('vw').value).toLowerCase().trim().replace(/\s+/g,' ');
  if(!okLabel(w)){flash('Avval so\'z yoki iborani yozing.');return}$('vf').click()};
$('vf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  const w=uzNorm($('vw').value).toLowerCase().trim().replace(/\s+/g,' ');
  if(!/^video\//.test(f.type)){flash('Bu video fayl emas.');return}
  if(f.size>MAXVID){flash('Video juda katta (eng ko\'pi 60 MB). Qisqaroq yoki siqilgan video tanlang.');return}
  if(await putVideo(w,f)){showVidCount();lex();flash('"'+w+'" uchun video saqlandi.');$('vw').value=''}};
fetch('data/signs.json').then(r=>r.ok?r.json():Promise.reject()).then(j=>addVid(j)).catch(()=>{});
$('vimp').onclick=()=>$('vfile').click();
$('vfile').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{addVid(JSON.parse(r.result));saveVidLinks()}catch(x){flash('JSON fayl noto\'g\'ri.')}};r.readAsText(f)};
function labelMap(){const m={};S.samples.forEach(q=>m[q.l.toLowerCase()]=q.l);S.dyn.forEach(q=>m[q.l.toLowerCase()]=q.l);return m}
function meanSample(l){const A=S.samples.filter(q=>q.l===l);if(!A.length)return null;const n=A[A.length-1].f.length,B=A.filter(q=>q.f.length===n).slice(-30);
  return B[0].f.map((_,i)=>B.reduce((a,q)=>a+q.f[i],0)/B.length)}
function plan(text){const w=uzNorm(text).toLowerCase().replace(/[^a-z'\s-]/g,' ').split(/\s+/).filter(Boolean),m=labelMap(),out=[];
  for(let i=0;i<w.length;){let ok=false;
    for(let n=Math.min(3,w.length-i);n>=1&&!ok;n--){const k=w.slice(i,i+n).join(' ');
      if(VID[k]){out.push({t:'vid',u:VID[k],label:k});ok=true}
      else if(m[k]&&meanSample(m[k])){out.push({t:'st',f:meanSample(m[k]),label:m[k]});ok=true}
      else if(m[k]&&S.dyn.some(q=>q.l===m[k])){out.push({t:'dy',d:S.dyn.find(q=>q.l===m[k]).d,label:m[k]});ok=true}
      if(ok)i+=n}
    if(!ok){const word=w[i++],L=word.match(/sh|ch|ng|o'|g'|./g)||[];let any=false;
      L.forEach(c=>{const l=m[c];if(l&&meanSample(l)){out.push({t:'st',f:meanSample(l),label:c.toUpperCase()});any=true}});
      if(!any)out.push({t:'none',label:word})}}
  return out}
function drawHand(x,f,ox,oy,k,skin){const P=[];for(let i=0;i<21;i++)P.push([ox+f[i*3]*k,oy+f[i*3+1]*k]);x.lineCap='round';x.lineJoin='round';
  if(skin){x.strokeStyle=x.fillStyle='#f1c7a3';x.lineWidth=k*.2;CON.forEach(([a,b])=>{x.beginPath();x.moveTo(P[a][0],P[a][1]);x.lineTo(P[b][0],P[b][1]);x.stroke()});
    x.beginPath();[0,1,5,9,13,17].forEach((n,i)=>i?x.lineTo(P[n][0],P[n][1]):x.moveTo(P[n][0],P[n][1]));x.closePath();x.fill();return}
  x.lineWidth=5;x.strokeStyle='#9b8cff';CON.forEach(([a,b])=>{x.beginPath();x.moveTo(P[a][0],P[a][1]);x.lineTo(P[b][0],P[b][1]);x.stroke()});
  x.fillStyle='#fff';P.forEach(q=>{x.beginPath();x.arc(q[0],q[1],5,0,7);x.fill()})}
/* ---------- Bot-signer (odam ko'rinishidagi robot) ---------- */
function rr(x,a,b,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(a,b,w,h,r);else x.rect(a,b,w,h);x.fill()}
function body(x,W){x.clearRect(0,0,W,W);x.save();x.scale(W/480,W/480);
  const g=x.createLinearGradient(0,300,0,480);g.addColorStop(0,'#6d5df0');g.addColorStop(1,'#3b2fa8');x.fillStyle=g;
  x.beginPath();x.moveTo(80,480);x.quadraticCurveTo(90,330,190,318);x.lineTo(290,318);x.quadraticCurveTo(390,330,400,480);x.closePath();x.fill();
  x.fillStyle='#c9cde6';x.fillRect(222,258,36,66);
  x.fillStyle='#e9ecfa';rr(x,170,100,140,164,46);rr(x,158,168,14,40,6);rr(x,308,168,14,40,6);
  x.fillStyle='#14142a';rr(x,184,142,112,62,28);
  x.fillStyle='#22d3ee';[216,264].forEach(a=>{x.beginPath();x.arc(a,172,9,0,7);x.fill()});
  x.strokeStyle='#22d3ee';x.lineWidth=4;x.lineCap='round';x.beginPath();x.arc(240,214,18,.2*Math.PI,.8*Math.PI);x.stroke();
  x.strokeStyle='#c9cde6';x.lineWidth=4;x.beginPath();x.moveTo(240,100);x.lineTo(240,78);x.stroke();x.fillStyle='#fbbf24';x.beginPath();x.arc(240,72,7,0,7);x.fill();
  x.restore()}
function arm(x,sx,sy,wx,wy){x.strokeStyle='#5b4bd6';x.lineWidth=34;x.lineCap='round';x.beginPath();x.moveTo(sx,sy);
  x.quadraticCurveTo((sx+wx)/2+(sx<240?-40:40),Math.max(sy,wy)+50,wx,wy);x.stroke()}
function tdraw(x,W,it,p){body(x,W);
  if(it.t==='st'){const f=it.f;
    if(f.length>63){arm(x,150,345,W*.33,W*.8);arm(x,330,345,W*.67,W*.8);drawHand(x,f.slice(0,63),W*.33,W*.8,W*.1,1);drawHand(x,f.slice(63),W*.67,W*.8,W*.1,1)}
    else{arm(x,150,345,W*.36,W*.8);drawHand(x,f,W*.36,W*.8,W*.12,1)}}
  else if(it.t==='dy'){const fr=Math.min(11,Math.floor(p*12)),d=it.d,k=W*.1;
    for(let j=0;j<=fr;j++){const b=j*12,wx=W*.5+d[b]*k,wy=W*.6+d[b+1]*k;
      if(j<fr){x.fillStyle='#9b8cff55';x.beginPath();x.arc(wx,wy,5,0,7);x.fill();continue}
      arm(x,150,345,wx,wy);x.strokeStyle='#f1c7a3';x.lineWidth=10;
      for(let t=0;t<5;t++){const px=wx+d[b+2+2*t]*2*k,py=wy+d[b+3+2*t]*2*k;x.beginPath();x.moveTo(wx,wy);x.lineTo(px,py);x.stroke()}
      x.fillStyle='#f1c7a3';x.beginPath();x.arc(wx,wy,14,0,7);x.fill()}}
  else if(it.t==='none'){x.fillStyle='#9aa4c4';x.font='18px sans-serif';x.textAlign='center';x.fillText('Bu so\'z uchun ishora o\'rgatilmagan',W/2,60)}}
function tplay(items,sp){clearInterval(tpl);let i=0,t0=0,cur=null;const v=$('tvd'),c=$('tcv'),x=c.getContext('2d');
  const nxt=()=>{if(i>=items.length){clearInterval(tpl);cur=null;$('tcap').textContent='';v.hidden=true;tdraw(x,480,{t:'rest'},0);return}
    cur=items[i++];t0=performance.now();$('tcap').textContent=cur.label;v.hidden=cur.t!=='vid';v.classList.add('pip');c.hidden=false;if(cur.t==='vid')tdraw(x,480,{t:'rest'},0);
    if(cur.t==='vid'){v.src=cur.u;v.playbackRate=1/sp;v.play().catch(()=>{})}}
  nxt();
  tpl=setInterval(()=>{if(!cur)return;const p=(performance.now()-t0)/(1500*sp);
    if(cur.t==='vid'){if(v.ended||p>6)nxt();return}
    if(p>=1){nxt();return}tdraw(x,480,cur,p)},50)}
function tgo(){const it=plan($('tx').value);if(!it.length){flash('Avval matn kiriting.');return}
  $('tch').innerHTML=it.map(q=>'<span class="chip'+(q.t==='none'?'':' ok')+'">'+({vid:'🎬 ',st:'✋ ',dy:'↔ ',none:'✗ '}[q.t])+esc(q.label)+'</span>').join('');
  tplay(it,+$('tsp').value)}
$('tgo').onclick=tgo;
$('tmic').onclick=()=>{if(!SR){flash('Brauzer nutqni tanimaydi (Chrome kerak).');return}const r=new SR();r.lang=$('sl').value;r.onresult=e=>{$('tx').value=e.results[0][0].transcript;tgo()};r.start()};
$('tk').value=TTS.key;$('tg').value=TTS.reg;$('tv').value=TTS.voice;
['tk','tg','tv'].forEach(id=>$(id).addEventListener('change',()=>{TTS.key=$('tk').value.trim();TTS.reg=$('tg').value.trim().toLowerCase();TTS.voice=$('tv').value;store('ishora_tts',TTS);uzHint()}));
$('tt').onclick=()=>speak('Assalomu alaykum. Men ishora tilini o\'zbek tilida ovoz chiqarib aytaman.');
