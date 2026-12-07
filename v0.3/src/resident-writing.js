export const residents = {
  5: {
    adviceChoice: 'How can I help reopen the crossing?',
    afterAdviceChoice: 'How soon can the carters cross?',
    storyChoice: 'Ask about the ferry',
    approachChoice: 'Try another approach',
    personalChoice: 'Talk away from the work',
    history: 'I learned this crossing when the ferry took a day’s wages to run. After the bridge went up, the boat stayed. Some seasons you need both.',
    historyChoice: 'How long have you tended this crossing?',
    backstoryChoice: 'Why did you keep the old ferry?',
    backstory: 'My brother used to knock three times on the hull before he pushed off. After the flood I found the boat in a willow, still tied to half a post. I fitted new ribs. I still knock three times.',
    hostile: 'Stay on the bank where I can see your hands. If you have something to say to me, say it from there.',
    violenceRestitutionChoice: 'Set Torren’s tally token down and step back.',
    violence: {
      'killing-witnessed': 'Torren keeps both hands on his boat hook. “I saw you kill Mara. I called out to her, and she didn’t answer.” His voice breaks. “Get off my landing.”',
      'killing-suspected': '“I saw you go for Mara. She’s dead now. I don’t know what happened after I lost sight of you.” Torren keeps the boat hook between you. “Stay away from me.”',
      'knockout-witnessed': 'Torren steps back from the rail. “I saw Mara go down. I thought she wasn’t going to get up again. I don’t want you any nearer.”',
      'assault-witnessed': 'Torren grips the boat hook with both hands. “I saw you go for Mara. Stay on the road. Don’t take another step toward me.”',
      assaulted: 'Torren backs toward the ferry. “You came at me. I won’t stand close enough to see if you’ll do it again. Leave.”',
      'apology-refused': '“I heard you.” Torren keeps his distance. “I still want you off the landing.”',
      'property-returned-under-threat': '“Leave it on the boards.” Torren waits until you step away before picking up the tally token.',
    },
    check: {
      skill: 'Persuasion', icon: 'persuasion', modifier: 2, dc: 12,
      choice: 'Tell me what you know about the sentinel.',
      success: 'Give the sentinel a wide berth. If you have to leave the reach of its blade, disengage first. There is no shame in keeping your feet.',
      failure: 'I know currents and ropes. You will have to judge that blade for yourself.',
    },
    choices: {
      persuade: 'Can you mark the boards the carters should trust?',
      deceive: 'Mara said to ferry the first load if the road stays closed.',
      flirt: 'When the crossing is quiet, could I buy you a cup of cider?',
      company: 'Sit with Torren by the landing.',
      steal: 'Palm Torren’s ferry tally token.',
      'return-property': 'Give Torren back his tally token.',
      apologize: 'I owe you an apology.',
      grapple: 'Grab Torren.',
      fight: 'Draw on Torren.',
    },
    confirm: {
      charm: 'Cast Charm Person on Torren? It costs a first-level slot. He will know you used magic when it ends.',
      fight: 'Draw on Torren? He reaches for his ferry hook. He can put you down, and anyone who sees the attack can report it.',
    },
    responses: {
      'persuasion-succeeded': 'Walk the inside rail. The river has eaten the mud under the outside posts. I’ll chalk the sound boards for the carters.',
      'persuasion-failed': 'I won’t promise a dry crossing from this bank. Put a foot on every board and tell me what you hear.',
      'deception-succeeded': 'If Mara said it, I’ll start rigging. I want the sacks and the ponies here before the moon comes up.',
      'deception-failed': 'Mara never sends word without her mark. Next time you want my help, tell me what you actually saw.',
      'flirt-warm': 'Cider sounds lovely. I’ll be down by the landing at dusk. If you still fancy a cup, come sit with me.',
      'flirt-declined': 'That’s kind of you. I’m happy to share the crossing with you. I’d rather keep it there.',
      'company-shared': 'Torren splits a pear with his pocketknife. “My brother used to insist the river was loudest after sunset.” He waits for the ferry rope to creak. “I think he liked having an excuse to sit here longer.”',
      'charm-applied': 'Torren loosens his grip on the rail. “All right, friend. What did you need?”',
      'charm-resisted': 'Torren grips the rail until the color comes back into his hands. “You don’t get to tell me who I trust.”',
      'charm-active': 'Torren sets down the rope. “For a friend, I have a moment. What is it?”',
      'charm-remembered': '“I thought I’d known you for years. Then I heard myself saying it.” Torren backs away from the rail. “Ask me in your own voice this time.”',
      'assault-witnessed': '“I saw how you went for Mara.” Torren sets his hook down where both of you can see it. “We can talk from here.”',
      'property-taken': 'The tally token slips into your palm. Its shallow cuts count the trips Torren made before the bridge was built.',
      'theft-caught': 'Torren catches the movement and covers the token with his thumb. “That’s how I keep people from paying twice. Hand off.”',
      'property-returned': 'Torren checks the cuts against his thumb. “Thank you. Those are people, even when they look like scratches.”',
      'theft-unsettled': 'Keep your hands where I can see them. We still have to settle what happened with my tally token.',
      'apology-heard': 'I heard you. The tally still has to be set right. The watch keeps the record at the notice board.',
      'apology-accepted': 'I’ll hear you out. It’ll take more than these words to make the next crossing easy between us.',
      'claim-exposed': 'I had the ferry rigged when Mara came down. She gave no such order. The next time you speak for her, bring her with you.',
      unconscious: 'Torren lies by the wet boards. His chest rises faintly under his coat.',
      dead: 'Torren is still. Water knocks against the ferry hull.',
    },
  },
  6: {
    adviceChoice: 'What would get the grain moving?',
    afterAdviceChoice: 'What happens to the waiting carts now?',
    storyChoice: 'Ask about the grain ledger',
    approachChoice: 'Look for leverage',
    personalChoice: 'Ask about an evening away from the ledger',
    history: 'Each cart belongs to a different household. I keep one ledger so the village knows which barns still have enough to share.',
    historyChoice: 'Whose names are on the ledger?',
    backstoryChoice: 'How did you become the reeve?',
    backstory: 'My mother kept winter rations by making a notch for every bowl. In a lean year she made one more notch than we had bowls. I asked whose it was. She told me someone would knock. Someone always did.',
    hostile: 'Mara keeps her staff across the ledger. “Stand where the light falls. Tell me plainly what you want.”',
    violenceRestitutionChoice: 'Set Mara’s ledger clasp down and step back.',
    violence: {
      'killing-witnessed': 'Mara holds her staff across the path. “I saw you kill Torren. His boat’s still tied up. Someone has to tell the people waiting for him.” She takes a breath. “Keep away from me.”',
      'killing-suspected': '“I saw you attack Torren. I can’t say what happened after that, but he’s dead now.” Mara backs out of reach. “Leave. I need to speak to his people.”',
      'knockout-witnessed': 'Mara keeps her staff between you. “I watched Torren hit the ground. I don’t want to find out what you’d do to me. Back away.”',
      'assault-witnessed': 'Mara moves the ledger behind her. “I saw what you did to Torren. I’m asking you once to give us room.”',
      assaulted: 'Mara takes a step back, staff raised. “You attacked me. I don’t want to hear you out. Step away from me.”',
      'apology-refused': 'Mara doesn’t lower her staff. “I won’t turn my back on you because you said you were sorry. Leave.”',
      'property-returned-under-threat': '“Put it down and back away.” Mara keeps her eyes on you as she retrieves the clasp.',
    },
    check: {
      skill: 'Insight', icon: 'insight', modifier: 2, dc: 12,
      choice: 'Notice the entry Mara keeps looking at.',
      success: 'Mara keeps a finger on the smallest entry in her ledger. “The miller’s boy is meant to cross with them. If you ring the bell, he’ll know the road is safe.”',
      failure: 'Mara closes the ledger. “Let me know when it’s safe to send the carts.”',
    },
    choices: {
      persuade: 'Once the bell rings, can you put the lightest cart first?',
      deceive: 'The miller has agreed to cover any damaged grain.',
      flirt: 'Could I ask you to supper after you close the ledger?',
      company: 'Share supper with Mara.',
      steal: 'Slip the brass clasp off Mara’s ledger.',
      'return-property': 'Give Mara back her ledger clasp.',
      apologize: 'I’m sorry I put you in that position.',
      grapple: 'Grab Mara.',
      fight: 'Draw on Mara.',
    },
    confirm: {
      charm: 'Cast Charm Person on Mara? It costs a first-level slot. She will know you used magic when it ends.',
      fight: 'Draw on Mara? She reaches for her staff. The fight can turn lethal, and witnesses can report it.',
    },
    responses: {
      'persuasion-succeeded': 'I can do that. Oats first, flour last. I’ll put the miller’s boy by the bell where he can see the whole span.',
      'persuasion-failed': 'The light cart still has a driver. I’ll wait for the bell before I ask anyone to take that chance.',
      'deception-succeeded': 'That gives the drivers something to stand on if we lose a sack. I’ll make a note and speak to the miller myself afterward.',
      'deception-failed': 'The miller is already carrying two families on credit. He wouldn’t put their flour behind a promise he didn’t make.',
      'flirt-warm': 'I’d like that. I close the ledger by the ferryman’s cottage most evenings. Come sit with me there if you still fancy supper.',
      'flirt-declined': 'You’ve cheered me up by asking. I’m going to say no, but you’ll still find a warm meal at my table with the others.',
      'company-shared': 'Mara tears the loaf and slides the larger half toward you. “When I count what’s left, I come home thinking there’s never enough.” She puts away the ledger. “There’s enough for tonight.”',
      'charm-applied': 'Mara folds the loose page with care. “Of course, friend. Let me hear what you need.”',
      'charm-resisted': 'Mara keeps her place in the ledger with one finger. “Take a step back. Ask me again in your own voice.”',
      'charm-active': 'Mara makes room beside the ledger. “Come sit, friend. There’s time to hear you.”',
      'charm-remembered': 'Mara touches the note she wrote while charmed. “I remember agreeing to hear you out. I also remember the spell. Those are two different things.”',
      'assault-witnessed': 'Mara puts her staff within reach. “I saw what you did to Torren. If you want to speak, put both hands where I can see them.”',
      'property-taken': 'You lift the brass clasp while Mara turns the page. A folded note shifts in the breeze.',
      'theft-caught': 'Mara shuts the ledger on the loose pages. “That clasp is older than you. Leave it where it belongs.”',
      'property-returned': 'Mara fastens the clasp and smooths the curled notice. “I was wondering where the first page would blow next. Thank you.”',
      'theft-unsettled': 'Step back from the ledger. The matter of my clasp is still with the watch.',
      'apology-heard': 'I hear you. I still expect this settled on the record. The watch keeps the complaint at the notice board.',
      'apology-accepted': 'I accept it. If you want me to trust you again, start by keeping the promises you make here.',
      'claim-exposed': 'I spoke to the miller. He’s put aside flour for the stranded drivers, and he pledged none of it against spoiled grain. Keep his name out of the next promise you make me.',
      unconscious: 'Mara lies beside the ledger. Her breathing is shallow. The wind keeps turning the pages.',
      dead: 'Mara lies motionless. The ledger lies open at the next name on the grain list.',
    },
  },
};

