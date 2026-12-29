/* ---------- Neyron tarmoq: qo'l holati ishoralari uchun ----------
   Eski usul (kNN) har bir namunani eslab qoladi va yangi qo'lni eng yaqin namunalar bilan solishtiradi.
   Neyron tarmoq esa namunalardan umumiy qonuniyatni o'rganadi. Shu sababli u boshqa odamning
   (boshqacha kattalikdagi, sal boshqacha burchakdagi) qo'lini yaxshiroq tanishi mumkin.

   Tuzilishi (MLP): 63 yoki 126 son (1 yoki 2 qo'l) -> 64 neyron (ReLU) -> har bir ishora uchun ehtimol (softmax).
   O'rgatish: Adam usuli, har bir qadamda namunalar biroz o'zgartiriladi (burish, kattalashtirish, shovqin),
   shunda model bitta odamning aniq qo'l holatini "yodlab" olmaydi.

   Halol solishtirish: model o'rgatilgandan keyin "Aniqlik hisoboti" dagi bo'linmalar bilan (har bir
   ishtirokchi navbat bilan chetda) eski usul bilan bir xil sinov kadrlarida tekshiriladi.
   "Avtomatik" rejimda neyron model faqat sinovda eski usuldan kamida 2% yaxshi bo'lsa ishlatiladi.

   Hammasi shu qurilmada bajariladi va saqlanadi. Ishtirokchi o'chirilsa, model ham o'chiriladi
   (u o'sha odamning ma'lumotidan o'rgangan).

   Harakatli ishoralar uchun alohida model: kirishi 12 kadrlik harakat izi (har kadrda bilak yo'li va
   barmoq uchlari, 144 son). O'rgatishda iz buriladi, kattalashtiriladi va tezligi o'zgartiriladi
   (bir odam tez, boshqasi sekin ko'rsatadi).

   Tana nuqtalari (js/pose.js) yoqilgan holda yozilgan namunalar ko'p bo'lsa (yarmidan ko'pi), qo'l holati
   modeliga qo'lning tanaga nisbatan joyi ham beriladi (har qo'lga 2 son). Joyi yozilmagan namunalarda
   va tana ko'rinmagan paytda o'rniga o'rtacha qiymat qo'yiladi. */
const NN={models:null,info:null,busy:false,gen:0};   // gen: ma'lumot o'chirilganda oshadi (js/db.js)
const NN_MIN=.6;             // shundan kam ishonch bo'lsa, javob berilmaydi
const NN_MARGIN=.02;         // "Avtomatik": neyron model kamida 2% yaxshi bo'lsagina tanlanadi (kichik farq tasodif bo'lishi mumkin)
const NN_CFG={hidden:64,epochs:30,dynEpochs:60,batch:32,lr:.003,l2:1e-4,perGroup:10,minSteps:400};
const DYN_LEN=144;

function gauss(){let u=0;while(!u)u=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*Math.random())}
function nnNew(inp,out,h){
  const m={inp,h,out,labels:[],mu:new Float32Array(inp),sd:new Float32Array(inp).fill(1),
    W1:new Float32Array(h*inp),b1:new Float32Array(h),W2:new Float32Array(out*h),b2:new Float32Array(out)};
  const s1=Math.sqrt(2/inp),s2=Math.sqrt(2/h);
  for(let i=0;i<m.W1.length;i++)m.W1[i]=gauss()*s1;
  for(let i=0;i<m.W2.length;i++)m.W2[i]=gauss()*s2;
  return m}
// hin: qo'l (yoki harakat) sonlari; inp: hin + joy sonlari (bo'lsa)
function nnValid(m){const hin=m&&(m.hin||m.inp);return!!m&&[63,126,DYN_LEN].includes(hin)&&(m.inp===hin||(hin!==DYN_LEN&&m.inp===hin+hin/63*2))&&m.h>0&&m.h<=512&&Array.isArray(m.labels)&&m.labels.length===m.out&&m.out>=2
  &&m.labels.every(okLabel)&&m.W1 instanceof Float32Array&&m.W1.length===m.h*m.inp&&m.W2 instanceof Float32Array&&m.W2.length===m.out*m.h
  &&m.b1 instanceof Float32Array&&m.b1.length===m.h&&m.b2 instanceof Float32Array&&m.b2.length===m.out
  &&m.mu instanceof Float32Array&&m.mu.length===m.inp&&m.sd instanceof Float32Array&&m.sd.length===m.inp
  &&[m.W1,m.W2,m.b1,m.b2,m.mu,m.sd].every(a=>a.every(Number.isFinite))}   // bitta NaN ham butun modelni ishdan chiqaradi

