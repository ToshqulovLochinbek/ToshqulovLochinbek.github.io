/* ---------- Darsdan kesib olish ----------
   Uzun dars videosida (masalan, ruxsat olingan YouTube darslari) o'qituvchi ko'p so'zni ketma-ket ko'rsatadi.
   Inson videoni ko'radi va har bir so'z uchun: qayerdan boshlanadi, qayerda tugaydi, qaysi so'z ekanini belgilaydi.
   Keyin ilova har bir bo'lakdan qo'l harakatini o'rganadi ("Videodan o'rgatish" bilan aynan bir xil usulda).

   Nima uchun so'zni inson belgilaydi: ilova (va AI) videodagi ishora qaysi so'z ekanini bilmaydi.
   Taxmin qilib belgilash = ishorani o'ylab topish. Shuning uchun har bir bo'lakni odam ko'rib tasdiqlaydi.

   Belgilar shu qurilmada (localStorage) video fayl nomi va hajmi bo'yicha saqlanadi: uzun darsni bir necha
   kunda belgilash mumkin. Ro'yxatni JSON qilib yuklab olib, boshqa odamga tekshirtirish ham mumkin.
   Video hech qayerga yuborilmaydi. */
const LC={file:null,key:'',clips:[],t0:null,t1:null};
const LC_MAX=10;   // bitta bo'lak eng ko'pi 10 soniya
const fmtT=t=>{const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1)};
const lcStore=()=>loadJSON('ishora_lessons',{});
function lcSave(){const all=lcStore();all[LC.key]={name:LC.file.name,clips:LC.clips,at:Date.now()};
  // eng ko'pi 30 ta dars eslab qolinadi (eng eskisi o'chiriladi)
  const ks=Object.keys(all).sort((a,b)=>all[b].at-all[a].at);ks.slice(30).forEach(k=>delete all[k]);
  store('ishora_lessons',all)}
const okClip=c=>c&&okLabel(c.l)&&Number.isFinite(c.t0)&&Number.isFinite(c.t1)&&c.t1>c.t0&&c.t1-c.t0<=LC_MAX&&(c.type==='st'||c.type==='dyn');

