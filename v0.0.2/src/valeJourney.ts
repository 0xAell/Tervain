import { Game } from '../../src/core/game/game'
import { reviveState } from '../../src/core/game/revive'
import { getNode, pickEntryNode } from '../../src/core/game/dialogue'
import { buildJournal } from '../../src/core/game/journal'
import { nextHint } from '../../src/core/game/hints'
import { cloneState, formatClock } from '../../src/core/game/state'
import { worldView } from '../../src/core/game/worldView'
import { ITEMS, ITEM_ORDER, itemAction } from '../../src/core/content/items'
import { NPCS } from '../../src/core/content/npcs'
import { S } from '../../src/core/content/strings'
import type { Command, NpcId, WorldState } from '../../src/core/game/types'
import type { V2 } from '../../src/core/world/layout'
import type { InteractableAct } from '../../src/core/rules/interactables'
import { Valley, facing, type Offer } from '../../src/isometric/simulation'
import { doorsById, frontDoor, siteAtPoint } from '../../src/isometric/doorways'
import { households } from '../../src/isometric/households'
import { navigable } from '../../src/isometric/land'
import { passesTrunks } from '../../src/isometric/propCatalogue'
import { supportHeight } from '../../src/isometric/relief'
import { outsideReturn, type RoomTarget } from '../../src/isometric/roomTargets'

export interface ValePanel {
  title: string
  body: string
  choices: { label: string; disabled?: boolean }[]
}

interface Choice {
  label: string
  run: () => void
  disabled?: boolean
}

const still = { x: 0, z: 0 }

/** The original Vale owns its residents, rooms, water decisions, inventory and journal.
 * The 0.2 simulation supplies authoritative outdoor positions in the same world metres. */
export class ValeJourney {
  readonly valley: Valley
  readonly restoredPosition: V2 | null
  panel: ValePanel | null = null
  onMessage: (line: string) => void = () => {}
  onStory: (keys: string[]) => void = () => {}
  onHeal: (amount: number) => void = () => {}
  onChange: () => void = () => {}
  private choices: Choice[] = []
  private landing: V2 | null = null
  private lastPromptTime = -Infinity
  private lastPrompt: string | null = null

  constructor(savedVale?: unknown) {
    const state = reviveState(savedVale)
    const game = new Game(state ?? undefined)
    this.valley = new Valley(game)
    const v = this.valley
    // These encounters now belong to the fixed-step combat simulation. Residents
    // and animals keep the same schedules and field interactions as the original.
    for (let i = v.actors.length - 1; i >= 0; i--) if (v.actors[i]!.enemy) v.actors.splice(i, 1)
    v.onMessage = (text) => this.onMessage(text)
    game.subscribe((events) => {
      for (const e of events) if (e.t === 'toast') this.onMessage(S(e.key, e.params))
      if (events.length) this.onChange()
    })
    let restored: V2 = v.player
    if (v.room) {
      const door = (v.player.interior?.rear && doorsById.get(v.room.site.id + '/shutter')) || frontDoor(v.room.site)
      restored = outsideReturn(door)
    }
    this.restoredPosition =
      state && !siteAtPoint(restored) && navigable(restored, restored, game.state) && passesTrunks(restored, restored)
        ? { x: restored.x, z: restored.z }
        : null
  }

  get indoors() {
    return !!this.valley.room
  }

  setVitals(hp: number, maxHp: number) {
    this.valley.player.maxHealth = maxHp
    this.valley.player.health = Math.max(0, Math.min(hp, maxHp))
  }

  syncExterior(position: V2, yaw: number) {
    const v = this.valley
    v.cancelPose()
    if (this.indoors) v.leaveRoom()
    v.game.setPlayerTransform(position.x, supportHeight(position), position.z, yaw)
    v.facing = facing(Math.sin(yaw), Math.cos(yaw))
    v.walk = false
    v.gait.prints.length = 0
    this.landing = null
    this.dismiss()
  }

  step(dt: number, position: V2, yaw: number, movement: V2 = still) {
    const v = this.valley
    if (this.panel) return
    const wasInside = this.indoors
    const hp = v.player.health
    if (wasInside) v.step(dt, movement.x, movement.z, false)
    else {
      const dx = position.x - v.player.x,
        dz = position.z - v.player.z
      v.step(dt, dx, dz, false, true, 1, { position, yaw })
    }
    if (v.player.health > hp) this.onHeal(v.player.health - hp)
    if (wasInside && !this.indoors) this.rememberExit()
  }

  private rememberExit() {
    const { x, z } = this.valley.player
    this.landing = { x, z }
    this.lastPromptTime = -Infinity
    this.onChange()
  }

  takeExit() {
    const result = this.landing
    this.landing = null
    return result
  }

