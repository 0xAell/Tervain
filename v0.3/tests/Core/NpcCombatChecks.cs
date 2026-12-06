using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;
using static Tervain.DndSide;

internal static class NpcCombatChecks
{
    public static void Run(Action<bool, string> check)
    {
        OpposedGrapples(check);
        Shoves(check);
        Subdual(check);
        ResidentJourney(check);
        ResidentEscape(check);
        Looting(check);
        CombatTerrain(check);
    }

    static DndEncounter Script(DndOpponent opponent, int hp, params int[] rolls)
    {
        var dice = new Queue<int>(rolls);
        return new DndEncounter(faces =>
        {
            if (!dice.TryDequeue(out int roll) || roll < 1 || roll > faces)
                throw new InvalidOperationException($"Unexpected d{faces} roll.");
            return roll;
        }, hp, opponent, readiness: null);
    }

    static void Shoves(Action<bool, string> check)
    {
        var shove = Script(DndOpponent.Torren, 12, 20, 1, 15, 2);
        int before = shove.StrikeChance;
        check(!shove.TryShove(Player, false) && shove.ActionAvailable,
            "a shove needs melee reach and spends nothing when it cannot be made");
        check(shove.TryShove(Player, true) && shove.OpponentProne && shove.LastEvent is { Kind: "shove", Hit: true } &&
            shove.LastEvent.Message.Contains("Torren’s Athletics") && !shove.ActionAvailable,
            "a won Athletics contest knocks the opponent prone and spends the action");
        check(shove.StrikeChance > before, "melee attacks against a prone opponent gain advantage");
        var restored = DndEncounter.Restore(shove.Capture());
        check(restored.OpponentProne, "a prone opponent stays prone through a save");
        int full = shove.BaseMovement(Sentinel);
        check(shove.EndTurn(Player) && !shove.OpponentProne && shove.Movement == full - (full + 1) / 2 &&
            shove.LastEvent.Message.Contains("stand up"),
            "the opponent spends half its movement to stand at the start of its turn");

        var held = Script(DndOpponent.Torren, 12, 20, 1, 2, 19);
        check(held.TryShove(Player, true) && !held.OpponentProne && held.LastEvent.Hit == false,
            "a lost contest leaves the opponent on its feet");
    }

    static void OpposedGrapples(Action<bool, string> check)
    {
        var tied = Script(DndOpponent.Mara, 12, 20, 1, 10, 11);
        check(!tied.TryGrapple(Player, false) && !tied.TryGrapple(Player, true, hasFreeHand: false) && tied.ActionAvailable,
            "a grapple requires melee reach and a free hand without spending an action for an invalid target");
        check(tied.TryGrapple(Player, true) && tied.LastEvent is { Hit: false, Total: 15, OpposedTotal: 15 } &&
            tied.LastEvent.Message.Contains("Mara Venn’s Acrobatics") && !tied.PlayerHolding && !tied.ActionAvailable,
            "Mara defends with Acrobatics and a tied grapple preserves the previous state");

        var drag = Script(DndOpponent.Torren, 12, 20, 1, 12, 11, 13, 12);
        check(drag.TryGrapple(Player, true) && drag.LastEvent.Message.Contains("Torren’s Athletics") &&
            drag.PlayerHolding && drag.TravelHexes(Player) == 3 && drag.TryStep(Player, true, false) &&
            drag.Movement == 4 && drag.PlayerHp == 12 && drag.OpponentHp == 14 && drag.SentinelReaction &&
            drag.EndTurn(Player) && drag.Movement == 0 && !drag.TryStep(Sentinel, true, false) &&
            !drag.TryAction(Sentinel, DndAction.Dash, false) && !drag.TryAction(Sentinel, DndAction.Dodge, false),
            "dragging halves the travel budget without dealing damage, and a held resident cannot move, Dash, or Dodge");
        check(drag.TryEscape(Sentinel) && drag.LastEvent is { Kind: "escape", Hit: false, Total: 17, OpposedTotal: 17 } &&
            drag.PlayerHolding && !drag.ActionAvailable && drag.TryRelease(Player) && drag.Movement == 6,
            "an escape tie preserves the hold and the grappler can release freely outside their turn");

        var enemy = Script(DndOpponent.Torren, 12, 1, 20, 16, 1, 18, 1);
        check(enemy.TryGrapple(Sentinel, true) && enemy.EndTurn(Sentinel) && enemy.CanEscape(Player) &&
            enemy.OpponentHolding && enemy.Movement == 0 && enemy.TryEscape(Player) && !enemy.OpponentHolding &&
            enemy.Movement == 6 && !enemy.ActionAvailable, "a traveler held by an enemy can escape with an opposed action and resume moving");

        var unconscious = Script(DndOpponent.Torren, 2, 20, 1, 14, 1, 15, 1);
        check(unconscious.TryGrapple(Player, true) && unconscious.EndTurn(Player) &&
            unconscious.TryAction(Sentinel, DndAction.Attack, true) && unconscious.PlayerHp == 0 &&
            !unconscious.PlayerHolding && unconscious.Movement == 6, "a grapple ends as soon as the grappler is incapacitated");
    }

