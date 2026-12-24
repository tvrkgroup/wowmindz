// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),crypto=require('node:crypto')
const {check,plainName,atomic,clean,number,uid}=require('./core.cjs')
const windows=process.platform==='win32'
const canon=p=>windows?p.toLowerCase():p
const inTree=(file,root)=>{const rel=path.relative(canon(root),canon(file));return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel))}
const types={image:'png jpeg jpg webp gif avif bmp tif tiff heic heif',movie:'mp4 webm m4v mov avi mkv',sound:'wav mp3 aac ogg flac aiff m4a midi mid',source:'cpp c swift kotlin py js ts json cjs html css xml java cs rs go ini toml sql jsx tsx',text:'txt md rtf log markdown',article:'doc docx odt pages',pdf:'pdf',slides:'key keynote ppt pptx',sheet:'xls xlsx ods csv tsv numbers',zip:'zip 7z gzip gz tar tgz rar xz txz tbz2 bz2',design:'svg psd ai fig'}
const folders={image:'Pictures',movie:'Videos',sound:'Audio',text:'Documents',article:'Documents',pdf:'PDFs',slides:'Documents',sheet:'Documents',zip:'Archives'}
const picture=/\.(?:jpg|jpeg|png|webp|gif|bmp|avif)$/i
const blocked=/\.(?:exe|com|msi|msp|scr|pif|lnk|url|scf|bat|cmd|ps1|reg|hta|chm|js|jse|vbs|vbe|wsf|wsh|cpl|dll|appref-ms|application|gadget|inf|sys|jar|msc|iso|img|msix|msh|sct|appx|diagcab|search-ms|library-ms|settingcontent-ms)$/i
const ext=file=>path.extname(file).slice(1).toLowerCase()
const docType=name=>Object.keys(types).find(t=>types[t].split(' ').includes(ext(name)))||'file'
const unpackable=/\.(?:zip|7z|rar|tar|tar\.(?:gz|bz2|xz)|tgz|txz|tbz2)$/i
function archiveJob(workerData){
  return new Promise((resolve,reject)=>{
    const worker=new (require('node:worker_threads').Worker)(path.join(__dirname,'archive-task.cjs'),{
      workerData,resourceLimits:{maxOldGenerationSizeMb:96,stackSizeMb:4},
      transferList:workerData.bytes?[workerData.bytes.buffer]:[]
    })
    const timeout=setTimeout(()=>{reject(Error('This archive took too long. Try Explorer.'));worker.terminate()},32000)
    worker.once('message',m=>{clearTimeout(timeout);if(m.error)reject(Error(m.error));else resolve(m.output);worker.terminate()})
    worker.once('error',e=>{clearTimeout(timeout);reject(e)})
    worker.once('exit',()=>{clearTimeout(timeout);reject(Error('The archive decoder stopped.'))})
  })
}
async function downloadZone(p){
  if(!windows)return 0
  try{
    const ads=p+':Zone.Identifier'
    const info=await fsp.stat(ads)
    if(info.size>16384)return 3
    const marker=await fsp.readFile(ads,'utf8')
    return Number(/^\s*ZoneId\s*=\s*([0-4])/im.exec(marker)?.[1]??3)
  }catch(e){if(['ENOENT','EINVAL','ENOTSUP'].includes(e.code))return 0;throw e}
}
async function writeArchiveFile(p,data,zone){
  const handle=await fsp.open(p,'wx')
  try{
    if(windows&&zone>0)await fsp.writeFile(p+':Zone.Identifier','[ZoneTransfer]\r\nZoneId='+zone+'\r\n')
    await handle.writeFile(data)
  }finally{await handle.close()}
}
function category(name){
  if(!name||name.startsWith('.')||/^(?:~|\$)|\.(?:crdownload|partial|download|part|tmp|temp)(?:\.|$)/i.test(name))return null
  if(docType(name)==='pdf'){
    const match=/^(23r303|23r304|23o305|mpmc_)/i.exec(name)
    if(match)return 'Study/'+(match[1].toLowerCase()==='mpmc_'?'23R304':match[1].toUpperCase())
  }
  return folders[docType(name)]||null
}
const stat=async p=>{try{return await fsp.lstat(p)}catch(e){if(e.code==='ENOENT')return null;throw e}}
const fingerprint=s=>[s.dev,s.ino,s.size,Math.trunc(s.mtimeMs),s.isDirectory()].join('-')
const ready=(name,s)=>s&&!s.isSymbolicLink()&&(s.isDirectory()||s.isFile())&&name&&!['desktop.ini','thumbs.db','system volume information','$recycle.bin'].includes(name.toLowerCase())
function valid(s){
  check(typeof s==='string'&&path.isAbsolute(s)&&s.length<=3000&&!s.includes('\0'),'Choose a local absolute path.')
  check(!/^[\\/]{2}/.test(s)&&(!windows||(/^[a-zA-Z]:[\\/]/.test(s)&&!s.slice(2).includes(':')&&!s.slice(2).split(/[\\/]/).some(k=>/[. ]$/.test(k)&&k!=='..'&&k!=='.'))),'Network, device and stream paths are unavailable here.')
  return path.normalize(s)
}
async function unique(dir,label){
  const {name,ext}=path.parse(plainName(label))
  for(let i=0;i<=2000;i++){
    const dest=path.join(dir,i?name+' ('+(i+1)+')'+ext:label)
    if(!await stat(dest))return dest
  }
  throw Error('Choose a different filename.')
}
async function mapLimit(items,limit,task){
  const output=new Array(items.length);let next=0
  await Promise.all(Array.from({length:Math.min(items.length,limit)},async()=>{for(;;){const i=next++;if(i>=items.length)break;output[i]=await task(items[i],i)}}))
  return output
}
const digest=async file=>{const hash=crypto.createHash('sha256');for await(const data of fs.createReadStream(file))hash.update(data);return hash.digest('hex')}
const userDirs=['desktop','downloads','documents','music','pictures','videos']
const level=p=>p.split(path.sep).length
class Files{
  constructor(locations,profile,store,nativeMove=null){
    this.paths=locations;this.store=store
    this.bin=path.join(profile,'Bin')
    this.lock=Promise.resolve();this.extra=new Set()
    this.profile=profile;this.nativeMove=nativeMove
    this.roots=[locations.home,...userDirs.map(k=>locations[k])].filter(x=>typeof x==='string'&&path.isAbsolute(x)&&!x.startsWith('\\\\'))
    this.undos=[]
  }
  serial(work){const result=this.lock.then(work,work);this.lock=result.catch(()=>{});return result}
  addRoot(folder){
    const p=valid(folder)
    check(p!==path.parse(p).root,'Select a folder rather than the whole drive.')
    this.extra.add(p);return p
  }
  async inspect(s,{edit=false,folder=false,root=false}={}){
    const p=valid(s)
    const st=await fsp.lstat(p)
    check(!st.isSymbolicLink()&&(st.isFile()||st.isDirectory()),'Use the original file or folder instead of a link.')
    if(folder)check(st.isDirectory(),'Choose a folder.')
    check(!inTree(p,this.profile),'Donna keeps its private profile separate.')
    const canonical=path.normalize(await fsp.realpath(p))
    check(canon(canonical)===canon(p)||canon(canonical+path.sep)===canon(p),'A folder in this path is redirected. Open its original location instead.')
    if(edit){
      const homes=[...this.roots,...this.extra]
      check(homes.some(x=>inTree(p,x)),'Choose this folder with Add location to enable changes.')
      const protectedFolders=[path.join(this.paths.home,'AppData'),...(windows?[process.env.SystemRoot,process.env.ProgramFiles,process.env.ProgramData,process.env['ProgramFiles(x86)']].filter(Boolean):[])]
      check(!protectedFolders.some(x=>inTree(p,x)),'This is a protected folder.')
      check(!path.relative(this.paths.home,p).split(path.sep).some(x=>x.startsWith('.')&&x!=='..'),'Hidden paths are read-only in Donna.')
      if(!root)check(!homes.some(r=>canon(p)===canon(r))&&!inTree(this.profile,p)&&ready(path.basename(p),st),'This folder is a saved location or contains Donna data.')
    }
    return {p,st}
  }
  async item(p){
    const st=await stat(p),name=path.basename(p)
    if(!ready(name,st)||inTree(p,this.profile))return null
    return {name,path:p,folder:st.isDirectory(),size:st.isFile()?st.size:0,modified:Math.floor(st.mtimeMs),type:st.isDirectory()?'folder':docType(name),ext:st.isDirectory()?'':ext(name),stamp:fingerprint(st)}
  }
  async list(input,hidden=false){
    const {p}=await this.inspect(input,{folder:true})
    const dir=await fsp.readdir(p,{withFileTypes:true})
    const names=dir.filter(d=>d.isDirectory()||d.isFile()).filter(d=>hidden||!d.name.startsWith('.')&&!(windows&&/^(appdata|ntuser|system volume information|\$recycle\.bin)/i.test(d.name)))
    const items=await mapLimit(names.slice(0,12000),20,d=>this.item(path.join(p,d.name)).catch(()=>null))
    return {path:p,parent:p===path.dirname(p)?null:path.dirname(p),items:items.filter(Boolean),truncated:names.length>12000}
  }
  async search(input,query,hidden=false,signal=null){
    const {p}=await this.inspect(input,{folder:true}),needle=clean(query,90).toLowerCase()
    check(needle.length>1,'Type two or more characters to search subfolders.')
    const seen=[p],items=[],deadline=Date.now()+5500
    let n=0
    while(n<seen.length&&n<1200&&items.length<400&&Date.now()<deadline&&!signal?.aborted){
      const dir=seen[n++]
      let batch;try{batch=await fsp.readdir(dir,{withFileTypes:true})}catch{continue}
      for(const d of batch){
        if(signal?.aborted||Date.now()>=deadline)break
        if(!d.isFile()&&!d.isDirectory()||(!hidden&&d.name.startsWith('.'))||/^(node_modules|appdata|\.git|\$recycle\.bin|system volume information|Windows)$/i.test(d.name))continue
        const next=path.join(dir,d.name)
        if(inTree(next,this.profile))continue
        if(d.isDirectory()&&level(next)-level(p)<14&&seen.length<5000)seen.push(next)
        if(d.name.toLowerCase().includes(needle)){
          const info=await this.item(next).catch(()=>null);if(info)items.push(info)
          if(items.length>=400)break
        }
      }
    }
    return {path:p,items,truncated:n<seen.length||items.length>=400||Date.now()>=deadline,cancelled:!!signal?.aborted}
  }
  async preview(input,thumb=false){
    const {p,st}=await this.inspect(input)
    const info=await this.item(p)
    if(st.isDirectory()){
      const rows=await fsp.readdir(p);return {...info,count:rows.length}
    }
    if(!thumb&&['text','source','sheet'].includes(docType(p))&&!['xls','xlsx','numbers','ods'].includes(ext(p))){
      const f=await fsp.open(p,'r')
      try{
        const buf=Buffer.alloc(65536)
        const {bytesRead}=await f.read(buf,0,buf.length,0)
        const s=buf.subarray(0,bytesRead).toString('utf8')
        if(!s.includes('\0'))return {...info,text:s,partial:st.size>bytesRead}
      }finally{await f.close()}
    }
    if(picture.test(p)&&st.size<24*1024*1024){
      const {nativeImage}=require('electron')
      const img=nativeImage.createFromPath(p)
      if(!img.isEmpty()){
        const {width,height}=img.getSize(),cap=thumb?152:1200
        const small=Math.max(width,height)>cap?img.resize(width>=height?{width:cap}:{height:cap}):img
        return {...info,image:small.toDataURL(),width,height}
      }
    }
    return info
  }
  async details(file){const {p}=await this.inspect(file);return this.item(p)}
  async make(input,name,text=null){
    const {p}=await this.inspect(input,{edit:true,folder:true,root:true})
    const to=path.join(p,plainName(name))
    if(text===null)await fsp.mkdir(to)
    else{check(['txt','md','csv','json'].includes(ext(to)),'Choose a text, markdown, CSV or JSON file.');await fsp.writeFile(to,String(text).slice(0,2000000),{flag:'wx'})}
    return to
  }
  async move(from,to){
    check(!await stat(to),'There is already an item with that name. No files were replaced.')
    if(this.nativeMove)return this.nativeMove(from,to)
    await fsp.rename(from,to)
  }
  remember(rows){
    if(!rows.length)return
    this.undos.push({rows,id:uid()})
    if(this.undos.length>30)this.undos.shift()
  }
  latest(){
    const batch=this.undos.at(-1)
    return batch?{id:batch.id,count:batch.rows.length,from:batch.rows[0].to,to:batch.rows[0].from}:null
  }
  async undo(id){
    const {rows,id:available}=this.undos.at(-1)||{}
    check(available&&id===available,'The latest move changed. Review it again.')
    const done=[],skipped=[]
    for(const item of [...rows].reverse())try{
      const {p,st}=await this.inspect(item.to,{edit:true})
      check(fingerprint(st)===item.stamp,'The moved item has changed.')
      await this.inspect(path.dirname(item.from),{edit:true,root:true,folder:true})
      await this.move(p,item.from)
      done.push(item.from)
    }catch(e){skipped.push({path:item.to,error:e.message})}
    this.undos.pop()
    return {done,skipped}
  }
  async rename(input,name){
    const {p,st}=await this.inspect(input,{edit:true})
    const to=path.join(path.dirname(p),plainName(name))
    check(!blocked.test(to)||ext(p)===ext(to),'Choose a non-executable extension.')
    if(p!==to){await this.move(p,to);this.remember([{from:p,to,stamp:fingerprint(st)}])}
    return to
  }
  async copyOne(src,dst,{verify=false}={}){
    const origin=await this.inspect(src)
    const from=origin.p
    check(!inTree(dst,from),'Cannot copy a folder into itself.')
    check(!await stat(dst),'A matching file already exists.')
    if(origin.st.isFile()){
      await fsp.copyFile(from,dst,fs.constants.COPYFILE_EXCL)
      if(verify){
        const a=await digest(from),b=await digest(dst)
        check(a===b&&fingerprint(origin.st)===fingerprint(await fsp.stat(from)),'Could not verify the copy. Check both files.')
      }
      return
    }
    let count=0
    const tree=async(f,d,depth)=>{
      check(depth<80,'Folder nesting exceeds the copy limit.')
      await fsp.mkdir(d)
      for(const de of await fsp.readdir(f,{withFileTypes:true})){
        check(++count<50000,'This folder is too large to copy in Donna.')
        const source=path.join(f,de.name),target=path.join(d,de.name)
        const {st}=await this.inspect(source)
        if(st.isDirectory())await tree(source,target,depth+1)
        else await fsp.copyFile(source,target,fs.constants.COPYFILE_EXCL)
      }
    }
    await tree(from,dst,0)
  }
  async transfer(inputs,dest,mode){
    const {p}=await this.inspect(dest,{edit:true,folder:true,root:true})
    check(Array.isArray(inputs)&&inputs.length>0&&inputs.length<=300&&['copy','move','verified','air'].includes(mode),'Choose files and a destination.')
    const done=[],skipped=[],changes=[]
    for(const input of [...new Set(inputs)])try{
      const {p:from,st}=await this.inspect(input,{edit:mode==='move'})
      if(mode==='verified'||mode==='air')check(st.isFile()&&st.size<1024**3,'Air Shelf accepts a regular file smaller than 1 GiB.')
      if(mode==='move')check(!inTree(p,from)&&path.dirname(from)!==p,'File already in this folder or parent selection.')
      const to=await unique(p,path.basename(from))
      if(mode==='air'){
        check(!blocked.test(from)&&!path.basename(from).startsWith('.'),'Choose a regular document or media file.')
        check(path.basename(to)===path.basename(from),'A file with this name already exists at the destination.')
      }
      if(mode==='move'){await this.move(from,to);changes.push({from,to,stamp:fingerprint(st)})}else await this.copyOne(from,to,{verify:mode==='verified'||mode==='air'})
      done.push(to)
    }catch(e){skipped.push({path:input,error:e.message})}
    this.remember(changes)
    return {done,skipped}
  }
  async downloads(){
    const {items}=await this.list(this.paths.downloads)
    const result=[]
    for(const file of items)if(!file.folder&&file.size>0&&Date.now()-file.modified>60000){
      const group=category(file.name);if(!group)continue
      const to=path.join(this.paths.downloads,group,file.name)
      if(await stat(to).catch(()=>true))continue
      result.push({...file,group,to})
    }
    return result
  }
  async organise(reviewed){
    check(Array.isArray(reviewed)&&reviewed.length&&reviewed.length<=600,'Review the files first.')
    const scan=await this.downloads()
    const rows=scan.filter(f=>reviewed.some(item=>item.path===f.path&&item.stamp===f.stamp))
    check(rows.length,'The reviewed files changed. Refresh the list.')
    const done=[],skipped=[]
    for(const f of rows){
      try{
        const {p,st}=await this.inspect(f.path,{edit:true})
        check(fingerprint(st)===f.stamp,'File changed.')
        let target=this.paths.downloads
        for(const part of f.group.split('/')){
          target=path.join(target,part)
          if(!await stat(target))await fsp.mkdir(target)
          await this.inspect(target,{edit:true,root:true,folder:true})
        }
        await this.move(p,f.to)
        done.push({from:p,to:f.to,stamp:f.stamp})
        this.store.update(d=>{d.lastSort=done.slice()},'downloads')
      }catch(e){skipped.push({name:f.name,error:e.message})}
    }
    return {done:done.length,skipped:reviewed.length-done.length}
  }
  async undoSort(){
    let done=0;const pending=[]
    for(const old of this.store.data.lastSort){
      try{
        const {p,st}=await this.inspect(old.to,{edit:true})
        check(path.dirname(old.from)===this.paths.downloads&&fingerprint(st)===old.stamp,'File changed.')
        await this.move(p,old.from);done++
      }catch{pending.push(old)}
    }
    this.store.update(d=>{d.lastSort=pending},'downloads');return {done,skipped:pending.length}
  }