  reconcileEncounters(fordClear: boolean, cutClear: boolean) {
    const defeated = this.valley.game.state.defeated
    if (fordClear) {
      if (!defeated.ford_bandit_a) this.act({ t: 'defeat', id: 'ford_bandit_a' })
      if (!defeated.ford_bandit_b) this.act({ t: 'defeat', id: 'ford_bandit_b' })
    }
    if (cutClear && !defeated.cut_creature) this.act({ t: 'defeat', id: 'cut_creature' })
  }

  snapshot(): WorldState {
    return cloneState(this.valley.game.state)
  }

  private near(): Offer[] {
    return this.valley.offers().filter((o) => o.entry?.act.do !== 'mount' && o.entry?.act.do !== 'dismount')
  }

  get prompt(): string | null {
    const v = this.valley
    if (this.panel) return null
    if (v.activity?.kind === 'sit') return 'Stand up'
    if (v.props?.grip) return 'Set down ' + (v.props.held?.spec.name.toLowerCase() ?? 'the object')
    if (v.time - this.lastPromptTime >= 0.15) {
      this.lastPrompt = this.near()[0]?.label ?? null
      this.lastPromptTime = v.time
    }
    return this.lastPrompt
  }

  interact(): boolean {
    if (this.panel) return true
    if (this.valley.activity) {
      this.valley.cancelPose()
      return true
    }
    if (this.valley.props?.grip) {
      this.valley.props.release()
      this.lastPromptTime = -Infinity
      return true
    }
    const offers = this.near()
    if (!offers.length) return false
    if (offers.length > 1 && (this.valley.chooseNearby(offers) || this.indoors)) {
      this.show(
        this.valley.placeName(),
        '',
        offers.map((o) => ({ label: o.label, run: () => this.activate(o) })),
      )
    } else this.activate(offers[0]!)
    this.lastPromptTime = -Infinity
    return true
  }

  dismiss() {
    this.choices = []
    this.panel = null
    this.valley.openChest = undefined
    this.lastPromptTime = -Infinity
  }

  choose(index: number) {
    const choice = this.choices[index]
    if (!this.panel || !choice || choice.disabled) return
    this.dismiss()
    choice.run()
    this.onChange()
  }

  private show(title: string, body: string, choices: Choice[] = []) {
    this.choices = choices
    this.panel = { title, body, choices: this.choices.map(({ label, disabled }) => ({ label, disabled })) }
  }

  private act(command: Command, message?: string) {
    const hp = this.valley.player.health
    if (!this.valley.action(command)) return false
    if (this.valley.player.health > hp) this.onHeal(this.valley.player.health - hp)
    if (message) this.onMessage(message)
    this.onChange()
    return true
  }

  private talk(npc: NpcId) {
    const node = pickEntryNode(this.valley.game.state, npc)
    if (node) this.dialogue(node)
    else this.onMessage(NPCS[npc].name + ' has nothing more to say.')
  }

  private dialogue(id: string, previous?: string) {
    const game = this.valley.game,
      node = getNode(id)
    if (!node || !game.showNode(id).ok) return
    this.onStory(previous ? [previous, node.text] : [node.text])
    const options = game.choices(id).map(({ index, choice, locked }) => ({
      label: S(choice.text),
      disabled: locked,
      run: () => {
        const reply = game.choose(id, index)
        if (!reply.ok) {
          this.onMessage(reply.reason.replaceAll('_', ' '))
          return
        }
        if (reply.next === 'end') this.onStory([choice.text])
        else this.dialogue(reply.next, choice.text)
      },
    }))
    this.show(node.speaker === 'narrator' ? 'Bellwether Vale' : NPCS[node.speaker].name, S(node.text), options)
    this.onChange()
  }

  openJournal() {
    const state = this.valley.game.state,
      j = buildJournal(state)
    const sections = [
      S(nextHint(state).key),
      ...[...j.observed, ...j.reported, ...j.concluded, ...j.questions].map((e) => S(e.key, e.params)),
    ]
    const places = j.places.filter((p) => p.status === 'verified').map((p) => S('place.' + p.id))
    if (places.length) sections.push('Visited · ' + places.join(', '))
    this.show('Field journal', sections.join('\n\n'))
  }

  openSatchel() {
    const state = this.valley.game.state
    const stock = ITEM_ORDER.filter((id) => (state.inventory[id] ?? 0) > 0)
    this.show(
      'Vale satchel',
      stock.map((id) => S(ITEMS[id].nameKey) + ' × ' + state.inventory[id]).join('\n') || 'Your satchel is empty.',
      stock
        .filter((id) => itemAction(id) === 'consume')
        .map((id) => ({
          label: 'Use ' + S(ITEMS[id].nameKey).toLowerCase(),
          disabled: state.player.health >= state.player.maxHealth,
          run: () => {
            this.act({ t: 'useItem', item: id })
            this.openSatchel()
          },
        })),
    )
  }

