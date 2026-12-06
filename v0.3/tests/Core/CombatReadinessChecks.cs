using System;
using System.Collections.Generic;
using System.Text.Json;
using Tervain;
using static Tervain.DndAction;
using static Tervain.DndSide;

internal static class CombatReadinessChecks
{
    static DndEncounter Script(DndReadiness readiness, DndOpponent opponent, params int[] rolls)
        => ScriptAtHp(readiness, opponent, 12, rolls);

    static DndEncounter ScriptAtHp(DndReadiness readiness, DndOpponent opponent, int hp, params int[] rolls)
    {
        var dice = new Queue<int>(rolls);
        return new DndEncounter(faces =>
        {
            if (!dice.TryDequeue(out int roll) || roll < 1 || roll > faces)
                throw new InvalidOperationException($"Unexpected d{faces} roll.");
            return roll;
        }, hp, opponent, readiness);
    }

    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Restore(Save save) => Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));

    internal static void Run(Action<bool, string> check)
    {
        var untrained = Script(DndReadiness.Untrained, DndOpponent.Sentinel, 20, 1, 15, 16, 8, 18, 4);
        check(untrained.TravelerArmor == 12 && untrained.TravelerAthletics == 0 && untrained.StrikeChance == 25 &&
            untrained.OpponentArmor == 16 && untrained.OpponentMaxHp == 18 && untrained.OpponentAthletics == 5 &&
            untrained.TryAction(Player, Attack, true) && untrained.LastEvent is { Total: 15, Hit: false },
            "the traveler’s improvised weapon usually misses Aldric’s armor and his disciplined grip is stronger");
        check(untrained.EndTurn(Player) && untrained.TryAction(Sentinel, Attack, true) &&
            untrained.LastEvent is { Bonus: 5, DamageDie: 8, Damage: 11 } && untrained.PlayerHp == 1 &&
            untrained.EndTurn(Sentinel) && untrained.TryAction(Player, Attack, true) &&
            untrained.LastEvent is { DamageDie: 4, Damage: 4 } && untrained.OpponentHp == 14,
            "an untrained hit with an improvised blade does far less damage than the warden’s blade");

        var trained = Script(DndReadiness.Drilled | DndReadiness.StoneHatchet | DndReadiness.PaddedCoat,
            DndOpponent.Sentinel, 20, 1, 15, 6);
        check(trained.TravelerArmor == 13 && trained.TravelerAthletics == 2 && trained.StrikeChance == 35 &&
            trained.TryAction(Player, Attack, true) && trained.LastEvent is { Bonus: 2, Total: 17, Damage: 6 },
            "the same roll hits after the carters’ drill, the hatchet deals d6 damage, and the padded coat raises AC");
        check(DndEncounter.Restore(trained.Capture()) is { TravelerArmor: 13, TravelerAthletics: 2, StrikeChance: 35 },
            "a live fight retains its exact training and equipment after reload");
        check(DndEncounter.Restore(trained.Capture() with { Readiness = null, SentinelHp = 9 }) is
            { LegacyRules: true, OpponentArmor: 13, OpponentHp: 9, OpponentMaxHp: 9, TravelerArmor: 15 },
            "a saved fight from before the combat overhaul keeps the old stats until it resolves");

        var armoredPace = Script(DndReadiness.PaddedCoat, DndOpponent.Mara, 20, 1);
        check(armoredPace is { Movement: 5, TravelerStandHexes: 3 } &&
            armoredPace.TryAction(Player, Dash, false) && armoredPace.Movement == 10 &&
            DndEncounter.Restore(armoredPace.Capture()).Movement == 10 &&
            armoredPace.EndTurn(Player) && armoredPace is { Turn: Sentinel, Movement: 6 },
            "the padded coat costs one combat hex and a lightly dressed villager has a longer turn");
        var mailPace = Script(DndReadiness.Untrained, DndOpponent.Sentinel, 1, 20);
        check(mailPace is { Turn: Sentinel, Movement: 5 } && mailPace.EndTurn(Sentinel) && mailPace.Movement == 6,
            "the warden’s mail costs one combat hex while the unarmored traveler keeps the usual six");

        var torren = Script(DndReadiness.Untrained, DndOpponent.Torren, 1, 20, 11, 12);
        check(torren.OpponentMaxHp == 17 && torren.TryGrapple(Sentinel, true) &&
            torren.LastEvent is { Bonus: 5, Total: 16, OpposedTotal: 14, Hit: true },
            "a stronger laborer can win a grapple even when the untrained traveler rolls higher");

        var defender = ScriptAtHp(DndReadiness.Untrained, DndOpponent.Torren, 2, 1, 20, 20, 4, 4);
        check(defender.TryAction(Sentinel, Attack, true) && defender.PlayerStable && !defender.PlayerDead &&
            defender.Outcome == DndOutcome.Defeat, "a ferryman defending himself stops at a knockout");

        var saved = Snapshot(new Journey());
        var wagon = Vale.Sites[11].Approach;
        var voluntary = Restore(saved with { X = wagon.X, Z = wagon.Y,
            Town = new SavedOpeningTown(Briefed: true, WagonFreed: true, LandingLit: true) });
        voluntary.Visit(11);
        for (int i = 0; i < 300 && Snapshot(voluntary).Training?.Drilled != true; i++)
            voluntary.Tick(1f / 60, 0, 0, false);
        var learned = Snapshot(voluntary);
        check(learned.Training is { Drilled: true, PaddedCoat: true } &&
            voluntary.ResidentTimeHours >= saved.ResidentClock.Hours + 1 &&
            Snapshot(Restore(learned)).Training == learned.Training,
            "the carters' drill and earned padded coat use the physical wagon action and persist after reload");

        var oldCoat = Restore(saved with { Training = new(Drilled: true, PaddedCoat: true) });
        check(oldCoat.OwnsPaddedCoat && oldCoat.PaddedCoatEquipped && oldCoat.TravelerMovementScale == .80f &&
            !new Journey().SetPaddedCoat(true) && oldCoat.SetPaddedCoat(false),
            "an owned coat from an older save starts equipped and can be taken off");
        var packedCoat = Restore(Snapshot(oldCoat));
        check(packedCoat.OwnsPaddedCoat && !packedCoat.PaddedCoatEquipped && packedCoat.TravelerMovementScale == 1f &&
            packedCoat.SetPaddedCoat(true) && Restore(Snapshot(packedCoat)).PaddedCoatEquipped,
            "the coat stays owned while packed and remembers both equipment choices across reload");

        var light = Restore(saved with { World = saved.World with { Inventory = [new SavedStack("wood", 12)] } });
        var heavy = Restore(saved with { World = saved.World with { Inventory = [new SavedStack("wood", 12), new SavedStack("stone", 1)] } });
        check(light is { CarriedWeight: 60, Burdened: false, TravelerMovementScale: 1f } &&
            heavy is { CarriedWeight: 65, Burdened: true, TravelerMovementScale: .80f } &&
            Restore(Snapshot(heavy)).Burdened,
            "a pack over 60 lb encumbers the traveler and slows walking, and the load survives reload");
        var loaded = Script(DndReadiness.Burdened, DndOpponent.Mara, 20, 1);
        var both = Script(DndReadiness.Burdened | DndReadiness.PaddedCoat, DndOpponent.Mara, 20, 1);
        check(loaded is { Movement: 5 } && both is { Movement: 4 } &&
            loaded.TravelerEquipment.EndsWith("heavy pack") && DndEncounter.Restore(both.Capture()).Movement == 4,
            "encumbrance costs one combat hex and stacks with the padded coat, so a light villager outpaces a loaded traveler");

        var start = new HexCoordinates(-4, 6);
        var far = new HexCoordinates(-10, 6);
        var game = Restore(saved with { X = start.Center().X, Z = start.Center().Y,
            Combat = new SavedEncounter(trained.Capture(), start.Center().X, start.Center().Y, far.Center().X, far.Center().Y, 5) });
        var final = Snapshot(game);
        check(game.CombatCommand("withdraw") && !game.CombatLocked && game.Hp == final.Combat.Battle.PlayerHp &&
            game.SharedSpellSlots == final.Combat.Battle.SpellSlots,
            "withdrawal after reaching safety ends the encounter without healing or replacing spells");
        var hurt = Restore(saved with { X = start.Center().X, Z = start.Center().Y, SharedSpellSlots = 1,
            Combat = new SavedEncounter(defender.Capture() with { SpellSlots = 1 },
                start.Center().X, start.Center().Y, far.Center().X, far.Center().Y, 5) });
        check(hurt.CombatLocked && hurt.CombatCommand("retry") && !hurt.CombatLocked &&
            hurt.Hp == 4 && hurt.SharedSpellSlots == 1 && hurt.ResidentTimeHours >= saved.ResidentClock.Hours + 4 &&
            Restore(Snapshot(hurt)).Hp == 4,
            "recovering from a real defeat costs four hours, leaves persistent wounds, and does not refund spent magic");
    }
}
