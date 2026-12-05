/* ---------- Suhbat oynasi ----------
   Ikkala tomonning gaplari bitta ro'yxatda, chat ko'rinishida:
     'voice' - ovoz bilan aytilgan gap (mikrofon orqali tanilgan)
     'sign'  - ishoralardan tuzilgan gap (ilova ovoz chiqarib aytadi)
     'text'  - yozilgan gap (ilova ovoz chiqarib aytadi)
   Xabar odamning kimligiga qarab emas, gap QANDAY kelganiga qarab belgilanadi:
   gapira olmaydigan odam eshitishi, kar odam esa gapira olishi mumkin.
   Gap tugaganini ko'rsatish uchun har bir xabar alohida. Xabarni bosganda u butun ekranda katta ko'rinadi:
   telefonni suhbatdoshga burib ko'rsatish oson. Suhbat faqat xotirada turadi va hech qayerga saqlanmaydi. */
const CHAT=[];const CHAT_MAX=100;
const VIA={voice:'🗣 Ovozdan',sign:'🤟 Ishoradan',text:'✍ Yozuvdan'};

function chatAdd(via,text){
  text=String(text||'').replace(/\s+/g,' ').trim();if(!text)return;
  const last=CHAT[CHAT.length-1];
  if(last&&last.via===via&&last.text===text&&Date.now()-last.t<3000)return;   // bir xil gap ikki marta tushmasin
  CHAT.push({via,text,t:Date.now()});if(CHAT.length>CHAT_MAX)CHAT.shift();
  chatRender();
  if(via==='voice')notifyHit()}   // kar odam ekranga qaramasa ham sezsin: titrash va yashil ramka
function chatClear(){CHAT.length=0;chatRender()}
function chatRender(){const ol=$('chat');ol.textContent='';
  if(!CHAT.length){const li=document.createElement('li');li.className='empty';li.textContent='Hali gap yo\'q. Mikrofonni yoqing yoki pastda yozing.';ol.appendChild(li);return}
  CHAT.forEach(m=>{const li=document.createElement('li');li.className=m.via==='voice'?'them':'me';li.dataset.via=m.via;li.tabIndex=0;
    const w=document.createElement('small');w.textContent=VIA[m.via]+' · '+new Date(m.t).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'});
    const p=document.createElement('p');p.textContent=m.text;li.append(w,p);
    li.onclick=()=>bigShow(m.text);li.onkeydown=e=>{if(e.key==='Enter')bigShow(m.text)};
    ol.appendChild(li)});
  ol.lastChild.scrollIntoView({block:'nearest'})}

/* Katta matn: butun ekranda, suhbatdoshga ko'rsatish uchun */
function bigShow(t){setTxt('bigt',t);const b=$('bigv');b.hidden=false;b.focus&&b.focus()}
$('bigv').tabIndex=-1;
$('bigv').onclick=()=>$('bigv').hidden=true;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('bigv').hidden)$('bigv').hidden=true});

/* Yozib gapirish: gapirmasdan, yozib aytish (masalan, gapira olmaydigan odam) */
$('tyf').onsubmit=e=>{e.preventDefault();const t=$('ty').value.trim();if(!t)return;
  if(S.mode==='text')bigShow(t);else speak(t);
  chatAdd('text',t);$('ty').value='';$('ty').focus()};
chatRender();
