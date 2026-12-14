import { islands, people } from './world.js'

export const endings = {
  home: [
    'Two cups on the sill',
    'The bell cracks. The water runs back out of the square. Lark falls into your arms, still holding the rope. By morning you’ve swept the salt out of two houses. Neither of you sleeps in them. There are two cups on Mallow’s windowsill.',
  ],
  way: [
    'A harbor that moves',
    'You untie the last rope. Below the Spire a hundred green heads turn toward the open sea. Lark steps aboard as Mallow takes the lead. Years later, when a child asks where Tervain is, you point out to sea and say “Listen.”',
  ],
  chorus: [
    'The hundredth spoon',
    'You take the little spoon from Lark’s pocket and tap it against the rail. From the dark comes a chorus of kitchen drawers opening. Every street has a bell now. Every turtle has a name. Lark laughs so hard you have to steer.',
  ],
}
export const letters = [
  '“I pulled a bluefin from the chapel roof. Its belly was full of little copper notes. Even the fish know our tune.”',
  '“The wind takes nine turns to get from the race buoy to the house. I timed it every day you were away.”',
  '“We both know the Founders lied. A kitchen spoon rang just as true as the tower. I kept Mother’s. Remind me.”',
]
const introductions = [
  [
    'That little bell at your hip is missing its tongue. I watched it roll off the steps and into the western shallows. Ring the frame. Even a cracked bell can pull the tide out.',
    'Where’s Lark?',
    'At the Spire. Keeping an entire ocean off our roofs, all on her own. Listen. See how the big bell skips every seventh beat? That’s when she sleeps.',
  ],
  [
    'I cut the ferry loose to save the pier. The crew made it out. The rays nested in the wreck and never left. Hear them knocking? It’s our signal for help.',
    'How do I help them?',
    'Call them into the open at the bronze bell. When they rush, send a pulse back. Close enough to catch the sound. Too soon and they’ll come straight through.',
  ],
  [
    'Salt took the orchard. Three of my cuttings are still alive out on the reef. Pull the sea away and look for the little pink flowers. We can plant them in the old well.',
    'Why save this orchard?',
    'Do you remember your sister stealing pears? She always paid me back in stones. After the flood I found a tiny pear tree growing in the pocket of her Sunday coat.',
  ],
  [
    'I taught your sister the sky song. Now my ears are failing and I can’t get it back. Listen at the brass disc. Walk the notes on the three chimes. The colors will help.',
    'Will she still hear us?',
    'When the sky is clear, I can see her lift her lantern each time someone says her name. It’s never been quite dark enough to sleep.',
  ],
]
const joins = [
  [
    'That sound! The kitchen spoons of a hundred families, all in one note. Let me sail with you. Three more voices will carry us to the Spire.',
    'Keep our bell in tune.',
    'bell',
  ],
  [
    'Quiet water. I haven’t heard that in years. I’ve got a pocketful of nails and nowhere to use them. Let me steer when you’re on deck.',
    'Take the helm, Nilo.',
    'wind',
  ],
  [
    'Look at them go! The old orchard has roots again. I’d like to plant a second one somewhere the waves can never reach.',
    'Bring your best cuttings aboard.',
    'root',
  ],
  [
    'I felt that last note in my teeth. How ridiculous. I had almost forgotten what music was like. I can show you the way to the tower.',
    'We could use a navigator.',
    'sky',
  ],
]
const aboard = [
  [
    'I used to charge a coin to put your name inside a bell. Lark brought me a shirt button. I made an exception.',
    'Whose name did she choose?',
    'Yours.',
  ],
  [
    'Sit close and you’ll feel Mallow breathe. That’s how I know when it’s safe to hammer.',
    'What happened to the crew?',
    'They built a new ferry out of the pier. Fair trade, I think.',
  ],
  [
    'I planted a pear stone by the door. Don’t tell Mallow. She’ll tilt us sideways to water it.',
    'What did you bring from home?',
    'A tin of soil. Sometimes I take the lid off just to smell the rain.',
  ],
  [
    'The stars don’t move quite the way they used to. Or maybe I’ve just spent too much time on a turtle.',
    'Any uncharted waters?',
    'Mirror Shoal, far in the northwest. Walk the echo there. Lark left something for you.',
  ],
  [
    'You always did take the long way round. I’m glad. I would never have met these people.',
    'What will you do now?',
    'I’m going to sleep all the way through the seventh beat. And the eighth.',
  ],
]
export function converse(g, id) {
  const s = g.s
  const say = (text, ...options) => g.say(id, text, options)
  if (s.joined[id]) {
    const [text, q, a] = aboard[id]
    say(text, [q, () => say(a)], ['See you at supper.'])
    return
  }
  if (id === 4) {
    if (s.ending) {
      say('The tower can look after itself now. Go on. The whole sea is ours.')
      return
    }
    if (!s.joined.slice(0, 4).every(Boolean)) {
      say(
        'I can hear you, but the line won’t hold. Bring the bellfounder, the shipwright, the gardener and the stargazer. All four voices together.',
      )
      return
    }
    say(
      'Don’t come any closer. That thing under the tower hears every step. Ring the great bell. When it calls its little ones, quiet them first. I’ll hold the line.',
      [
        'I’m here, Lark.',
        () => {
          s.met[4] = true
          g.commit()
        },
      ],
    )
    return
  }
  if (!id && s.tongue) {
    say(
      'There’s a split along the lip. The hearth is still hot. Take that piece to the bell in the middle of the village.',
    )
    return
  }
  if (!s.joined[0] && id) {
    say(
      'You made it across with a broken bell? Find Iva at Bellhaven before you try anything here. Mallow knows the way.',
      ['Mark Bellhaven.', () => g.sailTo(0)],
    )
    return
  }
  const [text, q, a] = introductions[id]
  const accept = () => {
    s.met[id] = true
    g.commit()
    g.sound('chime', id)
  }
  say(
    text,
    [['I’ll find it.', 'I’ll call the rays.', 'Let’s save the trees.', 'I’ll play it back.'][id], accept],
    [q, () => say(a, ['I’m ready.', accept])],
  )
}
export function recruit(g, id) {
  const s = g.s
  const [text, invite] = joins[id]
  // Completion and the invitation share one save point. Closing the remarks
  // never strands the player on a completed island with an absent passenger.
  s.joined[id] = true
  g.refresh()
  s.target = null
  if (id === 1) g.gain('wood', 4)
  if (id === 2) g.gain('fruit', 4)
  if (id === 3) g.gain('glass', 4)
  g.commit()
  g.sound('join', id)
  const board = () => {
    g.board()
    g.message(people[id].name + ' joined the crew')
  }
  g.say(id, text, [
    [invite, board],
    ['I’ll meet you aboard.', () => g.message(people[id].name + ' joined the crew')],
  ])
}
export function finale(g) {
  const s = g.s
  const resolve = (key) => {
    s.ending = key
    s.joined[4] = true
    s.target = null
    s.ebb = key === 'home'
    g.board()
    g.commit()
    g.sound('end')
    g.say(4, endings[key][1], [['Keep exploring together.']], endings[key][0])
  }
  const options = [
    ['Break the bell. Give the town its shores back.', () => resolve('home')],
    ['Untie the fleet. Let the town go to sea.', () => resolve('way')],
  ]
  if (s.letters.every(Boolean))
    options.push(['Give her Mother’s spoon. Let every house ring.', () => resolve('chorus')])
  g.say(
    4,
    'When I let go of this rope, the water will choose a home. We can have our old streets back. Or we can wake the others sleeping under them and take everyone with us.',
    options,
    'The last tide',
  )
}
export function findLetter(g, n) {
  g.s.letters[n] = true
  g.gain('pearl', 1)
  g.commit()
  g.sound('join', n)
  g.say(4, letters[n], [['Fold it into the logbook.']], 'Letter from ' + islands[n + 5].name)
}