    static void Subdual(Action<bool, string> check)
    {
        var subdued = Script(DndOpponent.Torren, 12, 20, 1, 20, 8, 3);
        check(subdued.OpponentMaxHp == 14 && subdued.OpponentArmor == 12 &&
            subdued.TryAction(Player, DndAction.Subdue, true) && subdued.Outcome == DndOutcome.Victory &&
            subdued.OpponentSubdued && subdued.LastEvent is { Kind: "attack", Hit: true } &&
            subdued.LastEvent.Message.Contains("unconscious and stable"), "a finishing melee subdue knocks Torren out and uses the existing attack effect");
        var lethal = Script(DndOpponent.Mara, 12, 20, 1, 20, 8, 8);
        check(lethal.OpponentMaxHp == 16 && lethal.OpponentArmor == 13 &&
            lethal.TryAction(Player, DndAction.Attack, true) && lethal.Outcome == DndOutcome.Victory &&
            !lethal.OpponentSubdued, "an ordinary finishing attack kills the resident");
        var spell = Script(DndOpponent.Mara, 12, 20, 1, 19, 6, 6, 6, 6);
        check(spell.TryCastSpell(DndSpell.GuidingBolt, 2, true) && spell.Outcome == DndOutcome.Victory &&
            !spell.OpponentSubdued, "a finishing ranged spell remains lethal");
    }

    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Restore(Save save) => Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    static CombatView View(Journey game) => JsonSerializer.Deserialize(game.ReadCombat(), CombatDisplayContext.Default.CombatView);

    static void ResidentJourney(Action<bool, string> check)
    {
        var traveler = HexCoordinates.FromPosition(new Vector2(-9, 3));
        var resident = traveler.ImmediateNeighbors().First(cell => Vale.Segment(traveler.Center(), cell.Center(), false));
        var from = traveler.Center();
        var target = resident.Center();
        var seed = Snapshot(new Journey()) with { X = from.X, Z = from.Y };
        var world = Restore(seed);
        world.SetResidentCombatPosition(5, target);
        check(world.TrySpendSharedSpellSlot() && world.BeginResidentCombat(5) && !world.Built && world.CombatResidentSite == 5 &&
            View(world) is { SpellSlots: 1, Enemy.Name: "Torren" } && world.GuardHp == DndEncounter.SentinelMaxHp && !world.TrySpendSharedSpellSlot(),
            "Torren can enter a tactical encounter on the west bank using the remaining shared spell slot");

        var played = Script(DndOpponent.Torren, 12, 20, 1, 13, 1);
        played.TryGrapple(Player, true);
        var fixture = new SavedEncounter(played.Capture() with { SpellSlots = 1 }, from.X, from.Y, target.X, target.Y, 5);
        var fight = Restore(seed with { Combat = fixture, SharedSpellSlots = 1 });
        var guard = fight.Guard;
        check(fight.CombatOpponentPosition == target && View(fight) is { ResidentSite: 5, Holding: true, Enemy.Grappled: true },
            "the resident’s own position and grapple state restore independently of the sentinel");
        var step = View(fight).Cells.First(cell => cell.Hexes == 1);
        check(fight.Go(step.X, step.Z), "dragging can plot a legal adjacent hex");
        fight.Tick(1f / 60f, 0, 0, false);
        var dragged = Restore(Snapshot(fight));
        check(dragged.Player == new Vector2(step.X, step.Z) && dragged.CombatOpponentPosition == from &&
            dragged.Guard == guard && View(dragged) is { Holding: true, Player.RemainingHexes: 2 },
            "a save during a paid drag lands both participants in their correct hexes and leaves the sentinel untouched");

        var distant = resident.ImmediateNeighbors().First(cell => cell.DistanceTo(traveler) == 2 &&
            Vale.Segment(target, cell.Center(), false)).Center();
        var opening = new SavedEncounter(new DndEncounter(1, opponent: DndOpponent.Torren).Capture(),
            from.X, from.Y, distant.X, distant.Y, 5, OpeningGrapple: true);
        fight = Restore(seed with { Combat = opening });
        check(View(fight) is { CanGrapple: false, Player.Action: true } && fight.Go(target.X, target.Y),
            "opening with a grapple preserves the action while the traveler is outside melee reach");
        for (int frame = 0; frame < 100 && fight.CombatMoving; ++frame) fight.Tick(1f / 60f, 0, 0, false);
        check(View(fight) is { Player.Action: false } afterOpening && afterOpening.Effects.Last().Kind == "grapple",
            "the opening grapple resolves once when the traveler reaches a melee hex");

        var ready = fixture with { Battle = fixture.Battle with
        {
            SentinelHp = 1, PlayerHolding = false, ActionAvailable = true, RandomState = 1
        } };
        var caster = Restore(seed with { Combat = ready, SharedSpellSlots = 1 });
        var castView = View(caster);
        check(castView is { StandHexes: 3, TargetRangeHexes: 1 } && castView.Spells.First(spell => spell.Id == "cure-wounds")
            is { Level: 1, Target: "self", RangeHexes: 0, Available: true, Reason: null },
            "spell range, targeting and availability come from the same rules as casting");
        check(caster.CombatCommand("cure-wounds") && caster.SharedSpellSlots == 0 &&
            View(caster).Spells.All(spell => !spell.Available && spell.Reason == "Your action is already spent.") &&
            Restore(Snapshot(caster)).SharedSpellSlots == 0, "casting in resident combat spends the action and the shared slot, which stays spent on reload");
        fight = Restore(seed with { Combat = ready, SharedSpellSlots = 1 });
        check(fight.CombatCommand("subdue") && View(fight) is { Phase: "victory", Enemy.Stable: true } &&
            fight.ResidentCondition(5) == "unconscious" && fight.Guard == guard && fight.GuardHp == DndEncounter.SentinelMaxHp && !fight.Bell,
            "subduing a resident sets their world condition and cannot advance the sentinel or bell objective");
        var finished = Snapshot(fight);
        fight = Restore(finished);
        var reopened = Snapshot(fight);
        check(reopened.Combat.ResidentResolutionReported && finished.Residents.RandomState == reopened.Residents.RandomState &&
            fight.ResidentCondition(5) == "unconscious" && fight.CombatCommand("continue") && fight.CombatResidentSite == -1,
            "a saved resident victory does not apply the result a second time and continues back to the world");
        fight.SetResidentCombatPosition(6, target);
        check(fight.BeginResidentCombat(6) && View(fight) is { SpellSlots: 1, Enemy.Name: "Mara Venn" },
            "starting an encounter with another resident does not refill the shared spell slot pool");
    }

