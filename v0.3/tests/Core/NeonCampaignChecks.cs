using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Tervain;

internal static class NeonCampaignChecks
{
    const int Torren = 5, Waystation = 10, Intake = 14, Sluice = 15, Permit = 16, Council = 17, OarRing = 18, HillRoad = 19;
    const int AlderSeep = 20, Assembly = 32;
    const string StillWater = "still-water", IronCharter = "iron-charter", OpenLedger = "open-ledger";
    static readonly SavedStack[] Supplies = [new("wood", 3), new("reeds", 2), new("stone", 1)];

    internal static void Run(Action<bool, string> check)
    {
        CheckOldSaves(check);
        CheckOpening(check);
        CheckRing(check);
        CheckExpeditions(check, [2, 0, 1], "rotation", "witness", StillWater);
        CheckExpeditions(check, [1, 2, 0], "quarry", "mandate", IronCharter);
        CheckExpeditions(check, [0, 1, 2], "rillford", "hearth", OpenLedger);
    }

    static void CheckOldSaves(Action<bool, string> check)
    {
        var legacy = Load(Fixture(version: 8, reported: false));
        check(legacy.Bell && legacy.ObjectiveSite == Waystation && Town(legacy).Campaign.Chapter == "The Reed Crossing",
            "a pre-campaign save with a rung bell keeps its original reporting objective");
        Visit(legacy, Waystation);
        var resumed = Reload(legacy);
        check(resumed.ObjectiveSite == Intake && Town(resumed).Campaign is { Chapter: "The Dry Bell", Seals: 0, Allocation: "" },
            "a legacy journey can report the crossing and hydrate an empty Dry Bell campaign");
        var reported = Load(Fixture(version: 8));
        check(reported.ObjectiveSite == Intake && Town(reported).Campaign.Chapter == "The Dry Bell",
            "an 0.3.15 journey whose crossing was already reported starts Dry Bell on load");
        var unfinished = Load(Fixture(reported: false) with
        {
            Campaign = new(7, 20, "rotation", 2, true, [new(4, "witness"), new(4, "witness"), new(4, "witness")], StillWater),
        });
        var empty = Snapshot(unfinished).Campaign;
        check(!unfinished.CanUseTownSite(Assembly) && empty is { Evidence: 0, OarRing: 0, RoadOpen: false, Ending: "" },
            "serialized later-campaign progress cannot skip the prerequisite waystation report");
    }

    static void CheckOpening(Action<bool, string> check)
    {
        var game = Load(Fixture(seed: 9));
        Visit(game, Council);
        check(!game.ChooseCampaign(Council, "rotation") && Scene(game, Council) == null,
            "reaching the water council early grants no result without all three witnesses");
        Visit(game, Permit);
        check(Snapshot(game).Campaign.Evidence == 4 && !game.CanUseTownSite(Council) && Notices(game).Contains("story|dry-permit"),
            "the dated quarry permit can be gathered first without fabricating the other clues");
        Visit(game, Sluice);
        var failed = Notices(game);
        check(Snapshot(game).Campaign is { Evidence: 6, SluiceRoll: 1 } &&
            failed.Any(line => line.Contains("d20 1 + 2 = 3") && line.Contains("DC 11")) &&
            failed.Contains("story|dry-sluice-marked"), "a failed Investigation roll still yields witness evidence through Ila's distinct fallback");
        game = Reload(game);
        var evidence = JsonSerializer.Deserialize(game.ReadTown(), TownDisplayContext.Default.TownView).Campaign;
        check(evidence.EvidenceNotes.Length == 2 && evidence.EvidenceNotes.Any(note => note.Contains("Ila’s chalk")) &&
            evidence.EvidenceNotes.Any(note => note.Contains("permit date")) && !evidence.ReadyForCouncil,
            "the journal remembers only the evidence heard or found, including Ila’s fallback after a failed roll");
        Visit(game, Sluice);
        check(Snapshot(game).Campaign is { Evidence: 6, SluiceRoll: 1 } &&
            !Notices(game).Any(line => line.StartsWith("story|dry-sluice", StringComparison.Ordinal)),
            "the sluice roll and evidence survive a reload and cannot be repeated");
        Visit(game, Intake);
        check(Snapshot(game).Campaign.Evidence == 7 && game.ObjectiveSite == Council &&
            !game.CanReachSite(Council) && Scene(game, Council) == null && !game.ChooseCampaign(Council, "rotation"),
            "all three clues unlock the council but its remote read and choice entry points still reject it");
        Visit(game, Council);
        var council = Scene(game, Council);
        check(council?.Choices.Select(choice => choice.Id).SequenceEqual(new[] { "rillford", "quarry", "rotation" }) == true &&
            !game.ChooseCampaign(Council, "invented") && !game.ChooseCampaign(Assembly, StillWater),
            "the local water council offers only the three authored allocations");
        check(game.ChooseCampaign(Council, "rillford") && !game.ChooseCampaign(Council, "rotation") &&
            Snapshot(Reload(game)).Campaign.Allocation == "rillford", "the water allocation records once and persists");
    }

