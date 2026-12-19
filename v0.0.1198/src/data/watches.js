// A watch is a public warning line. These are the words on the shutters,
// written for the people at the other end. Coordinates are metres in the
// shared Tidebound survey. Any watch can be worked in either direction.
export const WATCHES = [
  {
    realm: 'rillmarch',
    home: 'millrest',
    name: 'Water letters',
    tint: 0x13867e,
    stamp: 'Mill wheel',
    need: 'Flood marks wash off the footbridge. Willa needs a way to warn the mill without sending a child upriver.',
    reply:
      'We used to send my youngest up that bank with a stick. Yesterday she slept through the whole watch.',
    lamps: [
      [
        'The straw loft',
        -9566,
        902,
        'The miller has a red rag at the window. Turn this light and she knows to look upstream.',
      ],
      [
        'Eel steps',
        -9726,
        748,
        'Eel pots have caught on the lower stair. The water is two fingers higher than yesterday.',
      ],
      [
        'The high notch',
        -9892,
        513,
        'If the Rill reaches the brass nail, send two long flashes. The mill will lift its sacks.',
      ],
    ],
  },
  {
    realm: 'saltreach',
    home: 'hoarhaven',
    name: 'The return of the boats',
    tint: 0x245f80,
    stamp: 'Split keel',
    need: 'Keel ice takes the paint off a boat. The women on the headland read the number of hands still rowing.',
    reply:
      'Nine boats, thirty-one hands. I laid out thirty-two bowls just to tempt the sea. We gave the last to the dog.',
    lamps: [
      [
        'The salt pans',
        -3125,
        -6747,
        'Set one pane for each boat past the ice. Someone has scratched a ninth line in the salt.',
      ],
      [
        'Oar count',
        -2906,
        -6937,
        'Eight crews have raised an oar. One crew has raised a coat tied to a gaff. Count them in.',
      ],
      [
        'Widows’ pines',
        -2732,
        -7140,
        'The last boat is too low for the bell to see. The light will catch her wet sail.',
      ],
    ],
  },
  {
    realm: 'ember',
    home: 'caldera_watch',
    name: 'The black supper',
    tint: 0xb74828,
    stamp: 'Kiln',
    need: 'The ash crews eat by turns. A missed signal leaves a whole shift down in the hot cut.',
    reply:
      'All three crews came up together. We had to split the last loaf six ways, which is how it ought to be.',
    lamps: [
      ['Cinder stair', 6605, -7405, 'The water pails are up. Send the signal before the baskets go down.'],
      [
        'Glass tooth',
        6728,
        -7312,
        'The hottest tunnel has gone quiet. Light the white rim and the winch crew will check it.',
      ],
      [
        'Pantry rock',
        6826,
        -7068,
        'A cold cooking pot hangs over the cut. Flash the supper call and the miners can climb out.',
      ],
    ],
  },
  {
    realm: 'skyreach',
    home: 'cloudmarch',
    name: 'Thread of the wind',
    tint: 0x5861a0,
    stamp: 'High sail',
    need: 'An empty barge can rise on a breath. A loaded barge needs to know which ridge the wind will clear.',
    reply: 'The pilot took the low gap this time. First run in a month we kept all the eggs.',
    lamps: [
      [
        'Gull cloth',
        12439,
        189,
        'Watch the rag below the lens. If the tail rises twice the wind is turning through the pass.',
      ],
      [
        'Pilot’s crook',
        12257,
        52,
        'The old pilot drew this bend with his good hand. A second line in smaller writing shows a way home.',
      ],
      [
        'Down feather',
        12165,
        -156,
        'A warm draft from the lower slopes lifts a basket. Send its measure to the pilots.',
      ],
    ],
  },
  {
    realm: 'sunmere',
    home: 'mirage_wells',
    name: 'A road of water',
    tint: 0xb05826,
    stamp: 'Cistern',
    need: 'A dry cistern still looks blue at noon. Relay the true water marks between the wells and the old reading hall.',
    reply:
      'We filled the lower trough first. A blind mule was waiting there. She knows the order better than we do.',
    lamps: [
      [
        'Thirst gate',
        4940,
        8417,
        'The bucket rope is wet to the first knot. Forty families draw from this well.',
      ],
      [
        'The long noon',
        4501,
        8076,
        'A hand has cut two parallel grooves in the brass. They point to the broken arch in the west.',
      ],
      [
        'Reader’s mile',
        4118,
        7702,
        'When a basin in the reading hall is full, its keeper holds a mirror to the arch. Return that greeting.',
      ],
    ],
  },
  {
    realm: 'lanternfen',
    home: 'stiltwater',
    name: 'Ferry for a fever',
    tint: 0x397052,
    stamp: 'Rush knot',
    need: 'The sick bays send for a ferryman at dusk. In mist he can only see the nearest stilt light.',
    reply:
      'He found the house with the green door before dark. By morning the little girl had asked for breakfast.',
    lamps: [
      ['Wash line', -2881, 8478, 'Three white sheets on the line. Three houses waiting for the medicine boat.'],
      [
        'Heron table',
        -3069,
        8530,
        'The current has turned. Signal the shallow way before the old man takes the pole.',
      ],
      [
        'Reed door',
        -3249,
        8392,
        'A green door opens on the other bank. The ferryman can see the last light from there.',
      ],
    ],
  },
]