    static void ResidentEscape(Action<bool, string> check)
    {
        var traveler = HexCoordinates.FromPosition(new Vector2(-9, 3));
        var resident = traveler.ImmediateNeighbors().First(cell => Vale.Segment(traveler.Center(), cell.Center(), false));
        var from = traveler.Center();
        var at = resident.Center();
        var seed = Snapshot(new Journey()) with { X = from.X, Z = from.Y };

        Journey HeldResident(DndOpponent opponent, int site)
        {
            var combat = Script(opponent, 12, 20, 1, 18, 1);
            combat.TryGrapple(Player, true);
            combat.EndTurn(Player);
            var encounter = new SavedEncounter(combat.Capture() with { RandomState = 2 }, from.X, from.Y, at.X, at.Y, site);
            return Restore(seed with { Combat = encounter });
        }

        var mara = HeldResident(DndOpponent.Mara, 6);
        for (int i = 0; i < 40; i++) mara.Tick(1f / 60f, 0, 0, false);
        var fleeing = Snapshot(mara);
        check(fleeing.Combat is { OpponentFleeing: true } && View(mara) is { Holding: false, Enemy.Action: false } &&
            View(mara).Effects.Last() is { Kind: "escape", Hit: true },
            "Mara starts looking for an escape route only after she wins the contest and spends her action");
        mara = Restore(fleeing);
        for (int i = 0; i < 600 && mara.CombatLocked; i++) mara.Tick(1f / 60f, 0, 0, false);
        check(!mara.CombatLocked && mara.CombatResidentSite == -1 && mara.Hp == 12 && mara.ResidentCondition(6) == "well" &&
            Vector2.Distance(mara.ResidentPosition(6), from) > Vector2.Distance(at, from) && mara.ReadLoot() == "[]",
            "Mara can run after escaping, including after reload, without an automatic strike, victory or loot");

        var torren = HeldResident(DndOpponent.Torren, 5);
        for (int i = 0; i < 40; i++) torren.Tick(1f / 60f, 0, 0, false);
        check(torren.CombatLocked && torren.CombatOpponentPosition == at && torren.Hp == 12 &&
            View(torren) is { Holding: false, Enemy.Action: false } defended && defended.Hint.Contains("holds his ground"),
            "Torren breaks the hold and keeps his ground, having spent his action escaping");
    }

