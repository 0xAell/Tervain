using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Tervain;

internal static class SentinelParleyChecks
{
    const int FloodPost = 12, WatchRail = 13, Bell = 4;

    internal static void Run(Action<bool, string> check)
    {
        var fresh = new Journey();
        int originalObjective = fresh.ObjectiveSite;
        Visit(fresh, FloodPost);
        check(fresh.WatchwordLearned && fresh.ObjectiveSite == originalObjective && Notices(fresh).Contains("story|aldric-flood-post"),
            "the physical flood post teaches and voices the watchword without replacing the opening job");
        check(Reload(fresh).WatchwordLearned && !fresh.CanUseSentinelSite(WatchRail),
            "learning the watchword persists before the bridge is repaired");

        var peaceful = BuiltFixture(8); // d20 12 + 2 exactly meets the DC.
        check(peaceful.ObjectiveSite == FloodPost, "the repaired crossing sends an untrained traveler to read the post first");
        Visit(peaceful, WatchRail);
        check(peaceful.WatchwordRoll == 0 && !peaceful.CombatLocked && !peaceful.SentinelReleased,
            "the safe rail offers no roll until the flood post has been read");
        Visit(peaceful, FloodPost);
        check(peaceful.ObjectiveSite == WatchRail && peaceful.CanUseSentinelSite(WatchRail),
            "the repaired bridge points a player who knows the watchword to the safe parley position");
        check(peaceful.Go(Vale.Sites[WatchRail].Approach.X, Vale.Sites[WatchRail].Approach.Y),
            "the bridge-side rail has a reachable approach on the repaired deck");
        WaitForWork(peaceful);
        check(!peaceful.CombatLocked && peaceful.NearbyInteractions().Chunk(2).Any(pair => pair[0] == 0 && pair[1] == WatchRail),
            "the parley interaction is available by proximity before automatic initiative can trigger");
        Visit(peaceful, WatchRail);
        var outcome = Notices(peaceful).ToArray();
        check(peaceful.SentinelReleased && peaceful.WatchwordRoll == 12 && peaceful.GuardHp == DndEncounter.SentinelMaxHp &&
            outcome.Any(line => line.Contains("12 + 2 = 14") && line.Contains("DC 14")) && outcome.Contains("story|aldric-release") &&
            outcome.Any(line => line.StartsWith("fate|Nera’s ford-stone", StringComparison.Ordinal)),
            "an exact DC 14 History success visibly rolls and releases living Sir Aldric with his own voice cue");
        var watchPosition = peaceful.Guard;
        for (int frame = 0; frame < 8; frame++) peaceful.Tick(1f / 60, 0, 0, false);
        float firstSteps = System.Numerics.Vector2.Distance(watchPosition, peaceful.Guard);
        check(firstSteps > .12f && firstSteps < .4f,
            "Aldric’s release walks him aside at a steady pace without teleporting between positions");
        var movingPosition = peaceful.Guard;
        for (int frame = 0; frame < 120; frame++) peaceful.Tick(1f / 60, 0, 0, false);
        check(System.Numerics.Vector2.Distance(movingPosition, peaceful.Guard) > 1.5f,
            "Aldric finishes walking to the side of the road after the successful watchword");
        peaceful = Reload(peaceful);
        check(peaceful.SentinelReleased && peaceful.ObjectiveSite == Bell && !peaceful.CanUseSentinelSite(WatchRail),
            "a reload before the bell remembers the peaceful choice and does not roll twice");
        Visit(peaceful, Bell);
        peaceful = Reload(peaceful);
        check(peaceful.Bell && !peaceful.CombatLocked && peaceful.SentinelReleased &&
            peaceful.GuardHp == DndEncounter.SentinelMaxHp && !Snapshot(peaceful).GuardDown,
            "ringing the bell and saving after parley keeps sir Aldric alive instead of recording a combat kill");

        var refused = BuiltFixture(22); // d20 11 + 2 falls one short of the DC.
        Visit(refused, FloodPost);
        Visit(refused, WatchRail);
        check(!refused.SentinelReleased && refused.WatchwordRoll == 11 && refused.ObjectiveSite == 8 &&
            Notices(refused).Contains("story|aldric-refusal"), "a failed History check is voiced and points to the first piece of proof");
        refused = Reload(refused);
        Visit(refused, WatchRail);
        check(refused.WatchwordRoll == 11 && !refused.CanUseSentinelSite(WatchRail) &&
            !Notices(refused).Any(line => line.StartsWith("story|", StringComparison.Ordinal)),
            "a failed check survives save and reload without offering repeat attempts");
        refused.Go(7.4f, .25f);
        WaitForWork(refused);
        check(refused.CombatLocked && refused.SentinelBlocksPassage,
            "failed parley preserves the normal sentinel initiative on the far side");
        var attested = BuiltFixture(22, new SavedOpeningTown(Briefed: true, DispatchReturned: true, WagonFreed: true));
        Visit(attested, FloodPost);
        Visit(attested, WatchRail);
        check(!attested.SentinelReleased && attested.ObjectiveSite == WatchRail && attested.WatchwordRoll == 11,
            "an already registered dispatch and freed grain wagon support a separate proof interaction after refusal");
        Visit(attested, WatchRail);
        attested = Reload(attested);
        check(attested.SentinelReleased && attested.WatchwordRoll == 11 && attested.ObjectiveSite == Bell,
            "Aldric accepts proof of safe passage and loading keeps the failed die and peaceful resolution");
        var wagonProof = Snapshot(BuiltFixture(22, new SavedOpeningTown(Briefed: true, DispatchReturned: true))) with
        {
            Aldric = new SavedSentinelParley(ReadFloodPost: true, WatchwordRoll: 11),
            World = new SavedWorld([new("stone", 2)], [], []),
        };
        var carter = Journey.Load(JsonSerializer.Serialize(wagonProof, SaveContext.Default.Save));
        check(carter.ObjectiveSite == 11 && carter.Objective.Contains("Free the wagon"),
            "a registered dispatch and two stone point to the wagon if the beacon cannot be repaired");
        Visit(carter, 11);
        check(carter.ObjectiveSite == WatchRail && !carter.CombatLocked,
            "freeing the wagon switches the peaceful objective back to the watch rail");
        Visit(carter, WatchRail);
        check(Reload(carter).SentinelReleased && carter.WatchwordRoll == 11,
            "the alternate proof resolves the failed roll without combat or rerolling");

        var bypass = BuiltFixture(8);
        bypass.Go(7.4f, .25f);
        WaitForWork(bypass);
        check(bypass.CombatLocked && bypass.WatchwordRoll == 0,
            "ignoring the flood post still leaves the existing sentinel combat path");
    }

    static Journey BuiltFixture(uint seed, SavedOpeningTown town = null) =>
        Journey.Load(JsonSerializer.Serialize(new Save(8, -6, 1.7f, 0, 0, false, true, false, false,
            DndEncounter.PlayerMaxHp, Residents: new SavedResidents(seed), Town: town), SaveContext.Default.Save));

    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);

    static Journey Reload(Journey game) => Journey.Load(game.SaveGame());

    static IEnumerable<string> Notices(Journey game)
    {
        for (string line = game.ReadNotice(); line.Length > 0; line = game.ReadNotice())
            yield return line;
    }

    static void Visit(Journey game, int site)
    {
        game.Visit(site);
        WaitForWork(game);
        if (!game.CanReachSite(site)) throw new InvalidOperationException("Could not reach " + Vale.Sites[site].Name);
    }

    static void WaitForWork(Journey game)
    {
        for (int frame = 0; frame < 2400; frame++)
        {
            game.Tick(1f / 60, 0, 0, false);
            if (game.Planned == 0 && game.Work < 0) return;
        }
        throw new InvalidOperationException("The traveler still has unfinished parley movement.");
    }
}
