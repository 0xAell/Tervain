using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Tervain;
using static Tervain.DndAction;
using static Tervain.DndSide;
using static Tervain.DndSpell;

internal static class DndEncounterChecks
{
    public static void Run(Action<bool, string> check)
    {
        InitiativeAndAttacks(check);
        MovementAndReactions(check);
        DeathAndRecovery(check);
        Spellcasting(check);
        GuidingBoltLight(check);
        SaveAndRestore(check);
    }

    static DndEncounter Script(int hp, params int[] rolls)
    {
        var dice = new Queue<int>(rolls);
        return new DndEncounter(faces =>
        {
            if (!dice.TryDequeue(out int roll) || roll < 1 || roll > faces)
                throw new InvalidOperationException($"Unexpected d{faces} roll.");
            return roll;
        }, hp, readiness: null);
    }

    static void InitiativeAndAttacks(Action<bool, string> check)
    {
        var tied = Script(12, 10, 11, 1);
        check(tied.PlayerInitiative == 12 && tied.SentinelInitiative == 12 && tied.Turn == Player &&
            tied.Round == 1 && tied.Movement == 6 && tied.ActionAvailable, "initiative uses a d20 plus Dexterity and resolves the chosen tie order");
        check(!tied.TryAction(Sentinel, Attack, true) && !tied.TryAction(Player, Attack, false) &&
            tied.ActionAvailable, "a creature cannot attack out of turn or outside its melee reach");
        check(tied.TryAction(Player, Attack, true) && tied.LastEvent is { Roll: 1, Hit: false } &&
            tied.SentinelHp == 9 && !tied.TryAction(Player, Dash, false), "natural one misses and a spent action cannot be reused");
        check(tied.EndTurn(Player) && tied.Turn == Sentinel && tied.Round == 1 &&
            tied.EndTurn(Sentinel) && tied.Turn == Player && tied.Round == 2, "both creatures keep the same initiative order next round");

        var critical = Script(12, 20, 1, 20, 2, 3);
        check(critical.TryAction(Player, Attack, true) && critical.LastEvent is {
            Roll: 20, Critical: true, Damage: 8, DamageDie: 2, ExtraDamageDie: 3, DamageBonus: 3,
        } && critical.SentinelHp == 1, "natural twenty doubles the damage dice and adds the weapon modifier once");
        var armor = Script(12, 20, 1, 8, 6);
        check(armor.TryAction(Player, Attack, true) && armor.LastEvent is { Total: 13, Hit: true } &&
            armor.Outcome == DndOutcome.Victory, "matching Armor Class hits and zero monster HP ends the encounter");

        var dodge = Script(12, 20, 1, 20, 2);
        check(dodge.TryAction(Player, Dodge, false) && dodge.PlayerDodge && dodge.EndTurn(Player) &&
            dodge.TryAction(Sentinel, Attack, true) && dodge.LastEvent is {
                Roll: 20, OtherRoll: 2, RollMode: -1, Hit: false,
            } && dodge.PlayerHp == 12, "Dodge makes the attacker keep the lower die");
        check(dodge.EndTurn(Sentinel) && !dodge.PlayerDodge && dodge.ActionAvailable, "Dodge expires at the start of the dodger’s next turn");
    }

