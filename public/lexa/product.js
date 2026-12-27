'use strict'
const themeImage = document.getElementById('hero-image')
const sceneImage = document.getElementById('scene')
const images = new URL('./', document.currentScript.src)
const themes = {
  home: 'Lexa Desk in Sovereign with a focus timer, daily task and file shelf',
  solar: 'The Solaris workspace with a personalised engraving in Theme Studio',
  glass: 'The Native Glass workspace with a blue orbit and quick commands'
}
const workflows = {
  write: ['A proofreading suggestion in Writer, ready for review', 'Writer on Mac / Check facts, names and times before you send.'],
  live: ['The Live panel with its display picker and review controls', 'Live on Mac / Choose one display and a supported window.'],
  devices: ['The Devices page with hosting, pairing and private remote desktop options', 'Devices on Mac / Start a private hub or link this computer.']
}
function choose(group, apply) {
  const items = [...document.querySelectorAll('[data-' + group + ']')]
  for (const item of items) {
    item.addEventListener('click', () => {
      for (const b of items) b.setAttribute('aria-pressed', String(item === b))
      apply(item.dataset[group])
    })
  }
}
choose('look', id => {
  document.body.dataset.theme = id
  themeImage.src = new URL(id + '.webp', images).href
  themeImage.alt = themes[id]
})
choose('scene', id => {
  sceneImage.src = new URL(id + '.webp', images).href
  sceneImage.alt = workflows[id][0]
  document.querySelector('figcaption').textContent = workflows[id][1]
  if (matchMedia('(max-width: 940px)').matches && sceneImage.getBoundingClientRect().bottom > innerHeight) {
    document.querySelector('figure').scrollIntoView({block:'nearest'})
  }
})
const dialog = document.getElementById('viewer')
for (const button of document.querySelectorAll('.expand')) {
  button.addEventListener('click', () => {
    const image=button.querySelector('img')
    const enlarged=dialog.querySelector('img')
    enlarged.src=image.src
    enlarged.alt=image.alt
    dialog.showModal()
  })
}
dialog.querySelector('button').addEventListener('click', () => dialog.close())
dialog.addEventListener('click', e => {if (e.target === dialog) dialog.close()})