function nnNorm(m,f,xb){for(let i=0;i<m.inp;i++)xb[i]=(f[i]-m.mu[i])/m.sd[i];return xb}
function nnForward(m,x,hb,pb){const{inp,h,out,W1,b1,W2,b2}=m;
  for(let j=0;j<h;j++){let s=b1[j];const o=j*inp;for(let i=0;i<inp;i++)s+=W1[o+i]*x[i];hb[j]=s>0?s:0}
  let mx=-Infinity;
  for(let k=0;k<out;k++){let s=b2[k];const o=k*h;for(let j=0;j<h;j++)s+=W2[o+j]*hb[j];pb[k]=s;if(s>mx)mx=s}
  let z=0;for(let k=0;k<out;k++){pb[k]=Math.exp(pb[k]-mx);z+=pb[k]}
  for(let k=0;k<out;k++)pb[k]/=z}
function nnInput(m,f,p){if(m.inp===f.length)return f;
  const r=new Float32Array(m.inp);r.set(f);
  if(okLoc(p,f.length))r.set(p,f.length);else for(let i=f.length;i<m.inp;i++)r[i]=m.mu[i];
  return r}
function nnPredict(m,f,p){
  const x=nnNorm(m,nnInput(m,f,p),new Float32Array(m.inp)),hb=new Float32Array(m.h),pb=new Float32Array(m.out);nnForward(m,x,hb,pb);
  let a=0;for(let k=1;k<m.out;k++)if(pb[k]>pb[a])a=k;
  return{l:m.labels[a],c:pb[a]}}

// Namunani biroz o'zgartirish: har bir qo'l ±14° buriladi, ±10% kattalashadi, ozgina shovqin qo'shiladi
function nnAug(f,out,hl=f.length){
  for(let i=hl;i<f.length;i++)out[i]=f[i]+(Math.random()-.5)*.1;   // joy: ozgina shovqin
  for(let o=0;o<hl;o+=63){const th=(Math.random()-.5)*.5,c=Math.cos(th),s=Math.sin(th),k=.9+Math.random()*.2;
    for(let i=o;i<o+63;i+=3){const x=f[i],y=f[i+1],z=f[i+2];
      out[i]=(x*c-y*s)*k+(Math.random()-.5)*.06;out[i+1]=(x*s+y*c)*k+(Math.random()-.5)*.06;out[i+2]=z*k+(Math.random()-.5)*.06}}
  return out}
// Harakat izini o'zgartirish: burish, kattalashtirish, tezlikni o'zgartirish (vaqtni cho'zish/siqish), shovqin
function nnAugDyn(d,out){const th=(Math.random()-.5)*.5,c=Math.cos(th),s=Math.sin(th),k=.9+Math.random()*.2,g=Math.exp((Math.random()-.5)*.5);
  for(let i=0;i<12;i++){const p=11*Math.pow(i/11,g),a=Math.floor(p),b=Math.min(11,a+1),w=p-a;
    for(let j=0;j<12;j+=2){const x=d[a*12+j]*(1-w)+d[b*12+j]*w,y=d[a*12+j+1]*(1-w)+d[b*12+j+1]*w;
      out[i*12+j]=(x*c-y*s)*k+(Math.random()-.5)*.06;out[i*12+j+1]=(x*s+y*c)*k+(Math.random()-.5)*.06}}
  return out}

function adam(W,g,M,V,t,lr,B,l2){const c1=1-.9**t,c2=1-.999**t;
  for(let i=0;i<W.length;i++){const gi=g[i]/B+l2*W[i];M[i]=.9*M[i]+.1*gi;V[i]=.999*V[i]+.001*gi*gi;
    W[i]-=lr*(M[i]/c1)/(Math.sqrt(V[i]/c2)+1e-8);g[i]=0}}

