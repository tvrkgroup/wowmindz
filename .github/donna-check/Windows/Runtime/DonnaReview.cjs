#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Optional Claude Code PermissionRequest hook. No settings changes, actions or network.
'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
function eligible(tool,input,cwd){
  // Allow once is limited to an ordinary local project file selected for reading.
  if(tool!=='Read'||!input||Object.keys(input).some(k=>!['file_path','offset','limit','pages'].includes(k)))return false
  try{
    const file=path.resolve(cwd,input.file_path)
    if(!path.isAbsolute(cwd)||file.startsWith('\\\\')||cwd.startsWith('\\\\')||cwd===path.parse(cwd).root)return false
    if(cwd===require('node:os').homedir())return false
    const actual=fs.realpathSync(file),base=fs.realpathSync(cwd),rel=path.relative(base,actual)
    if(!rel||rel.startsWith('..')||path.isAbsolute(rel)||actual!==file)return false
    if(/[\\/]\.|^\.|[\u0000-\u001f\u202a-\u202e\u2066-\u2069]|password|auth|secrets?|credentials?|token|\.pem|\.env|private|\.key|\.p12|\.pfx/i.test(rel))return false
    if(!/\.(?:txt|md|swift|cs|go|py|rs|java|js|jsx|cjs|mjs|ts|tsx|css|html?|h|c|cpp)$/i.test(file))return false
    const f=fs.lstatSync(file)
    return f.isFile()&&f.nlink===1&&f.size<1024*1024
  }catch{return false}
}
async function main(){
  const log=path.join(__dirname,'Tickets')
  if(!fs.existsSync(log)||!fs.lstatSync(log).isDirectory()||fs.lstatSync(log).isSymbolicLink())return
  const at=Date.now(),alive=path.join(__dirname,'Session')
  if(!fs.existsSync(alive))return
  const session=fs.readFileSync(alive,'utf8')
  if(!/^[0-9a-z-]{24,64}$/i.test(session))return
  let s=''
  process.stdin.setEncoding('utf8')
  for await(const part of process.stdin){s+=part;if(s.length>26000)return}
  const obj=JSON.parse(s)
  if(obj.hook_event_name!=='PermissionRequest'||typeof obj.tool_name!=='string'||typeof obj.cwd!=='string'||!obj.tool_input||typeof obj.tool_input!=='object')return
  const id=crypto.randomUUID().toLowerCase(),request=path.join(log,id+'.request'),response=path.join(log,id+'.response')
  const detail=JSON.stringify(obj.tool_input,null,2)
  if(detail.length>6400||obj.tool_name.length>70||obj.cwd.length>700)return
  const ticket=JSON.stringify({id,at,tool:obj.tool_name,cwd:obj.cwd,detail,session,allowable:eligible(obj.tool_name,obj.tool_input,obj.cwd)})
  const temp=request+'.tmp'
  try{
    fs.writeFileSync(temp,ticket,{flag:'wx',mode:0o600})
    fs.renameSync(temp,request)
    while(Date.now()-at<42000){
      await wait(260)
      if(!fs.existsSync(alive)||fs.readFileSync(alive,'utf8')!==session)return
      if(!fs.existsSync(response))continue
      const f=fs.lstatSync(response)
      if(!f.isFile()||f.isSymbolicLink()||f.size>1024)return
      const answer=JSON.parse(fs.readFileSync(response,'utf8'))
      if(answer.id!==id||answer.hash!==hash(ticket)||!['allow','deny'].includes(answer.decision))return
      if(answer.decision==='allow'&&(!JSON.parse(ticket).allowable||!eligible(obj.tool_name,obj.tool_input,obj.cwd)))return
      process.stdout.write(JSON.stringify({hookSpecificOutput:{hookEventName:'PermissionRequest',decision:{behavior:answer.decision}}}))
      return
    }
  }finally{
    for(const p of [temp,request,response])try{fs.unlinkSync(p)}catch{}
  }
}
if(require.main===module)main().catch(()=>{})
module.exports={eligible}
