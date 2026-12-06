/* ---------- Gap tuzish (qoidalar bilan, AI'siz) ----------
   Imo-ishora tilida qo'shimchalar, zamon va bog'lamalar odatda ko'rsatilmaydi:
     MEN MAKTAB BORMOQ        ->  Men maktabga boraman.
     KECHA U KITOB O'QIMOQ    ->  Kecha u kitob o'qidi.
     BIZ HOZIR ISHLAMOQ       ->  Biz hozir ishlayapmiz.
     MEN ERTAGA KELMOQ YO'Q   ->  Men ertaga kelmayman.
     SEN TALABA ?             ->  Sen talabamisan?
   Bu oddiy qoidalar: har doim to'g'ri chiqmaydi, shuning uchun natija "taklif" sifatida ko'rsatiladi.
   Server ulangan bo'lsa, AI yaxshiroq variant beradi (server/README.md). */
const GR={
  pron:{men:1,sen:2,u:3,biz:4,siz:5,ular:6},
  // shaxs qo'shimchalari: hozirgi-kelasi zamon, o'tgan zamon, ot-kesim (bog'lama)
  pres:{1:'man',2:'san',3:'di',4:'miz',5:'siz',6:'di'},
  past:{1:'m',2:'ng',3:'',4:'k',5:'ngiz',6:''},
  cop:{1:'man',2:'san',3:'',4:'miz',5:'siz',6:''},
  dat:{men:'menga',sen:'senga',u:'unga',biz:'bizga',siz:'sizga',ular:'ularga'},
  poss:{1:'im',2:'ing',3:'i',4:'imiz',5:'ingiz',6:'lari'},
  past_t:['kecha','o\'tgan','avval','oldin','bayagi'],
  cont_t:['hozir'],
  neg:['yo\'q','emas','-'],
  q:['?','savol'],
  motion:['bor','kel','ket','yugur','qayt','chiq','tush','kir','jo\'na','uch','yur','ko\'ch'],
  time:['bugun','ertaga','indin','kecha','hozir','keyin','avval','oldin','har kuni','ertalab','kechqurun']};

