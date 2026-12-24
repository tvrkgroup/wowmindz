// SPDX-License-Identifier: GPL-3.0-or-later
// Pure local text transforms. Dictation never goes through the action interpreter.
;(function(root){
'use strict'
const tidy=s=>String(s??'').normalize('NFC').trim().replace(/[ \t]+/g,' ')
const fold=s=>tidy(s).toLowerCase().replace(/[’‘]/g,"'").replace(/[\s.,!?।。…]+$/u,'')
const escape=s=>s.replace(/[.*+?^$`{}()|[\]\\]/g,'\\$&')
const sentence=s=>s.replace(/(^|[.!?。]\s+|\n+)([\p{Ll}])/gu,(_,start,l)=>start+l.toUpperCase())
const cap=s=>s.replace(/^[\p{Ll}]/u,c=>c.toUpperCase())
function lexicon(value){
  return String(value||'').split(/\n/).slice(0,160).map(row=>row.split(/\s*(?:=>|=|→)\s*/).map(tidy))
   .map(([from,to])=>[from,to||from]).filter(([from,to])=>from&&from.length<=80&&to&&to.length<=160)
   .sort((a,b)=>b[0].length-a[0].length)
}
function remember(text,dict){
  const words=lexicon(dict)
  if(!words.length)return text
  const forms=new Map(words.map(([k,v])=>[k.toLowerCase(),v]))
  return text.replace(new RegExp('(^|[^\\p{L}\\p{M}\\p{N}_])('+words.map(([k])=>escape(k)).join('|')+')(?=$|[^\\p{L}\\p{M}\\p{N}_])','giu'),
   (all,start,match)=>start+(forms.get(match.toLowerCase())||match))
}
const ones='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
const numberWords=new RegExp('\\b(one hundred|a hundred|'+tens.slice(2).join('|')+'|'+ones.join('|')+')(?:[ -]('+ones.slice(1,10).join('|')+'))?\\b','gi')
function numbers(s){
  return s.replace(numberWords,(all,a,b)=>{
    a=a.toLowerCase()
    const d=tens.indexOf(a)*10
    if(d>0)return ''+(d+(b?ones.indexOf(b.toLowerCase()):0))
    if(b)return all
    return a.includes('hundred')?'100':String(ones.indexOf(a))
  })
}
function correct(s){
  // Scope a spoken correction to the immediately preceding word or matching time/date span.
  const edit=/(?:[,;.!?]\s*|\s+)(?:no[ ,]+(?:actually[ ,]+)?make that|actually[ ,]+(?:make that|change that to)|make that|i meant|sorry[ ,]+i mean|no[ ,]+i mean|actually)[, :]+/ig
  const bits=s.split(edit)
  let out=bits.shift()
  for(const bit of bits){
    const after=bit.trim(),before=out.trimEnd()
    if(!before||!after){out=before||after;continue}
    if(/^(?:i |we |they |you |it |there |let's |can |could |the |please )/i.test(after)&&!/\b(?:to|a|for|with|about)$/i.test(before)){
      const i=Math.max(before.lastIndexOf('. '),before.lastIndexOf('! '),before.lastIndexOf('? '),before.lastIndexOf('\n'))
      out=(i>=0?before.slice(0,i+1)+' ':'')+after;continue
    }
    const unit=/^(?:\d+(?::\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\s*(?:am|pm|minutes?|hours?|days?|seconds?)\b/i
    const time=/(?:\d+(?::\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\s*(?:am|pm|minutes?|hours?|days?|seconds?)$/i
    const start=unit.test(after)&&time.test(before)?before.replace(time,''):before.replace(/[^\s]+$/u,'')
    out=start+after
  }
  return out
}
function lists(s){
  let n=0
  return s.replace(/(?:^|[ \t,;.:?!]+)(bullet point|next bullet|new bullet|list item|(?:step|number|point) (?:one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2}))[\s,.:;-]+(?=\S)/gi,
    (all,tag,index)=>{
      const digit=Number(numbers(tag).match(/\d+$/)?.[0])
      if(!digit && !/bullet|list item/i.test(tag))return all
      const lead=index===0?'':n===0?':\n':'\n'
      n++
      return lead+(digit?digit+'. ':'- ')
    }).replace(/((?:^|\n)(?:\d+\.|-)\s+)(\p{Ll})/gu,(_,start,c)=>start+c.toUpperCase())
}
function clean(text,mode='clean',dictionary=''){
  if(mode==='raw')return String(text??'').trim()
  let s=tidy(text)
  if(!s)return ''
  s=s.replace(/(?:^|[\s,]+)(?:uh+|u+m+|er+m*|erm+|umm+|hmm+|you know(?=,))(?=$|[ \t,.;!?])[, .]*/gi,' ').trim()
  s=correct(s)
  s=s.replace(/(?:^|[.!?]\s+|\n)[^.!?\n]*?\b(?:scratch that|delete that sentence)[., ]*/ig,' ')
    .replace(/\b(?:new paragraph|paragraph break)\b/gi,'\n\n')
    .replace(/\b(?:new line|line break|next line)\b/gi,'\n')
    .replace(/\b(?:open|left) parenthes(?:is|es)\b[ ]*/gi,'(').replace(/\b(?:close|right) parenthes(?:is|es)\b/gi,')')
    .replace(/\b(?:open|start) quote\b[ ]*/gi,'“').replace(/\b(?:close|end) quote\b/gi,'”')
    .replace(/\b(?:period|full stop|exclamation (?:point|mark)|question mark|comma|semicolon|colon|ellipsis)\b/gi,
      w=>({period:'.','full stop':'.','exclamation point':'!','exclamation mark':'!','question mark':'?',comma:',',semicolon:';',colon:':',ellipsis:'…'})[w.toLowerCase()])
    .replace(/\b(?:change|replace) (?:the )?last word (?:with|to) ([^ ,.;?!]+)/gi,'actually $1')
  s=correct(s)
  s=s.replace(/(^|[\s\n])i(?=\b|['’])/g,'$1I').replace(/[ \t]*\n[ \t]*/g,'\n').replace(/[ \t]{2,}/g,' ').trim()
  s=lists(s).replace(/[ \t]+([,.:?!;…”)\]])/g,'$1').replace(/([.,!?;:])\1+(?=$|\s)/g,'$1').replace(/\n{3,}/g,'\n\n')
  s=remember(sentence(s),dictionary)
  if(!s||/[\n]/.test(s)||/https?:|@|[.?!…。？:,"”)\]]$/iu.test(s)||!/[a-z]{2}/i.test(s))return s
  return s+(/^(?:how|why|what|where|who|when|which|can you|could you|is there|would you|should we|do you|are we)\b/i.test(s)?'?':'.')
}
function wake(text,name='Donna'){
  const call=tidy(name).replace(/[^\p{L}\p{M}\p{N} -]/gu,'').slice(0,28)
  if(!call)return null
  const m=tidy(text).match(new RegExp('^(?:(?:hey|hi|hello|okay|ok|hola|hallo|salut|oi|hé|हे|हेलो|ஹே|হে|привет)[ ,!.-]+)?'+escape(call)+'(?=$|[ ,:!?.-])[ ,:!?。.-]*(.*)$','iu'))
  return m?m[1].trim():null
}
const localeTime=(v)=>new Date(v).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
function duration(request){
  if(/^(hour|minute|second|day)$/i.test(request))request='1 '+request
  const s=numbers(fold(request)).replace(/(\d)-(?=[a-z])/g,'$1 ').replace(/\b(?:an?|1)\s+(?=hour|minute|second|day)/g,'1 ').replace(/(?:half (?:an? |1 )?hour|1\/2 hour)/g,'30 minutes').replace(/quarter (?:of )?(?:1 |an? )?hour/g,'15 minutes')
  if(!s||s.startsWith('-'))return 0
  let seconds=0
  const left=s.replace(/(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d)\b/gi,(_,n,u)=>{
    seconds+=Number(n)*({s:1,m:60,h:3600,d:86400})[u.toLowerCase()[0]];return ''
  }).replace(/\band\b|[,\s]/g,'')
  return !left&&Number.isFinite(seconds)&&seconds>=1&&seconds<=366*86400?Math.round(seconds):0
}
// Parse a clock at the boundary only. Leave dates, names and numbers in the note alone.
function spokenClock(input){
  let text=tidy(input).replace(/\b(at |^)(noon|midnight)\b/gi,(_,a,t)=>a+(t.toLowerCase()==='noon'?'12 pm':'12 am'))
  const hour=ones.slice(1,13).join('|')+'|\\d{1,2}'
  const minute='(?:oh |zero )?(?:'+ones.slice(1).join('|')+')|(?:twenty|thirty|forty|fifty)(?:[ -](?:'+ones.slice(1,10).join('|')+'))?|\\d{2}'
  const re=new RegExp('(^|\\bat |^tomorrow |^today )('+hour+')(?: ('+minute+'))?(?=\\s*(?:[ap]\\.?m\\.?\\b|(?:today|tomorrow|to|that)\\b|$))','gi')
  return text.replace(re,(_,p,h,m)=>p+numbers(h)+(m?':'+numbers(m.replace(/^(?:oh|zero) /i,'')).padStart(2,'0'):''))
}
function reminder(input,now=Date.now()){
  let text=spokenClock(input),at=0
  let rel=text.match(/^in (.+?) (?:to |that )(.+)$/i)
  if(rel){const sec=duration(rel[1]);if(!sec)return null;at=now+sec*1000;text=rel[2]}
  else if((rel=text.match(/^(?:to |that )?(.+?) in (.+)$/i))&&duration(rel[2])){text=rel[1];at=now+duration(rel[2])*1000}
  if(!at){
    const start=text.match(/^((?:(?:today|tomorrow) )?(?:at )?\d{1,2}(?::\d{2})?(?:\s?[ap]\.?m\.?)?(?: tomorrow)?) (?:to |that )?(.+)$/i)
    const end=text.match(/^(?:to |that )?(.+?) ((?:(?:today|tomorrow) )?(?:at )\d{1,2}(?::\d{2})?(?:\s?[ap]\.?m\.?)?(?: tomorrow)?)$/i)
    const when=start?.[1]||end?.[2]
    if(when){
      text=start?.[2]||end[1]
      const [,h,mm,ampm]=when.toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*([ap])?/)
      let hour=+h
      if(hour>23||+mm>59||(ampm&&(hour<1||hour>12)))return null
      if(ampm)hour=hour%12+(ampm==='p'?12:0)
      const t=new Date(now);t.setHours(hour,Number(mm||0),0,0)
      if(/tomorrow/i.test(when))t.setDate(t.getDate()+1)
      else if(t<=now&&!ampm&&hour>=1&&hour<12)t.setHours(hour+12)
      if(t<=now){if(/today/i.test(when))return null;t.setDate(t.getDate()+1);t.setHours(hour)}
      at=t.getTime()
    }else if(/\btomorrow\b/i.test(text)&&!/\bat\s/i.test(text)){
      const d=new Date(now);d.setDate(d.getDate()+1);d.setHours(9,0,0,0);at=d.getTime()
      text=text.replace(/\btomorrow\b/i,'').trim()
    }
  }
  text=text.replace(/^(?:to|that)\s+/i,'').trim()
  return at>now&&text?{text,at}:null
}
function lyrics(raw){
  const lines=[]
  const offset=Number(String(raw).match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000
  for(const line of String(raw||'').slice(0,240000).split(/\r?\n/)){
    const text=line.replace(/\[\d+:\d+(?:\.\d+)?\]/g,'').trim()
    if(!text)continue
    for(const m of line.matchAll(/\[(\d+):(\d+)(?:\.(\d+))?\]/g)){
      const words=Array.from(text.matchAll(/<(\d+):(\d+(?:\.\d+)?)>([^<]+)/g),v=>({time:+v[1]*60+Number(v[2])+offset,text:v[3]}))
      lines.push({time:+m[1]*60+Number(m[2])+Number('0.'+(m[3]||0))+offset,text:text.replace(/<\d+:\d+(?:\.\d+)?>/g,''),words})
    }
  }
  return lines.sort((a,b)=>a.time-b.time)
}
function cue(lines,time){
  let a=0,b=lines.length
  while(a<b){const i=(a+b)>>1;if(lines[i].time<=time)a=i+1;else b=i}
  return a-1
}
function polishSafe(original,answer){
  const tokens=s=>String(s).match(/[\p{L}\p{N}]+/gu)||[]
  const a=tokens(original),b=tokens(answer)
  const facts=s=>(s.match(/\b\d[\d:.,-]*\b|https?:\/\/\S+|[-.\w]+@[\w.-]+|\b(?:not|never|can’t|cannot|no|don't|won't)\b/gi)||[]).join('|').toLowerCase()
  const diff=(x,y)=>{
    if(Math.abs(x.length-y.length)>2||x.length>56)return 100
    let row=Array.from({length:y.length+1},(_,i)=>i)
    for(let i=0;i<x.length;i++){
      const next=[i+1]
      for(let j=0;j<y.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(+ (x[i]!==y[j]))))
      row=next
    }return row[y.length]
  }
  if(!a.length||a.length!==b.length||facts(original)!==facts(answer)||original.split('\n').length!==answer.split('\n').length)return original
  let n=0
  for(let i=0;i<a.length;i++){
    if(a[i].toLowerCase()===b[i].toLowerCase())continue
    if(a[i].length<4||/^\p{Lu}/u.test(a[i])&&i>0||diff(a[i],b[i])>(a[i].length>6?2:1)||++n>Math.max(1,a.length*.2))return original
  }
  return answer
}
const api={tidy,fold,cap,remember,lexicon,numbers,clean,wake,duration,spokenClock,reminder,localeTime,lyrics,cue,polishSafe}
if(typeof module==='object')module.exports=api
else root.DonnaLanguage=Object.freeze(api)
})(globalThis)