  private activate(offer: Offer) {
    const t = offer.target
    if (!t) {
      if (offer.entry) this.entry(offer.entry.act)
      return
    }
    const v = this.valley
    if (t.plant && v.props) {
      v.props.touch(t.plant)
      v.perform('gather', t, 0.65)
      return
    }
    if (t.prop && !t.field) {
      v.grabProp(t.prop)
      return
    }
    if (t.npc) {
      this.talk(t.npc)
      return
    }
    if (t.door) {
      const door = t.door
      if (t.locked) {
        const state = v.game.state
        const methods = door.rear
          ? ([{ method: 'trespass', label: 'Force the shutter' }] as const)
          : ([
              { method: 'permission', label: 'Ask for entry' },
              { method: 'borrowed_key', label: 'Use the borrowed key' },
            ] as const)
        this.show(
          'The archive',
          'The archive is locked.',
          methods.map(({ method, label }) => ({
            label,
            run: () => {
              const observedBy = v.actors.flatMap((a) =>
                a.npc && !a.dead && Math.hypot(a.x - state.player.x, a.z - state.player.z) < 12 ? [a.npc] : [],
              )
              if (this.act({ t: 'archiveAccess', method, observedBy })) v.enterDoor(door)
            },
          })),
        )
      } else {
        v.enterDoor(door)
        this.onChange()
      }
    } else if (t.passage) {
      v.usePassage(t.passage)
      if (!this.indoors) this.rememberExit()
      else this.onChange()
    } else if (t.field === 'wagon') {
      const state = v.game.state,
        paid = state.facts.wagon_iron_paid === true
      this.act({ t: 'setFact', key: 'read_wagon_tally', value: true })
      const deliver = !paid && (state.inventory.iron_scrap ?? 0) > 0
      this.show(
        S('wagon.title'),
        S(paid ? 'wagon.receipt' : 'wagon.order'),
        deliver
          ? [
              {
                label: 'Leave one iron scrap for four coin',
                run: () => {
                  this.act({ t: 'deliverWagonIron' })
                  this.activate(offer)
                },
              },
            ]
          : [],
      )
    } else if (t.field === 'board') this.inspect('noticeboard')
    else if (t.field === 'fire') this.cook('Campfire')
    else if (t.field || t.fixture?.use === 'seat') v.interactField(t)
    else if (t.fixture) this.fixture(t)
  }

  private inspect(point: string) {
    if (!this.act({ t: 'inspect', pointId: point })) return
    if (point === 'noticeboard')
      this.show(
        'Rillford noticeboard',
        worldView(this.valley.game.state)
          .noticeboard.map((key) => S(key))
          .join('\n\n'),
      )
    else this.show(this.valley.placeName(), S('inspect.' + point))
  }

  private entry(a: InteractableAct) {
    switch (a.do) {
      case 'observe':
        this.talk(a.npc)
        break
      case 'inspect':
        this.inspect(a.point)
        break
      case 'pickup':
        this.act(
          { t: 'pickup', pickupId: a.pickup, item: a.item, qty: a.qty },
          S(ITEMS[a.item].nameKey) + ' × ' + a.qty,
        )
        break
      case 'hunting_notes':
        this.show('Hunter’s table', S('inspect.hunter_supplies'))
        break
      case 'restock_arrows':
        this.act({ t: 'restockArrows' })
        break
      case 'sell_game_meat':
        this.act({ t: 'sellGameMeat' })
        break
      case 'perform_rite':
        this.act({ t: 'performRite' })
        break
      case 'read_ledger':
        this.act({ t: 'readLedger' })
        break
      case 'pull_lever':
        this.act({ t: 'openShortcut' })
        break
      case 'check_result':
        this.act({ t: 'settle', via: 'check_channel' })
        break
      case 'open_sluice': {
        const allocations = [
          { id: 'rillford', label: 'Send water to Rillford' },
          { id: 'quarry', label: 'Send water to the quarry' },
          { id: 'rotation', label: 'Agree a rotation' },
        ] as const
        this.show('The sluice', 'Gate condition · ' + this.valley.game.state.quest.gate, [
          {
            label: 'Brace the gate',
            run: () => {
              this.act({ t: 'stabilizeGate' })
            },
          },
          {
            label: 'Force the gate',
            run: () => {
              this.act({ t: 'forceGate' })
            },
          },
          ...allocations.map((a) => ({
            label: a.label,
            run: () => {
              this.act({ t: 'commitAllocation', allocation: a.id })
            },
          })),
        ])
        break
      }
    }
  }

