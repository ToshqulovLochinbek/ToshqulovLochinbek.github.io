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
function lex(){const ul=$('lex');ul.innerHTML='';const g=dict(),lower=dict();
  const G=l=>g[l]=g[l]||{s:0,d:0,v:'',k:false};
  S.samples.forEach(q=>G(q.l).s++);S.dyn.forEach(q=>G(q.l).d++);
  Object.keys(g).forEach(l=>lower[l.toLowerCase()]=l);
  Object.keys(VIDBLOB).forEach(w=>{G(lower[w]||w).v=VIDSG[w]?signerName(VIDSG[w]):'egasi yozilmagan'});
  Object.keys(LINKS).forEach(w=>{G(lower[w]||w).k=true});
  Object.keys(g).sort((x,y)=>x.localeCompare(y,'uz')).forEach(l=>{const li=document.createElement('li'),a=g[l];
    li.innerHTML='<span>'+esc(l)+' <small>'+[a.s?a.s+' qo\'l holati':'',a.d?a.d+' harakat':'',a.v?'🎬 video ('+esc(a.v)+')':'',a.k?'🔗 video havola':''].filter(Boolean).join(' · ')+'</small></span>';
    const x=document.createElement('button');x.className='x';x.textContent='×';x.setAttribute('aria-label','O\'chirish: '+l);
    x.onclick=async()=>{const w=l.toLowerCase(),nn=!!NN.models&&Object.values(NN.models).some(m=>m.labels.includes(l));
      if(!confirm('"'+l+'" o\'chirilsinmi?'+(a.v?' Unga biriktirilgan video ham o\'chadi.':'')+(nn?' Neyron model shu ishoradan ham o\'rgangan: u ham o\'chadi, keyin qayta o\'rgatasiz.':'')))return;
      const links=dict();Object.keys(LINKS).forEach(k=>{if(k!==w)links[k]=LINKS[k]});
      if(!await dbPurge(q=>q.l===l,{label:l,nn,links,video:r=>r.w===w}))flash('"'+l+'" o\'chirilmadi. Qayta urinib ko\'ring.');
      showVidCount();sgInfo();lex()};
    li.appendChild(x);ul.appendChild(li)});
  if(S.builtin)Object.entries(BUILTIN).forEach(([k,v])=>{const li=document.createElement('li');li.innerHTML='<span>'+esc(v)+' <small>namuna ishora, rasmiy emas (barmoqlar: '+k+')</small></span>';ul.appendChild(li)});
  storageInfo().then(t=>setTxt('sinfo',(Object.keys(g).length)+' ta ishora. '+t+backupNote()))}
// Eksport va import: js/import.js
