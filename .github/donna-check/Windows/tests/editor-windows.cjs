// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const {Bridge}=require('../app/windows.cjs')
const assert=require('node:assert/strict'),path=require('node:path'),cp=require('node:child_process'),readline=require('node:readline')
const {setTimeout:delay}=require('node:timers/promises')
async function run(){
  assert.equal(process.platform,'win32');assert.equal(process.env.GITHUB_ACTIONS,'true')
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  const [folder,exe]=process.argv.slice(2)
  const bridge=new Bridge(path.join(folder,'resources','native','DonnaHost.exe'))
  await bridge.connect()
  // This fixture is a GUI program. STARTF_USESHOWWINDOW/SW_HIDE also hides its first form.
  const test=cp.spawn(exe,[],{windowsHide:false,stdio:['pipe','pipe','inherit']})
  const stream=readline.createInterface({input:test.stdout})[Symbol.asyncIterator]()
  async function step(input,expected='OK '+input){
    if(input)test.stdin.write(input+'\n')
    const deadline=AbortSignal.timeout(6500)
    const result=await Promise.race([stream.next(),new Promise((_,reject)=>deadline.addEventListener('abort',()=>reject(Error('Test field timed out'))))])
    if(!input&&result.value==='BLOCKED SHELL'&&process.arch==='arm64')return 'shell'
    assert.equal(result.value,expected)
    await delay(220)
  }
  const capture=()=>bridge.request('editor',{},4500)
  const insert=(handle,text='ready ')=>bridge.request('insert',{text,handle,restore:false},4500)
  try{
    const state=await step(null,'OK first')
    if(state==='shell'){
      // Never dismiss a Windows system surface. Check that the production bridge fails closed.
      const blocked=await capture()
      assert.equal(blocked.editable,false)
      assert.equal(blocked.id,'')
      assert.equal(blocked.title,'')
      await assert.rejects(insert(blocked.handle),/editable field|copy the text/i)
      await step('text','TEXT Before after')
      console.log('::notice title=Arm system overlay::Verified refusal and unchanged text under the Windows shell. Positive foreground insertion needs an interactive Arm desktop.')
      return
    }
    const candidate=await capture()
    assert.equal(candidate.title,'Synthetic editor','Only the synthetic foreground window is eligible.')
    assert.equal(candidate.editable,true,'Native editor must be recognised')
    await insert(candidate.handle)
    await step('text','TEXT Before ready after')
    await assert.rejects(insert(candidate.handle))
    await step('range')
    const selected=await capture()
    assert.equal(selected.editable,true)
    await insert(selected.handle,'done ')
    await step('text','TEXT Before done after')
    await step('first')
    const position=await capture()
    await step('move')
    await assert.rejects(insert(position.handle))
    await step('first')
    const old=await capture()
    await step('second')
    await assert.rejects(insert(old.handle))
    await step('protected')
    const privateBox=await capture()
    assert.equal(privateBox.editable,false)
    await assert.rejects(insert(privateBox.handle))
    await step('text','TEXT Before done after')
    await step('second')
    const focused=await bridge.request('voiceLocate',{id:candidate.id,title:candidate.title,name:'search box',activate:true},6500)
    assert.equal(focused.focused,true)
    assert.equal((await capture()).editable,true)
    await step('text','TEXT Before done after')
    console.log('Verified insertion, replacement, stale target, moved caret, focus change, search and protected editor.')
  }finally{
    if(test.exitCode==null){test.stdin.end('exit\n');await delay(300);if(test.exitCode==null)test.kill()}
    await bridge.stop()
  }
}
run().catch(error=>{console.error(error);process.exitCode=1})