export function residentViolence(state) {
  if (!state) return null;
  if (state.violenceMemory) return state.violenceMemory;
  if (state.witnessedKilling) return 'killing-witnessed';
  if (state.assaulted) return 'assaulted';
  return state.witnessedAssault ? 'assault-witnessed' : null;
}

export function residentTopics(writing, state, { hasCheck } = {}) {
  const actions = new Set(state?.actions);
  const hostile = state?.disposition === 'hostile';
  const well = !state || state.status === 'well';
  if (!well) return { main: [], topics: [] };
  if (residentViolence(state)) return { main: actions.has('return-property') ? ['return-property'] : [], topics: [] };

  const next = ['return-property', 'apologize', 'company'].find((id) => actions.has(id));
  const main = hostile ? (next ? [next] : []) : ['advice', ...(next ? [next] : [])];
  const topic = (id, label, tone, icon, choices, topics = []) => ({ id, label, tone, icon, choices, topics });
  const visible = (ids) => ids.filter((id) => actions.has(id) && !main.includes(id));
  const present = ({ choices, topics }) => choices.length > 0 || topics.length > 0;
  const risk = topic('risk', 'Risk a confrontation', 'offense', 'attack', visible(['steal', 'grapple', 'fight']));
  const personal = topic('personal', writing.personalChoice, 'romance', 'company', visible(['flirt', 'company']));
  const story = topic('story', writing.storyChoice, 'conversation', 'history', hostile ? [] : [
    ...(hasCheck && (!state || actions.has('check')) ? ['check'] : []),
    ...visible(['persuade']), 'history', 'backstory',
  ], [personal].filter(present));
  const approach = topic('approach', writing.approachChoice, 'neutral', 'options',
    visible(['apologize', 'return-property', 'deceive', 'charm']), [risk].filter(present));
  return { main, topics: [story, approach].filter(present) };
}
