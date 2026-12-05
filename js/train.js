/* ---------- Tayyor so'zlar to'plami ---------- */
const PACK={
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
  S.samples.forEach(q=>{(g[q.l]=g[q.l]||{s:0,d:0}).s++});S.dyn.forEach(q=>{(g[q.l]=g[q.l]||{s:0,d:0}).d++});
  Object.keys(g).forEach(l=>{const li=document.createElement('li'),a=g[l];
    li.innerHTML='<span>'+esc(l)+' <small>'+(a.s?a.s+' qo\'l holati ':'')+(a.d?a.d+' harakat':'')+'</small></span>';
    const x=document.createElement('button');x.className='x';x.textContent='×';x.setAttribute('aria-label','O\'chirish');
    x.onclick=()=>{S.samples=S.samples.filter(q=>q.l!==l);S.dyn=S.dyn.filter(q=>q.l!==l);save();saveD();lex()};li.appendChild(x);ul.appendChild(li)});
  Object.entries(BUILTIN).forEach(([k,v])=>{const li=document.createElement('li');li.innerHTML='<span>'+v+' <small>tayyor ishora (barmoqlar: '+k+')</small></span>';ul.appendChild(li)})}
$('exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({s:S.samples,d:S.dyn})],{type:'application/json'}));a.download='ishoralar.json';a.click()};
$('imp').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const a=JSON.parse(r.result);{const o=Array.isArray(a)?{s:a,d:[]}:a;const ns=cleanS(o.s),nd=cleanD(o.d),bad=(Array.isArray(o.s)?o.s.length:0)+(Array.isArray(o.d)?o.d.length:0)-ns.length-nd.length;
      if(!ns.length&&!nd.length){flash('Faylda yaroqli ishora topilmadi.');return}
      S.samples=S.samples.concat(ns);S.dyn=S.dyn.concat(nd);save();saveD();lex();
      flash('Import: '+(ns.length+nd.length)+' ta namuna qo\'shildi'+(bad>0?', '+bad+' ta noto\'g\'ri namuna tashlab ketildi.':'.'))}}catch(x){flash('Fayl noto\'g\'ri.')}};r.readAsText(f)};

