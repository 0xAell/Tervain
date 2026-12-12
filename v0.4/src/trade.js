import { people, islands } from './world.js'

export const jobs = [
  {
    cargo: 'a box of nails',
    to: 1,
    request: 'Bran gave me his last nails for this stall. Will you take these new ones back to him?',
    thanks: 'Iron nails! I can stop tying the pier together with fishing line.',
  },
  {
    cargo: 'a hive stand',
    to: 2,
    request:
      'Kit lost a hive to the tide. I made him a stand tall enough to keep the next one dry. Can you take it?',
    thanks: 'A stand with room for two colonies. Leave it in the sun, please.',
  },
  {
    cargo: 'a jar of wax',
    to: 3,
    request: 'Yun needs beeswax to polish the lenses on Starling Rise. Take this jar. Mind the lid.',
    thanks: 'Real wax. For a week I’ve been polishing the glass with a sleeve.',
  },
  {
    cargo: 'a pair of spectacles',
    to: 0,
    request: 'Rosa reads her ledger at arm’s length these days. Would you take her these spectacles?',
    thanks: 'I can see the figures on the scales again. Oh. I owe you a pearl.',
  },
]
const offers = [
  ['fish', 1, 'fruit', 3, 'One fish for three sunpears'],
  ['glass', 2, 'wood', 4, 'Two sea glass for four driftwood'],
  ['fruit', 4, 'pearl', 1, 'Four sunpears for a pearl'],
  ['wood', 2, 'glass', 3, 'Two driftwood for three sea glass'],
]
export function trade(g, o) {
  const s = g.s,
    n = o.who - 6,
    job = jobs[n]
  const incoming = jobs.findIndex((j, k) => j.to === n && s.jobs[k] === 1)
  const say = (text, options) => g.say(o.who, text, options)
  if (incoming >= 0) {
    const grant = () => {
      s.jobs[incoming] = 2
      g.gain('pearl', 1)
      g.sound('join', n)
      g.commit()
      g.message(
        s.jobs.every((j) => j === 2) ? 'Festival pennant raised on Mallow' : 'Parcel delivered · One pearl',
      )
    }
    say('Is that ' + jobs[incoming].cargo + ' from ' + people[incoming + 6].name + '?', [
      [
        'Hand over the parcel.',
        () => {
          grant()
          say(jobs[incoming].thanks, [['What else is happening?', () => trade(g, o)], ['Fair winds.']])
        },
      ],
      ['I’m still carrying it.'],
    ])
    return
  }
  const [from, cost, to, count, label] = offers[n]
  const opts = []
  if (s.jobs[n] === 0)
    opts.push([
      'I’ll take ' + job.cargo + ' to ' + islands[job.to].name + '.',
      () => {
        s.jobs[n] = 1
        g.commit()
        g.sound('build')
        say(
          'Look for ' +
            people[job.to + 6].name +
            ' at the coral dot on your compass. They’ll pay you a pearl.',
          [['Set a course.', () => g.sailTo(job.to)], ['I’ll go in my own time.']],
        )
      },
    ])
  opts.push(
    [
      label + ' · You have ' + s.bag[from],
      () => {
        if (s.bag[from] < cost) {
          say('You’re a little short. I can put these aside until you get back.')
          return
        }
        s.bag[from] -= cost
        g.gain(to, count)
        g.commit()
        g.sound('find')
        say('There you are. Count them if you like.', [['Another trade.', () => trade(g, o)], ['Thanks.']])
      },
    ],
    ['Fair winds.'],
  )
  say(
    !s.jobs[n]
      ? job.request
      : s.jobs[n] === 1
        ? 'How’s the crossing to ' + islands[job.to].name + '? I hope my parcel is safe.'
        : 'Word came back about the parcel. Much obliged. I’ve got fresh stock if you’re interested.',
    opts,
  )
}