    static void CheckRing(Action<bool, string> check)
    {
        var game = Load(Fixture());
        var before = Snapshot(game);
        Visit(game, OarRing);
        var found = Notices(game);
        check(found.Contains("story|halvar-ring") && Job(game, "halvar-ring") is { Site: Torren, Status: "active" },
            "a recovered oar-ring comes from the physical willow landmark and points back to its owner");
        game = Reload(game);
        Visit(game, Torren);
        check(Notices(game).Contains("story|halvar-torren") && Job(game, "halvar-ring").Status == "complete" &&
            Snapshot(game).Residents.Entries.Single(entry => entry.Site == Torren).Trust ==
                before.Residents.Entries.Single(entry => entry.Site == Torren).Trust + 2,
            "returning Halvar's ring through normal interaction earns Torren's trust once after a reload");
        game = Reload(game);
        Visit(game, OarRing);
        check(Snapshot(game).Campaign.OarRing == 2 &&
            Count(game, "wood") == Count(Load(before), "wood") && !Notices(game).Contains("story|halvar-ring"),
            "returning the ring does not duplicate its state, supplies, or recovery reward");

        var alternate = Load(Fixture() with { Residents = new SavedResidents(1, [new SavedResidentSocial(
            Torren, 0, 0, false, false, false, true, 0, true, null, [])]) });
        Visit(alternate, OarRing);
        check(Job(alternate, "halvar-ring") is { Site: Intake, Status: "active" },
            "a deceased Torren redirects the ring to Sister Edda's ferry register");
        Visit(alternate, Intake);
        var registered = Notices(alternate);
        check(registered.Contains("story|halvar-register") && Snapshot(alternate).Campaign is { OarRing: 2, Evidence: 0 },
            "Edda's ring handoff records the keepsake without silently collecting testimony");
        Visit(alternate, Intake);
        check(Snapshot(alternate).Campaign is { OarRing: 2, Evidence: 1 },
            "Edda remains available to give her own testimony after the ring is registered");
    }

