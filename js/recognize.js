/* ---------- Belgilar (feature) ---------- */
const d3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function feat(lm,hand){const w=lm[0],sc=d3(lm[0],lm[9])||1,m=hand==='Left'?-1:1,f=[];
  for(const p of lm)f.push(m*(p.x-w.x)/sc,(p.y-w.y)/sc,(p.z-w.z)/sc);return f}
const dist=(a,b)=>{let s=0;for(let i=0;i<a.length;i++){const d=a[i]-b[i];s+=d*d}return Math.sqrt(s)/Math.sqrt(a.length/3)};

/* ---------- Tayyor qoidalar (barmoq holati) ---------- */
const BUILTIN={'11111':'Salom','00000':'Ha','10000':'Yaxshi','01100':'Rahmat','01000':'Men','10001':'Qo\'ng\'iroq','11001':'Sizni yaxshi ko\'raman','01110':'Suv','01111':'Yordam kerak','00001':'Yo\'q'};
function fingers(lm){const w=lm[0],r=[];
  r.push(d3(lm[4],lm[17])>d3(lm[3],lm[17])*1.15?1:0);
  [[8,6],[12,10],[16,14],[20,18]].forEach(([t,p])=>r.push(d3(lm[t],w)>d3(lm[p],w)*1.1?1:0));
  return r.join('')}
/* Tez qidiruv indeksi: namunalar oldindan uzunlik va ishora nomi bo'yicha guruhlanadi.
   Faqat namunalar o'zgarganda (S.ver) qayta quriladi, har kadrda filter/sort qilinmaydi. */
let IDX=null,IDXv=-1;
function sampleIndex(){
  if(IDX&&IDXv===S.ver)return IDX;
  IDX=new Map();const g=new Map();
  for(const q of S.samples){const k=q.f.length+'|'+q.l;let o=g.get(k);
    if(!o){g.set(k,o={l:q.l,a:[]});if(!IDX.has(q.f.length))IDX.set(q.f.length,[]);IDX.get(q.f.length).push(o)}
    o.a.push(q.f)}
  IDXv=S.ver;return IDX}
function classify(f,lm,n){
  let best=null,sec=null;const L=f.length,list=sampleIndex().get(L);
  if(list){const norm=Math.sqrt(L/3);
    for(const e of list){
      // har bir ishora uchun eng yaqin 3 ta namuna (saralashsiz)
      let a=Infinity,b=Infinity,c=Infinity;
      for(const r of e.a){let t=0;for(let i=0;i<L;i++){const x=f[i]-r[i];t+=x*x}
        if(t<c){if(t<b){c=b;if(t<a){b=a;a=t}else b=t}else c=t}}
      const k=Math.min(3,e.a.length),m=(Math.sqrt(a)+(k>1?Math.sqrt(b):0)+(k>2?Math.sqrt(c):0))/k/norm;
      if(!best||m<best.d){sec=best;best={l:e.l,d:m}}else if(!sec||m<sec.d)sec={l:e.l,d:m}}
    if(best&&sec&&best.d/sec.d>.93)return null;if(best&&best.d<=S.thr)return{l:best.l,c:Math.max(0,1-best.d/S.thr),src:'o\'rgatilgan'}}
  const bi=n===1&&S.builtin?BUILTIN[fingers(lm)]:null;return bi?{l:bi,c:.7,src:'tayyor'}:null}

/* ---------- Barqarorlashtirish ---------- */
let cand=null,since=0,locked=null;
function stabilize(res,now){
  if(!res){cand=null;locked=null;{const c=$('cap');if(!c.classList.contains('fin')&&c.className!=='cap off')c.className='cap off'}setW('prog',0);setTxt('cur','');setTxt('cf','');return}
  setTxt('cur','Ko\'rilmoqda: '+res.l);cap(res.l,false);setTxt('cf',Math.round(res.c*100)+'%');
  if(res.l!==cand){cand=res.l;since=now;setW('prog',0);return}
  const p=Math.min(1,(now-since)/S.hold);setW('prog',p);
  if(p>=1&&locked!==cand){locked=cand;addWord(cand);setW('prog',0)}}

