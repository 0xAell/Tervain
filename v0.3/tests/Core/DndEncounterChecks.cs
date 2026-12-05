using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Tervain;
using static Tervain.DndAction;
using static Tervain.DndSide;

internal static class DndEncounterChecks
{
    public static void Run(Action<bool, string> check)
    {
        InitiativeAndAttacks(check);
        MovementAndReactions(check);
        DeathAndRecovery(check);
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
        }, hp);
    }

    static void InitiativeAndAttacks(Action<bool, string> check)
    {
        var tied = Script(12, 10, 11, 1);
        check(tied.PlayerInitiative == 12 && tied.SentinelInitiative == 12 && tied.Turn == Player &&
            tied.Round == 1 && tied.Movement == 30 && tied.ActionAvailable, "initiative uses a d20 plus Dexterity and resolves the chosen tie order");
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
        check(dash.TryStep(Player, 10, false, false) && dash.Movement == 20 &&
            dash.TryAction(Player, Dash, false) && dash.Movement == 50 && !dash.ActionAvailable,
            "difficult terrain spends the supplied feet and Dash adds base speed");
        for (int i = 0; i < 5; i++)
            check(dash.TryStep(Player, 10, false, false), "movement is divisible across the turn");
        check(!dash.TryStep(Player, 5, false, false) && dash.Movement == 0, "the movement budget prevents an extra hex");

        var opportunity = Script(12, 20, 1, 1, 1);
        check(opportunity.TryStep(Player, 5, true, false) && opportunity.LastEvent is { Kind: "opportunity", Actor: Sentinel } &&
            !opportunity.SentinelReaction && opportunity.ActionAvailable, "leaving melee reach provokes a reaction before moving");
        check(opportunity.TryStep(Player, 5, true, false) &&
            opportunity.Events.Count(entry => entry.Kind == "opportunity") == 1, "one creature cannot take a second reaction before its turn");
        check(opportunity.EndTurn(Player) && opportunity.SentinelReaction && opportunity.EndTurn(Sentinel) &&
            opportunity.TryStep(Player, 5, true, false) && opportunity.LastEvent.Kind == "opportunity",
            "reactions refresh at the start of the reacting creature’s turn");

        var disengage = Script(12, 20, 1);
        check(disengage.TryAction(Player, Disengage, false) && disengage.TryStep(Player, 5, true, false) &&
            disengage.SentinelReaction && disengage.LastEvent.Kind == "disengage", "Disengage prevents an opportunity attack on that turn");
        var knockedDown = Script(4, 20, 1, 14, 3);
        check(!knockedDown.TryStep(Player, 5, true, false) && knockedDown.PlayerHp == 0 &&
            knockedDown.PlayerProne && knockedDown.Movement == 0, "an opportunity attack can stop movement by knocking out the mover");
    }

    static void DeathAndRecovery(Action<bool, string> check)
    {
        var saves = Script(3, 20, 1, 20, 6, 2, 9, 1);
        check(saves.EndTurn(Player) && saves.TryAction(Sentinel, Attack, true) && saves.PlayerHp == 0 &&
            saves.DeathFailures == 0 && saves.LastEvent.Kind == "attack", "dropping to zero leaves the first save for the next turn");
        check(saves.EndTurn(Sentinel) && saves.DeathFailures == 1 && !saves.ActionAvailable &&
            !saves.TryStep(Player, 5, false, false), "an unconscious creature fails below ten and has no movement or action");
        check(saves.EndTurn(Player) && saves.EndTurn(Sentinel) && saves.DeathFailures == 3 &&
            saves.Outcome == DndOutcome.Defeat && saves.PlayerDead, "natural one counts as two failures and a third failure kills");

        var recovered = Script(0, 20, 1, 20);
        check(recovered.PlayerHp == 1 && recovered.PlayerProne && recovered.ActionAvailable &&
            recovered.LastEvent is { Kind: "death-save", Roll: 20 }, "natural twenty on a death save restores one hit point and leaves the traveler prone");
        check(recovered.StepCost(Player, 10) == 15 && recovered.TryStep(Player, 10, false, false) &&
            recovered.TryAction(Player, Stand, false) && recovered.Movement == 0 && recovered.ActionAvailable &&
            !recovered.PlayerProne, "crawling adds movement cost and standing uses half speed without spending an action");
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
        original.TryStep(actor, 10, false, false);
        var saved = original.Capture();
        var copy = DndEncounter.Restore(saved);
        check(JsonSerializer.Serialize(saved) == JsonSerializer.Serialize(copy.Capture()),
            "saved initiative, events and movement state restore exactly");
        original.EndTurn(actor);
        copy.EndTurn(actor);
        original.TryAction(original.Turn, Attack, true);
        copy.TryAction(copy.Turn, Attack, true);
        check(JsonSerializer.Serialize(original.Capture()) == JsonSerializer.Serialize(copy.Capture()),
            "saved random state preserves the next attack and damage rolls");
    }
}