  async assertBin(){
    await fsp.mkdir(this.bin,{recursive:true,mode:0o700})
    check(canon(await fsp.realpath(this.bin))===canon(this.bin),'Donna Bin must be a local folder.')
  }
  async binEntry(id){
    check(/^[a-f0-9-]{36}$/.test(id),'Unknown bin item.')
    const slot=path.join(this.bin,id),file=path.join(slot,'receipt.json')
    check(canon(await fsp.realpath(slot))===canon(slot)&&!(await fsp.lstat(file)).isSymbolicLink(),'Check the bin location.')
    const row=JSON.parse(await fsp.readFile(file,'utf8'))
    check(row.id===id&&path.basename(row.from)===row.name&&plainName(row.name)===row.name&&valid(row.from)===row.from,'Unexpected receipt.')
    const item=path.join(slot,'item',row.name)
    const info=await stat(item)
    check(info&&!info.isSymbolicLink()&&canon(await fsp.realpath(item))===canon(item),'This bin entry moved.')
    return {slot,item,file,row}
  }
  async binList(){
    await this.assertBin()
    const entries=await fsp.readdir(this.bin,{withFileTypes:true})
    const rows=await mapLimit(entries.filter(d=>d.isDirectory()),8,d=>this.binEntry(d.name).then(x=>x.row).catch(()=>null))
    return rows.filter(Boolean).sort((a,b)=>b.when-a.when)
  }
  async binPut(review){
    await this.assertBin()
    check(Array.isArray(review)&&review.length>0&&review.length<=300,'Choose up to 300 items.')
    const done=[],skipped=[]
    for(const source of review){
      try{
        const {p,st}=await this.inspect(source.path,{edit:true})
        check(fingerprint(st)===source.stamp,'File changed after you selected it.')
        check(path.parse(p).root.toLowerCase()===path.parse(this.bin).root.toLowerCase(),'Donna Bin only moves items from its own drive.')
        const name=plainName(path.basename(p)),id=uid(),slot=path.join(this.bin,id)
        const row={id,name,from:p,size:st.size,when:Date.now(),folder:st.isDirectory(),type:st.isDirectory()?'folder':docType(p)}
        await fsp.mkdir(slot);await fsp.mkdir(path.join(slot,'item'))
        const file=path.join(slot,'receipt.json')
        atomic(file,row)
        try{await this.move(p,path.join(slot,'item',name))}
        catch(e){
          if(!await stat(path.join(slot,'item',name))){await fsp.unlink(file);await fsp.rmdir(path.join(slot,'item'));await fsp.rmdir(slot)}
          throw e
        }
        done.push(id)
      }catch(e){skipped.push({path:source.path,error:e.message})}
    }
    return {done,skipped}
  }
  async binOut(ids,mode,trash){
    await this.assertBin()
    check(Array.isArray(ids)&&ids.length>0&&ids.length<=1000&&['putBack','downloads','recycle'].includes(mode),'Select items in Donna Bin.')
    const done=[],skipped=[]
    for(const id of ids)try{
      const {slot,item,file,row}=await this.binEntry(id)
      let to=row.from
      if(mode==='recycle'){
        check(typeof trash==='function','Review the Recycle Bin action first.')
        await trash(item)
        check(!await stat(item),'Windows did not recycle the item.')
      }else{
        const parent=mode==='downloads'?this.paths.downloads:path.dirname(row.from)
        await this.inspect(parent,{edit:true,root:true,folder:true})
        if(mode==='downloads')to=await unique(parent,row.name)
        await this.move(item,to)
      }
      done.push(to)
      await fsp.rmdir(path.join(slot,'item')).then(()=>fsp.unlink(file)).then(()=>fsp.rmdir(slot)).catch(()=>{})
    }catch(e){skipped.push({id,error:e.message})}
    return {done,skipped}
  }
  async archive(input){
    const {p,st}=await this.inspect(input)
    const parent=path.dirname(p)
    await this.inspect(parent,{folder:true,root:true,edit:true})
    const name=path.basename(p)
    let zone=await downloadZone(p)
    if(!st.isDirectory()&&unpackable.test(p)){
      check(st.size>0&&st.size<=64*1024*1024,'Choose a nonempty archive up to 64 MiB.')
      const bytes=new Uint8Array(await fsp.readFile(p))
      check(bytes.byteLength===st.size,'The archive changed. Try again.')
      const entries=await archiveJob({kind:ext(p),bytes})
      check(entries.length>0,'This archive is empty.')
      const label=name.replace(unpackable,'')
      const out=await unique(parent,label||'Archive')
      await fsp.mkdir(out)
      for(const item of entries){
        const dst=path.resolve(out,item.name)
        check(inTree(dst,out)&&dst!==out,'Unexpected archive path.')
        const container=item.folder?dst:path.dirname(dst)
        await fsp.mkdir(container,{recursive:true})
        check(canon(await fsp.realpath(container))===canon(container),'The output folder changed.')
        if(!item.folder){
          check(item.data.byteLength===item.size,'Invalid archive size.')
          await writeArchiveFile(dst,item.data,zone)
        }
      }
      return out
    }
    const visited=[p],payload=Object.create(null)
    let total=0
    while(visited.length){
      const file=visited.pop()
      const {st:current}=await this.inspect(file)
      const key=path.relative(parent,file).split(path.sep).join('/')
      check(key!=='__proto__'&&key.length<=480,'Unsupported archive path.')
      if(current.isDirectory()){
        payload[key+'/']=new Uint8Array()
        for(const child of await fsp.readdir(file))visited.push(path.join(file,child))
      }else{
        check((total+=current.size)<32*1024*1024,'For files over 32 MiB, use Explorer’s compression tools.')
        if(windows&&file!==p)zone=Math.max(zone,await downloadZone(file))
        payload[key]=new Uint8Array(await fsp.readFile(file))
      }
      check(Object.keys(payload).length+visited.length<=1500,'Compress larger folders in Explorer.')
    }
    const output=await unique(parent,name+'.zip')
    await writeArchiveFile(output,await archiveJob({kind:'create',files:payload}),zone)
    return output
  }
}
module.exports={Files,category,docType,unique,inTree,fingerprint,stat,valid,picture,blocked}