/* ---------- Yozib olish ---------- */
let rec=null,busy2=false,capT=[];const MAXS=150;
// Ishora nomini o'qish: o'zbekcha tutuq belgisini bir xil qilish va uzunlikni tekshirish
function readLabel(){const l=uzNorm($('ph2').value).trim().replace(/\s+/g,' ');
  if(!l){$('recmsg').textContent='Avval ishora ma\'nosini yozing.';return null}
  if(l.length>MAXLABEL){$('recmsg').textContent='Nom juda uzun (eng ko\'pi '+MAXLABEL+' belgi).';return null}
  return l}
// Kamera o'chirilganda yozib olishni to'liq bekor qilish
function cancelCapture(){const was=busy2||!!S.dr;capT.forEach(clearTimeout);capT.forEach(clearInterval);capT=[];rec=null;busy2=false;S.dr=null;
  if(was){$('recmsg').textContent='Yozib olish bekor qilindi (kamera o\'chirildi).'}}
const hist=[];function vote(r){hist.push(r?r.l:null);if(hist.length>7)hist.shift();
  const c={};hist.forEach(x=>{if(x)c[x]=(c[x]||0)+1});const t=Object.keys(c).sort((x,y)=>c[y]-c[x])[0];
  return t&&c[t]>=4&&r?{l:t,c:r.c}:null}
function similar(l,buf){const m=buf[0].map((_,i)=>buf.reduce((a,f)=>a+f[i],0)/buf.length);let b=null;
  S.samples.forEach(q=>{if(q.l===l||q.f.length!==m.length)return;const d=dist(m,q.f);if(!b||d<b.d)b=
{l:q.l,d}});
  return b&&b.d<S.thr*.6?' Diqqat: "'+b.l+'" ishorasiga juda o\'xshash, farqliroq ishora tanlang.':''}
function capture(l,cb){
  if(!S.running){$('recmsg').textContent='Avval kamerani yoqing.';return}
  if(busy2)return;busy2=true;let c=3;
  const tk=setInterval(()=>{if(!S.running){cancelCapture();return}
    if(c>0){$('recmsg').textContent='Tayyorlaning: '+c--;return}
    clearInterval(tk);$('recmsg').textContent='Yozilmoqda: ishorani ushlab turing, qo\'lni sal siljiting';rec={l,n:0,buf:[]};
    capT.push(setTimeout(()=>{const r=rec;rec=null;busy2=false;if(!r)return;
      if(r.n<12){$('recmsg').textContent='Qo\'l yaxshi ko\'rinmadi, qayta urinib ko\'ring.';cb&&cb(false);return}
      const w=similar(l,r.buf),added=r.buf.map(f=>({id:uid(),l,f}));S.samples=S.samples.concat(added);
      // bitta ishora uchun eng ko'pi MAXS ta namuna: eng eskilari o'chiriladi
      const mine=S.samples.filter(q=>q.l===l),removed=mine.length>MAXS?mine.slice(0,mine.length-MAXS):[];
      if(removed.length){const rs=new Set(removed);S.samples=S.samples.filter(q=>!rs.has(q))}
      const rs2=new Set(removed);saveSamples(added.filter(q=>!rs2.has(q)),removed);const tot=S.samples.filter(q=>q.l===l).length;
      $('recmsg').textContent='"'+l+'" saqlandi ('+tot+' namuna).'+(tot<60?' Aniqlik uchun yana 1-2 marta, boshqa masofa va burchakdan yozing.':' Yetarli.')+w;
      cb&&cb(true)},2200))},900);capT.push(tk)}
$('rec').onclick=()=>{const l=readLabel();if(l)capture(l)};

