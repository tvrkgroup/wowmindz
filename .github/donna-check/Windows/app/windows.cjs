// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {EventEmitter}=require('node:events'),{spawn}=require('node:child_process'),readline=require('node:readline')
const crypto=require('node:crypto')
const {check,clean,privateText,uid}=require('./core.cjs')
const {inTree}=require('./files.cjs')
const native=process.platform==='win32'
class Bridge extends EventEmitter{
  constructor(exe){super();this.pending=new Map();this.seq=1;this.exe=exe;this.child=null;this.state='offline'}
  async connect(){
    check(native,'Windows is required to connect to PC controls.')
    if(this.child)await this.stop()
    const child=spawn(this.exe,['--desk-child'],{windowsHide:true,stdio:['pipe','pipe','ignore'],cwd:path.dirname(this.exe)})
    this.child=child
    const abort=()=>{
      if(child!==this.child)return
      this.child=null;this.state='offline'
      for(const entry of this.pending.values()){clearTimeout(entry.timer);entry.reject(Error('Windows controls disconnected. Choose Reconnect in Settings.'))}
      this.pending.clear();this.emit('offline')
    }
    child.once('error',abort);child.once('exit',abort);child.stdin.on('error',abort)
    const lines=readline.createInterface({input:child.stdout,crlfDelay:Infinity})
    lines.on('line',line=>{
      if(child!==this.child||line.length>12000000)return
      let msg;try{msg=JSON.parse(line.replace(/^\ufeff/,''))}catch{return}
      if(msg.topic){this.emit('message',msg.topic,msg.data);return}
      const record=this.pending.get(msg.id);if(!record)return
      clearTimeout(record.timer);this.pending.delete(msg.id)
      if(msg.error)record.reject(Error(String(msg.error).slice(0,350)))
      else record.resolve(msg.data)
    })
    const data=await this.request('hello',{parent:process.pid},12000)
    check(data?.version==='5.8.0.5','Reinstall this version of the companion.')
    this.info=data;this.state='connected';return data
  }
  request(action,args={},timeout=6500){
    return new Promise((resolve,reject)=>{
      if(!this.child?.stdin.writable)return reject(Error('Windows controls unavailable. Reconnect in Settings.'))
      const id=++this.seq
      const msg=JSON.stringify({id,action,args})
      if(msg.length>=158000||this.pending.size>24)return reject(Error('Finish the current action, then try again.'))
      const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Windows did not respond in time.'))},timeout)
      this.pending.set(id,{resolve,reject,timer})
      this.child.stdin.write(msg+'\n')
    })
  }
  async stop(){
    const child=this.child
    if(!child)return
    try{await this.request('shutdown',{},1200)}catch{}
    if(child.stdin.writable)child.stdin.end()
    if(child.exitCode===null)await new Promise(ok=>{const max=setTimeout(()=>{if(child.exitCode===null)child.kill();ok()},1800);child.once('exit',()=>{clearTimeout(max);ok()})})
  }
}
const internal=[
  ['home','Donna Desk','desk'],['apps','All Apps','library'],['files','Donna Files','finder'],['voice','Ask Donna','siri'],['notes','Scratchpad','notes'],
  ['tray','File Tray','folder.box'],['capture','Studio','capture'],['health','System','activity'],['bin','Donna Bin','trash'],
  ['tasks','Follow-ups','reminders'],['clock','Focus timer','clock'],['calendar','Calendar','calendar'],['settings','Settings','settings'],
  ['clips','Clipboard','folder.paper'],['sound','Volume mixer','midi'],['music','Now playing','music'],['inbox','Inbox','messages'],['tools','Toolkit','folder.tools'],
  ['air','Air Shelf','folder.wave'],['maker','Media tools','movie'],['watch','Watch','mirror'],['windows','Windows','mission'],['camera','Mirror','booth'],['agents','AI usage','meter'],
  ['downloads','Downloads','folder.download'],['controls','Controls','folder.gear'],['manage','Installed software','appleapps'],['packages','WinGet','folder.box'],['snippets','Snippets','edit'],['network','Network','airport'],['support','PC checks','info'],['shortcuts','Shortcuts','folder.keys']
].map(([page,name,art])=>({id:'desk:'+page,page,name,art,kind:'Donna'}))
const iconPatterns=[
  ['chrome',/chrome|chromium/i],['chat',/chatgpt|codex/i],['whatsapp',/whats\s?app/i],['folder.globe',/firefox|brave|edge|opera|vivaldi|browser|internet/i],
  ['terminal',/terminal|powershell|command prompt|git bash|ubuntu|linux/i],['folder.code',/visual studio|vs code|pycharm|sublime|cursor|notepad\+\+|eclipse/i],
  ['calculator',/calculator/i],['calendar',/calendar|outlook calendar/i],['finder',/file explorer|explorer\+\+/i],['folder.art',/paint|photoshop|procreate|illustrator|affinity|indesign/i],
  ['music',/music|spotify|tidal|soundcloud/i],['movie',/clipchamp|video editor|premiere|davinci/i],['preview',/acrobat|pdf/i],['quicktime',/vlc|media player|movies/i],['photos',/photos|picture/i],
  ['settings',/settings|control panel/i],['folder.gear',/tools|utility|administrator/i],['capture',/snipping|screenshot|obs studio/i],['mail',/mail|outlook|thunderbird/i],['notes',/onenote|notepad|notion/i],
  ['messages',/slack|discord|telegram|zoom|teams|signal/i],['numbers',/excel|spreadsheet/i],['pages',/word|writer/i],['keynote',/powerpoint|presentation/i],
  ['store',/store|winget/i],['memos',/recorder|audio/i],['clock',/clock|alarm/i],['weather',/weather/i],['maps',/maps/i],['games',/xbox|steam|game|epic/i],
  ['folder.cloud',/onedrive|dropbox|drive/i],['folder.keys',/security|password|defender/i],['camera',/camera/i],['unzip',/7-zip|winrar|zip/i],['activity',/task manager|resource monitor/i]
]
const idOf=p=>crypto.createHash('sha256').update(p.toLowerCase()).digest('hex').slice(0,26)
const icon=name=>{let key=iconPatterns.find(([,re])=>re.test(name))?.[0];return ({'folder.cloud':'folder.world',camera:'booth'})[key]||key||''}
class Library{
  constructor(paths,bridge){this.paths=paths;this.bridge=bridge;this.byId=new Map(internal.map(x=>[x.id,x]));this.targets=new Map();this.checked=0}
  async refresh(force=false){
    if(!force&&this.checked>Date.now()-180000)return this.values()
    if(this.loading)return this.loading
    this.loading=this.scan().finally(()=>{this.loading=null})
    return this.loading
  }
  async scan(){
    const rows=new Map(internal.map(x=>[x.id,x])),targets=new Map(),names=new Set()
    const insert=(name,kind,target)=>{
      if(!name||/^(uninstall|remove |readme|help |repair |update |setup |donna desk$)/i.test(name))return
      const stamp=name.trim().toLowerCase()
      if(names.has(stamp))return
      const id=kind+':'+idOf(target)
      targets.set(id,target);names.add(stamp)
      rows.set(id,{id,name:clean(name,160),art:icon(name),kind:kind==='link'?'Desktop':'Store'})
    }
    const walk=async(p,depth=0)=>{
      if(depth>7||!p||rows.size>3200)return
      let children
      try{children=await fs.promises.readdir(p,{withFileTypes:true})}catch{return}
      for(const d of children){
        if(d.isSymbolicLink()||d.name.startsWith('.'))continue
        let target=path.join(p,d.name)
        if(d.isDirectory())await walk(target,depth+1)
        else if(d.isFile()&&d.name.toLowerCase().endsWith('.lnk'))insert(path.basename(d.name,path.extname(d.name)),'link',target)
      }
    }
    const store=this.bridge.request('apps',{},16000).catch(()=>[])
    for(const dir of [this.paths.programs,this.paths.common])if(dir&&!dir.startsWith('\\\\'))await walk(dir)
    for(const x of await store)if(typeof x.name==='string'&&typeof x.id==='string')insert(x.name,'store',x.id)
    this.byId=rows;this.targets=targets;this.checked=Date.now()
    return this.values()
  }
  values(){return [...this.byId.values()].sort((a,b)=>a.name.localeCompare(b.name))}
  async open(id,shell,show){
    if(!this.byId.has(id))await this.refresh()
    const row=this.byId.get(id);check(row,'That app moved. Refresh the library.')
    if(row.page){show(row.page);return}
    const file=this.targets.get(id)
    if(row.kind==='Desktop'){
      const actual=await fs.promises.realpath(file)
      check([this.paths.programs,this.paths.common].some(root=>root&&inTree(actual,root))&&path.extname(actual).toLowerCase()==='.lnk','The Start menu shortcut moved.')
      const err=await shell.openPath(actual);check(!err,err)
    }else await this.bridge.request('launch',{id:file})
  }
  async image(id,app){
    const p=this.targets.get(id)
    if(!p||!id.startsWith('link:'))return ''
    try{return (await app.getFileIcon(p,{size:'normal'})).toDataURL()}catch{return ''}
  }
}
class Clips{
  constructor(clipboard,store,changed){this.board=clipboard;this.store=store;this.changed=changed;this.items=[];this.timer=null;this.erase=null}
  cancelPending(){clearTimeout(this.timer);clearTimeout(this.erase)}
  clear(){this.cancelPending();this.items=[];this.changed()}
  record(from){
    const prefs=this.store.data.prefs
    this.cancelPending()
    const allowed=()=>this.store.data.prefs.clipboard&&!this.store.data.prefs.pause
    if(!allowed()||!from||prefs.clipExclude.toLowerCase().split(',').filter(s=>s.trim()).some(s=>from.toLowerCase().includes(s.trim())))return
    this.timer=setTimeout(()=>{
      if(!allowed())return
      try{
        if(this.board.availableFormats().some(s=>/ExcludeClipboardContentFromMonitorProcessing|CanIncludeInClipboardHistory|password|sensitive/i.test(s)))return
        const text=this.board.readText().trim()
        let data
        if(text&&!privateText(text))data={text}
        if(!text&&prefs.clipboardImages){
          const img=this.board.readImage()
          if(!img.isEmpty()&&img.getSize().width*img.getSize().height<2600000&&img.toPNG().length<850000)data={image:img.toDataURL()}
        }
        if(!data)return
        const tag=idOf(data.text||data.image)
        if(this.items.some(x=>x.tag===tag))return
        this.items.unshift({...data,id:uid(),tag,from,time:Date.now()})
        if(this.items.filter(x=>x.image).length>8)this.items.splice(this.items.findLastIndex(x=>x.image&&!x.pinned),1)
        if(this.items.length>75){const i=this.items.findLastIndex(x=>!x.pinned);if(i>=0)this.items.splice(i,1)}
        clearTimeout(this.erase)
        if(prefs.clearAfter>0&&data.text)this.erase=setTimeout(()=>{
          try{if(allowed()&&this.board.readText().trim()===data.text)this.board.clear()}catch{}
        },prefs.clearAfter*60000)
        this.changed()
      }catch{}
    },90)
  }
  edit(a,nativeImage){
    if(a.action==='clear'){this.clear();return []}
    const item=this.items.find(x=>x.id===a.id);check(item,'No longer in history.')
    if(a.action==='pin')item.pinned=!item.pinned
    if(a.action==='copy'){if(item.image)this.board.writeImage(nativeImage.createFromDataURL(item.image));else this.board.writeText(item.text)}
    if(a.action==='remove')this.items=this.items.filter(i=>i!==item)
    this.changed();return this.items
  }
}
const cpu=()=>os.cpus().reduce((a,c)=>{a.idle+=c.times.idle;a.total+=Object.values(c.times).reduce((x,y)=>x+y,0);return a},{total:0,idle:0})
class Metrics{
  constructor(bridge){this.bridge=bridge;this.prior=cpu();this.when=Date.now();this.rates=new Map();this.history=[]}
  async sample(){
    if(this.busy)return this.busy
    this.busy=this.fetch().finally(()=>{this.busy=null})
    return this.busy
  }
  async fetch(){
    const extra=await this.bridge.request('metrics').catch(()=>({disks:[],networks:[]}))
    const current=cpu(),diff=current.total-this.prior.total,load=diff?Math.max(0,Math.min(100,100-100*(current.idle-this.prior.idle)/diff)):0
    this.prior=current;const now=Date.now()
    const up=extra.networks.reduce((x,n)=>x+n.up,0),down=extra.networks.reduce((x,n)=>x+n.down,0)
    const per=(key,v)=>{const old=this.rates.get(key);this.rates.set(key,v);return old===undefined?0:Math.max(0,1000*(v-old)/Math.max(1,now-this.when))}
    const r={cpu:Math.round(load),ram:Math.round(100*(1-os.freemem()/os.totalmem())),rx:per('rx',down),tx:per('tx',up),at:now}
    this.when=now;this.history.push(r);if(this.history.length>50)this.history.shift()
    return {...extra,...r,total:os.totalmem(),free:os.freemem(),model:os.cpus()[0]?.model,cores:os.cpus().length,uptime:os.uptime(),history:this.history,os:os.version(),arch:os.arch()}
  }
}
module.exports={Bridge,Library,Metrics,Clips,icon,internal}

