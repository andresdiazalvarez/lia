const $=id=>document.getElementById(id), synth=window.speechSynthesis, audio=document.querySelector('audio')
let doc='', pos=0, lines=[], playing=false, token=0, source, version=0, historyList=[], focusText='', voices=[], pending=false, hit=-1, current, active
const message=t=>$('notice').textContent=t
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s/g,' ')
function listVoices(){
 const last=$('voice').value
 voices=(synth?.getVoices()||[]).filter(v=>v.lang.startsWith('es')).sort((a,b)=>Number(b.localService)-Number(a.localService))
 $('voice').replaceChildren(new Option('Voz en español',''),...voices.map(v=>new Option(v.name+(v.localService?'':' · en línea'),v.voiceURI)))
 $('voice').value=last||voices[0]?.voiceURI||''
}
listVoices()
if(synth)synth.onvoiceschanged=listVoices
let answerStop=null
function stop(){
 if(answerStop){answerStop.disabled=true;answerStop=null}
 token++;playing=false;synth?.cancel();$('play').textContent='▶';$('play').ariaLabel='Reproducir'
}
function locate(n,scroll=true,length=0){
 pos=Math.max(0,Math.min(n,doc.length))
 const i=Math.max(0,lines.findLastIndex(l=>l.start<=pos)),l=lines[i]
 $('range').value=pos
 $('position').textContent=l?'Párrafo '+(i+1)+' de '+lines.length+'  ·  '+Math.round(pos/doc.length*100)+' %':'Sin texto'
 if(active)active.el.textContent=active.text
 active=l
 if(!l)return
 const off=pos-l.start, end=off+(length||l.text.slice(off).match(/^\S+/)?.[0].length||1)
 const m=document.createElement('mark');m.textContent=l.text.slice(off,end)
 l.el.replaceChildren(l.text.slice(0,off),m,l.text.slice(end))
 if(scroll){
 const box=$('paper').getBoundingClientRect(),r=m.getBoundingClientRect()
 if(r.top<box.top||r.bottom>box.bottom)$('paper').scrollTop+=r.top-box.top-40
 }
}
function speak(str,answer=false){
 if(!str.trim())return
 if(!synth)return message('Abre el lector en Edge o Chrome para escuchar.')
 stop();audio.pause();playing=true
 $('play').textContent='Ⅱ';$('play').ariaLabel='Pausar'
 const id=token,base=pos
 let offset=0
 function run(){
 if(id!==token)return
 while(/\s/.test(str[offset]||''))offset++
 if(offset>=str.length){stop();if(!answer)locate(doc.length);return}
 let part=str.slice(offset,offset+180).split('\n')[0]
 if(part.length===180&&part.lastIndexOf(' ')>0)part=part.slice(0,part.lastIndexOf(' '))
 const u=current=new SpeechSynthesisUtterance(part)
 u.lang='es-ES';u.voice=voices.find(v=>v.voiceURI===$('voice').value)||null
 u.rate=parseFloat($('speed').value)
 if(!answer)locate(base+offset)
 u.onboundary=e=>{if(id===token&&!answer&&e.name==='word')locate(base+offset+e.charIndex)}
 u.onend=()=>{offset+=part.length;run()}
 u.onerror=()=>{if(token===id){stop();message('No se pudo leer. Prueba otra voz en español.')}}
 synth.speak(u)
 }
 run()
}
function play(){if(doc){if(pos>=doc.length)locate(0);speak(doc.slice(pos))}else if(source)audio.play().catch(()=>message('Formato no reproducible en este navegador.'));else message('Carga un texto primero.')}
$('play').onclick=()=>playing?stop():!audio.paused?audio.pause():play()
audio.onplay=()=>{stop();$('play').textContent='Ⅱ'}
audio.onpause=()=>{if(!playing)$('play').textContent='▶'}
function jump(n){const resume=playing;stop();locate(n);if(resume)play()}
$('range').oninput=e=>jump(+e.target.value)
$('prev').onclick=()=>jump(lines[lines.indexOf(active)-1]?.start||0)
$('after').onclick=()=>jump(lines[lines.indexOf(active)+1]?.start??doc.length)
$('speed').onchange=()=>{audio.playbackRate=parseFloat($('speed').value);if(playing)play()}
$('voice').onchange=()=>{if(playing)play()}
function selectText(s){
 focusText=s;$('focus').hidden=!s;$('focus').textContent='×  '+s.slice(0,42)+(s.length>42?'…':'')
}
$('focus').onclick=()=>selectText('')
function load(text,title,tag,keep=false){
 stop();audio.pause();version++;pending=false;hit=-1;message('');selectText('');$('term').value=''
 if(!keep){source=null;URL.revokeObjectURL(audio.src);audio.removeAttribute('src');audio.load()}
 $('record').hidden=!source
 $('convert').disabled=false
 $('title').textContent=title||'Mi lectura';$('tag').textContent=tag
 lines=[];active=null;$('paper').replaceChildren();doc=''
 for(const t of text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
 if(doc)doc+='\n'
 const start=doc.length,el=document.createElement('p')
 doc+=t;lines.push({el,start,text:t});el.textContent=t
 el.onclick=e=>{
 const sel=getSelection()
 if(!sel.isCollapsed&&$('paper').contains(sel.anchorNode)){selectText(sel.toString().trim());return}
 selectText('')
 const c=document.caretPositionFromPoint?.(e.clientX,e.clientY)
 let n=0
 if(c&&el.contains(c.offsetNode)){const r=document.createRange();r.selectNodeContents(el);r.setEnd(c.offsetNode,c.offset);n=r.toString().length;while(n&&/\S/.test(t[n-1]))n--}
 jump(start+n)
 }
 $('paper').append(el)
 }
 const count=doc?doc.split(/\s+/).length:0
 $('info').textContent=count?count+' palabras  ·  '+Math.ceil(count/155)+' min de lectura':'Audio original'
 $('range').max=doc.length;$('paper').scrollTop=0;locate(0,false);welcome()
}
function find(read,cycle=false){
 const q=norm($('term').value.trim()),s=norm(doc)
 if(!q)return message('Escribe una palabra, frase o fecha.')
 let i=s.indexOf(q,cycle?hit+1:0)
 if(i<0)i=s.indexOf(q)
 if(i<0)return message('No encuentro esa expresión en el texto.')
 hit=i;stop();locate(i,true,q.length)
 message('Coincidencia '+(s.slice(0,i).split(q).length)+' de '+(s.split(q).length-1)+' · Usa ↓ para pasar a la siguiente.')
 if(read)play()
}
$('term').oninput=()=>{hit=-1;message('')}
$('next').onclick=()=>find(false,true)
$('search').onsubmit=e=>{e.preventDefault();if(hit>=0){stop();locate(hit);play()}else find(true)}
let editing=false;function openEditor(edit){editing=edit;
 stop();$('name').value=edit?$('title').textContent:'';$('content').value=edit?doc:'';$('modal').showModal()
}
$('paste').onclick=()=>openEditor(false);$('edit').onclick=()=>openEditor(true)
$('cancel').onclick=()=>$('modal').close()
$('entry').onsubmit=e=>{e.preventDefault();if(!$('content').value.trim())return;load($('content').value,$('name').value.trim(),'TEXTO PERSONAL',editing);$('modal').close()}
$('save').onclick=()=>{
 if(!doc)return message('Primero transcribe el audio.')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([doc],{type:'text/plain'}));a.download=$('title').textContent+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 if(/\.(txt|md)$/i.test(f.name)){load(await f.text(),f.name,'DOCUMENTO');return}
 load('',f.name,'GRABACIÓN');source=f;audio.src=URL.createObjectURL(f);$('record').hidden=false
 message(webOnly?'Puedes reproducir y guardar el audio. Para transcribirlo abre la versión local.':'Transcribe el audio para leerlo, buscar o preguntar. Máximo 25 MB.')
}
function approveCost(path,body,seconds){
 const dialog=$('cost')
 if(dialog.open)throw Error('Hay otra autorización pendiente.')
 let usd
 if(path==='/ask'){
  const {documento,pregunta}=JSON.parse(body)
  if(documento.length>120000)throw Error('Divide el texto en partes de hasta 120.000 caracteres.')
  const input=Math.ceil(body.length/3)+200
  usd=(input*0.40+1000*1.60)/1e6
  $('operation').textContent='Consulta a OpenAI · «'+pregunta.slice(0,100)+'»'
  $('basis').textContent='Se enviarán el documento, la pregunta, la selección y el historial reciente. Estimación para GPT-4.1 mini con unos '+input+' tokens de entrada y una respuesta de 1.000 tokens.'
 }else if(path==='/audio'){
  const file=body instanceof File
  const duration=file?audio.duration:seconds
  const known=Number.isFinite(duration)&&duration>0
  const minutes=known?Math.ceil(duration)/60:Math.max(1,body.size*8/128000/60)
  usd=minutes*0.003
  $('operation').textContent=file?'Transcribir el archivo de audio':'Transcribir esta orden de voz'
  $('basis').textContent='Se enviará '+(file?'el archivo':'la grabación')+' a OpenAI a 0,003 USD/min. '+(known?'Duración aproximada de '+Math.ceil(duration)+' segundos.':'Duración desconocida. Ejemplo calculado a 128 kb/s con un mínimo de un minuto. El coste podría ser mayor.')+(file?'':' Si tu orden requiere una consulta, se pedirá otra confirmación.')
 }else throw Error('Operación no reconocida.')
 const amount=n=>(Math.ceil(n*100000)/100000).toLocaleString('es-ES',{minimumFractionDigits:3,maximumFractionDigits:5})
 $('estimate').textContent='Coste estimado de '+amount(usd/1.069)+' € ('+amount(usd)+' USD)'
 dialog.returnValue='cancel'
 return new Promise(resolve=>{
  dialog.addEventListener('close',()=>resolve(dialog.returnValue==='allow'),{once:true})
  dialog.showModal()
 })
}
async function request(path,body,headers={},seconds){
 if(webOnly)throw Error('Esta operación requiere la versión local.')
 const id=version
 if(!await approveCost(path,body,seconds)||id!==version)throw Error('Cancelado. No se envió nada a OpenAI.')
 const r=await fetch(path,{method:'POST',headers:{'X-Lia':'1','X-Lia-Approved':'once',...headers},body})
 const data=await r.json();if(!r.ok||!data.text?.trim())throw Error(data.error||'No se encontró texto.')
 return data.text
}
$('convert').onclick=async()=>{
 if(source.size>25000000)return message('El audio supera los 25 MB.')
 const id=version;$('convert').disabled=true;message('Transcripción solicitada…')
 try{
 const text=await request('/audio',source,{'X-Ext':source.name.split('.').pop().toLowerCase()})
 if(id===version)load(text.replace(/([.!?])\s+/g,'$1\n'),source.name,'TRANSCRIPCIÓN',true)
 }catch(e){if(id===version){message(e.message);$('convert').disabled=false}}
}
function add(text,kind='bubble',action){
 const el=document.createElement(action?'button':'div');el.className=kind;el.textContent=text
 if(action)el.onclick=action
 $('chat').append(el);$('chat').scrollTop=$('chat').scrollHeight;return el
}
const webOnly=location.origin!=='http://127.0.0.1:48123'
if(webOnly){
 $('explain').hidden=$('convert').hidden=true
 document.querySelector('.top b').textContent='Órdenes de voz'
 $('context').textContent='Lía · Versión web'
 $('query').placeholder='O escribe una orden…'
 $('privacy').textContent='El navegador puede procesar la voz en línea. Las explicaciones y la transcripción con IA están disponibles en la versión local.'
}
function welcome(){
 historyList=[];$('chat').replaceChildren()
 if(webOnly){
  add('Pulsa el micrófono y di «Lee desde…», «Guarda como Reunión» o «Abre Reunión». También puedes escribir una orden.')
  for(const q of ['Leer desde el principio','Siguiente párrafo','Abre mis lecturas'])add(q,'chip',()=>command(q.replace(/^Leer /,'Lee ')))
  return
 }
 add('Pulsa el micrófono y dime «Explícame este párrafo», «Guarda como Reunión» o «Abre Reunión». Te responderé en voz alta.')
 for(const q of ['Resume el contenido','Explícame este párrafo','¿Cuáles son las ideas clave?'])add(q,'chip',()=>ask(q))
}
$('clear').onclick=()=>{if(!pending)welcome()}
async function ask(q,spoken=false){
 q=q.trim();if(!q)return
 if(!doc)return message('Transcribe el audio o carga un texto para empezar.')
 const cmd=q.match(/^(?:quiero que (?:me )?)?(?:lee|léeme|leer|lea|leas|redacta|redactes|reproduce|empieza a leer)\s+(?:desde|a partir de)\s+(?:(?:la palabra|el texto|la frase|la fecha)\s+)?(.+)/i)
 if(cmd){$('term').value=cmd[1].replace(/^[«“"']|[»”"']$/g,'');$('query').value='';find(true);return}
 if(pending)return message('Espera a que termine la respuesta.')
 stop();audio.pause();pending=true;$('query').value='';add(q,'bubble me')
 const turn=token,id=version,wait=add('Consultando el texto…')
 const fragmento=focusText||(/este (párrafo|punto|fragmento)|esto|esta parte/i.test(q)?active?.text:'')
 try{
 const result=await request('/ask',JSON.stringify({documento:doc,pregunta:q,fragmento,historial:historyList.slice(-4)}))
 if(id!==version)return
 wait.remove();add(result);historyList.push({q,result})
 const controls=add('','answerControls')
 const listen=document.createElement('button'),halt=document.createElement('button')
 listen.textContent='▶ Escuchar respuesta'
 halt.textContent='■ Parar';halt.disabled=true
 halt.onclick=stop
 listen.onclick=()=>{
  speak(result,true)
  if(playing){answerStop=halt;halt.disabled=false}
 }
 controls.append(listen,halt)
 $('chat').scrollTop=$('chat').scrollHeight
 if(spoken&&turn===token)listen.click()
 }catch(e){wait.textContent=e.message}
 finally{if(id===version)pending=false}
}
$('explain').onclick=()=>ask(focusText?'Explícame la selección':'Explícame este párrafo')
$('question').onsubmit=e=>{
 e.preventDefault()
 const q=$('query').value
 if(webOnly){$('query').value='';command(q)}else ask(q)
}
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('question').requestSubmit()}}
load(`Escuchar empieza con una pausa. A veces, mientras alguien nos habla, ya estamos preparando nuestra respuesta. En ese instante dejamos de prestar atención a lo que intenta contarnos.

El 15 de mayo, Clara decidió probar algo distinto en las reuniones de su equipo. Antes de dar su opinión, repetiría con sus propias palabras lo que acababa de entender.

En la primera reunión, un compañero pidió más tiempo para terminar un informe. Clara pensó que necesitaba retrasar la entrega, pero al preguntarle descubrió que solo quería una mañana sin interrupciones.

El equipo reservó dos horas de trabajo en silencio y mantuvo la fecha de entrega. Una pregunta sencilla había cambiado la manera de resolver el problema.

Escuchar con atención también significa dejar espacio para que la otra persona nos corrija. Una buena forma de empezar es preguntar «¿Lo he entendido bien?».`,'El arte de escuchar','LECTURA DE EJEMPLO')
if(!webOnly)fetch('/status').then(r=>r.json()).then(s=>{if(!s.ready)$('privacy').textContent='Falta OPENAI_API_KEY. Puedes leer y buscar sin conexión a la API.'})


const heard=t=>$('heard').textContent=t
const nameKey=s=>norm(s.trim()).replace(/\s+/g,' ')
function libraryOp(mode,action){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('Lia',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('books',{keyPath:'key'})
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('books',mode)
   tx.onabort=()=>reject(tx.error)
   try{
    const req=action(tx.objectStore('books'))
    tx.oncomplete=()=>resolve(req.result)
   }catch(e){reject(e)}
   db.close()
  }
 })
}
const readBook=name=>libraryOp('readonly',s=>s.get(nameKey(name)))
function feedback(text,voice){
 heard(text);message(text)
 if(voice)speak(text,true)
}
async function saveBook(name,voice=false){
 name=name.trim().slice(0,120)
 if(!name||(!source&&!doc))return feedback('Falta el nombre o la lectura.',voice)
 const id=version
 const item={key:nameKey(name),name,doc,source,pos,time:audio.currentTime,date:Date.now()}
 try{
  if(await readBook(name)){
   if(id!==version)return
   if(voice)return feedback('Ese nombre ya existe. Dime otro con la orden guarda como.',true)
   if(!confirm('¿Sustituir la copia guardada de «'+name+'»?'))return
  }
  await libraryOp('readwrite',s=>s.put(item))
  if(id!==version)return
  $('naming').close();$('title').textContent=name
  feedback('Lectura guardada como «'+name+'».',voice)
 }catch{
  $('naming').close();feedback('No se pudo guardar. Comprueba el espacio disponible en el navegador.',voice)
 }
}
async function restore(name,voice=false){
 const id=version
 try{
  const item=await readBook(name)
  if(id!==version)return
  if(!item)return feedback('No encuentro «'+name+'» en Mis lecturas.',voice)
  $('shelf').close()
  load(item.doc,item.name,'MIS LECTURAS')
  if(item.source){
   source=item.source;audio.src=URL.createObjectURL(source);$('record').hidden=false
   audio.currentTime=item.time||0
  }
  locate(item.pos)
  feedback('Lectura abierta. '+item.name,voice)
 }catch{feedback('No se pudo abrir la lectura en este navegador.',voice)}
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('store').onclick=()=>{
 stop();audio.pause();$('bookName').value=$('title').textContent
 $('naming').showModal();$('bookName').select()
}
$('saveForm').onsubmit=e=>{e.preventDefault();saveBook($('bookName').value)}
$('library').onclick=async()=>{
 stop();audio.pause()
 try{
  const items=(await libraryOp('readonly',s=>s.getAll())).sort((a,b)=>b.date-a.date).map(item=>({
   name:item.name,date:new Date(item.date).toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'}),
   type:item.source?(item.doc?'Audio y texto':'Audio'):'Texto'
  }))
  const filter=$('filterBooks')
  filter.value=''
  filter.oninput=()=>{
   const query=nameKey(filter.value).replace(/[.\-]/g,'/')
   $('books').replaceChildren()
   for(const item of items){
    if(!nameKey(item.date+' '+item.name).includes(query)&&!item.date.replaceAll('/','').includes(query))continue
    const btn=document.createElement('button'),date=document.createElement('time'),meta=document.createElement('span')
    date.textContent=item.date
    meta.textContent=item.type
    btn.append(date,item.name,meta);btn.onclick=()=>restore(item.name);$('books').append(btn)
   }
   if(!$('books').childElementCount)$('books').textContent=items.length?'No hay coincidencias.':'Aún no hay lecturas. Pulsa «Guardar como…» para añadir una.'
  }
  filter.oninput();$('shelf').showModal();filter.focus()
 }catch{message('No se puede acceder a la biblioteca de este navegador.')}
}
async function command(raw){
 const q=raw.trim().replace(/^([¿¡]|l[ií]a[ ,]+)/i,'').replace(/[.?!,]+$/,'').trim()
 const key=norm(q)
 heard('«'+raw+'»')
 let match=key.match(/^(?:guarda|guardar|guardalo|guardala)(?: .+?)? (?:como|con el nombre(?: de)?) (.+)$/)
 if(match)return saveBook(q.slice(-match[1].length),true)
 if(/^(?:abre|muestra|ver) (?:mi biblioteca|mis lecturas|la biblioteca)$/.test(key))return $('library').click()
 match=key.match(/^(?:abre|abrir|carga|cargar)(?: la lectura| el documento)? (.+)$/)
 if(match)return restore(q.slice(-match[1].length),true)
 if(/^(?:pausa|para|parar|detente|silencio|suficiente)$/.test(key)){stop();audio.pause();return}
 if(/^(?:lee|leeme|continua|seguir|sigue|reanuda|reproduce|empieza)(?: leyendo| la lectura| el texto| a leer)?$/.test(key))return play()
 if(/^(?:lee|leeme|empieza|vuelve)(?: desde| al) (?:el )?(?:principio|inicio)$/.test(key)){locate(0);audio.currentTime=0;return play()}
 if(/^(?:siguiente parrafo|parrafo siguiente|parrafo anterior|anterior parrafo)$/.test(key)){
  $(key.includes('anterior')?'prev':'after').click();return play()
 }
 if(key==='siguiente coincidencia')return find(true,true)
 match=key.match(/^(?:(?:quiero que |puedes )?(?:me )?(?:lee|leeme|leer|leas|redacta|redactame|redactes|reproduce|empieza a leer) (?:desde|a partir de)|busca|buscar)(?: la palabra| el texto| la fecha| la frase)? (.+)$/)
 if(match){
  let term=q.slice(-match[1].length).replace(/^[«“"']|[»”"']$/g,'')
  if(!norm(doc).includes(norm(term)))term=term.replace(/^(el|la) /i,'')
  $('term').value=term;hit=-1;find(true)
  if(hit<0)feedback($('notice').textContent,true)
  return
 }
 if(webOnly)return heard('Orden no reconocida. Las preguntas con IA requieren la versión local.')
 if(!doc)return feedback('Transcribe el audio antes de preguntar.',true)
 return ask(q,true)
}


const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
let fallback=!Recognition,finish=null
function listening(done){
 finish=done
 $('mic').setAttribute('aria-pressed',String(!!done))
 $('label').textContent=done?'Escuchando… Pulsa para terminar':'Hablar con Lía'
}
async function recordOrder(id){
 if(webOnly)return heard('El reconocimiento de voz no está disponible. Escribe una orden o prueba con Chrome o Edge.')
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return heard('Abre Lía en Chrome o Edge para usar el micrófono.')
 let stream,timer
 const release=()=>{clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());listening(null)}
 try{
  $('mic').disabled=true
  stream=await navigator.mediaDevices.getUserMedia({audio:true})
  const rec=new MediaRecorder(stream),chunks=[]
  rec.ondataavailable=e=>chunks.push(e.data)
  const started=performance.now()
  rec.onstop=async()=>{
   release()
   if(version!==id)return
   $('mic').disabled=true;heard('Reconociendo la orden…')
   try{
    const text=await request('/audio',new Blob(chunks),{'X-Ext':rec.mimeType.includes('mp4')?'mp4':'webm'},(performance.now()-started)/1000)
    if(version===id)await command(text)
   }catch(e){heard(e.message)}finally{$('mic').disabled=false}
  }
  rec.start()
  const end=()=>{if(rec.state==='recording')rec.stop()}
  listening(end);timer=setTimeout(end,30000)
  heard('Pulsa para terminar (máx. 30 s). Se pedirá permiso antes de pagar la transcripción.')
 }catch{release();heard('No se pudo grabar. Comprueba los permisos del micrófono.')}
 finally{$('mic').disabled=false}
}
$('mic').onclick=()=>{
 if(finish)return finish()
 stop();audio.pause()
 const id=version
 if(fallback)return recordOrder(id)
 const rec=new Recognition()
 rec.lang='es-ES';rec.continuous=false;rec.interimResults=false
 let text='',error=''
 rec.onresult=e=>{text=e.results[0][0].transcript}
 rec.onerror=e=>{error=e.error}
 rec.onend=()=>{
  listening(null)
  if(id!==version)return
  if(text)return command(text)
  if(error==='not-allowed'||error==='audio-capture')return heard('Permite el acceso al micrófono en el navegador y vuelve a pulsar.')
  if(!error||error==='no-speech')return heard('No he oído la orden. Pulsa para repetir.')
  fallback=!webOnly;heard(webOnly?'Reconocimiento no disponible. Prueba a escribir una orden.':'Reconocimiento no disponible. Pulsa para probar con OpenAI.')
 }
 try{listening(()=>rec.stop());heard('Habla ahora. Termina con una pausa.');rec.start()}
 catch{fallback=true;listening(null);recordOrder(id)}
}



