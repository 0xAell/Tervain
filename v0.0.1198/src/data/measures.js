import { hash, stringSeed } from '../sim/noise.js'

// Carbon copies on the desk, from the people who live with the work.
// Some are unsigned. The post book only knows what the runner can see.
export const LETTERS = {
  wellcross:
    'Sella, cut the pennant a hand longer next time. From the stern I can just see the tail above the fog. I know I am home before I can smell the tar.',
  rillford:
    'Four trips of twelve steps at a cup a trip. Forty-eight steps saved before school. I did the sums on the post because Father uses both sides of the paper.',
  millrest:
    'A strip from my Sunday belt is under the bearing. Willa says leather has a better memory than iron. I still want my belt back.',
  oakhallow:
    'The first green shoots looked like fire from the ridge. Benner ran all the way up here with two full pails.',
  southwatch:
    'The red lantern stayed dark through my watch. I am writing it down because one day I will be glad to have kept count.',
  hoarhaven:
    'I made the gloves as a pair. I take one off the oar, put the other on and go home with both my hands in my pockets.',
  kettlewick:
    'Three boils. No leak. The cooper has let me store my boots beneath the hoop, which is as close as she comes to a guarantee.',
  greyhowe:
    'Keep the flask. If you hear the rope sing twice, pull once. If it goes slack, wake the whole house.',
  frostmere:
    'She slept through a tray of cups hitting the stone. We picked up the pieces by hand so the broom would not wake her.',
  ashquay:
    'The hollow weight was cast to look exactly like the true one. Knock them together. The one that sings has been taking a little of your wages home.',
  cinderholt:
    'We made five squares in red chalk. The little one insists there should be a sixth so both feet can rest at once.',
  pumice_rest:
    'Send the night crew in first. Leave the screen up when they go. The bath keeper has been last in the water for six years.',
  caldera_watch:
    'At breakfast we could still see the band. By the evening the ash had covered the first rivet. Tell the governor that part too.',
  aerie:
    'If the sleeve points inland, the boy runs towards the sea. I asked him why. He says the wind has to come from somewhere.',
  windhallow:
    'My apprentice signed the little bell inside the rim. We turn it over for anyone who asks. Three people have asked today.',
  cloudmarch:
    'The tea was hot when it reached me. I had to hold the cup with both hands. It is a good thing there are two lines now.',
  halcyra:
    'Leave the old jars in the square. We have planted them with mint. For the first time I can remember, the smallest jar is doing the best.',
  duneport:
    'The line under the awning was so quiet I thought everybody had gone. They were passing a sleeping child from shoulder to shoulder.',
  mirage_wells:
    'Eleven cups today. The last was only half full. We passed it round so that everyone could say they had tasted rain.',
  saltglass:
    'The mask has left a pale stripe across my nose. The old raker says I can take it off as soon as I have counted every grain on the flat.',
  stiltwater: 'One pot. Two ladles. The pilots insist that what comes out of theirs still tastes better.',
  mossgate:
    'I had seven pairs of tags and fifteen children on the bank. The last one had swum across to bring me the spare.',
  glowmere:
    'Hang the thread on the stern rail. If you can still see the blue after the reeds close behind you, we can send the little ferries out at dusk.',
  reedholm:
    'We have seen silver again at the causeway. My youngest keeps asking which of those eels is the one we let go.',
  moot_harbor:
    'I have counted the chairs twice. Whoever set the seventh at the edge knew how long it takes to scrub wax out of a floor.',
}

export const TRADES = {
  linen: 'The sail loft',
  lamp: 'The oil house',
  steel: 'The iron works',
  glass: 'The glazier’s loft',
  salt: 'The salt house',
  reed: 'The rope walk',
}

// Give each trade a different way to record the same earned standard.
export const RECEIPTS = {
  linen: 'The long measure is now sewn into the hem of every bolt.',
  lamp: 'The oil boats strike the fill line into the tin before a drop is poured.',
  steel: 'Two iron weights hang side by side. The porters choose which to use.',
  glass: 'A mark on the rim gives every windglass the same clear width.',
  salt: 'The scoop is levelled in public with the back of a knife.',
  reed: 'The knot at each fathom is tied with a strand of bright thread.',
}

const orders = new Map()
export function measure(id) {
  if (!Object.hasOwn(LETTERS, id)) return null
  if (orders.has(id)) return orders.get(id)
  const s = stringSeed(id)
  // Five distinct pieces. Only keep targets with exactly one solution,
  // requiring at least two pieces and leaving one piece on the shelf.
  const pool = Array.from({ length: 17 }, (_, i) => i + 1)
  const weights = []
  for (let i = 0; i < 5; i++) weights.push(...pool.splice(Math.floor(hash(s, i, 354) * pool.length), 1))
  weights.sort((a, b) => a - b)
  const candidates = new Map()
  for (let m = 1; m < 32; m++) {
    const taken = weights.filter((_, i) => m & (1 << i))
    const total = taken.reduce((n, w) => n + w, 0)
    candidates.set(total, candidates.has(total) ? 0 : taken.length)
  }
  const targets = [...candidates].filter(([, n]) => n >= 2 && n < 5).map(([v]) => v)
  const target = targets[Math.floor(hash(s, 93, 10) * targets.length)]
  const order = Object.freeze({ weights: Object.freeze(weights), target })
  orders.set(id, order)
  return order
}
export function balanced(id, mask) {
  const { weights, target } = measure(id)
  return Number.isInteger(mask) && mask > 0 && mask < 1 << weights.length && totalOf(weights, mask) === target
}
export const totalOf = (weights, mask) => weights.reduce((sum, w, i) => sum + (mask & (1 << i) ? w : 0), 0)