  private cook(title: string) {
    const pantry = this.valley.game.state.inventory
    const hasFood = !!(pantry.raw_meat || pantry.field_mushroom)
    this.show(title, 'A portion takes one field mushroom or one piece of raw meat.', [
      {
        label: 'Pack trail stew',
        disabled: !hasFood,
        run: () => {
          this.act({ t: 'roomCraft', recipe: 'pack_stew' }, 'Trail stew packed')
        },
      },
      {
        label: 'Cook and eat a hot meal',
        disabled: !hasFood || this.valley.player.health >= this.valley.player.maxHealth,
        run: () => {
          this.act({ t: 'roomCraft', recipe: 'cook' }, 'You ate a hot meal')
        },
      },
    ])
  }

  private fixture(target: RoomTarget) {
    const v = this.valley,
      room = v.room!,
      f = target.fixture!,
      state = v.game.state
    const id = room.site.id,
      home = households[id]!
    const book = () => {
      this.act({ t: 'setFact', key: 'room_read:' + id, value: true })
      this.show(home.book, home.passage)
    }
    if (f.use === 'book') {
      book()
      return
    }
    if (f.use === 'lamp') {
      const on = v.lightsOn
      this.act({ t: 'setFact', key: 'room_dim:' + v.roomKey, value: on }, on ? 'Lights lowered' : 'Lights kindled')
      return
    }
    if (f.use === 'bed') {
      const rest = (minutes: number) => {
        this.act({ t: 'advanceClock', minutes })
        this.act({ t: 'healPlayer', amount: Math.max(5, Math.round(minutes / 3)) })
        this.onMessage('Rested · ' + formatClock(v.game.state.clock))
      }
      this.show('Rest in the bed', home.name, [
        { label: 'Rest for one hour', run: () => rest(60) },
        { label: 'Sleep until dawn', run: () => rest((360 - (state.clock % 1440) + 1440) % 1440 || 1440) },
      ])
      return
    }
    if (f.use === 'supply' && f.item) {
      const item = f.item,
        pickupId = 'room_' + id + '_' + room.level + '_supplies'
      const taken = state.locationChanges['pickup:' + pickupId] === 'taken'
      this.show(
        'Household supplies',
        taken ? 'The shelves are empty.' : S(ITEMS[item].descKey),
        taken
          ? []
          : [
              {
                label: 'Take ' + S(ITEMS[item].nameKey),
                run: () => {
                  this.act({ t: 'pickup', item, qty: 1, pickupId }, S(ITEMS[item].nameKey) + ' × 1')
                },
              },
            ],
      )
      return
    }
    if (f.use === 'chest') {
      v.openChest = f.id
      const options: Choice[] = []
      for (const item of ITEM_ORDER) {
        const held = state.inventory[item] ?? 0,
          stored = state.facts['room_store:' + id + ':' + item]
        const transfer = (direction: 'deposit' | 'withdraw') => {
          this.act({ t: 'roomStorage', item, direction })
          this.fixture(target)
        }
        if (held)
          options.push({ label: 'Store ' + S(ITEMS[item].nameKey) + ' × ' + held, run: () => transfer('deposit') })
        if (typeof stored === 'number' && stored > 0)
          options.push({ label: 'Take ' + S(ITEMS[item].nameKey) + ' × ' + stored, run: () => transfer('withdraw') })
      }
      this.show(home.name + ' · Storage', 'Move one item at a time.', options)
      return
    }
    if (f.use === 'trade' && id === 'house_a' && room.level === 'ground') {
      const indigo = state.facts['room_indigo:' + id] !== true
      this.show(home.workroom, home.passage, [
        {
          label: indigo ? 'Weave an indigo runner' : 'Weave a madder-red runner',
          run: () => {
            this.act(
              { t: 'setFact', key: 'room_indigo:' + id, value: indigo },
              'The new runner is laid in the entry hall.',
            )
          },
        },
        { label: 'Read the pattern book', run: book },
      ])
      return
    }
    const task =
      f.use === 'hearth'
        ? 'cook'
        : room.level === 'cellar' && ['ledger', 'rite', 'read'].includes(home.task)
          ? 'herbs'
          : home.task
    if (task === 'read') book()
    else if (task === 'cook') this.cook(home.workroom)
    else if (task === 'rite')
      this.show(home.workroom, home.passage, [
        {
          label: 'Make the offering',
          run: () => {
            this.act({ t: 'performRite' })
          },
        },
      ])
    else if (task === 'ledger')
      this.show(home.workroom, home.passage, [
        {
          label: 'Examine the ledger',
          run: () => {
            this.act({ t: 'readLedger' })
          },
        },
      ])
    else
      this.show(home.workroom, home.passage, [
        {
          label: task === 'herbs' ? 'Bind a poultice' : 'Fletch four arrows',
          run: () => {
            this.act({ t: 'roomCraft', recipe: task })
          },
        },
      ])
  }
}
