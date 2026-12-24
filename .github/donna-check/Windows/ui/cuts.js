// SPDX-License-Identifier: GPL-3.0-or-later
// Shared by the main-process timeout, the actual displays and the offline guide.
;((root)=>{
  'use strict'
  const styles=Object.freeze({
    impact:{name:'Impact',doom:900,iron:800,detail:'A shot turns the reactor green. On the return, the eyes flicker and burn red.'},
    original:{name:'Original',doom:0,iron:0,detail:'A green thread draws out the pulse. The armour closes and the reactor reignites.'}
  })
  const resolve=key=>typeof key==='string'&&Object.hasOwn(styles,key)?key:'impact'
  const clamp=x=>Math.min(1,Math.max(0,x))
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
  function forSwitch(theme,template){
    const green=theme==='doom',name=resolve(template)
    const lead=styles[name][green?'doom':'iron'],body=green?3200:2900
    const duration=body+lead,exchange=lead+.26*body
    return {name,lead,body,duration,exchange,cover:exchange/duration,
      frame(progress){
        const ms=clamp(progress)*duration
        const t=lead?clamp((ms-lead)/body):clamp(progress)
        const opening=lead?clamp(ms/lead):-1
        const alpha=(lead?ease(opening/.19):ease(t/.085))*(1-ease((t-.865)/.135))
        return {t,opening,alpha}
      }
    }
  }
  const cuts=Object.freeze({styles,resolve,forSwitch})
  if(typeof module!=='undefined'&&module.exports)module.exports=cuts
  else root.DonnaCuts=cuts
})(globalThis)