    static void CheckExpeditions(Action<bool, string> check, int[] order, string allocation, string witness, string ending)
    {
        var game = Load(Fixture(seed: 8, stock: ending != StillWater));
        Visit(game, Intake);
        Visit(game, Sluice);
        var clues = Notices(game);
        check(clues.Contains("story|dry-sluice-clear") && Snapshot(game).Campaign.SluiceRoll == 12,
            $"a successful Investigation yields the trained reading on the {ending} route");
        Visit(game, Permit);
        Visit(game, Council);
        Require(game.ChooseCampaign(Council, allocation), "Council allocation " + allocation);
        var firstRegion = NeonExpeditions.Regions[order[0]];
        Visit(game, firstRegion.Stops[0].Site);
        check(Snapshot(game).Campaign.Expeditions.All(route => route.CompletedStops == 0) && !game.CanUseTownSite(Assembly),
            $"the junction and Assembly prerequisites hold on the {ending} route");
        Visit(game, HillRoad);
        check(NeonExpeditions.Regions.All(region => game.CanUseTownSite(region.Stops[0].Site)) &&
            Town(game).Campaign.Chapter == "Three Waters, One Debt", "the junction opens all three regional starts at once");

        if (ending == StillWater)
        {
            check(Town(game).Jobs.Single(job => job.Id == "alder").Supply is { InPack: 0, Required: 1, Name: "Stone" },
                "the Alder Basin journal shows the missing stone before travel");
            Visit(game, AlderSeep);
            var seepApproach = game.Player;
            check(Snapshot(game).Campaign.Expeditions[0].CompletedStops == 0 && Town(game).Campaign.Seals == 0,
                "the seep cannot consume missing stone or award a seal for free");
            foreach (int resource in new[] { 2, 3, 5 })
            {
                game.HarvestNode(resource);
                WaitForIdle(game);
            }
            Require(Count(game, "wood") >= 3 && Count(game, "stone") >= 1 && Count(game, "reeds") >= 2,
                "real west-bank resource approaches supply the three expedition types");
            check(Town(game).Jobs.Single(job => job.Id == "alder").Supply is { InPack: >= 1, Required: 1 },
                "harvesting updates the expedition journal’s pack count");
            Require(game.Go(seepApproach.X, seepApproach.Y), "return to the proven seep approach " + seepApproach);
            WaitForIdle(game);
            Require(game.CanReachSite(AlderSeep), "physical return to the seep");
            int stock = Count(game, "stone");
            game.Visit(AlderSeep);
            Require(game.Work >= 0 && game.CancelAction(), "cancel active seep work before the supply is committed");
            WaitForIdle(game);
            check(Count(game, "stone") == stock && Snapshot(game).Campaign.Expeditions[0].CompletedStops == 0,
                "interrupting an expedition work action leaves both inventory and the route unchanged");
        }

        var stockBefore = Supplies.ToDictionary(stack => stack.Id, stack => Count(game, stack.Id));
        int expectedSeals = 0;
        var resolvedRegions = new HashSet<int>();
        foreach (int index in order)
        {
            var region = NeonExpeditions.Regions[index];
            int finalSite = region.Stops[^1].Site;
            Visit(game, finalSite);
            check(Scene(game, finalSite) == null && !game.ChooseCampaign(finalSite, witness),
                $"a physical visit cannot skip prior stops on the {region.Name} {ending} route");
            foreach (var stop in region.Stops[..^1])
            {
                int count = Count(game, stop.Supply);
                Visit(game, stop.Site);
                expectedSeals += stop.Seals;
                Require(Town(game).Campaign.Seals == expectedSeals, "expected seal count at " + stop.Name);
                if (stop.Cost > 0)
                {
                    Require(Count(game, stop.Supply) == count - stop.Cost, "exact supply debit at " + stop.Name);
                    game = Reload(game);
                    Visit(game, stop.Site);
                    Require(Count(game, stop.Supply) == count - stop.Cost, "no duplicate supply debit at " + stop.Name);
                }
            }
            var journal = Town(game);
            check(journal.Objective.Site == finalSite &&
                journal.Jobs.Any(job => job.Id == region.Id && job.Site == finalSite && job.Expedition),
                $"the default trail follows the underway {region.Name} route to its hearing");
            Require(!game.CanReachSite(finalSite) && Scene(game, finalSite) == null && !game.ChooseCampaign(finalSite, witness),
                "distant expedition agreement cannot be read or committed for " + region.Name);
            Visit(game, finalSite);
            Require(Scene(game, finalSite)?.Choices.Length == 3, "local regional choice for " + region.Name);
            Require(game.ChooseCampaign(finalSite, witness) && !game.ChooseCampaign(finalSite, witness),
                "the local agreement must apply exactly once for " + region.Name);
            expectedSeals += region.Stops[^1].Seals;
            resolvedRegions.Add(index);
            game = Reload(game);
            check(Town(game).Campaign.Seals == expectedSeals &&
                Snapshot(game).Campaign.Expeditions.Select((trip, regionIndex) =>
                    resolvedRegions.Contains(regionIndex) ? trip.Decision == witness : trip.Decision == "").All(valid => valid),
                $"{region.Name} progress and its seals persist in {ending} order without mutating the other routes");
        }

        check(Town(game).Campaign.Seals == 5 && game.ObjectiveSite == Assembly &&
            Supplies.All(supply => Count(game, supply.Id) == stockBefore[supply.Id] - supply.Count),
            $"all five seals are collected and exact route supplies are spent on the {ending} route");
        check(Scene(game, Assembly) == null && !game.ChooseCampaign(Assembly, ending),
            "the five seals do not permit a remote Assembly decision");
        Visit(game, Assembly);
        var assembly = Scene(game, Assembly);
        var still = assembly?.Choices.SingleOrDefault(choice => choice.Id == StillWater);
        Require(still != null, "Assembly choices");
        bool qualified = ending == StillWater;
        check((still.Requirement == "") == qualified && (qualified || !game.ChooseCampaign(Assembly, StillWater)),
            $"The Still Water eligibility on {ending} respects both the valley allocation and regional agreements");
        if (qualified)
        {
            var full = Snapshot(game);
            var wrongAllocation = Load(full with { Campaign = full.Campaign with { Allocation = "quarry", Ending = StillWater } });
            var mixed = full.Campaign.Expeditions.ToArray();
            mixed[1] = mixed[1] with { Decision = "hearth" };
            var wrongWitness = Load(full with { Campaign = full.Campaign with { Expeditions = mixed, Ending = StillWater } });
            check(Town(wrongAllocation).Campaign.Ending == "" && Town(wrongWitness).Campaign.Ending == "" &&
                !wrongAllocation.ChooseCampaign(Assembly, StillWater) && !wrongWitness.ChooseCampaign(Assembly, StillWater),
                "each missing charter condition independently blocks The Still Water and invalidates a mismatched saved ending");
        }
        var chosen = assembly.Choices.Single(choice => choice.Id == ending);
        Require(game.ChooseCampaign(Assembly, ending), "local Assembly decision " + ending);
        game = Reload(game);
        check(Town(game).Campaign.Ending == ending && game.ObjectiveSite == 4 && game.Objective.Contains("Bell Night") &&
            !game.ChooseCampaign(Assembly, ending) && Scene(game, Assembly) == null,
            $"the chosen {ending} ending persists and cannot be replayed for duplicate rewards");
    }

