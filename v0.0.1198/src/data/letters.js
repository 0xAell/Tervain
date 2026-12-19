// A proclamation and the person who has to live with it. Read the line
// before sending. The last paragraph belongs to the recipient.
export const LETTERS = {
  rillmarch: {
    quest: 'main_wells',
    title: 'The water hours',
    acts: {
      wells_free: [
        'oakhallow',
        'buy',
        'Send the flour toll to the kilns in clean sacks. Save the empty ones for the packet ships.',
        'My youngest took the first hot loaf to the charcoal stacks. We ate it with black fingers. There is linen enough for the road now.',
      ],
      wells_kept: [
        'southwatch',
        'offer',
        'Hang a copy of the water ledger at every watch door. Leave a lamp to read it by.',
        'One widow has already found an hour owed to her. We’ll pay well for glass until every column can be read after dark.',
      ],
      wells_turn: [
        'oakhallow',
        'stock',
        'Leave a dry bunk at the charcoal yards for each mill hand on the third night.',
        'I hung their blankets where we used to cure the wood. A dozen slept through the first bell. My own spare sheets go to the posts.',
      ],
    },
  },
  saltreach: {
    quest: 'main_salt',
    title: 'Oil on the headland',
    acts: {
      salt_guild: [
        'kettlewick',
        'stock',
        'Set aside the first barrel from each ship’s tithe for the winter beacon train.',
        'We had to hoop the barrels twice. There is so much oil on the quay that even the poor lamps burn bright.',
      ],
      salt_clans: [
        'greyhowe',
        'buy',
        'Issue oil to the cliff families at the Guild’s expense. Count the wicks, not the names.',
        'My mother lit both sides of the headland in one night. The clerk walked home carrying his own ladder.',
      ],
    },
  },
  ember: {
    quest: 'main_forge',
    title: 'A place by the coals',
    acts: {
      forge_guild: [
        'ashquay',
        'offer',
        'Set each maker’s stamp beside the Guild mark on the export bar. Publish the full weight of every shipment.',
        'A sword came back with two marks on it, and a knife with none. I know which smith to pay now. Bring us salt for the quenching pans.',
      ],
      forge_free: [
        'pumice_rest',
        'buy',
        'Give the seventh shift a key to the baths. Let the independent smiths post their own price lists at the door.',
        'The first list washed off in the steam. The second is punched into a sheet of copper. Bar iron is a little cheaper this week.',
      ],
    },
  },
  skyreach: {
    quest: 'main_winds',
    title: 'The fifth bell',
    acts: {
      winds_choir: [
        'aerie',
        'offer',
        'Ring a clear passage for patched sails as well as for new ones. Fly the same pennant for both.',
        'A barge with twenty patches came in ahead of the Admiral. We are sewing our way through a winter’s worth of cloth.',
      ],
      winds_guild: [
        'cloudmarch',
        'stock',
        'Send the tower’s measurements down on every scheduled barge. Carry a second pane in case of hail.',
        'The boy who used to hold the spare glass now has a bench at each landing. He polishes both panes while we wait.',
      ],
    },
  },
  sunmere: {
    quest: 'main_oases',
    title: 'The public cup',
    acts: {
      oases_speakers: [
        'mirage_wells',
        'buy',
        'Fit a common cup at each well. Send the salt rakers through without a water bill.',
        'The old cups had chains too short for a child to lift. There are two handles on the new ones. We have taken water off the price of salt.',
      ],
      oases_caravans: [
        'saltglass',
        'stock',
        'Print the jar price on the caravan slips. Let those who carry full jars bring salt back on the return trip.',
        'It still costs a day’s pay to fill a cart. At least the empty jars do a little work on the way home.',
      ],
    },
  },
  lanternfen: {
    quest: 'main_lanterns',
    title: 'The last lock',
    acts: {
      lanterns_kin: [
        'reedholm',
        'stock',
        'Leave the reed beds above the locks to the net makers. Put the first sound coils on the public road.',
        'We lifted a heron out of the first new net and cut it free. The next twist of cord held a boat all night.',
      ],
      lanterns_dredgers: [
        'mossgate',
        'offer',
        'Light the banks where the new fields meet the old channel. Buy winter oil for the lock hands.',
        'A field looks very like a road in the fog. The lamps have kept three wagons out of the mud already.',
      ],
    },
  },
}

export const VERDICTS = {
  written:
    'The Wardens file the six dispatches together under one number. Someone has left muddy fingerprints on every page.',
  amended:
    'Six keepers sign the dispatch book in six different inks. The blank leaf at the back belongs to the next council.',
  common:
    'The keepers make a seventh copy. It lives by the kitchen fire, where a runner with wet hands can turn the pages.',
}