const nnYield=()=>new Promise(r=>setTimeout(r,0));
/* Bitta model: qo'l holati (key 'f', 63 yoki 126 son) yoki harakat izi (key 'd', 144 son). Kamida 2 xil ishora kerak. */
async function nnTrainOne(list,len,opt={}){
  const key=opt.key||'f',hl=len,aug=key==='d'?nnAugDyn:(f,o)=>nnAug(f,o,hl);   // hl: qo'l sonlari, joy sonlari undan keyin
  const epochs=opt.epochs||(key==='d'?NN_CFG.dynEpochs:NN_CFG.epochs),H=NN_CFG.hidden,B=NN_CFG.batch;
  // Bitta yozuvdan ko'pi bilan 10 kadr: ketma-ket kadrlar deyarli bir xil, ko'pi faqat vaqtni oladi
  const g=dict();list.forEach(q=>{if(q[key].length!==len)return;const k=q.l+'|'+(q.sg||'self')+'|'+(q.ss||q.id);(g[k]=g[k]||[]).push(q)});
  const data=Object.values(g).flatMap(a=>pickEven(a,NN_CFG.perGroup));
  const labels=[...new Set(data.map(q=>q.l))].sort();
  if(labels.length<2)return null;
  // Namunalarning yarmidan ko'pida tananing joyi bo'lsa, model uni ham o'rganadi
  const pin=key==='f'&&data.filter(q=>okLoc(q.p,len)).length*2>data.length?len/63*2:0,inp=len+pin;
  const X=data.map(q=>{if(!pin)return q[key];const r=new Float32Array(inp);r.set(q[key]);
    if(okLoc(q.p,len))r.set(q.p,len);else r.fill(NaN,len);return r});
  const li=new Map(labels.map((l,i)=>[l,i])),Y=data.map(q=>li.get(q.l)),N=X.length,K=labels.length;
  const m=nnNew(inp,K,H);m.labels=labels;m.hin=len;
  // har bir son uchun o'rtacha va tarqoqlik (normallashtirish); joyi yo'q namunalarda o'rtacha qo'yiladi
  const cn=new Float32Array(inp);
  for(const f of X)for(let i=0;i<inp;i++)if(!Number.isNaN(f[i])){m.mu[i]+=f[i];cn[i]++}
  for(let i=0;i<inp;i++)m.mu[i]=cn[i]?m.mu[i]/cn[i]:0;
  for(const f of X)for(let i=len;i<inp;i++)if(Number.isNaN(f[i]))f[i]=m.mu[i];
  const vr=new Float32Array(inp);for(const f of X)for(let i=0;i<inp;i++){const d=f[i]-m.mu[i];vr[i]+=d*d/N}
  for(let i=0;i<inp;i++)m.sd[i]=Math.sqrt(vr[i])>1e-3?Math.sqrt(vr[i]):1;
  // kam yozilgan ishoralar ham teng hisobga olinsin
  const cnt=new Array(K).fill(0);Y.forEach(y=>cnt[y]++);const cw=cnt.map(c=>N/(K*c));
  const z=a=>new Float32Array(a.length);
  const gW1=z(m.W1),gb1=z(m.b1),gW2=z(m.W2),gb2=z(m.b2);
  const A=[[m.W1,gW1,z(m.W1),z(m.W1)],[m.b1,gb1,z(m.b1),z(m.b1)],[m.W2,gW2,z(m.W2),z(m.W2)],[m.b2,gb2,z(m.b2),z(m.b2)]];
  const xa=new Float32Array(inp),x=new Float32Array(inp),hb=new Float32Array(H),pb=new Float32Array(K),dh=new Float32Array(H);
  // Ma'lumot kam bo'lsa ham kamida ~400 o'rganish qadami (aks holda model yetarlicha o'rganmaydi)
  const E=Math.max(epochs,Math.ceil(NN_CFG.minSteps/Math.ceil(N/B)));
  const order=[...Array(N).keys()];let t=0,last=performance.now();
  for(let e=0;e<E;e++){
    for(let i=N-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
    for(let s=0;s<N;s+=B){const end=Math.min(N,s+B);
      for(let r=s;r<end;r++){const n=order[r];nnNorm(m,aug(X[n],xa),x);nnForward(m,x,hb,pb);
        const w=cw[Y[n]];dh.fill(0);
        for(let k=0;k<K;k++){const d=(pb[k]-(k===Y[n]?1:0))*w,o=k*H;gb2[k]+=d;
          for(let j=0;j<H;j++){gW2[o+j]+=d*hb[j];dh[j]+=d*m.W2[o+j]}}
        for(let j=0;j<H;j++){if(hb[j]<=0)continue;const d=dh[j],o=j*inp;gb1[j]+=d;for(let i=0;i<inp;i++)gW1[o+i]+=d*x[i]}}
      t++;for(const[W,gr,M,V]of A)adam(W,gr,M,V,t,NN_CFG.lr,end-s,NN_CFG.l2);
      // ilova qotib qolmasin: har ~30 ms da brauzerga navbat beriladi
      if(performance.now()-last>30){await nnYield();last=performance.now()}}
    if(opt.onEpoch)opt.onEpoch((e+1)/E)}
  return nnValid(m)?m:null}   // o'rganish "portlab ketgan" bo'lsa, model ishlatilmaydi
// Hamma modellar: '63' va '126' (qo'l holati), 'dyn' (harakatli)
async function nnTrain(list,dyn,opt={}){const out={};let any=false;
  for(const len of[63,126]){const m=await nnTrainOne(list,len,opt.static||{});if(m){out[len]=m;any=true}}
  const d=await nnTrainOne(dyn,DYN_LEN,{key:'d',...(opt.dyn||{})});if(d){out.dyn=d;any=true}
  return any?out:null}

/* Tanish: eski usul + neyron model.
   Neyron model ishonchi kam bo'lsa yoki qo'l hech bir namunaga o'xshamasa (ishora emas), javob berilmaydi.
   Model o'rgatilgandan keyin qo'shilgan yangi ishoralarni eski usul taniydi. */
function classifyFull(idx,models,f,lm,n,useBuiltin,loc){
  const k=classifyWith(idx,f,lm,n,useBuiltin,loc),m=models&&models[f.length];
  if(!m)return k;
  const p=nnPredict(m,f,loc);
  if(p.c>=NN_MIN&&KNN_D<=S.thr*1.5)return{l:p.l,c:p.c,src:'neyron'};
  return k&&!m.labels.includes(k.l)?k:null}
// Harakatli ishora: xuddi shunday, faqat harakat izi bilan
function classifyDynFull(pool,models,d){
  const k=classifyDynWith(pool,d),m=models&&models.dyn;
  if(!m)return k;
  const p=nnPredict(m,d);
  if(p.c>=NN_MIN&&DYN_D<=S.thr*1.4*1.5)return p.l;
  return k&&!m.labels.includes(k)?k:null}
// kind: 'static' yoki 'dyn'. Har biri o'z sinov natijasiga qarab alohida tanlanadi
function nnActive(kind='static'){if(!NN.models)return null;const i=NN.info||{};
  return S.rec==='nn'||(S.rec==='auto'&&(kind==='dyn'?i.betterDyn:i.better))?NN.models:null}

/* Halol solishtirish: har bir bo'linmada model faqat o'rgatish qismidan o'rganadi */
async function nnCompare(onProgress){
  const{folds,people}=makeFolds();let kOk=0,nOk=0,tot=0,dkOk=0,dnOk=0,dtot=0;const F=folds.length+1;
  for(let fi=0;fi<folds.length;fi++){const f=folds[fi];
    const known=new Set(f.train.map(q=>q.l)),groups=testGroups(f.test).filter(g=>known.has(g[0].l));
    const dknown=new Set(f.dtrain.map(q=>q.l)),dtest=f.dtest.filter(q=>dknown.has(q.l));
    if(!groups.length&&!dtest.length)continue;
    const idx=buildIndex(f.train),models=await nnTrain(groups.length?f.train:[],dtest.length?f.dtrain:[],{
      static:{epochs:15,onEpoch:p=>onProgress((fi+p*.5)/F)},dyn:{epochs:30,onEpoch:p=>onProgress((fi+.5+p*.5)/F)}});
    for(const g of groups)for(const q of g){const l=q.l;tot++;
      const a=classifyWith(idx,q.f,null,1,false,q.p);if(a&&a.l===l)kOk++;
      const b=classifyFull(idx,models,q.f,null,1,false,q.p);if(b&&b.l===l)nOk++}
    for(const q of dtest){dtot++;
      if(classifyDynWith(f.dtrain,q.d)===q.l)dkOk++;
      if(classifyDynFull(f.dtrain,models,q.d)===q.l)dnOk++}}
  return{tot,knn:tot?kOk/tot:null,nn:tot?nOk/tot:null,dtot,dknn:dtot?dkOk/dtot:null,dnn:dtot?dnOk/dtot:null,
    mode:people.length>=2?'cross':'self',people:people.length}}

async function nnSave(){if(!DB.ok)return;
  try{await idbTx(['meta'],'readwrite',t=>NN.models?t.objectStore('meta').put({k:'nn',v:{info:NN.info,models:NN.models}}):t.objectStore('meta').delete('nn'))}
  catch(e){dbError(e)}}
async function nnLoad(){NN.models=NN.info=null;
  if(DB.ok)try{const r=await idbTx(['meta'],'readonly',t=>idbReq(t.objectStore('meta').get('nn')));
    const v=r&&r.v,ms=v&&v.models;
    if(ms&&Object.keys(ms).length&&Object.entries(ms).every(([k,m])=>nnValid(m)&&(k==='dyn'?(m.hin||m.inp)===DYN_LEN:+k===(m.hin||m.inp)))){NN.models=ms;NN.info=v.info||null}}
    catch(e){console.warn('Model yuklanmadi:',e)}
  $('nnm').value=S.rec;nnStatus()}
const nLabels=a=>new Set(a.map(q=>q.l)).size;
function nnStatus(){const el=$('nnr');if(!el)return;
  if(NN.busy)return;
  if(!NN.models){el.textContent='Model hali o\'rgatilmagan. Kamida 2 xil ishora kerak (qo\'l holati yoki harakatli).';return}
  const i=NN.info||{},pct=x=>x==null?'?':Math.round(x*100)+'%',M=NN.models;
  const how=i.mode==='cross'?'yangi odamda, '+i.people+' kishi':'bitta odam, oxirgi seans';
  const part=(name,has,tot,k,n,kind)=>has?name+': '+(tot?'eski usul '+pct(k)+', neyron '+pct(n):'solishtirishga ma\'lumot yetarli emas')
    +' → '+(nnActive(kind)?'neyron':'eski usul')+'.':'';
  const stale=i.count!==S.samples.length||(i.dcount||0)!==S.dyn.length;
  el.textContent='O\'rgatilgan: '+(i.date?new Date(i.date).toLocaleDateString('uz-UZ'):'?')+'. Sinov ('+how+'). '
    +[part('Qo\'l holati ('+(i.labels||0)+' ta)',M[63]||M[126],i.tot,i.knn,i.nn,'static'),
      part('Harakatli ('+(i.dlabels||0)+' ta)',M.dyn,i.dtot,i.dknn,i.dnn,'dyn')].filter(Boolean).join(' ')
    +(i.tot||i.dtot?'':' Solishtirish uchun har bir ishorani 2 seansda yozing yoki ikkinchi ishtirokchini qo\'shing.')
    +(stale?' ⚠️ Model o\'rgatilgandan keyin ishoralar o\'zgardi: qayta o\'rgating.':'')}

async function nnRun(){
  if(NN.busy)return;
  if(nLabels(S.samples)<2&&nLabels(S.dyn)<2){flash('Neyron model uchun kamida 2 xil ishorani yozing.');return}
  const gen=NN.gen;NN.busy=true;$('nnb').disabled=true;$('nnbar').hidden=false;setW('nnp',0);$('nnr').textContent='O\'rgatilmoqda... (telefonda bir necha soniya)';
  try{
    const cmp=await nnCompare(p=>setW('nnp',p));
    const fold=Math.max(1,makeFolds().folds.length),F=fold+1;
    const models=await nnTrain(S.samples,S.dyn,{static:{onEpoch:p=>setW('nnp',(fold+p*.5)/F)},dyn:{onEpoch:p=>setW('nnp',(fold+.5+p*.5)/F)}});
    if(!models){flash('O\'rgatish uchun ma\'lumot yetarli emas.');return}
    // O'rgatish ketayotganda ishtirokchi yoki so'z o'chirilgan bo'lsa, model o'chirilgan ma'lumotdan ham o'rgangan: u saqlanmaydi
    if(gen!==NN.gen){flash('O\'rgatish paytida ma\'lumot o\'chirildi, shuning uchun model saqlanmadi. Qayta o\'rgating.');return}
    NN.models=models;
    NN.info={date:Date.now(),count:S.samples.length,labels:nLabels(S.samples),dcount:S.dyn.length,dlabels:nLabels(S.dyn),...cmp,
      better:cmp.tot>0&&cmp.nn>=cmp.knn+NN_MARGIN,betterDyn:cmp.dtot>0&&cmp.dnn>=cmp.dknn+NN_MARGIN};
    await nnSave();setW('nnp',1)}
  finally{NN.busy=false;$('nnb').disabled=false;$('nnbar').hidden=true;nnStatus()}}

$('nnb').onclick=nnRun;
$('nnm').onchange=e=>{S.rec=e.target.value;nnStatus()};
