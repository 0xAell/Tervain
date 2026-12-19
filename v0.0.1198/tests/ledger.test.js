import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { Game, readSave } from '../src/sim/game.js'
import { characterPage, journalPage, packPage, salesFor, trackQuest, tutors } from '../src/ui/ledger.js'
import { pin } from '../src/ui/postbook.js'
import { GOODS, HOUSES } from '../src/data/houses.js'
import { shores } from '../src/ui/engraving.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }

const W = new World(data, story)
test('A pin can be replaced even if the underlying quest has not changed', () => {
  const g = new Game(W),
    q = g.tracked()
  pin(g, 'post:millrest')
  assert.match(journalPage(g), /Replace pin and track/)
  assert.match(journalPage(g), /Willa Kett/)
  assert.equal(trackQuest(g, 'main_moot'), false)
  assert.equal(g.s.post.focus, 'post:millrest')
  assert.ok(trackQuest(g, q.id))
  assert.equal(g.s.waypoint, null)
  assert.equal(g.s.post.focus, null)
  assert.match(journalPage(g), /On your compass/)
  assert.match(journalPage(g), /Iselde Varr/)
  assert.doesNotMatch(journalPage(g), /Teodor Brine/)
})

test('Every die corresponds to one real seal and the inscription on the Moot has no town', () => {
  const g = new Game(W)
  assert.equal(Object.keys(shores).length, 6)
  assert.doesNotMatch(journalPage(g), /seal-die earned/)
  for (const [id] of Object.values(shores)) {
    assert.ok(W.quests['main_' + id])
    g.give('seal_' + id)
  }
  for (const l of W.loreStones) g.s.lore[l.id] = true
  const page = journalPage(g)
  assert.equal(page.match(/seal-die earned/g)?.length, 6)
  assert.match(page, /Six shores, one bell/)
  assert.doesNotMatch(page, /undefined|NaN/)
})

test('A starter blade goes back into the pack, including on a journey started with an implicit blade', () => {
  for (const implicit of [true, false]) {
    const fresh = new Game(W)
    if (implicit) delete fresh.p.inv.worn_blade
    const g = new Game(W, readSave(fresh.serialize(), W))
    assert.equal(g.count('worn_blade'), 1)
    assert.match(packPage(g), /Worn blade/)
    g.p.attrs.str = 60
    g.give('arming_sword')
    assert.ok(g.use('arming_sword'))
    assert.ok(g.use('worn_blade'))
    assert.ok(!g.sell(W.npcById.corvin_hale, 'worn_blade').ok)
    g.use('arming_sword')
    assert.ok(g.sell(W.npcById.corvin_hale, 'worn_blade').ok)
    assert.equal(new Game(W, readSave(g.serialize(), W)).count('worn_blade'), 0)
  }
})

test('Two lots, one quote. Signed margin includes different purchase costs without selling anything', () => {
  const g = new Game(W)
  for (const good of Object.keys(GOODS)) {
    const list = salesFor(g, good)
    assert.ok(list.length)
    for (const [i, { price, d, site }] of list.entries()) {
      assert.equal(HOUSES[site.town].demand, good)
      assert.equal(price, g.post.price(site.town, good))
      if (i) assert.ok(list[i - 1].price > price || (list[i - 1].price === price && list[i - 1].d <= d))
    }
  }
  const best = salesFor(g, 'linen')[0]
  g.post.s.holds = [
    { from: 'wellcross', good: 'linen', cost: 9 },
    { from: 'rillford', good: 'linen', cost: 0 },
  ]
  const before = g.serialize(),
    contents = packPage(g)
  assert.match(contents, /Sailcloth × 2/)
  assert.match(contents, /Wellcross, Rillford · 9 coin total cost/)
  assert.equal(contents.match(/Best sale today/g)?.length, 1)
  assert.ok(contents.includes('+' + (best.price * 2 - 9) + ' total before travel.'))
  assert.equal(g.serialize(), before)
})

test('Teachers come from the real next lesson. The book never recommends a mastered skill', () => {
  const g = new Game(W)
  const first = tutors(g, 'blade', true)[0]
  assert.equal(first.npc.id, 'corvin_hale')
  assert.equal(first.offer.why, 'Needs Strength 15')
  assert.match(characterPage(g), /Pin Corvin Hale/)
  g.p.skills.blade = 3
  assert.deepEqual(tutors(g, 'blade', true), [])
  assert.match(characterPage(g), /Master/)
})

test('A heavily travelled character can read all three pages without mutating a save', () => {
  const g = new Game(W)
  for (const k of Object.keys(W.items)) g.p.inv[k] = 2
  for (const l of W.loreStones) g.s.lore[l.id] = true
  for (const q of Object.values(W.quests))
    g.s.quests[q.id] = { state: 'done', step: q.steps.length, count: 0, used: [] }
  const before = g.serialize()
  for (const id of Object.keys(g.s.quests)) assert.doesNotMatch(journalPage(g, id), /NaN|undefined/)
  assert.doesNotMatch(packPage(g) + characterPage(g), /NaN|undefined/)
  assert.equal(g.serialize(), before)
})
