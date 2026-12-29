/* ---------- Eksport va Import ----------
   Faylni boshqa odam bergan (yoki o'zgartirgan) bo'lishi mumkin, shuning uchun unga ko'r-ko'rona ishonilmaydi:
     1) har bir yozuv tekshiriladi: shakli, sonlar chegarasi, ishtirokchisi va uning roziligi bormi;
     2) nima qo'shilishi OLDINDAN ko'rsatiladi: tasdiqlanmaguncha hech narsa yozilmaydi;
     3) sizdagi boshqa ishoraga o'xshab, tanishni buzadigan so'zlar va tashqi saytlardagi videolar faqat alohida belgi bilan olinadi;
     4) hammasi bitta amalda yoziladi va im belgisini oladi: butun importni keyin bekor qilish mumkin. */
const IMP_MB=100,IMP_WORDS=3000,IMP_SIGNERS=300,IMP_LOG=50;
let IMPS=[];      // bajarilgan importlar: {id,name,t,n,sg:[yangi ishtirokchilar],links:[[so'z,manzil]]}
let IMPD=null,impBusy=false;    // hozir dialogda ko'rsatilayotgan fayl; fayl o'qilayaptimi

/* Qurilma belgisi: tasodifiy son. Fayldagi "Men (o'zim)" yozuvlari shu qurilmanikimi yoki boshqa odamnikimi, shuni bilish uchun */
function deviceId(){let d=loadJSON('ishora_me',null);
  if(!okId(d)){d=crypto.randomUUID?crypto.randomUUID():uid();store('ishora_me',d)}return d}

/* ===== Eksport ===== */
const r5=a=>a.map(x=>Math.round(x*1e5)/1e5);   // 5 xona aniqlik yetarli, fayl 2 barobar kichrayadi
const expData=()=>({format:'ishora-tarjimon',version:4,device:deviceId(),exported:new Date().toISOString(),
  signers:S.signers.map(sgPlain),
  s:S.samples.map(({l,f,p,sg,ss})=>({l,f:r5(f),...(p?{p:r5(p)}:{}),sg:sg||'self',ss})),
  d:S.dyn.map(({l,d,sg,ss})=>({l,d:r5(d),sg:sg||'self',ss})),v:{...LINKS}});
$('exp').onclick=()=>{
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(expData())],{type:'application/json'}));
  a.href=u;a.download='ishoralar.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);
  store('ishora_exp',{n:S.samples.length+S.dyn.length,t:Date.now()});lex();
  flash('Zaxira nusxa tayyor: ishoralar.json. Unda ishtirokchilar kodi va qo\'l nuqtalari bor, uni ishonchli joyda saqlang.'
    +(Object.keys(VIDBLOB).length?' Yuklangan video fayllar unga kirmaydi.':''))};

/* ===== Import: o'qish va tekshirish (hech narsa saqlanmaydi) ===== */
const nearly=(a,b)=>{for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>2e-4)return false;return true};
const groupBy=(rows,key)=>{const g=new Map();for(const q of rows){const k=key(q);if(g.has(k))g.get(k).push(q);else g.set(k,[q])}return g};
const sgKey=q=>q.l+'|'+(q.sg||'self');

// Sizda aynan bor (yaxlitlash farqi bilan) yoki faylda takrorlangan namunalar tashlanadi
function impFresh(rows,have,key){const g=groupBy(have,q=>q.l+'|'+q[key].length);
  return rows.filter(q=>{const k=q.l+'|'+q[key].length,a=g.get(k);
    if(a&&a.some(x=>nearly(q[key],x[key])))return false;
    if(a)a.push(q);else g.set(k,[q]);return true})}

/* To'qnashuv: fayldagi "YO'Q" namunasini sizning lug'atingiz "HA" deb tanisa, qo'shilgandan keyin HA ham "YO'Q" deb chiqadi.
   Har bir so'zdan bir nechta namuna sizdagi ishoralar bilan solishtiriladi. Natija: so'z -> sizdagi qaysi so'zga o'xshaydi */
async function impClash(F,onProg){
  const thin=rows=>[...groupBy(rows,q=>q.l).values()].flatMap(a=>pickEven(a,30));
  const idx=buildIndex(thin(S.samples)),dyn=thin(S.dyn),out=new Map();
  const jobs=[...groupBy(F.s,q=>q.l)].map(([l,a])=>[l,a,q=>{const r=classifyWith(idx,q.f,null,1,false,q.p);return r&&r.l}])
    .concat([...groupBy(F.d,q=>q.l)].map(([l,a])=>[l,a,q=>classifyDynWith(dyn,q.d)]));
  let i=0,last=performance.now();
  for(const[l,a,pred]of jobs){const qs=pickEven(a,6),n=new Map();
    for(const q of qs){const p=pred(q);if(p&&p!==l)n.set(p,(n.get(p)||0)+1)}
    for(const[p,k]of n)if(k*3>=qs.length&&!out.has(l))out.set(l,p);
    i++;if(performance.now()-last>30){onProg(i/jobs.length);await nnYield();last=performance.now()}}
  return out}

