/* ---------- Tayyor so'zlar to'plami ----------
   ⭐ guruhlar: suhbat uchun eng kerakli so'zlar, MUHIMLIGI bo'yicha tartiblangan. Lug'atni shulardan boshlang.
   Fe'llar -moq shaklida (Bormoq), shunda "Gap tuzish" ularni to'g'ri tuslaydi: MEN BORMOQ -> Men boraman.
   Batafsil: docs/LUGAT.md */
const PACK={
'⭐ 1. Asosiy suhbat':['Assalomu alaykum','Rahmat','Ha','Yo\'q','Tushundim','Tushunmadim','Iltimos','Kechirasiz','Men','Siz','U','Biz','Kerak','Yordam','Yana bir marta','Sekinroq','Yozib bering','Kutmoq','Savol','Xayr'],
'⭐ 2. Shifoxona':['Shifokor','Og\'riq','Kasal','Bosh','Qorin','Tish','Isitma','Dori','Tez yordam','Allergiya','Qon','Homilador'],
'⭐ 3. Do\'kon va pul':['Qancha','Pul','Narx','Sotib olmoq','Bermoq','Olmoq','Arzon','Qimmat','Karta','Naqd'],
'⭐ 4. Yo\'l va transport':['Qayerda','Bormoq','Kelmoq','Bekat','Avtobus','Metro','Taksi','Chap','O\'ng','To\'g\'ri','Uy','Manzil'],
'⭐ 5. Vaqt va savollar':['Nima','Kim','Qachon','Nega','Qanday','Hozir','Bugun','Ertaga','Kecha','Soat','Daqiqa'],
'⭐ 6. Davlat idoralari':['Hujjat','Pasport','Ariza','Imzo','Navbat','Telefon raqam','Ism','Familiya','Ishlamoq','O\'qimoq'],
'Salomlashish':['Assalomu alaykum','Xayrli tong','Xayr','Rahmat','Iltimos','Kechirasiz','Xush kelibsiz','Tanishganimdan xursandman'],
'Oila':['Ona','Ota','Aka','Opa','Uka','Singil','Bobo','Buvi','Farzand','Do\'st'],
'Raqamlar':['Bir','Ikki','Uch','To\'rt','Besh','Olti','Yetti','Sakkiz','To\'qqiz','O\'n'],
'Savollar':['Nima','Kim','Qayerda','Qachon','Nega','Qancha','Qanday'],
'Kundalik':['Ovqat','Suv','Non','Choy','Uy','Maktab','Ish','Pul','Telefon','Do\'kon','Transport','Hojatxona','Kitob'],
'Holat':['Yaxshi','Yomon','Xursand','Xafa','Charchadim','Ochman','Chanqadim','Sevaman','Tushundim','Tushunmadim','Ha','Yo\'q'],
'Favqulodda':['Yordam kerak','Shifokor','Tez yordam','Og\'riq','Politsiya','Xavf','Yo\'qoldim','Dori'],
'Vaqt':['Bugun','Ertaga','Kecha','Hozir','Keyin','Soat','Kun','Hafta'],
'Ranglar':['Qizil','Ko\'k','Yashil','Sariq','Oq','Qora','Pushti','Jigarrang','Kulrang','Binafsha'],
'Hayvonlar':['Mushuk','It','Ot','Sigir','Qo\'y','Tovuq','Baliq','Qush','Sher','Echki'],
'Meva va sabzavot':['Olma','Anor','Uzum','Nok','Behi','Qovun','Tarvuz','Sabzi','Kartoshka','Piyoz','Pomidor','Bodring'],
'Kasblar':['O\'qituvchi','Haydovchi','Oshpaz','Quruvchi','Dasturchi','Talaba','O\'quvchi','Sotuvchi','Hamshira'],
'Tana a\'zolari':['Bosh','Ko\'z','Quloq','Burun','Og\'iz','Qo\'l','Oyoq','Tish','Qorin','Yurak'],
'Hafta kunlari':['Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba','Yakshanba'],
'Joylar':['Toshkent','Jizzax','Samarqand','Buxoro','Maktab','Institut','Kasalxona','Bozor','Masjid','Vokzal'],
'Daktil alifbo (29 harf)':'A B D E F G H I J K L M N O P Q R S T U V X Y Z'.split(' ').concat(['O\'','G\'','SH','CH','NG'])};
let wz=null;const done=w=>S.samples.some(q=>q.l===w)||S.dyn.some(q=>q.l===w);
Object.keys(PACK).forEach(k=>{const o=document.createElement('option');o.value=k;o.textContent=k+' ('+PACK[k].length+')';$('pk').appendChild(o)});
function wzRender(){const el=$('wz');if(!wz){el.innerHTML='';return}
  const L=PACK[wz.k],w=L[wz.i];
  el.innerHTML=(w?'<div class="out" style="min-height:0;margin-top:10px">'+esc(w)+'</div><p class="msg">'+(wz.i+1)+' / '+L.length+'. Shu so\'zning ishorasini ko\'rsating va "Yozib olish"ni bosing. <a href="https://imo-ishora.uz/dictionary" target="_blank" rel="noopener" style="color:var(--acc)">Rasmiy lug\'atda ko\'rish ↗</a></p><div class="row"><button class="btn" id="wr">Yozib olish</button><button class="btn ghost" id="wk">O\'tkazib yuborish</button></div>':'<p class="msg">Bu guruh tugadi.</p>')
   +'<div class="chips">'+L.map((x,i)=>'<button class="chip'+(done(x)?' ok':'')+'" data-i="'+i+'">'+(done(x)?'✓ ':'')+esc(x)+'</button>').join('')+'</div>';
  el.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{wz.i=+b.dataset.i;wzRender()});
  if(w){$('wr').onclick=()=>capture(w,ok=>{if(ok)wz.i++;wzRender()});$('wk').onclick=()=>{wz.i++;wzRender()}}}
