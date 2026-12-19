import { JOURNEY_LIMIT, readJourney, writeJourney } from '../sim/folio.js'
import { byline } from '../sim/journal.js'

export function downloadJourney(game) {
  const text = writeJourney(game)
  if (!text || !readJourney(text, game.world)) return false
  const a = document.createElement('a')
  a.download = 'Tervain-The-Tidebound-Day-' + (game.post.day + 1) + '.json'
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return true
}

export function offerJourney(world, journal, status, launch, running) {
  const pick = document.querySelector('#journey-file')
  const open = document.querySelector('#open-journey')
  const preview = document.querySelector('#journey')
  open.hidden = false
  open.onclick = () => pick.click()
  pick.onchange = async () => {
    const file = pick.files[0]
    if (!file) return
    pick.value = ''
    let journey = null
    if (file.size <= JOURNEY_LIMIT) {
      try {
        journey = readJourney(await file.text(), world)
      } catch {
        return status('That file could not be opened. Choose a downloaded journey.')
      }
    }
    if (running()) return
    if (!journey) return status('Choose a valid Tidebound save (.json). Nothing has changed.')
    status('')
    const current = journal.current(world).save
    preview.querySelector('.entry').textContent = byline(journey, world)
    preview.querySelector('.previous').textContent = current
      ? 'This replaces your rolling save (' + byline(current, world) + '). Your bookmarks stay here.'
      : 'This journey will become your rolling save. Your bookmarks stay here.'
    const accept = preview.querySelector('.accept')
    accept.onclick = () => {
      if (running()) return
      preview.close()
      const restored = journal.replace(journey, world)
      if (!restored) return status('Could not write this save. Check your browser storage.')
      launch(journey)
    }
    preview.showModal()
  }
}