    static Save Fixture(int version = 9, bool reported = true, uint seed = 1, bool stock = false)
    {
        var inventories = stock ? Supplies : [];
        return new(version, 11.7f, -2.6f, 0, 0, false, true, true, true, DndEncounter.PlayerMaxHp,
            World: new SavedWorld(inventories, [], []), Residents: new SavedResidents(seed),
            Town: new SavedOpeningTown(Briefed: true, WaystationReached: reported));
    }

    static int Count(Journey game, string id) =>
        string.IsNullOrEmpty(id) ? 0 : JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView)
            .Inventory.Where(item => item.Id == id).Sum(item => item.Count);

    static TownView Town(Journey game) => JsonSerializer.Deserialize(game.ReadTown(), TownDisplayContext.Default.TownView);
    static TownJobView Job(Journey game, string id) => Town(game).Jobs.Single(job => job.Id == id);
    static CampaignScene Scene(Journey game, int site) =>
        JsonSerializer.Deserialize(game.ReadCampaignScene(site), CampaignSceneContext.Default.CampaignScene);
    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Load(Save save) => Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    static Journey Reload(Journey game) => Journey.Load(game.SaveGame());

    static List<string> Notices(Journey game)
    {
        var notices = new List<string>();
        for (string line = game.ReadNotice(); line.Length > 0; line = game.ReadNotice()) notices.Add(line);
        return notices;
    }

    static void Visit(Journey game, int site)
    {
        game.Visit(site);
        WaitForIdle(game);
        var point = Vale.Sites[site];
        Require(game.CanReachSite(site), $"physical reach for {point.Name} from {game.Player}");
    }

    static void WaitForIdle(Journey game)
    {
        for (int frame = 0; frame < 2400; frame++)
        {
            game.Tick(1f / 60, 0, 0, false);
            if (game.Planned == 0 && game.Work < 0) return;
        }
        throw new InvalidOperationException("A campaign route or work action did not finish.");
    }

    static void Require(bool condition, string description)
    {
        if (!condition) throw new InvalidOperationException(description);
    }
}