async function impRead(raw,kind,onProg=()=>{}){
  if(Array.isArray(raw)&&kind!=='links')raw={s:raw};   // eng eski format: faqat namunalar ro'yxati
  if(!raw||typeof raw!=='object')return null;
  const arr=x=>Array.isArray(x)?x:[],total=kind==='links'?0:arr(raw.s).length+arr(raw.d).length;
  const F={device:okId(raw.device)?raw.device:null,date:Number.isFinite(Date.parse(raw.exported))?new Date(raw.exported):null,
    signers:[],s:[],d:[],bad:0,dup:0,over:0,noconsent:0,erased:0,links:[],far:0,hosts:[],have:0,clash:new Map()};
  const links=new Map(vidPairs(kind==='links'?raw:raw.v));
  for(const[w,u]of links){if(vidOf(w)){F.have++;continue}F.links.push([w,u])}
  const far=F.links.filter(x=>/^https:/i.test(x[1]));F.far=far.length;F.hosts=[...new Set(far.map(x=>new URL(x[1]).hostname))];
  if(kind==='links')return F;

  // Ishtirokchilar: faqat rozilik sanasi haqiqiy bo'lganlari
  const mine=new Set(S.signers.map(s=>s.id)),seen=new Set(),same=F.device===deviceId();
  F.signers=arr(raw.signers).filter(s=>okSigner(s)&&s.id!=='self'&&s.consent>Date.UTC(2025,0,1)&&s.consent<Date.now()+864e5)
    .filter(s=>!mine.has(s.id)&&!ERASED.has(s.id)&&!seen.has(s.id)&&seen.add(s.id)).slice(0,IMP_SIGNERS)
    .map(s=>{const x=sgPlain(s);if(!same)delete x.video;return x});   // video uchun rozilik faqat olingan qurilmada amal qiladi
  const known=new Set([...mine,...F.signers.map(s=>s.id)]);
  const pass=(rows,clean,key)=>{
    // egasi buzib yozilgan namuna "Men (o'zim)" bo'lib qolmasin
    const ok=clean(arr(rows).filter(q=>q&&(q.sg===undefined||q.sg===null||okId(q.sg))));
    const owned=ok.filter(q=>{delete q.im;if(!q.sg||q.sg==='self')return true;
      if(ERASED.has(q.sg)){F.erased++;return false}if(!known.has(q.sg)){F.noconsent++;return false}return true});
    const cap=[...groupBy(owned,sgKey).values()].flatMap(a=>a.slice(0,MAXS));F.over+=owned.length-cap.length;
    const fresh=impFresh(cap,key==='f'?S.samples:S.dyn,key);F.dup+=cap.length-fresh.length;F.bad-=ok.length;return fresh};
  F.bad=total;F.s=pass(raw.s,cleanS,'f');F.d=pass(raw.d,cleanD,'d');
  if(new Set(F.s.concat(F.d).map(q=>q.l)).size>IMP_WORDS)throw new Error('faylda '+IMP_WORDS+' dan ortiq so\'z bor');
  F.clash=await impClash(F,onProg);
  return F}

/* Tanlovlarga ko'ra aniq nima yozilishi. who: "Men (o'zim)" yozuvlari kimniki ('' - hali tanlanmagan, 'skip' - olinmaydi) */
function impPlan(F,{who,clash,links}){
  let over=0;const count=new Map();
  S.samples.concat(S.dyn).forEach(q=>{const k=(q.f?'s':'d')+sgKey(q);count.set(k,(count.get(k)||0)+1)});
  const take=rows=>rows.map(q=>({...q,sg:!q.sg||q.sg==='self'?who:q.sg})).filter(q=>q.sg&&q.sg!=='skip'&&(clash||!F.clash.has(q.l)))
    .filter(q=>{const k=(q.f?'s':'d')+sgKey(q),n=count.get(k)||0;if(n>=MAXS){over++;return false}count.set(k,n+1);return true});
  const s=take(F.s),d=take(F.d),used=new Set(S.signers.map(x=>x.code));
  const signers=F.signers.map(x=>{const code=used.has(x.code)?nextCode(used):x.code;used.add(code);return{...x,code}});
  return{s,d,signers,over,links:F.links.filter(x=>links||!/^https:/i.test(x[1]))}}

