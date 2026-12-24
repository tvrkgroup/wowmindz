// SPDX-License-Identifier: GPL-3.0-or-later
;(function(root){
'use strict'
const L=typeof module==='object'?require('./language.js'):root.DonnaLanguage
const {tidy,fold,cap,numbers,duration}=L
// A fixed action vocabulary. Neither a model reply nor text seen in a window is an executable step.
const sites={google:'https://www.google.com/',youtube:'https://www.youtube.com/',gmail:'https://mail.google.com/',calendar:'https://calendar.google.com/',github:'https://github.com/',spotify:'https://open.spotify.com/',drive:'https://drive.google.com/',maps:'https://maps.google.com/',notion:'https://www.notion.so/',wowmindz:'https://www.wowmindz.com/',donna:'https://www.wowmindz.com/donna-desk'}
const tools={home:'home',files:'files','donna files':'files','file tray':'tray',tray:'tray',shelf:'tray','my shelf':'tray',apps:'apps','all apps':'apps','task list':'tasks',tasks:'tasks','to do':'tasks',list:'tasks',planner:'tasks',notes:'notes',scratchpad:'notes',calendar:'calendar',reminders:'tasks',capture:'capture',screenshot:'capture','capture studio':'capture',clipboard:'clips','clipboard history':'clips',windows:'windows','window layouts':'windows','air shelf':'air','camera mirror':'mirror',mirror:'mirror',calculator:'calculator',health:'health','system vitals':'health','ask donna':'assistant',live:'live','device control':'live',music:'music',lyrics:'lyrics','now playing':'music',timer:'clock',timers:'clock',stopwatch:'clock',reminder:'tasks',alarms:'clock',alarm:'clock',menu:'widgets',widgets:'widgets',controls:'widgets',settings:'settings','voice settings':'settings','donna settings':'appsettings','my settings':'appsettings',teleprompter:'prompt',prompter:'prompt','hologram mode':'space',hologram:'space','3d viewer':'space','voice history':'history','my sites':'settings','developer approvals':'approvals','claude code':'approvals','claude approvals':'approvals',dictionary:'settings','world clock':'widgets','world clocks':'widgets',water:'water','water tracker':'water','camera':'mirror','shortcuts':'help','help':'help','commands':'help'}
const locations={downloads:'downloads','downloads folder':'downloads',documents:'documents','documents folder':'documents',desktop:'desktop','desktop folder':'desktop',pictures:'pictures',photos:'pictures','home folder':'home','music folder':'music','videos folder':'videos'}
const quick={
 'new google doc':'https://docs.new/', 'new google document':'https://docs.new/','google doc':'https://docs.new/','new doc':'https://docs.new/','new document':'https://docs.new/','new sheet':'https://sheets.new/','new google sheet':'https://sheets.new/','new google sheets':'https://sheets.new/','new spreadsheet':'https://sheets.new/','new slides':'https://slides.new/','new presentation':'https://slides.new/','new google slides':'https://slides.new/','new google slide':'https://slides.new/','new word document':'https://word.new/','new word doc':'https://word.new/','new excel spreadsheet':'https://excel.new/','new email':'https://mail.google.com/mail/?view=cm&fs=1','new meeting':'https://meet.new/','new github repository':'https://github.com/new','liked songs':'https://open.spotify.com/collection/tracks'
}
function url(address){
  let u
  try{u=new URL(/^[a-z]+:\/\//i.test(address)?address:'https://'+address)}catch{return ''}
  if(!u.hostname.includes('.')||u.protocol!=='https:'||u.username||u.password||u.port||/[\s\\]/.test(address)||address.length>1600||/^[\d.]+$/.test(u.hostname)||/\.(?:local|internal|localhost)$/.test(u.hostname))return ''
  return u.href
}
const commands=[
 [/^(?:abre|abrir|abra|ouvre|ouvrir|öffne|öffnen|apri|buka|открой|открыть|افتح|खोलो|खोलें|திற|খোলো|کھولو|打开|開啟|開いて)\s*/iu,'open '],
 [/^(.+?)\s+(?:खोलो|खोलें|खोल दो|திற|திறக்கவும்|চালু করো|খোলো|খুলুন|کھولو|کھولیں|باز کن|अभी खोलो|を開いて)$/iu,'open $1'],
 [/^(?:busca|buscar|cherche|suche|cerca|pesquise|cari|найди|खोजो|தேடு|খোঁজো|تلاش کرو|جستجو کن)\s+/iu,'search the web for '],
 [/^(?:pause la musique|pausa la música|pausar música|pausa la musica|musik pausieren|jeda musik|останови музыку|موسیقی بند کرو|संगीत बंद करो|संगीत रोकें|பாடலை நிறுத்து|গান বন্ধ করো|آهنگ را متوقف کن)$/iu,'pause music'],
 [/^(?:siguiente canción|prochaine chanson|nächstes lied|prossima canzone|próxima música|lagu berikutnya|следующая песня|अगला गाना|அடுத்த பாடல்|পরের গান|اگلا گانا|آهنگ بعدی)$/iu,'next song'],
 [/^(?:sube el volumen|plus fort|lauter|alza il volume|aumentar volume|volume naik|громче|आवाज़ बढ़ाओ|சத்தத்தை கூட்டு|ভলিউম বাড়াও|آواز بڑھاؤ|صدا را زیاد کن)$/iu,'volume up'],
 [/^(?:baja el volumen|moins fort|leiser|abbassa il volume|abaixar volume|volume turun|тише|आवाज़ कम करो|சத்தத்தை குறை|ভলিউম কমাও|آواز کم کرو|صدا را کم کن)$/iu,'volume down'],
 [/^(?:escribe|écris|schreibe|scrivi|escreva|tulis|напиши|लिखो|எழுது|লিখো|لکھو|بنویس)\s+/iu,'write '],
 [/^(?:pon |configura |définis |règle |stelle |imposta |defina |atur |установи )?(?:un |une |einen |o )?(?:temporizador|minuteur|timer|таймер)(?: de| por| für| per| para| на| selama)?\s+(\d+)\s*(?:minutos?|minutes?|minuten|minuti?|menit|минут[ыа]?)$/iu,'timer for $1 minutes'],
 [/^(\d+)\s*(?:मिनट|நிமிட|நிமிடம்|মিনিট|منٹ|دقیقه)[\s\S]{0,19}(?:टाइमर|டைமர்|টাইমার|ٹائمر|تایمر)[\s\S]{0,16}$/iu,'timer for $1 minutes'],
 [/^(?:ajoute|agrega|añade|füge|adicionar|aggiungi|tambahkan|добавь)\s+(.+?)\s+(?:à ma liste|a mi lista|zur liste hinzu|à lista|alla lista|ke daftar|в список)$/iu,'add $1 to my list']
]
function normalize(text,name){
  const w=L.wake(text,name)
  let value=(w===null?tidy(text):w).replace(/^(?:(?:please|can you|could you|will you|would you|i want you to|would you mind)[, ]+){1,3}/i,'')
  if(/^(?:type|insert|enter text|dictate|write|draft|compose|rewrite|note|take a note|open https?:\/\/|save (?:a )?note)\b/i.test(value))return value
  value=value.replace(/[.!?।。]+$/u,'').replace(/,? please$/i,'').trim()
  if(/^(?:open|launch|start|show|go to|play|pause|set|close|minimize|maximize)\b/i.test(value))value=value.replace(/ for me$/i,'')
  value=value.replace(/[०-९০-৯۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-[0x966,0x9e6,0x6f0,0x660].find(n=>c.charCodeAt(0)>=n&&c.charCodeAt(0)<n+10)))
  for(const [re,replace] of commands)if(re.test(value)){value=value.replace(re,replace);break}
  return value
}
const step=(verb,label,arg='',extra={})=>({verb,label,arg,...extra})
const panel=(page,label=cap(page))=>step('panel',label,page)
const link=(address,label)=>{const dest=url(address);return dest?step('browse',label,dest,{confirm:true}):null}
const literal=/^(?:say|type|insert|dictate|write|compose|rewrite|draft|take a note|note|save (?:a )?note|remind me|search|play (?!music$)|ask |add .+ to (?:my |the )?list)/i
function stepFor(given,options={}){
  const input=normalize(given,options.name),q=fold(input),num=fold(numbers(input))
  if(!q)return null
  const now=options.now??Date.now()
  let m
  if(/^(?:cancel|nevermind|never mind|stop listening|stop|dismiss|go to sleep)$/.test(q))return step('cancel','Stop')
  if(/^(?:what can you do|what can i (?:ask|say)|help|commands|show commands|show me how)$/.test(q))return panel('help','Commands')
  if(/^(?:show me how|how (?:do|can|would) (?:i|we|you)|help me (?:learn|figure out))(?: to)?\b/i.test(q)){
    const guide=[
      [/list|task|to-?do/,'Open Lists and choose a list name. Type a task and choose Add, or say “Make a shopping list with milk, bread and tea”. Select a checkbox to finish an item.'],
      [/screen ?shot|capture|record my screen/,'Open Tools, choose Capture, then choose a display or area. Grant screen access only if you want to capture it. Preview before saving.'],
      [/voice|speak|wake|listening/,'Open the waveform button, choose a listening mode, and wait until the status says Listening or shows your wake name. Use the stop button to end it.'],
      [/timer|alarm|remind|focus/,'Open Timers, choose a duration, then press Start. You can also ask “Remind me tomorrow at 9 to study”. Keep Donna running for alerts.'],
      [/dictat|type|text|transcri/,'Enable voice shortcuts in Voice settings. In an editor, hold right Alt on Windows or right Option on Mac. Speak after Listening appears and release the key. If the field cannot be verified, choose Copy.'],
      [/file|shelf|tray/,'Drag a file to the notch and drop it in the tray. Open the tray on either display to use it. Say “Find my resume” to search.'],
      [/app|window|control|click/,'Open Device control and select the window you want to use. Ask to find a named control. Verify the highlight and review each proposed action.'],
    ].find(([re])=>re.test(q))
    return guide?step('reply','How to',guide[1]):null
  }
  if(/^(?:what are my tasks(?: today)?|show (?:my )?(?:to-?do|grocery) list|what(?:'s| is) left (?:to do|today))$/.test(q))return panel('tasks','My tasks')
  if(/^(?:show|open|check) (?:the )?(?:current )?(?:weather|forecast)(?: (?:in|for) .+)?$/.test(q))return step('weather','Weather',input.replace(/^(?:show|open|check) (?:the )?(?:current )?(?:weather|forecast)(?: (?:in|for) )?/i,''),{confirm:true})
  if(/^(?:show|open) (?:me )?(?:the )?(?:time|clock) (?:in|for) .+$/.test(q))return stepFor(input.replace(/^(?:show|open) (?:me )?(?:the )?/i,''),options)
  if(/^(?:play|open|show) (?:my )?liked songs(?: (?:on|in) spotify)?$/.test(q))return link(quick['liked songs'],'Open Liked Songs')
  if(/^(?:start|begin|take)(?: a)? break$/.test(q))return step('timer','Break for '+(options.breakMin||5)+' minutes',(options.breakMin||5)*60,{rest:true})
  if(/^(?:who (?:are you|made you)|your name|what(?:'s| is) your (?:name|version|model)|about donna|which (?:model|version)|version|what model do you use)$/.test(q))return panel('about','About Donna')
  if(/^(?:what(?:'s| is) (?:the )?(?:time|date|day)|today'?s date|time|date)(?: now| today)?$/.test(q))return step('reply','Local time',new Date(now).toLocaleString(undefined,{dateStyle:'full',timeStyle:'short'}))
  if(/^(?:clear (?:the |my )?(?:chat|history)|forget (?:this|everything))$/.test(q))return step('clear','Clear local voice history','',{confirm:true})
  if(/^(?:keep listening|hands free|listen continuously)$/.test(q))return step('listen','Keep listening for the session','continuous',{confirm:true})
  if(/^(?:(?:start|begin|run|open|show) (?:a |the )?)?(?:stopwatch|stop watch)$/.test(q))return step('chrono','Start stopwatch','start')
  if((m=/^(pause|stop|reset|clear|resume|continue|lap|split) (?:the |my )?(?:stop ?watch)$/.exec(q)))return step('chrono',cap(m[1])+' stopwatch',m[1])
  if(q==='lap')return step('chrono','Record lap','lap')
  if((m=/^(pause|resume|continue|reset|cancel|stop|finish|skip) (?:the |my )?(?:timer|focus|focus timer|focus session|pomodoro|break)$/.exec(q)))return step('timerControl',cap(m[1])+' timer',m[1])
  if(/^(?:(?:set|start|begin) (?:a |my )?)?(?:focus(?: timer| session)?|pomodoro)$/.test(q))return step('timer','Focus for 25 minutes',1500,{focus:true})
  if((m=/^(?:(?:set|start|begin|give me|run) )?(?:a |an |my |the )?(?:(focus(?: timer| session)?|timer|countdown|pomodoro|break)(?: for)? )?(.+?)(?: (focus|focus timer|timer|countdown|pomodoro|break|focus session))?$/.exec(q))){
    const seconds=duration(m[2].replace(/(\d)-/g,'$1 ')),focus=/focus|pomodoro/.test((m[1]||'')+(m[3]||''))
    const rest=m[1]==='break'||m[3]==='break'
    if(seconds&&seconds<=86400&&(m[1]||m[3]||/^((?:set|start|begin) )?\d/.test(q)))return step('timer',(focus?'Focus for ':rest?'Break for ':'Timer for ')+m[2],seconds,{focus,rest})
  }
  if((m=/^(?:(?:keep|make) (?:my |the |this )?(?:mac|laptop|computer|pc|display|screen) (?:stay )?awake|keep awake|prevent sleep|stay awake)(?: for (.+))?$/.exec(q))){
    const secs=m[1]?duration(m[1]):3600
    if(secs>0&&secs<=86400)return step('awake','Stay awake for '+Math.ceil(secs/60)+' min',Math.ceil(secs/60))
    return null
  }
  if(/^(?:allow sleep|stop (?:keeping (?:my )?(?:pc |mac |screen )?awake|keep awake)|turn off keep awake)$/.test(q))return step('awake','Allow normal sleep',0)
  if((m=/^(?:remind me to drink water every|(?:water reminder|hydration reminder)(?: every)?) (.+)$/.exec(q))&&duration(m[1])>=60)return step('hydrate','Water check every '+m[1],duration(m[1]))
  if(/^(?:i (?:drank|had) (?:a |one )?(?:water|glass)(?: of water)?|(?:log|add|record) (?:a |one )?(?:glass|water)(?: of water)?|drank water)$/.test(q))return step('water','Log a glass of water')
  if(/^(?:stop|cancel|disable) (?:the |my )?(?:water|hydration) reminders?$/.test(q))return step('hydrate','Stop water reminders',0)
  if((m=/^(?:remind me |set (?:an? )?(?:alarm|reminder) (?:for )?)(.+)$/i.exec(input))){
    let text=L.spokenClock(m[1])
    if(/^set (?:an? )?alarm/i.test(input))text=text.replace(/^at /i,'')+' to Alarm'
    else if(/^(?:at |today at |tomorrow at )?(?:\d{1,2}(?::\d\d)?(?: ?[ap]m)?|[a-z]+)(?: tomorrow)?$/i.test(text))text+=' to Reminder'
    text=text.replace(/^((?:(?:tomorrow |today )?at )?)([a-z-]+)(?= (?:to|that|[ap]m)\b)/i,(_,p,n)=>p+numbers(n))
    const r=L.reminder(text,now)
    if(!r)return step('reply','Choose a time','Try “Remind me in 15 minutes to call Sam” or “Remind me tomorrow at 9 to call Sam”.')
    return step('reminder',r.text+' · '+new Date(r.at).toLocaleString([],{dateStyle:'short',timeStyle:'short'}),r.text,{at:r.at})
  }
  if((m=/^(?:make|start|create) (?:a |my )?(?:(.+?) )?list (?:with|of|containing) (.+)$/i.exec(input))||
      (m=/^(?:add|put) (.+?) (?:to|on) (?:the |my |our )?(?:(.+?) )?(?:list|to-?dos?)$/i.exec(input))||
      (m=/^(?:add (?:a )?(?:task|to-?do)|remember to|add to my list|add to list) (.+)$/i.exec(input))){
    const create=/^(?:make|start|create) /i.test(input),list=cap((create?m[1]:m[2])||'Today').slice(0,42)
    let text=create?m[2]:m[1]
    const items=(create||text.includes(',')||!/^add (?:a )?(?:task|to-?do) /i.test(input)?text.split(/,\s*(?:and )?|\s+and\s+/i):[text]).map(tidy).filter(Boolean)
    if(items.length>12||items.some(s=>s.length>350))return null
    return items.length?step('tasks','Add to '+list,items,{list}):null
  }
  if((m=/^(?:check off|mark|complete|tick off|finish) (.+?)(?: (?:as )?(?:done|complete)| (?:on|from) my list)?$/i.exec(input)))return step('done','Complete '+m[1],m[1])
  if(/^(?:what(?:'s| is) (?:left |on )?(?:on )?(?:my |the )?(?:to-?do |shopping )?list|(?:show|read|list|tell me) (?:my |the )?(?:tasks|to-?dos|reminders|(?:shopping )?list)|checklist|my tasks|to-?do list)$/.test(q))return panel('tasks','My list')
  if((m=/^(?:note|make a note|take (?:a )?note|write (?:a )?note|save (?:a )?note|jot down)(?: that| about| saying)?[ ,:]+(.+)$/is.exec(input)))return step('note','Save note',m[1])
  if((m=/^(?:type|insert|dictate|enter text)[: ]+(.+)$/is.exec(input)))return step('insert','Type into the selected editor',m[1].replace(/^["“]|["”]$/g,''),{confirm:true})
  if((m=/^(?:write|compose|draft|create a (?:post|message|reply|email)|rewrite|rephrase|make a draft|translate (?!this$|that$|my selection$)|polish)\s+(.+)$/is.exec(input)))return step('write','Draft with Donna',input)
  if((m=/^(?:(?:please )?(?:turn|set|switch|change|go|enable|apply|use|activate|put)(?: (?:to|on))?(?: (?:the |my )?(?:theme|mode|edition|appearance|desktop))?(?: to)? )?(?:the )?(iron ?man|doom|dr\.? doom|doctor doom|light|dark)(?: theme| mode| edition)?$/.exec(q))){
    if(/dark|light/.test(m[1]))return step('appearance','Use '+m[1]+' mode',m[1],{confirm:true})
    return step('theme','Switch to '+(m[1].includes('doom')?'Dr Doom':'Iron Man'),m[1].includes('doom')?'doom':'iron')
  }
  if((m=/^(?:(?:make|change|put|turn|set|bring|reduce|increase|raise|lower|adjust) )?(?:the |my |system |screen |display )*(volume|brightness|sound)(?: level)?(?: to| at| up to| down to)? (\d{1,3})\s*(?:percent|per cent|%)?$/.exec(num))){
    if(+m[2]>100)return null
    const key=m[1]==='brightness'?'brightness':'volume'
    return step(key,cap(key)+' · '+m[2]+'%',+m[2],{confirm:key==='volume'&&+m[2]>75})
  }
  if((m=/^(?:turn |set |make |raise |lower |increase |decrease )?(up |down )?(?:the |my |screen |display )*(volume|brightness|sound)(?: (up|down|higher|lower))?$/.exec(q))){
    const sign=/\b(up|increase|raise|higher)\b/.test(q)?1:/\b(lower|down|decrease)\b/.test(q)?-1:0
    if(sign)return step(m[2]==='brightness'?'brightness':'volume',cap(q),sign*10,{relative:true})
  }
  if((m=/^(mute|unmute)(?: (?:music|sound|audio|volume|my pc|my mac|the sound|the volume))?$/.exec(q)))return step('mute',cap(m[1]),m[1]==='mute')
  if((m=/^(play|pause|resume|stop|next|skip|previous|go back|skip to next|skip to previous)(?: (?:the |my )?(?:song|track|music|playback|spotify|media|video))?(?: on spotify)?$/.exec(q))){
    const k=/previous|back/.test(m[1])?'previous':/next|skip/.test(m[1])?'next':/pause|stop/.test(m[1])?'pause':'play'
    return step('media',cap(k)+' playback',k,{spotify:/spotify/.test(q)})
  }
  if((m=/^(?:play|find|search(?: for)?) (?:my )?(.+?)(?: on| in| using) (spotify|youtube|google|the web|duckduckgo)$/i.exec(input))||
      (m=/^(?:play|search|look up|search on) (spotify|youtube|google|the web|duckduckgo)(?: for)? (.+)$/i.exec(input))){
    const reversed=/^(spotify|youtube|google|the web|duckduckgo)$/i.test(m[1])
    const service=fold(reversed?m[1]:m[2]),terms=tidy(reversed?m[2]:m[1])
    if(service==='spotify'&&/^liked songs$/i.test(terms))return link(quick['liked songs'],'Open Liked Songs')
    return search(service,terms,/^play /i.test(input))
  }
  if((m=/^(?:search(?: the web)?(?: for)?|look up|google|research) (.+)$/i.exec(input)))return search('the web',m[1])
  if((m=/^(?:play|put on) (.+)$/i.exec(input)))return search('spotify',m[1],true)
  if(/^(?:describe|explain|read|what(?:'s| is)(?: (?:in|on))?|tell me about) (?:this|that|the|my) (?:image|diagram|picture|photo|chart|graph|illustration|design|screenshot|visual)$/.test(q))return step('picture','Ask about a picture',input,{confirm:true})
  if((m=/^(?:explain|summari[sz]e|read|tell me about|what(?:'s| is) on|what(?:'s| is)|translate) (?:this|that|my screen|the screen|the page|the selected text|my selection|these windows)(?: (?:page|selection|text|screen|window|for me|area))?$/.exec(q))||/^(?:circle to ask|screen question|screen help)$/.test(q))return step('screen','Select a screen region',input)
  if((m=/^(?:show me where|find|look for|search for|point (?:at|to)|locate|highlight) (.+?) (?:on|in) (?:this |the |my )?(?:screen|page|document|window|app)$/i.exec(input)))return step('locate','Find '+m[1],m[1])
  if((m=/^(?:click(?: on)?|select|press|tap|focus)(?: the)? (.+)$/i.exec(input))){
    const name=tidy(m[1])
    if(name.length>85||/\b(?:submit|send|pay|buy|wire|confirm|publish|authorize|approve|delete|purchase|install|password|login|accept|agree|allow|order|transfer|sign|run|share|remove|deny|post|save|checkout|cancel|grant|download|unsubscribe|subscribe|erase|start trial)\b/i.test(name))return step('reply','Control needs your review','Use that control directly. I can help you locate it on the screen.')
    return step('control','Select '+name,name,{confirm:true})
  }
  if((m=/^(?:go |scroll )?(?:all the way (?:to the )?|to (?:the )?)?(up|down|top|bottom|back|forward|next tab|previous tab|last tab)$/.exec(q)))return step('move',cap(q),q.includes('all the way')?(m[1]==='up'?'top':'bottom'):m[1].replace('last tab','previous tab'),{confirm:true})
  if((m=/^(?:close|hide|minimi[sz]e|maximi[sz]e|restore|tile|snap|move) (?:the )?(?:current |this |active )?(window|tab|app)(?: (?:to |on )?(?:the )?(left|right|top|bottom|center|centre|full screen))?$/.exec(q))){
    if(m[1]==='tab'&&!q.startsWith('close'))return null
    const action=m[2]||(m[1]==='tab'?'closeTab':q.split(' ')[0].replace('ise','ize'))
    return step('window',cap(q),action,{confirm:true})
  }
  if((m=/^(?:close|quit|minimi[sz]e|maximi[sz]e) (.+)$/i.exec(input)))return step('window',cap(input),q.split(' ')[0].replace('quit','close').replace('ise','ize'),{target:m[1],confirm:true})
  if((m=/^(?:resize|shrink|compress|convert|make) (?:this|it|the|that|my|the last)(?: picture| image| photo| file)?(?: to| into)? (smaller|png|jpe?g|webp|half size|\d{2,4}(?: pixels?)?)(?: wide)?$/i.exec(input)))return step('image','Export a new picture',fold(m[1]))
  if((m=/^(?:open|show|go to|launch|take me to|start|bring up|bring back|create|make)(?: (?:a|an|the|my))? (.+)$/i.exec(input))){
    const name=fold(m[1])
    if(Object.hasOwn(quick,name))return link(quick[name],'Open '+name)
    if(Object.hasOwn(locations,name))return step('folder','Open '+name,locations[name])
    if(Object.hasOwn(tools,name)&&name!=='calculator')return panel(tools[name],cap(name))
    if(/^(?:wifi|wi-fi|bluetooth|night light|night shift|sound|audio|display|privacy|microphone|keyboard|battery|network)(?: settings)?$/.test(name))return step('settings','Open '+name,name.replace(' settings',''))
    const alias=L.lexicon(options.sites).find(([k,v])=>fold(k)===name&&url(v))
    if(alias)return link(alias[1],'Open '+alias[0])
    if(Object.hasOwn(sites,name))return link(sites[name],'Open '+name)
    if(/^(?:https:\/\/)?[^ ]+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(m[1]))return link(m[1],'Open website')
    if(name.length>90||/[\\/:;<>$|&\x00-\x1f]/.test(name)||/\b(?:then|and|and then)\b/i.test(name))return null
    const aliasApps={calculadora:'Calculator',calculatrice:'Calculator',rechner:'Calculator',calcolatrice:'Calculator',kalkulator:'Calculator','калькулятор':'Calculator','कैलकुलेटर':'Calculator','கால்குலேட்டர்':'Calculator','ক্যালকুলেটর':'Calculator','کیلکولیٹر':'Calculator','计算器':'Calculator'}
    return step('app','Open '+m[1],Object.hasOwn(aliasApps,name)?aliasApps[name]:m[1])
  }
  if((m=/^(?:find|locate|show me|where is|where's|look for|search my files for)(?: (?:the|my|a|an))?(?: file| folder| document| photo)?[ :]+(.+?)(?: file| folder)?$/i.exec(input)))return step('find','Find '+m[1],m[1].slice(0,120))
  if((m=/^(?:how(?:'s| is) the |what(?:'s| is) the |show |check )?(?:current )?(?:weather|forecast)(?: in | for )?(.*)$/i.exec(input)))return step('weather','Weather',m[1],{confirm:true})
  if((m=/^(?:what(?:'s| is) the |show |what )?(?:time|clock)(?: is it)? (?:in|for) (.+)$/i.exec(input)))return step('clock','Time in '+m[1],m[1])
  if(/^(?:check for updates|check for an update|update donna|update donna desk)$/.test(q))return link('https://www.wowmindz.com/donna-desk','Open release downloads')
  if(Object.hasOwn(tools,q)&&q!=='calculator')return panel(tools[q],cap(q))
  return null
}
function search(service,query,play=false){
  const base={'spotify':'https://open.spotify.com/search/','youtube':'https://www.youtube.com/results?search_query=','google':'https://www.google.com/search?q=','duckduckgo':'https://duckduckgo.com/?q=','the web':'https://duckduckgo.com/?q='}
  if(!Object.hasOwn(base,service)||!query||query.length>480)return null
  const r=link(base[service]+encodeURIComponent(query),'Search '+service+' for '+query)
  if(r&&play){r.play=true;r.service=service;r.query=query}
  return r
}
function plan(text,options={}){
  const input=tidy(text)
  if(!input||input.length>8000)return []
  let clauses=[input]
  if(!literal.test(normalize(input,options.name))){
    clauses=input.split(/(?:\s*[,;]\s*|\s+)(?:(?:and )?then|after that|next step)[,: ]+|\s+and\s+(?=(?:open|launch|turn|pause|play|show|set|add|make|start|take|switch|go|close|put|click|scroll|find|search|remind)\b)/i)
  }
  if(clauses.length>8)return []
  const steps=clauses.map(s=>stepFor(s,options))
  if(steps.some(s=>!s))return []
  return steps
}
const api={sites,tools,quick,stepFor,plan,normalize,url,search}
if(typeof module==='object')module.exports=api
else root.DonnaCommands=Object.freeze(api)
})(globalThis)