$('wst').onclick=()=>{const k=$('pk').value,i=PACK[k].findIndex(x=>!done(x));wz={k,i:i<0?0:i};wzRender()};

/* ---------- Lug'at ---------- */
function lex(){const ul=$('lex');ul.innerHTML='';const g={};
  const G=l=>g[l]=g[l]||{s:0,d:0,v:false};
  S.samples.forEach(q=>G(q.l).s++);S.dyn.forEach(q=>G(q.l).d++);
  const lower={};Object.keys(g).forEach(l=>lower[l.toLowerCase()]=l);
  Object.keys(VIDBLOB).forEach(w=>{G(lower[w]||w).v=true});
  Object.keys(g).sort((x,y)=>x.localeCompare(y,'uz')).forEach(l=>{const li=document.createElement('li'),a=g[l];
    li.innerHTML='<span>'+esc(l)+' <small>'+[a.s?a.s+' qo\'l holati':'',a.d?a.d+' harakat':'',a.v?'🎬 video':''].filter(Boolean).join(' · ')+'</small></span>';
    const x=document.createElement('button');x.className='x';x.textContent='×';x.setAttribute('aria-label','O\'chirish: '+l);
    x.onclick=async()=>{if(!confirm('"'+l+'" ishorasi o\'chirilsinmi?'))return;
      const rs=S.samples.filter(q=>q.l===l),rd=S.dyn.filter(q=>q.l===l);
      S.samples=S.samples.filter(q=>q.l!==l);S.dyn=S.dyn.filter(q=>q.l!==l);
      await Promise.all([saveSamples([],rs),saveDyn([],rd),a.v?delVideo(l.toLowerCase()):0]);showVidCount();lex()};
    li.appendChild(x);ul.appendChild(li)});
  if(S.builtin)Object.entries(BUILTIN).forEach(([k,v])=>{const li=document.createElement('li');li.innerHTML='<span>'+esc(v)+' <small>namuna ishora, rasmiy emas (barmoqlar: '+k+')</small></span>';ul.appendChild(li)});
  storageInfo().then(t=>setTxt('sinfo',(Object.keys(g).length)+' ta ishora. '+t))}
$('exp').onclick=()=>{
  const links={};for(const w in VID)if(!VIDBLOB[w])links[w]=VID[w];
  const data={format:'ishora-tarjimon',version:3,exported:new Date().toISOString(),
    signers:S.signers.map(({id,code,hand,exp,consent})=>({id,code,hand,exp,consent})),
    s:S.samples.map(({l,f,p,sg,ss})=>({l,f,...(p?{p}:{}),sg,ss})),d:S.dyn.map(({l,d,sg,ss})=>({l,d,sg,ss})),v:links};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='ishoralar.json';a.click();
  if(Object.keys(VIDBLOB).length)flash('Eslatma: yuklangan video fayllar eksportga kirmaydi (faqat havolalar).')};
$('imp').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const a=JSON.parse(r.result);{const o=Array.isArray(a)?{s:a,d:[]}:a;const ns=cleanS(o.s).map(q=>({id:uid(),...q})),nd=cleanD(o.d).map(q=>({id:uid(),...q})),bad=(Array.isArray(o.s)?o.s.length:0)+(Array.isArray(o.d)?o.d.length:0)-ns.length-nd.length;
      if(o.v&&typeof o.v==='object'){addVid(o.v);saveVidLinks()}
      if(Array.isArray(o.signers))for(const sg of o.signers.filter(okSigner))if(!S.signers.some(x=>x.id===sg.id)){
        if(S.signers.some(x=>x.code===sg.code))sg.code=nextCode();S.signers.push(sg);saveSigner(sg)}
      if(typeof sgRender==='function')sgRender();
      if(!ns.length&&!nd.length){flash('Faylda yaroqli ishora topilmadi.');return}
      S.samples=S.samples.concat(ns);S.dyn=S.dyn.concat(nd);saveSamples(ns,[]);saveDyn(nd,[]);lex();
      flash('Import: '+(ns.length+nd.length)+' ta namuna qo\'shildi'+(bad>0?', '+bad+' ta noto\'g\'ri namuna tashlab ketildi.':'.'))}}catch(x){flash('Fayl noto\'g\'ri.')}};r.readAsText(f)};