const endsVowel=w=>/(?:[aeiu]|o'|o)$/.test(w);
function verbStem(w){const m=/^(.+?)(moq|mak)$/.exec(w);return m?m[1]:null}   // bormoq -> bor, o'qimoq -> o'qi
function dative(w){if(/k$/.test(w))return w+'ka';if(/q$/.test(w))return w+'qa';return w+'ga'}

/* Fe'lni tuslash: stem + zamon + inkor + shaxs */
function conj(stem,p,tense,neg){
  if(tense==='past')return stem+(neg?'ma':'')+'di'+GR.past[p]+(p===6?'lar':'');
  if(tense==='cont')return stem+(neg?'ma':'')+'yap'+GR.pres[p].replace(/^di$/,'ti')+(p===6?'lar':'');
  // hozirgi-kelasi zamon: unli bilan tugasa -y-, undosh bilan tugasa -a-
  const base=neg?stem+'may':stem+(endsVowel(stem)?'y':'a');
  return base+GR.pres[p]+(p===6?'lar':'')}

function buildSentence(glosses){
  let w=glosses.map(g=>uzNorm(String(g)).toLowerCase().trim()).filter(Boolean);
  if(!w.length)return'';
  const isQ=w.some(x=>GR.q.includes(x)),isNeg=w.some(x=>GR.neg.includes(x));
  w=w.filter(x=>!GR.q.includes(x)&&!GR.neg.includes(x));
  if(!w.length)return'';
  // "kerak" gaplari: MEN YORDAM KERAK -> Menga yordam kerak; MEN BORMOQ KERAK -> Men borishim kerak
  const ki=w.indexOf('kerak');
  if(ki>=0){
    let rest=w.filter((_,i)=>i!==ki);const pj=rest.findIndex(x=>x in GR.pron),pp=pj>=0?GR.pron[rest[pj]]:1;
    let vj=-1;for(let i=rest.length-1;i>=0;i--)if(verbStem(rest[i])){vj=i;break}
    if(vj>=0){const st=verbStem(rest[vj]),v=st+(endsVowel(st)?'sh':'ish')+GR.poss[pp];
      // o'qi+sh+im -> o'qishim; bor+ish+im -> borishim; 3-shaxs: borishi
      rest=rest.filter((_,i)=>i!==vj);
      if(GR.motion.includes(st))for(let i=rest.length-1;i>=0;i--){const x=rest[i];if(x in GR.pron||GR.time.includes(x)||/(ga|ka|qa)$/.test(x))continue;rest[i]=dative(x);break}
      rest.push(v)}
    else if(pj>=0)rest[pj]=GR.dat[rest[pj]];
    let s=[...rest,'kerak'+(isNeg?' emas':'')+(isQ?'mi':'')].join(' ');
    return s.charAt(0).toUpperCase()+s.slice(1)+(isQ?'?':'.')}
  const tense=w.some(x=>GR.past_t.includes(x))?'past':w.some(x=>GR.cont_t.includes(x))?'cont':'pres';
  const pi=w.findIndex(x=>x in GR.pron),p=pi>=0?GR.pron[w[pi]]:1;   // ega yo'q bo'lsa: "men" (ishora ko'rsatuvchi o'zi haqida)
  let vi=-1;for(let i=w.length-1;i>=0;i--)if(verbStem(w[i])){vi=i;break}
  let out;
  if(vi>=0){
    const stem=verbStem(w[vi]);
    // Fe'l gapning oxiriga (o'zbek tilida kesim oxirida turadi)
    const rest=w.filter((_,i)=>i!==vi);
    // Harakat fe'li oldidagi joy otiga -ga qo'shiladi: maktab -> maktabga
    if(GR.motion.includes(stem)){
      for(let i=rest.length-1;i>=0;i--){const x=rest[i];
        if(x in GR.pron||GR.time.includes(x)||/(ga|ka|qa)$/.test(x))continue;
        rest[i]=dative(x);break}}
    let v=conj(stem,p,tense,isNeg);
    if(isQ)v+='mi';
    out=[...rest,v]}
  else{
    // Fe'lsiz gap: "MEN TALABA" -> "Men talabaman"; inkor: "talaba emasman"
    out=w.slice();const last=out.length-1;
    if(pi>=0&&last>pi&&!(out[last] in GR.pron)){
      if(isNeg)out.push('emas'+GR.cop[p]+(isQ?'mi':''));
      else out[last]+=(isQ?'mi':'')+GR.cop[p]}
    else if(isNeg)out.push(isQ?'emasmi':'emas');
    else if(isQ)out[last]+='mi'}
  let s=out.join(' ');
  return s.charAt(0).toUpperCase()+s.slice(1)+(isQ?'?':'.')}

/* ---------- Tarjima oynasidagi "Gap tuzish" ---------- */
const GAP={words:'',text:'',ai:false,busy:false};
function gapKey(){return S.words.join('\u0001')}
function gapShow(){const g=$('gap');
  if(!GAP.text||GAP.words!==gapKey()||S.mode==='voice'){g.hidden=true;return}
  g.hidden=false;$('gapt').textContent=GAP.text;$('gaps').textContent=GAP.ai?'AI tuzdi':'Qoidalar bilan tuzildi'}
async function gapMake(){
  if(S.spell){flash('Harflab yozishda gap tuzilmaydi: so\'z allaqachon tayyor.');return}
  if(!S.words.length){flash('Avval ishoralarni ko\'rsating.');return}
  const key=gapKey(),rule=buildSentence(S.words);
  Object.assign(GAP,{words:key,text:rule,ai:false});gapShow();
  if(!(SRV.ok&&SRV.sentence)||GAP.busy)return;
  GAP.busy=true;$('gapt').setAttribute('aria-busy','true');
  try{const r=await srvFetch('/sentence',{glosses:S.words,draft:rule});
    const j=await r.json();
    if(r.ok&&j.sentence&&GAP.words===key)Object.assign(GAP,{text:String(j.sentence).slice(0,300),ai:true});
    else if(!r.ok)flash('AI javob bermadi, qoidalar bilan tuzilgan gap ko\'rsatildi.')}
  catch(e){flash('Server bilan aloqa yo\'q, qoidalar bilan tuzilgan gap ko\'rsatildi.')}
  finally{GAP.busy=false;$('gapt').removeAttribute('aria-busy');gapShow()}}
function gapCurrent(){return GAP.text&&GAP.words===gapKey()?GAP.text:''}
$('gapb').onclick=gapMake;
