// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {EventEmitter}=require('node:events')
const {resolve:transitionTemplate}=require('../ui/cuts.js')
const uid=()=>crypto.randomUUID()
const clean=(s,n=255)=>String(s??'').replace(/\0/g,'').slice(0,n).trim()
const number=(n,low=0,high=100)=>Math.min(high,Math.max(low,Number.isFinite(Number(n))?Number(n):low))
function check(ok,reason){if(!ok)throw Error(reason)}
function choose(input,all){check(all.includes(input),'Choose an available option.');return input}
function plainName(name){
  const s=clean(name,256)
  check(s&&s===name&&s.length<=220&&!/[\\\/:*?"<>|\x00-\x1f]/.test(s)&&!/[.\s]$/.test(s)&&! /^(con|aux|prn|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$)(\.|$)/i.test(s),'Use a valid Windows filename without reserved names or punctuation.')
  return s
}
function safeURL(text){
  const u=new URL(clean(text,4000))
  check(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'Choose a regular web link without log-in information.')
  return u
}
function trimURL(text){
  const u=safeURL(text)
  for(const k of Array.from(u.searchParams.keys()))if(/^(utm_.+|gclid|fbclid|dclid|igshid|msclkid|mc_eid|mc_cid|srsltid|twclid|gbraid|wbraid|_hsenc|_hsmi)$/i.test(k))u.searchParams.delete(k)
  return u.href
}
function privateText(text){
  if(!text||text.length>16000||/^(?:\d[ -]?){4,19}$/.test(text.trim()))return true
  if(/(?:password|passphrase|one.time|verification code|secret|private.key|auth(?:orization)?[ :=]|bearer |api[_-]?key|otpauth:|seed phrase|(?:[a-z]{2,7}[_-])?(?:sk-|ghp_|xox[baprs]-|AIza)[A-Za-z0-9_\-]{10,}|BEGIN .* KEY)/i.test(text))return true
  return /^\S{8,}$/.test(text)&&/[0-9]/.test(text)&&/[A-Za-z]/.test(text)&&/[^a-zA-Z0-9]/.test(text)&&!/^https?:\/\/[^?#]+$/i.test(text)
}
function atomic(file,data){
  const tmp=file+'.'+uid()+'.tmp'
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700})
  try{
    fs.writeFileSync(tmp,JSON.stringify(data,null,2),{mode:0o600,flag:'wx',flush:true})
    fs.renameSync(tmp,file)
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
}
const sections=['controls','sound','music','clips','capture','tray','health','tools','calendar','inbox','clock','camera','downloads','notes','agents','watch','voice']
const preferences={
  island:true,edge:true,click:false,drag:false,removal:true,sounds:true,volume:34,hood:true,transitions:true,transitionTemplate:'impact',reduce:false,
  islandHover:false,notchWidth:100,notchLift:0,showText:false,pause:false,clipboard:false,clipboardImages:false,
  clipExclude:'1Password,Bitwarden,KeePass,LastPass,DASHLANE,Enpass',clearAfter:0,notifications:true,
  batteryWarnings:true,usageWarnings:false,lowSpace:false,clock24:false,speak:false,
  compact:false,smartFiles:false,showHidden:false,sort:'name',order:'asc',mode:'list',previews:true,thumbs:true,
  desktopShelf:false,folders:false,desktopTimer:true,quick:['controls','tray','clock','sound','music','clips','inbox','voice','settings'],sections:[...sections],
  wheel:['apps','files','tray','clock','capture','notes','windows','voice'],
  command:'Control+Alt+Space',toggle:'Control+Alt+Shift+E',files:'Control+Alt+F',focus:'Control+Alt+D',shot:'Control+Alt+S',ring:'Control+Alt+R',
  model:'',provider:'built-in',aiLimit:10, hand:'right',clap:false,fast:false,
  project:'',explain:true,customHotkeys:true,alwaysTray:true,attention:30,themePreview:false
}
const hotkeys=['command','toggle','files','focus','shot','ring']
const initial=()=>({schema:1,theme:'iron',intro:true,inscription:'',prefs:structuredClone(preferences),
  tray:[],pins:['desk:files','desk:apps','desk:voice','desk:notes','desk:capture','desk:settings'],places:[],
  tasks:[],events:[],notes:[],snippets:[],inbox:[],seen:0,stats:[],alarms:[],
  timer:{minutes:25,remain:1500000,end:0},usage:{},favorites:[],totals:{focus:0},recent:[],savedApps:[],lastSort:[]})
function normalise(p={}){
  const out=structuredClone(preferences)
  if(!p||typeof p!=='object')return out
  for(const [k,v] of Object.entries(out)){
    if(typeof v===typeof p[k]&&['boolean','string','number'].includes(typeof v))out[k]=typeof v==='string'?p[k].slice(0,1024):p[k]
  }
  for(const [k,min,max] of [['volume',0,100],['notchWidth',75,145],['notchLift',0,120],['clearAfter',0,120],['aiLimit',0,500],['attention',1,180]])out[k]=Math.round(number(out[k],min,max))
  for(const [k,options] of Object.entries({mode:['list','grid','columns','gallery'],sort:['name','modified','size','type'],order:['asc','desc'],provider:['built-in','ollama','openai']}))if(!options.includes(out[k]))out[k]=preferences[k]
  out.transitionTemplate=transitionTemplate(out.transitionTemplate)
  for(const k of ['quick','sections','wheel']){
    if(Array.isArray(p[k])){
      const opts=k==='sections'?sections:[...sections,'settings','apps','bin','files','home','windows','air','maker','snippets','support','network','shortcuts','tasks','manage']
      out[k]=Array.from(new Set(p[k].filter(s=>opts.includes(s)))).slice(0,k==='wheel'?8:k==='quick'?10:17)
      if(k==='wheel'&&out[k].length<3)out[k]=[...preferences.wheel]
    }
  }
  for(const k of hotkeys)if(!/^(?:(?:Control|Alt|Shift)\+){2,3}(?:Space|[A-Z0-9]|F[1-9]|F1[0-2])$/.test(out[k]))out[k]=preferences[k]
  return out
}
function dayKey(date=new Date()){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')}
class Store extends EventEmitter{
  constructor(folder){
    super();this.file=path.join(folder,'desk.json')
    let data=initial()
    if(fs.existsSync(this.file)){
      let old
      try{old=JSON.parse(fs.readFileSync(this.file,'utf8'));check(old.schema===1,'Unknown schema.')}
      catch{throw Error('Donna could not read its profile. Your existing file was left intact. '+this.file)}
      for(const key of Object.keys(data))if(old[key]!=null&&typeof old[key]===typeof data[key]&&Array.isArray(old[key])===Array.isArray(data[key]))data[key]=old[key]
    }
    data.prefs=normalise(data.prefs)
    data.theme=data.theme==='doom'?'doom':'iron'
    this.data=data
  }
  update(fn,reason='data'){
    const draft=structuredClone(this.data), output=fn(draft)
    atomic(this.file,draft);this.data=draft;this.emit('update',reason)
    return output
  }
  pref(input){
    check(input&&typeof input==='object'&&Object.keys(input).every(k=>Object.hasOwn(preferences,k)),'Unknown setting.')
    this.update(x=>{x.prefs=normalise({...x.prefs,...input});check(new Set(hotkeys.map(k=>x.prefs[k])).size===hotkeys.length,'That shortcut is already assigned in Donna.')},'prefs')
    return this.data.prefs
  }
  notify(title,note='',go='home',beep=false){
    const event={id:uid(),time:Date.now(),title:clean(title,120),note:clean(note,250),go:clean(go,20)}
    this.update(d=>{d.inbox.unshift(event);d.inbox=d.inbox.slice(0,80)},'notice')
    this.emit('notice',event,beep);return event
  }
  list(a){
    const section=choose(a.section,['notes','events','tasks','snippets','alarms','inbox','places','tray'])
    const action=choose(a.action,['save','remove','toggle','clear','seen','raise','snooze'])
    return this.update(d=>{
      const arr=d[section], prior=arr.find(x=>x.id===a.id)
      if(action==='clear'){
        check(['inbox','tray'].includes(section),'Select entries to remove.')
        d[section]=[];return true
      }
      if(action==='seen'){d.seen=Date.now();return true}
      if(action==='remove'){d[section]=arr.filter(x=>x.id!==a.id);return true}
      if(action==='raise'){check(prior,'Entry moved.');arr.splice(arr.indexOf(prior),1);arr.unshift(prior);return true}
      if(action==='toggle'){check(prior,'Item no longer available.');if(section==='tasks')prior.done=!prior.done;else prior.pinned=!prior.pinned;return true}
      if(action==='snooze'){check(prior,'No reminder selected.');prior.at=Date.now()+number(a.minutes,1,1440)*60000;prior.reminded=false;return true}
      check(!a.id||prior,'This item has changed. Refresh before saving.')
      const item=prior||{id:uid(),created:Date.now(),done:false}
      const title=clean(a.title,180)
      if(['tasks','events','alarms'].includes(section)){
        check(title,'Add a title.')
        item.title=title;item.kind=clean(a.kind,40);item.text=clean(a.text,5000)
        item.at=Math.round(number(a.at,0,10**13))
        if(item.at!==item.lastAt)item.reminded=false
        item.lastAt=item.at
        if(section!=='tasks')check(item.at>0,'Choose a date and time.')
      }else if(['snippets','notes'].includes(section)){
        item.text=String(a.text??'').slice(0,section==='notes'?120000:12000)
        item.title=title||item.text.trim().split('\n')[0].slice(0,45)||'Untitled'
        if(section==='snippets'){
          check(item.text.trim().length,'Add content to the snippet.')
          item.trigger=clean(a.trigger,64)
          check(!item.trigger||!arr.some(other=>other.id!==item.id&&other.trigger===item.trigger),'That trigger is already in use.')
        }
      }else if(section==='tray'||section==='places'){
        check(arr.length<100,'Remove an item before adding another.')
        item.kind=choose(a.kind,['file','folder','text','url'])
        item.value=clean(a.value,8192)
        if(item.kind==='url')item.value=safeURL(item.value).href
        check(item.value,'Add content first.')
        if(arr.some(v=>v.value===item.value))return arr.find(v=>v.value===item.value).id
        item.title=title||item.value.slice(0,72)
      }else throw Error('This list is read-only.')
      item.updated=Date.now()
      if(!prior){check(arr.length<1000,'Remove an item to make room.');arr.unshift(item)}
      return item.id
    },section)
  }
  timer(op,minutes,now=Date.now()){
    choose(op,['start','pause','reset','set','cancel'])
    this.update(d=>{
      const timer=d.timer
      if(['reset','cancel','set'].includes(op)){
        if(op==='set')timer.minutes=number(minutes,1,240)
        timer.end=0;timer.remain=timer.minutes*60000
      }else if(op==='pause'&&timer.end){timer.remain=Math.max(0,timer.end-now);timer.end=0}
      else if(op==='start'&&!timer.end)timer.end=now+(timer.remain||timer.minutes*60000)
    },'timer')
    return this.data.timer
  }
  tick(now=Date.now()){
    const due=[]
    if(this.data.timer.end&&this.data.timer.end<=now){
      this.update(d=>{d.totals.focus+=d.timer.minutes;d.timer.end=0;d.timer.remain=d.timer.minutes*60000},'timer')
      due.push(['Focus complete','Time for a break.','clock'])
    }
    for(const name of ['tasks','events','alarms']){
      if(!this.data[name].some(x=>x.at&&x.at<=now&&!x.done&&!x.reminded))continue
      this.update(d=>{for(const item of d[name]){
        if(!item.at||item.at>now||item.done||item.reminded)continue
        item.reminded=true;item.lastAt=item.at
        due.push([name==='events'?'Calendar reminder':name==='tasks'?'Task reminder':'Alarm',item.title,name==='events'?'calendar':name==='tasks'?'tasks':'clock'])
      }},'timer')
    }
    if(due.length>4)this.notify(due.length+' reminders','Check Calendar and Tasks for the details.','calendar',true)
    else for(const x of due)this.notify(...x,true)
    return due.length
  }
  next(now=Date.now()){
    return Math.max(150,Math.min(3600000,...[this.data.timer.end,...['tasks','events','alarms'].flatMap(n=>this.data[n].filter(x=>!x.done&&!x.reminded).map(x=>x.at))].filter(Boolean).map(x=>x-now)))
  }
  pin(id){
    return this.update(d=>{
      check(typeof id==='string'&&id.length<=600,'Select an app first.')
      if(d.pins.includes(id))d.pins=d.pins.filter(x=>x!==id)
      else {check(d.pins.length<14,'The shelf holds 14 apps. Unpin one to make room.');d.pins.push(id)}
    },'pins')
  }
}
module.exports={Store,clean,check,choose,number,plainName,trimURL,safeURL,privateText,initial,atomic,uid,dayKey,normalise,hotkeys,sections}