function lcOpen(file){
  if(!file||!/^video\//.test(file.type)){flash('Video fayl tanlang.');return}
  const pl=$('lcv');if(pl.src)URL.revokeObjectURL(pl.src);
  pl.src=URL.createObjectURL(file);pl.playbackRate=+$('lcr').value;pl.hidden=false;$('lcbox').hidden=false;
  LC.file=file;LC.key=file.name+'|'+file.size;LC.t0=LC.t1=null;
  const saved=lcStore()[LC.key];LC.clips=saved&&Array.isArray(saved.clips)?saved.clips.filter(okClip):[];
  const dl=$('lcl');dl.innerHTML='';knownLabels().forEach(l=>{const o=document.createElement('option');o.value=l;dl.appendChild(o)});
  lcRender();if(LC.clips.length)flash('Bu dars uchun avval belgilangan '+LC.clips.length+' ta bo\'lak yuklandi.')}

function lcMark(which){const pl=$('lcv');if(!LC.file)return;
  LC[which]=pl.currentTime;if(which==='t0'&&LC.t1!=null&&LC.t1<=LC.t0)LC.t1=null;lcRender()}

function lcAdd(){
  const l=normLabel($('lcw').value),c={id:uid(),l,t0:LC.t0,t1:LC.t1,type:$('lct').value,done:false};
  if(LC.t0==null||LC.t1==null){setTxt('lcmsg','Avval "Boshi" va "Oxiri" ni belgilang.');return}
  if(LC.t1<=LC.t0){setTxt('lcmsg','Oxiri boshidan keyin bo\'lishi kerak.');return}
  if(LC.t1-LC.t0>LC_MAX){setTxt('lcmsg','Bo\'lak juda uzun: eng ko\'pi '+LC_MAX+' soniya. Faqat bitta so\'zni belgilang.');return}
  if(!okLabel(l)){setTxt('lcmsg','So\'zni yozing (eng ko\'pi '+MAXLABEL+' belgi).');return}
  LC.clips.push(c);LC.clips.sort((a,b)=>a.t0-b.t0);LC.t0=LC.t1=null;$('lcw').value='';
  lcSave();lcRender();setTxt('lcmsg','"'+l+'" qo\'shildi. Keyingi so\'zga o\'ting.')}

// Bo'lakni ko'rish: boshidan o'ynaydi, oxirida to'xtaydi
function lcPlay(c){const pl=$('lcv');pl.currentTime=c.t0;pl.play().catch(()=>{});
  const stop=()=>{if(pl.currentTime>=c.t1){pl.pause();pl.removeEventListener('timeupdate',stop)}};pl.addEventListener('timeupdate',stop)}
function lcDel(id){LC.clips=LC.clips.filter(c=>c.id!==id);lcSave();lcRender()}

function lcRender(){
  setTxt('lcmark','Boshi: '+(LC.t0==null?'—':fmtT(LC.t0))+' · Oxiri: '+(LC.t1==null?'—':fmtT(LC.t1))
    +(LC.t0!=null&&LC.t1!=null&&LC.t1>LC.t0?' ('+(LC.t1-LC.t0).toFixed(1)+' s)':''));
  const ul=$('lclist');ul.innerHTML='';
  LC.clips.forEach((c,i)=>{const li=document.createElement('li');
    li.innerHTML='<span>'+(c.done?'✓ ':'')+(i+1)+'. <b>'+esc(c.l)+'</b> · '+fmtT(c.t0)+'–'+fmtT(c.t1)+' · '+(c.type==='dyn'?'harakatli':'qo\'l holati')
      +(c.msg?' · <small>'+esc(c.msg)+'</small>':'')+'</span>';
    const pb=document.createElement('button');pb.className='btn ghost';pb.type='button';pb.textContent='▶';pb.title='Bo\'lakni ko\'rish';pb.setAttribute('aria-label','Ko\'rish: '+c.l);pb.onclick=()=>lcPlay(c);
    const db=document.createElement('button');db.className='btn ghost';db.type='button';db.textContent='✕';db.title='O\'chirish';db.setAttribute('aria-label','O\'chirish: '+c.l);db.onclick=()=>lcDel(c.id);
    li.append(pb,db);ul.appendChild(li)});
  const left=LC.clips.filter(c=>!c.done).length;
  $('lcgo').disabled=!left||!!VT;$('lcgo').textContent='🧠 O\'rgatish ('+left+' ta yangi bo\'lak)';
  $('lcexp').hidden=!LC.clips.length}

async function lcTrain(){
  if(VT){flash('Videolar allaqachon qayta ishlanmoqda.');return}
  if(!S.signer||S.signer==='self'){flash('Avval darsdagi o\'qituvchi uchun ishtirokchi qo\'shing va tanlang (masalan, YT01): bu boshqa odamning ishorasi.');return}
  const todo=LC.clips.filter(c=>!c.done),sg=S.signer;if(!todo.length)return;
  VT={cancel:false};sgLock();$('lcx').hidden=false;lcRender();
  const wasPaused=paused;paused=true;let v=null,okN=0;
  try{setTxt('lcmsg','Qo\'l aniqlash modeli yuklanmoqda...');await getEngine();
    v=await loadVideo(LC.file);
    for(let i=0;i<todo.length&&!VT.cancel;i++){const c=todo[i];
      try{const frames=await extractFrames(v,$('lcm').checked,p=>setTxt('lcmsg',(i+1)+' / '+todo.length+' · "'+c.l+'" · '+Math.round(p*100)+'%'),c.t0,Math.min(c.t1,v.duration));
        if(frames.filter(Boolean).length<6){c.msg='qo\'l deyarli ko\'rinmadi';continue}
        const r=await saveFromVideo(c.l,c.type,frames,sg);c.msg=r.msg;if(r.ok){c.done=true;okN++}else if(r.full)break}
      catch(e){if(e.message==='cancel')break;console.warn(e);c.msg=e.message||'xato'}}}
  catch(e){console.warn(e);flash('Model yoki video yuklanmadi: internetni tekshiring.')}
  finally{if(v)URL.revokeObjectURL(v.src);const cancelled=VT.cancel;VT=null;sgLock();paused=wasPaused;$('lcx').hidden=true;lcSave();lcRender();
    setTxt('lcmsg',(cancelled?'Bekor qilindi. ':'')+okN+' / '+todo.length+' ta bo\'lak o\'rgatildi.'+(okN?' Natijani Lug\'at → Aniqlik hisoboti va Neyron modelda tekshiring.':''));
    if(okN){sgInfo();if(!$('lex').closest('[data-p]').hidden)lex()}}}

// Belgilar ro'yxati (video emas): boshqa odam tekshirishi yoki boshqa qurilmada davom etish uchun
function lcExport(){const data={format:'ishora-dars',video:LC.file.name,size:LC.file.size,
    clips:LC.clips.map(({l,t0,t1,type})=>({l,t0:+t0.toFixed(2),t1:+t1.toFixed(2),type}))};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
  a.download=LC.file.name.replace(/\.[^.]+$/,'')+'-belgilar.json';a.click()}

$('lcopen').onclick=()=>$('lcf').click();
$('lcf').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)lcOpen(f)};
$('lcs').onclick=()=>lcMark('t0');
$('lce').onclick=()=>lcMark('t1');
$('lcadd').onclick=lcAdd;
$('lcw').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();lcAdd()}});
$('lcgo').onclick=lcTrain;
$('lcx').onclick=()=>{if(VT)VT.cancel=true};
$('lcexp').onclick=lcExport;
$('lcr').onchange=e=>{$('lcv').playbackRate=+e.target.value};
// Kompyuterda tez ishlash: [ = Boshi, ] = Oxiri (yozuv maydonida emas)
document.addEventListener('keydown',e=>{if(!LC.file||$('lcbox').closest('[data-p]').hidden||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(e.key==='[')lcMark('t0');else if(e.key===']')lcMark('t1')});