/* ===== Dialog ===== */
const impSelf=F=>F.s.concat(F.d).some(q=>!q.sg||q.sg==='self');
const impOpt=()=>({who:$('impwhob').hidden?'self':$('impwho').value,clash:$('impclash').checked,links:$('implinks').checked});
const some=(a,n=12)=>a.slice(0,n).join(', ')+(a.length>n?' va yana '+(a.length-n)+' ta':'');

function impShow(){const F=IMPD;if(!F)return;const P=impPlan(F,impOpt()),ul=$('impsum');ul.textContent='';
  const li=t=>{const e=document.createElement('li');e.textContent=t;ul.appendChild(e)};
  const rows=P.s.concat(P.d),words=[...new Set(rows.map(q=>q.l))],mine=new Set(S.samples.concat(S.dyn).map(q=>q.l));
  const fresh=words.filter(w=>!mine.has(w)),more=words.filter(w=>mine.has(w));
  li('📄 '+F.name+(F.date?' · eksport qilingan: '+F.date.toLocaleDateString('uz-UZ'):''));
  if(F.kind==='links')li('🎬 Fayldagi videolar: '+F.links.length+' ta so\'z.');
  else li('➕ Qo\'shiladi: '+rows.length+' ta namuna.'+(fresh.length?' Yangi so\'zlar ('+fresh.length+'): '+some(fresh)+'.':'')+(more.length?' Sizda bor so\'zlarga ('+more.length+'): '+some(more)+'.':''));
  if(P.signers.length)li('👤 Yangi ishtirokchilar ('+P.signers.length+'): '+some(P.signers.map((s,i)=>(s.code===F.signers[i].code?s.code:F.signers[i].code+' → '+s.code)+' (rozilik '+new Date(s.consent).toLocaleDateString('uz-UZ')+')'),6)
    +'. Rozilikni faylni bergan odam olgan: shubhangiz bo\'lsa, qo\'shmang.');
  const skip=[[F.dup,'sizda bor yoki takror'],[F.noconsent,'egasining roziligi yozilmagan'],[F.erased,'egasi rozilikni qaytarib olgan'],[F.over+P.over,'bir odamdan bir so\'z uchun '+MAXS+' tadan ortiq'],[F.bad,'buzilgan']].filter(x=>x[0]);
  if(skip.length)li('⏭ Olinmaydi: '+skip.map(([n,t])=>n+' ta ('+t+')').join(', ')+'.');
  if(F.have)li('🎬 '+F.have+' ta so\'zning videosi sizda bor: o\'zgarmaydi.');
  const c=[...F.clash];$('impclashb').hidden=!c.length;
  $('impclasht').textContent='⚠️ Sizdagi boshqa ishoraga o\'xshaydi: '+some(c.map(([a,b])=>a+' ≈ '+b),8)+'. Qo\'shilsa, ilova ularni adashtirishi mumkin. Baribir qo\'shilsin.';
  $('implinksb').hidden=!F.hosts.length;
  $('implinkst').textContent='🎬 Tashqi saytlardagi videolar ham qo\'shilsin ('+F.far+' ta: '+some(F.hosts,5)+'). Video ko\'rsatilganda o\'sha sayt IP manzilingizni va qaysi so\'z ekanini biladi.';
  $('impmsg').textContent='';const need=!$('impwhob').hidden&&!$('impwho').value,n=rows.length+P.links.length+P.signers.length;
  $('impok').disabled=need||!n;$('impok').textContent=n?'Qo\'shish':'Qo\'shadigan narsa yo\'q'}

async function impOpen(file,kind='data'){
  if(!file||IMPD||impBusy)return;
  if(file.size>IMP_MB*1048576){flash('Fayl juda katta: eng ko\'pi '+IMP_MB+' MB.');return}
  let F=null;impBusy=true;
  try{flash('Fayl tekshirilmoqda...');
    F=await impRead(JSON.parse(await file.text()),kind,p=>flash('Fayl tekshirilmoqda: '+Math.round(p*100)+'%'))}
  catch(e){console.warn(e);flash('Fayl noto\'g\'ri: '+(e instanceof SyntaxError?'bu JSON fayl emas':e.message)+'.');return}
  finally{impBusy=false}
  if(!F||!(F.s.length+F.d.length+F.signers.length+F.links.length)){
    flash(F&&F.dup+F.have?'Faylda yangi narsa yo\'q: hammasi sizda bor.':'Faylda yaroqli ishora topilmadi.'+(F&&F.noconsent+F.erased?' '+(F.noconsent+F.erased)+' ta namuna egasining roziligi yo\'qligi uchun olinmadi.':''));return}
  F.name=file.name.slice(0,60);F.kind=kind;IMPD=F;flash('');
  // Fayl boshqa qurilmadan bo'lsa, "Men (o'zim)" boshqa odam bo'lishi mumkin: kimligini faqat foydalanuvchi biladi
  $('impwhob').hidden=!impSelf(F)||F.device===deviceId();const w=$('impwho');w.innerHTML='';
  [['','Tanlang...'],['self','Men (o\'zim): bu mening boshqa qurilmam'],...S.signers.map(s=>[s.id,s.code]),['skip','Boshqa odam: bu yozuvlar olinmasin']].forEach(([v,t])=>{
    const o=document.createElement('option');o.value=v;o.textContent=t;w.appendChild(o)});
  $('impclash').checked=$('implinks').checked=false;impShow();
  const d=$('impd');if(d.showModal)d.showModal();else d.setAttribute('open','')}