    static void Looting(Action<bool, string> check)
    {
        var traveler = HexCoordinates.FromPosition(new Vector2(-9, 3));
        var opponent = traveler.ImmediateNeighbors().First(cell => Vale.Segment(traveler.Center(), cell.Center(), false));
        var from = traveler.Center();
        var at = opponent.Center();
        var initial = Snapshot(new Journey());
        var combat = new SavedEncounter(Script(DndOpponent.Torren, 12, 20, 1).Capture() with
        {
            SentinelHp = 1, RandomState = 1,
        }, from.X, from.Y, at.X, at.Y, ResidentSite: 5);

        var subdued = Restore(initial with { X = from.X, Z = from.Y, Combat = combat });
        check(subdued.CombatCommand("subdue") && subdued.ResidentCondition(5) == "unconscious" &&
            subdued.ReadLoot() == "[]" && !subdued.VisitLoot(5),
            "an unconscious resident never exposes a loot action");

        var game = Restore(initial with { X = from.X, Z = from.Y, Combat = combat,
            World = initial.World with { Inventory = [new("wood", 998), new("rope", 999)] } });
        check(game.CombatCommand("attack") && game.ResidentCondition(5) == "dead" && game.NearLoot() == 5,
            "a lethal hit makes the resident’s belongings reachable on the actual combat hex");
        var loot = Snapshot(game).World.Loot.Single();
        check(loot.Id == 5 && loot.X == at.X && loot.Z == at.Y && loot.Items.Sum(item => item.Count) == 3 &&
            game.VisitLoot(5) && View(game) == null && game.Timber == 999,
            "looting once dismisses victory, transfers what fits, and stops at the existing pocket capacity");

        var partial = Snapshot(game);
        var reopened = Restore(partial);
        var retained = Snapshot(reopened).World.Loot.Single();
        check(retained.Items.Sum(item => item.Count) == 2 && reopened.VisitLoot(5) && reopened.Timber == 999 &&
            Snapshot(reopened).World.Loot.Single().Items.Sum(item => item.Count) == 2,
            "a full or retried pickup does not remove items left behind, and the partial stack survives reload");

        game = Restore(partial with { X = -11.2f, Z = 5, World = partial.World with { Inventory = [] } });
        check(game.NearLoot() < 0 && game.VisitLoot(5) && game.Planned > 0,
            "a single loot action from outside reach plots a normal world route");
        for (int frame = 0; frame < 1200 && game.Planned > 0; frame++) game.Tick(1f / 60, 0, 0, false);
        var emptied = Snapshot(game);
        game = Restore(emptied);
        check(game.ReadLoot() == "[]" && !game.VisitLoot(5) && game.Timber == 1 && game.Rope &&
            emptied.World.Loot.Single().Items.Length == 0 && game.ResidentCondition(5) == "dead",
            "arrival takes the remaining supplies once, and an emptied body never refills after reload");

        var old = Restore(emptied with { World = emptied.World with { Loot = null } });
        check(Snapshot(old).World.Loot.Single().Items.Sum(item => item.Count) == 3,
            "a pre-loot save with a confirmed death creates the original supplies once on migration");
    }

    static void CombatTerrain(Action<bool, string> check)
    {
        var bank = new HexCoordinates(-4, 6);
        var shallows = new HexCoordinates(-3, 6);
        var channel = new HexCoordinates(-1, 6);
        var from = bank.Center();
        var target = new HexCoordinates(-10, 6).Center();
        var played = Script(DndOpponent.Mara, 12, 20, 1);
        var fixture = new SavedEncounter(played.Capture(), from.X, from.Y, target.X, target.Y, 6);
        var game = Restore(Snapshot(new Journey()) with { X = from.X, Z = from.Y, Combat = fixture });
        var view = View(game);
        var wet = shallows.Center();
        var deep = channel.Center();
        check(Vale.WaterDepth(from, false) == 0 && Vale.WaterDepth(wet, false) > .027f && view is { Player.RemainingHexes: 6 } &&
            view.Cells.Any(cell => cell.Q == shallows.X && cell.R == shallows.Z && cell.Hexes == 1) &&
            !view.Cells.Any(cell => cell.Q == channel.X && cell.R == channel.Z) &&
            !game.Go(deep.X, deep.Y) && game.Go(wet.X, wet.Y),
            "tactical reach charges one for an adjacent wading hex and rejects deep water");
        for (int frame = 0; frame < 100 && game.CombatMoving; ++frame) game.Tick(1f / 60f, 0, 0, false);
        check(game.Player == wet && View(game) is { Player.RemainingHexes: 5 },
            "a played combat step into the shallows deducts the same one point shown by the route");
    }
}
