// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),os=require('node:os')
const {languages}=require('../ui/voice/core.js')
const fsp=fs.promises
function requireValue(b,msg){if(!b)throw Error(msg)}
const largeSize=1280835840
const largeHash='aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223'
const digest=async file=>{
  const h=crypto.createHash('sha256')
  for await(const b of fs.createReadStream(file))h.update(b)
  return h.digest('hex')
}
function wave(audio){
  requireValue(typeof audio==='string'&&audio.length<=1420000&&/^[A-Za-z0-9+/]+={0,2}$/.test(audio),'Invalid microphone segment.')
  const raw=Buffer.from(audio,'base64'),n=raw.length
  requireValue(n>0&&n%2===0&&n<=1024000,'Invalid microphone length.')
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+n,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
  header.writeUInt32LE(16000,24);header.writeUInt32LE(32000,28)
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(n,40)
  return Buffer.concat([header,raw])
}
class VoiceEngine{
  constructor(root,profile,hasAVX2=()=>false){
    this.root=root;this.profile=path.join(profile,'Voice')
    this.hasAVX2=hasAVX2
    this.compatibility=false
    this.optional=path.join(this.profile,'Qwen3.5-2B-Q4_K_M.gguf')
    this.asr=path.join(root,'speech','whisper-cli.exe')
    this.llm=path.join(root,'writer','llama-completion.exe')
    this.vlm=path.join(root,'writer','llama-mtmd-cli.exe')
    this.jobs=new Map()
    this.verified=''
  }
  executable(standard){
    if(process.arch!=='x64'||this.compatibility||!this.hasAVX2())return standard
    const dir=path.basename(path.dirname(standard))
    const fast=path.join(this.root,'avx2',dir,path.basename(standard))
    return fs.existsSync(fast)?fast:standard
  }
  available(){return [this.asr,this.llm,this.vlm,...['speech.bin','writer.gguf','vision.gguf'].map(k=>path.join(this.root,k))].every(p=>fs.existsSync(p))}
  async large(){
    try{const f=await fsp.lstat(this.optional);return f.isFile()&&!f.isSymbolicLink()&&f.size===largeSize}catch{return false}
  }
  async prepare(){
    await fsp.mkdir(this.profile,{recursive:true,mode:0o700})
    const st=await fsp.lstat(this.profile)
    requireValue(st.isDirectory()&&!st.isSymbolicLink(),'Choose a local non-linked voice profile.')
    for(const entry of await fsp.readdir(this.profile,{withFileTypes:true})){
      if(entry.isFile()&&/^(?:draft|import|region)-[\da-f-]{36}\.(?:txt|partial|png)$/.test(entry.name))await fsp.unlink(path.join(this.profile,entry.name)).catch(()=>{})
    }
  }
  async install(source){
    requireValue(!this.jobs.has('writer'),'Wait for writing to finish.')
    if(!source){
      if(await this.large())await fsp.unlink(this.optional)
      this.verified='';return false
    }
    const file=await fsp.lstat(source)
    requireValue(file.isFile()&&!file.isSymbolicLink()&&file.size===largeSize,'Select the 1.28 GB Qwen3.5 2B Q4_K_M GGUF file.')
    const temp=path.join(this.profile,'import-'+crypto.randomUUID()+'.partial')
    await fsp.copyFile(source,temp,fs.constants.COPYFILE_EXCL)
    try{
      requireValue(await digest(temp)===largeHash,'This file does not match the supported model.')
      await fsp.rename(temp,this.optional)
      this.verified='';return true
    }finally{await fsp.unlink(temp).catch(()=>{})}
  }
  async model(which){
    if(which!=='large')return path.join(this.root,'writer.gguf')
    requireValue(await this.large(),'Import the 2B model or use 0.8B.')
    const f=await fsp.stat(this.optional),mark=[f.mtimeMs,f.ctimeMs,f.size,f.ino].join(':')
    if(this.verified!==mark){
      requireValue(await digest(this.optional)===largeHash,'The imported model changed. Reinstall it.')
      this.verified=mark
    }
    return this.optional
  }
  cancel(kind){
    for(const [k,job] of this.jobs)if(!kind||k===kind){job.stopped=true;job.child?.kill()}
  }
  async inference(kind,args,picture=null){
    const writer=kind==='writer'
    requireValue(writer||kind==='hear','Unknown inference method.')
    requireValue(!this.jobs.has(kind),'Wait for the current model request to finish.')
    requireValue(this.available(),'Reinstall Donna Desk with the offline model files.')
    const job={stopped:false,child:null}
    this.jobs.set(kind,job)
    const threads=String(Math.max(1,Math.min(4,Math.floor(os.availableParallelism()/2))))
    let temp,stdin,options,region
    try{
      if(writer){
        requireValue(typeof args.prompt==='string'&&args.prompt.length>0&&args.prompt.length<=6800&&!args.prompt.includes('\0'),'Choose a shorter request.')
        const model=await this.model(picture?'small':args.model)
        temp=path.join(this.profile,'draft-'+crypto.randomUUID()+'.txt')
        await fsp.writeFile(temp,args.prompt,{mode:0o600,flag:'wx'})
        options=['--offline','-m',model,'-f',temp,'--no-escape','--no-warmup','--no-perf','-c','3072','-n','320','--temp','0.15','-t',threads,'-tb',threads,'-ngl','0','--fit','off']
        if(picture){
          requireValue(Buffer.isBuffer(picture)&&picture.length<=5000000&&picture.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'Select a smaller area.')
          region=path.join(this.profile,'region-'+crypto.randomUUID()+'.png')
          await fsp.writeFile(region,picture,{mode:0o600,flag:'wx'})
          options.push('--mmproj',path.join(this.root,'vision.gguf'),'--image',region,'--no-mmproj-offload')
        }else options.push('--no-display-prompt','--no-conversation','--color','off')
      }else{
        requireValue(Object.hasOwn(languages,args.language),'Choose a speech language.')
        stdin=wave(args.audio)
        // With stdin as the input, whisper.cpp disables the usual segment callback.
        // Request a text stream explicitly. Neither the recording nor the result goes to disk.
        options=['-m',path.join(this.root,'speech.bin'),'-l',args.language,'-nt','-np','-ng','-nf','-bo','1','-bs','1','-t',threads,...(args.translate?['-tr']:[]),'-otxt','-of','-','-f','-']
      }
      requireValue(!job.stopped,'cancelled')
      const standard=writer?(picture?this.vlm:this.llm):this.asr
      const execute=exe=>new Promise((resolve,reject)=>{
        const env={SystemRoot:process.env.SystemRoot,WINDIR:process.env.WINDIR,PATH:path.dirname(exe)+path.delimiter+path.join(process.env.SystemRoot||'C:\\Windows','System32'),TEMP:os.tmpdir(),TMP:os.tmpdir(),OMP_NUM_THREADS:threads,GGML_CUDA_DISABLE:'1'}
        const child=job.child=cp.spawn(exe,options,{cwd:path.dirname(exe),windowsHide:true,env,stdio:['pipe','pipe','pipe'],shell:false})
        let text='',overflow=false,timeout=false,diagnostic=''
        const timer=setTimeout(()=>{timeout=true;child.kill()},writer?120000:65000)
        child.stdout.setEncoding('utf8')
        child.stdout.on('data',part=>{if(text.length+part.length>=64000){overflow=true;child.kill()}else text+=part})
        child.stderr.on('data',chunk=>{if(diagnostic.length<2500)diagnostic+=chunk.toString().slice(0,2500)})
        child.stdin.on('error',()=>{})
        child.stdin.end(stdin)
        child.once('error',()=>{clearTimeout(timer);reject(Error('The local engine could not start. Check the installation.'))})
        child.once('close',code=>{
          clearTimeout(timer)
          if(job.stopped)return reject(Error('cancelled'))
          if(timeout)return reject(Error('The local model timed out. Try a shorter request.'))
          if(exe!==standard&&!overflow&&code!==null&&(code>>>0)===0xc000001d){
            // A virtual CPU may advertise AVX2 while hiding another required instruction.
            this.compatibility=true
            return resolve(null)
          }
          if(overflow||code!==0){
            const hint=code===3221225781||code===-1073741515?' A Windows runtime library is missing.':/context length|too long/i.test(diagnostic)?' Try less text.':''
            return reject(Error('Local '+(writer?'writing':'speech')+' stopped ('+code+').'+hint))
          }
          resolve(text.trim())
        })
      })
      let out=await execute(this.executable(standard))
      if(out===null){
        requireValue(!job.stopped,'cancelled')
        out=await execute(standard)
      }
      return {text:out}
    }finally{
      this.jobs.delete(kind);stdin?.fill(0)
      if(temp)await fsp.unlink(temp).catch(()=>{})
      if(region)await fsp.unlink(region).catch(()=>{})
    }
  }
}
module.exports={VoiceEngine,wave,digest}