    static void MovementAndReactions(Action<bool, string> check)
    {
        var dash = Script(12, 20, 1);
        check(dash.TryStep(Player, false, false) && dash.Movement == 5 &&
            dash.TryAction(Player, Dash, false) && dash.Movement == 11 && !dash.ActionAvailable,
            "a hex spends one point and Dash adds six points");
        check(Enumerable.Range(0, 11).All(_ => dash.TryStep(Player, false, false)) &&
            !dash.TryStep(Player, false, false) && dash.Movement == 0,
            "movement remains usable after spending the action and prevents an extra hex");

        var opportunity = Script(12, 20, 1, 1, 1);
        check(opportunity.TryStep(Player, true, false) && opportunity.LastEvent is { Kind: "opportunity", Actor: Sentinel } &&
            !opportunity.SentinelReaction && opportunity.ActionAvailable, "leaving melee reach provokes a reaction before moving");
        check(opportunity.TryStep(Player, true, false) &&
            opportunity.Events.Count(entry => entry.Kind == "opportunity") == 1, "one creature cannot take a second reaction before its turn");
        check(opportunity.EndTurn(Player) && opportunity.SentinelReaction && opportunity.EndTurn(Sentinel) &&
            opportunity.TryStep(Player, true, false) && opportunity.LastEvent.Kind == "opportunity",
            "reactions refresh at the start of the reacting creature’s turn");

        var disengage = Script(12, 20, 1);
        check(disengage.TryAction(Player, Disengage, false) && disengage.TryStep(Player, true, false) &&
            disengage.SentinelReaction && disengage.LastEvent.Kind == "disengage", "Disengage prevents an opportunity attack on that turn");
        var knockedDown = Script(4, 20, 1, 14, 3);
        check(!knockedDown.TryStep(Player, true, false) && knockedDown.PlayerHp == 0 &&
            knockedDown.PlayerProne && knockedDown.Movement == 0, "an opportunity attack can stop movement by knocking out the mover");
    }

    static void DeathAndRecovery(Action<bool, string> check)
    {
        var saves = Script(3, 20, 1, 20, 6, 2, 9, 1);
        check(saves.EndTurn(Player) && saves.TryAction(Sentinel, Attack, true) && saves.PlayerHp == 0 &&
            saves.DeathFailures == 0 && saves.LastEvent.Kind == "attack", "dropping to zero leaves the first save for the next turn");
        check(saves.EndTurn(Sentinel) && saves.DeathFailures == 1 && !saves.ActionAvailable &&
            !saves.TryStep(Player, false, false), "an unconscious creature fails below ten and has no movement or action");
        check(saves.EndTurn(Player) && saves.EndTurn(Sentinel) && saves.DeathFailures == 3 &&
            saves.Outcome == DndOutcome.Defeat && saves.PlayerDead, "natural one counts as two failures and a third failure kills");

        var recovered = Script(0, 20, 1, 20);
        check(recovered.PlayerHp == 1 && recovered.PlayerProne && recovered.ActionAvailable &&
            recovered.LastEvent is { Kind: "death-save", Roll: 20 }, "natural twenty on a death save restores one hit point and leaves the traveler prone");
        check(recovered.TryStep(Player, false, false) && recovered.Movement == 5 &&
            recovered.TryAction(Player, Stand, false) && recovered.Movement == 2 && recovered.ActionAvailable &&
            !recovered.PlayerProne, "crawling costs one movement per hex and standing uses three without spending an action");
        var prone = Script(0, 20, 1, 20, 19, 4);
        check(prone.TryAction(Player, Attack, true) && prone.LastEvent is { OtherRoll: 4, RollMode: -1, Hit: false },
            "a prone attacker rolls with disadvantage");

        var cancelDisadvantage = Script(0, 20, 1, 20, 12, 1);
        check(cancelDisadvantage.TryAction(Player, Dodge, false) && cancelDisadvantage.EndTurn(Player) &&
            cancelDisadvantage.TryAction(Sentinel, Attack, true) &&
            cancelDisadvantage.LastEvent is { RollMode: 0, OtherRoll: null, Hit: true },
            "advantage from a prone target and disadvantage from Dodge cancel out");

        var downed = Script(2, 1, 20, 14, 1, 10, 13, 15, 1, 2);
        check(downed.TryAction(Sentinel, Attack, true) && downed.EndTurn(Sentinel) && downed.DeathSuccesses == 1 &&
            downed.EndTurn(Player) && downed.TryAction(Sentinel, Attack, true) &&
            downed.LastEvent is { RollMode: 1, Critical: true } && downed.DeathFailures == 2,
            "a melee hit against an unconscious traveler has advantage, is critical, and adds two failed saves");

        var massive = Script(1, 1, 20, 20, 6, 6);
        check(massive.TryAction(Sentinel, Attack, true) && massive.PlayerDead &&
            massive.Outcome == DndOutcome.Defeat && massive.DeathFailures == 0, "massive damage can kill without death saves");
        check(massive.LastEvent is { Damage: > 1, HpLost: 1 } && massive.LastEvent.Message.Contains("massive damage") &&
            DndEncounter.Restore(massive.Capture()).LastEvent.HpLost == 1,
            "the roll records full damage, but the contact readout preserves the actual HP lost after reload");
        var stable = Script(0, 20, 1, 10, 13, 19);
        check(stable.DeathSuccesses == 1 && stable.EndTurn(Player) && stable.EndTurn(Sentinel) &&
            stable.DeathSuccesses == 2 && stable.EndTurn(Player) && stable.EndTurn(Sentinel) &&
            stable.PlayerStable && !stable.PlayerDead && stable.PlayerHp == 0 && stable.DeathSuccesses == 0,
            "three successes stabilize at zero HP and reset the death-save counters");
    }