const impClose=()=>{const d=$('impd');if(d.close)d.close();else d.removeAttribute('open');IMPD=null};

async function impApply(){const F=IMPD;if(!F||$('impok').disabled)return;
  const P=impPlan(F,impOpt()),im=uid(),tag=q=>({...q,id:uid(),im}),s=P.s.map(tag),d=P.d.map(tag),links={...LINKS};
  P.links.forEach(([w,u])=>{links[w]=u});
  const imports=[...IMPS,{id:im,name:F.name,t:Date.now(),n:s.length+d.length,sg:P.signers.map(x=>x.id),links:P.links}].slice(-IMP_LOG);
  $('impok').disabled=true;
  if(!await dbImport({s,d,signers:P.signers,imports,links})){$('impok').disabled=false;$('impmsg').textContent='Import qilinmadi, hech narsa o\'zgarmadi: xotira to\'lgan yoki ombor yopiq.';return}
  impClose();impsLoad(imports);showVidCount();sgRender();nnStatus();lex();
  flash('Qo\'shildi: '+[s.length+d.length?s.length+d.length+' ta namuna':'',P.signers.length?P.signers.length+' ta ishtirokchi':'',P.links.length?P.links.length+' ta video havola':''].filter(Boolean).join(', ')
    +'. Yoqmasa, pastdagi "Importlar" ro\'yxatidan bekor qiling.')}

/* ===== Importlar ro'yxati va bekor qilish ===== */
const okImp=x=>!!x&&okId(x.id)&&typeof x.name==='string'&&Number.isFinite(x.t)&&Array.isArray(x.sg)&&Array.isArray(x.links);
function impsLoad(a){IMPS=Array.isArray(a)?a.filter(okImp):[];impsRender()}
function impsRender(){const ul=$('implist');ul.innerHTML='';$('impbox').hidden=!IMPS.length;
  [...IMPS].reverse().forEach(r=>{const li=document.createElement('li'),t=document.createElement('span'),b=document.createElement('button');
    t.textContent='📥 '+r.name+' · '+new Date(r.t).toLocaleDateString('uz-UZ')+' · '+r.n+' ta namuna'+(r.links.length?', '+r.links.length+' ta video havola':'');
    b.className='btn ghost';b.type='button';b.textContent='Bekor qilish';b.setAttribute('aria-label','Importni bekor qilish: '+r.name);b.onclick=()=>impUndo(r.id);
    li.append(t,b);ul.appendChild(li)})}
async function impUndo(id){const r=IMPS.find(x=>x.id===id);if(!r)return;
  const all=S.samples.concat(S.dyn),n=all.filter(q=>q.im===id).length;
  if(!confirm('"'+r.name+'" importi bekor qilinsinmi? U bilan kelgan '+n+' ta namuna'+(r.links.length?' va '+r.links.length+' ta video havola':'')+' o\'chiriladi. Import paytidan keyin o\'zingiz yozganlaringiz qoladi.'))return;
  // Shu import bilan kelgan ishtirokchi: boshqa yozuvi yoki videosi bo'lmasa, u ham o'chadi
  const left=new Set(all.filter(q=>q.im!==id).map(q=>q.sg)),gone=r.sg.filter(x=>!left.has(x)&&!vidsOf(x).length);
  const links={...LINKS};r.links.forEach(([w,u])=>{if(links[w]===u)delete links[w]});
  if(!await dbPurge(q=>q.im===id,{signers:gone,links,nn:!!NN.info&&NN.info.date>r.t,imports:IMPS.filter(x=>x.id!==id)})){flash('Bekor qilinmadi. Qayta urinib ko\'ring.');return}
  impsLoad(IMPS.filter(x=>x.id!==id));sgRender();showVidCount();nnStatus();lex();flash('Import bekor qilindi: '+n+' ta namuna o\'chirildi.')}

['impwho','impclash','implinks'].forEach(id=>{$(id).onchange=impShow});
$('impok').onclick=impApply;$('impno').onclick=impClose;$('impd').onclose=()=>{IMPD=null};
$('imp').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';impOpen(f)};
$('vimp').onclick=()=>$('vfile').click();
$('vfile').onchange=e=>{const f=e.target.files[0];e.target.value='';impOpen(f,'links')};