    static void SaveAndRestore(Action<bool, string> check)
    {
        var original = new DndEncounter(314159);
        var actor = original.Turn;
        original.TryAction(actor, Dash, false);
        original.TryStep(actor, false, false);
        var saved = original.Capture();
        var copy = DndEncounter.Restore(saved);
        check(JsonSerializer.Serialize(saved) == JsonSerializer.Serialize(copy.Capture()),
            "saved initiative, events and movement state restore exactly");
        var resumed = DndEncounter.Restore(saved with { Movement = 15 });
        check(saved.Movement == (original.BaseMovement(actor) * 2 - 1) * DndEncounter.HexFeet &&
            resumed is { Movement: 3 } && resumed.Capture().Movement == 15,
            "the old save field keeps feet while live movement spends hexes");
        original.EndTurn(actor);
        copy.EndTurn(actor);
        original.TryAction(original.Turn, Attack, true);
        copy.TryAction(copy.Turn, Attack, true);
        check(JsonSerializer.Serialize(original.Capture()) == JsonSerializer.Serialize(copy.Capture()),
            "saved random state preserves the next attack and damage rolls");
    }

    static void Spellcasting(Action<bool, string> check)
    {
        var sacred = Script(12, 20, 1, 11, 10, 8);
        check(!sacred.TryCastSpell(SacredFlame, 13, true) && !sacred.TryCastSpell(SacredFlame, 12, false) &&
            !sacred.TryCastSpell(GuidingBolt, 25, true) && !sacred.TryCastSpell((DndSpell)4, 12, true) &&
            sacred.ActionAvailable && sacred.SpellSlots == 2 && sacred.Movement == 6,
            "range and line of sight rejections spend neither an action nor a slot");
        check(sacred.SpellOutcomePreview(SacredFlame, 12, 5) == "50% chance to deal damage." &&
            sacred.SpellOutcomePreview(CureWounds, 0, 0) == "Restores 0 HP here.",
            "spell previews ignore half and three-quarters cover for Sacred Flame and show no healing at full health");
        check(sacred.TryCastSpell(SacredFlame, 12, true) && sacred.LastEvent is { Kind: "sacred-flame", Roll: 11,
                Target: Sentinel, Total: 12, SaveDc: 12, Hit: false, Damage: null } && sacred.SentinelHp == 9 &&
            sacred.SpellSlots == 2 && !sacred.TryCastSpell(CureWounds, 0, true),
            "Sacred Flame deals no damage on a successful Dexterity save and spends the action but no slot");
        check(sacred.EndTurn(Player) && !sacred.TryCastSpell(SacredFlame, 1, true) && sacred.EndTurn(Sentinel) &&
            sacred.TryCastSpell(SacredFlame, 12, true) && sacred.LastEvent is { Total: 11, Hit: true, Damage: 8 } &&
            sacred.SentinelHp == 1, "Sacred Flame deals one d8 on a failed save and cannot be cast out of turn");

        var dodging = Script(12, 20, 1, 2, 12);
        check(dodging.EndTurn(Player) && dodging.TryAction(Sentinel, Dodge, false) && dodging.EndTurn(Sentinel) &&
            dodging.SpellOutcomePreview(SacredFlame, 2, 0) == "25% chance to deal damage." &&
            dodging.TryCastSpell(SacredFlame, 2, true) && dodging.LastEvent is { RollMode: 1, OtherRoll: 12, Hit: false },
            "Dodge grants advantage on the Dexterity saving throw against Sacred Flame");

        var adjacent = Script(12, 20, 1, 20, 1);
        check(adjacent.SpellOutcomePreview(GuidingBolt, 1, 0) == "36% chance to hit." &&
            adjacent.SpellOutcomePreview(GuidingBolt, 2, 0) == "60% chance to hit." &&
            adjacent.SpellOutcomePreview(GuidingBolt, 2, 5) == "35% chance to hit.",
            "Guiding Bolt previews adjacent disadvantage and the target’s cover AC");
        check(adjacent.TryCastSpell(GuidingBolt, 1, true) && adjacent.LastEvent is { Kind: "guiding-bolt", RollMode: -1,
            Roll: 20, OtherRoll: 1, Hit: false, Critical: false } && adjacent.SpellSlots == 1 && adjacent.SentinelHp == 9,
            "an adjacent conscious hostile imposes disadvantage on Guiding Bolt and a miss still spends a slot");
        var critical = Script(12, 20, 1, 20, 1, 2, 3, 4, 5, 6, 1, 2);
        check(critical.TryCastSpell(GuidingBolt, 24, true) && critical.LastEvent is { Critical: true, Damage: 24,
                Dice.Length: 8 } && critical.Outcome == DndOutcome.Victory && critical.SpellSlots == 1,
            "Guiding Bolt can reach 120 feet and doubles four d6 damage dice on a critical hit");

        var halfCoverCaster = new System.Numerics.Vector2(-10, -10);
        var halfCoverTarget = new System.Numerics.Vector2(-2, -8);
        var deepCoverCaster = new System.Numerics.Vector2(-10, 4);
        var deepCoverTarget = new System.Numerics.Vector2(-2, -4);
        check(Vale.CombatLineOfSight(halfCoverCaster, halfCoverTarget, true) &&
            Vale.RangedCoverBonus(halfCoverCaster, halfCoverTarget, true, null) == 2 &&
            Vale.CombatLineOfSight(deepCoverCaster, deepCoverTarget, true) &&
            Vale.RangedCoverBonus(deepCoverCaster, deepCoverTarget, true, null) == 5,
            "Vale terrain provides half and three-quarters cover while keeping a clear line to the target");

        var railCaster = new System.Numerics.Vector2(6, 2);
        var railTarget = new System.Numerics.Vector2(5.5f, 0);
        check(Vale.CanStand(railCaster, true) && Vale.CombatLineOfSight(railCaster, railTarget, true) &&
            Vale.RangedCoverBonus(railCaster, railTarget, true, null) == 2,
            "the visible bridge handrail grants partial cover without blocking the shot");
        check(Vale.RangedCoverBonus(new(1.7f, 0), railTarget, true, null) == 0,
            "shooting along the open bridge deck does not grant handrail cover");

        var bolt = DndEncounter.Spells.Single(spell => spell.Spell == GuidingBolt);
        foreach (int cover in new[] { 2, 5 })
        {
            var covered = Script(12, 20, 1, 10);
            check(covered.TryCastSpell(bolt, 5, true, out _, cover) &&
                covered.LastEvent is { Total: 14, Hit: false } shot &&
                shot.TargetArmor == covered.OpponentArmor + cover && covered.SpellSlots == 1,
                $"Guiding Bolt resolves the attack against the previewed +{cover} cover AC");
        }
        var flame = DndEncounter.Spells.Single(spell => spell.Spell == SacredFlame);
        var exposedToFlame = Script(12, 20, 1, 9, 4);
        check(exposedToFlame.TryCastSpell(flame, 5, true, out _, 5) &&
            exposedToFlame.LastEvent is { Total: 10, Hit: true, Damage: 4 },
            "Sacred Flame ignores partial cover on its Dexterity save");

        var heal = Script(10, 20, 1, 8, 4, 20);
        check(heal.TryCastSpell(CureWounds, 30, false) && heal.LastEvent is { Kind: "cure-wounds", Target: Player, Roll: 8,
                Total: 10, Healing: 2, Hit: true } && heal.PlayerHp == 12 && heal.SpellSlots == 1,
            "Cure Wounds touches the caster, rolls one d8 plus two, and caps healing at maximum HP");
        check(heal.EndTurn(Player) && heal.EndTurn(Sentinel) && heal.TryCastSpell(CureWounds, 0, true) &&
            heal.LastEvent.Healing == 0 && heal.SpellSlots == 0 && heal.EndTurn(Player) && heal.EndTurn(Sentinel) &&
            !heal.TryCastSpell(CureWounds, 0, true) && !heal.TryCastSpell(GuidingBolt, 1, true) &&
            heal.TryCastSpell(SacredFlame, 1, true) && heal.SpellSlots == 0,
            "Cure Wounds at full health still spends a slot, and only the cantrip is usable after both slots are spent");
        var down = Script(0, 20, 1, 10);
        check(!down.TryCastSpell(CureWounds, 0, true) && down.SpellSlots == 2, "an unconscious traveler cannot cast a spell");
    }

    static void GuidingBoltLight(Action<bool, string> check)
    {
        var mark = Script(12, 20, 1, 9, 1, 1, 1, 1, 1, 8, 1, 7);
        check(mark.TryCastSpell(GuidingBolt, 2, true) && mark.LastEvent is { Bonus: 4, Total: 13, Damage: 4,
                Dice.Length: 4 } && mark.Capture().GuidingBoltExpiresRound == 2 && mark.EndTurn(Player) &&
            mark.TryStep(Sentinel, true, false) && mark.LastEvent is { Kind: "opportunity", RollMode: 1, Hit: true } &&
            mark.Capture().GuidingBoltExpiresRound == 0 && mark.EndTurn(Sentinel) &&
            mark.TryAction(Player, Attack, true) && mark.LastEvent is { RollMode: 0, Hit: false },
            "the mark grants advantage to the next attack roll against the sentinel, including an opportunity attack, then ends");

        var expires = Script(12, 20, 1, 9, 1, 1, 1, 1, 20, 7);
        check(expires.TryCastSpell(GuidingBolt, 2, true) && expires.EndTurn(Player) && expires.EndTurn(Sentinel) &&
            expires.TryCastSpell(SacredFlame, 2, true) && expires.Capture().GuidingBoltExpiresRound == 2 &&
            expires.EndTurn(Player) && expires.Capture().GuidingBoltExpiresRound == 0 && expires.EndTurn(Sentinel) &&
            expires.TryAction(Player, Attack, true) && expires.LastEvent is { RollMode: 0, Hit: false },
            "a saving throw does not consume the mark and an unused mark expires at the end of the caster’s next turn");

        var cast = Script(12, 20, 1, 9, 1, 1, 1, 1);
        cast.TryCastSpell(GuidingBolt, 2, true);
        var saved = cast.Capture();
        var restored = DndEncounter.Restore(saved);
        check(saved.SpellSlots == 1 && saved.GuidingBoltExpiresRound == 2 &&
            JsonSerializer.Serialize(saved) == JsonSerializer.Serialize(restored.Capture()),
            "saved spell slots, Guiding Bolt mark, and combat events restore exactly");
    }
}
