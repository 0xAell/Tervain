using System;
using System.Linq;
using System.Text.Json;
using Tervain;

internal static class OpeningTownChecks
{
    const int Notice = 7, Dispatch = 8, Lamp = 9, Waystation = 10, Wagon = 11;

    static TownView Town(Journey game) => JsonSerializer.Deserialize(game.ReadTown(), TownDisplayContext.Default.TownView);
    static TownJobView Job(Journey game, string id) => Town(game).Jobs.Single(job => job.Id == id);
    static int Items(Journey game, string id) => JsonSerializer.Deserialize(game.ReadWorld(), WorldDisplayContext.Default.WorldView)
        .Inventory.Where(item => item.Id == id).Sum(item => item.Count);
    static Journey Snapshot(Journey game) => Journey.Load(game.SaveGame());
    static Journey Snapshot(Save state) => Journey.Load(JsonSerializer.Serialize(state, SaveContext.Default.Save));
    static bool NearbySite(Journey game, int site) => game.NearbyInteractions().Chunk(2)
        .Any(pair => pair[0] == 0 && pair[1] == site);

    static void WaitForWork(Journey game)
    {
        for (int frame = 0; frame < 2400; frame++)
        {
            game.Tick(1f / 60, 0, 0, false);
            if (game.Planned == 0 && game.Work < 0) return;
        }
        throw new InvalidOperationException("The traveler still has an unfinished town action.");
    }

    static void Visit(Journey game, int site)
    {
        game.Visit(site);
        WaitForWork(game);
        if (site >= 2 && !game.CanReachSite(site)) throw new InvalidOperationException("Cannot reach " + Vale.Sites[site].Name);
    }

    public static void Run(Action<bool, string> check)
    {
        var game = new Journey();
        var opening = Town(game);
        game.Visit(3);
        check(game.Planned == 0 && game.ReadNotice().Contains("one timber and one braided rope"),
            "requesting an under-supplied crossing repair explains the materials before walking");
        check(opening.Objective is { Site: Notice, Title: "Read the Westbank notice" } &&
            opening.Sites.Select(site => site.Site).SequenceEqual(Enumerable.Range(Notice, Vale.Sites.Length - Notice)) &&
            opening.Jobs.Take(4).Count(job => job.Status == "available") == 3 &&
            Job(game, "threefold-shrine").Status == "available", "Westbank opens with town jobs and a trackable shrine");
        check(game.NearbyInteractions().Take(2).SequenceEqual(new double[] { 0, Notice }) && !NearbySite(game, Waystation),
            "the fresh arrival offers the nearby notice rather than a distant waystation interaction");
        var offRoute = new Journey();
        Visit(offRoute, Dispatch);
        Visit(offRoute, Notice);
        check(Snapshot(offRoute).ObjectiveSite == 0 && !NearbySite(offRoute, Notice),
            "returning the dispatch on a first visit also advances the lead to ferry repair");

        var carterRoute = Snapshot(new Save(8, Vale.Arrival.X, Vale.Arrival.Y, 0, 0, false, false, false, false, 12,
            new SavedWorld([new("wood", 1), new("stone", 2)], [], [])));
        check(Town(carterRoute).Objective is { Site: Wagon, Title: "Trade work for the carters’ rope" },
            "the repair lead directs a traveler with chocks to the ready wagon instead of requiring rushes");
        carterRoute.Visit(3);
        check(carterRoute.Planned == 0 && carterRoute.ReadNotice().Contains("one braided rope"),
            "crossing repair names only the missing rope when timber is already in the pack");
        Visit(carterRoute, Wagon);
        check(carterRoute.ObjectiveSite == 3 && carterRoute.Rope,
            "the ready wagon route hands off immediately to the crossing");

        Visit(game, Notice);
        check(game.ObjectiveSite == 0 && Town(game).Revision > opening.Revision && !NearbySite(game, Notice),
            "reading the notice hands off to the existing ferry repair without requiring any side jobs");
        Visit(game, Dispatch);
        game = Snapshot(game);
        check(Job(game, "lost-dispatch") is { Status: "active", Site: Notice } &&
            !Town(game).Sites.Single(site => site.Site == Dispatch).Enabled,
            "the recovered dispatch survives a reload and redirects to the notice board");
        Visit(game, Notice);
        Visit(game, Notice);
        check(Job(game, "lost-dispatch").Status == "complete" && Items(game, "stone") == 1,
            "returning the dispatch delivers the salvage reward once");

        Visit(game, Wagon);
        check(!game.Rope && Items(game, "stone") == 1 && Job(game, "stalled-wagon").Status == "available",
            "a wagon visit with insufficient chocks leaves the inventory and job intact");
        check(Job(game, "stalled-wagon").Detail.Contains("(1/2 in your pack)"),
            "the wagon journal shows actual chock progress before the rope trade");
        var rushRoute = Snapshot(new Save(8, Vale.Arrival.X, Vale.Arrival.Y, 0, 0, false, false, false, false, 12,
            new SavedWorld([new("wood", 1), new("stone", 1)], [], [])));
        check(Town(rushRoute).Objective is { Site: 1 } rushLead && rushLead.Detail.Contains("south bank"),
            "a traveler without enough chocks is sent straight to the rushes");
        var diverted = Snapshot(rushRoute);
        int markedId = Town(diverted).Objective.NodeId.Value;
        var markedBed = ValeScenery.NodeCells[markedId - 1].Center();
        diverted.SetFreightFootprint(markedBed, 0, true);
        diverted.Visit(1);
        int alternate = Town(diverted).Objective.NodeId.Value;
        check(alternate != markedId && diverted.Planned > 0,
            "when a delivery cart blocks the marked rush bed the objective finds another path and updates its marker");
        WaitForWork(diverted);
        check(diverted.Rush == 1, "the alternate rush bed supplies the same crossing objective");
        Visit(rushRoute, 1);
        var craftLead = Town(rushRoute).Objective;
        var beforeCraft = rushRoute.Player;
        check(craftLead is { Site: 2, CraftRecipe: "rope" }, "the rope objective offers handcrafting at the rush bed");
        rushRoute.Craft(craftLead.CraftRecipe);
        WaitForWork(rushRoute);
        check(rushRoute.Player == beforeCraft && rushRoute.Rope && Town(Snapshot(rushRoute)).Objective is { Site: 3 } bridge &&
            bridge.Detail.Contains("You have the timber and rope"),
            "the rushes and handcraft route updates the repair directions and survives reload");
        game.HarvestNode(3);
        WaitForWork(game);
        int stone = Items(game, "stone");
        Visit(game, Wagon);
        check(game.Rope && Items(game, "stone") == stone - 2 && Job(game, "stalled-wagon").Status == "complete",
            "freeing the wagon spends two stone and provides an alternate route to ferry rope");

        var pendingGrain = JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
        int expectedDeliveryDay = (int)(pendingGrain.ResidentClock.Hours / 24) + 1;
        check(pendingGrain.Town.WagonGrainDay == expectedDeliveryDay,
            "the freed wagon schedules a real grain delivery on the next morning");
        Visit(game, Lamp);
        check(game.Rush == 0 && Job(game, "landing-marker").Status == "available", "the landing marker needs a timber before it can be lit");
        Visit(game, 0);
        check(game.Timber == 1 && !NearbySite(game, 0)
            && game.NearbyInteractions().Chunk(2).Any(pair => pair[0] == 1),
            "opening timber uses a finite resource that remains selectable through nearby interaction");
        Visit(game, Lamp);
        Visit(game, Lamp);
        check(game.Timber == 0 && game.Rush == 2 && Job(game, "landing-marker").Status == "complete" &&
            game.ResidentActivity(5).Contains("marker"), "a lit marker trades timber for dry rushes once and sends Torren to check the mooring");
        Visit(game, 0);
        Visit(game, 3);
        check(game.Built && !game.Rope && Items(game, "rope") == 0 && game.Rush == 2,
            "ferry work can finish using the wagon rope while the rush bundles stay available for crafting");

        var crossed = JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
        game = Snapshot(crossed with { GuardDown = true });
        Visit(game, 4);
        check(game.Bell && game.ObjectiveSite == Waystation && Job(game, "grain-road").Status == "active",
            "the bell hands the grain route off to Rillford waystation");
        Visit(game, Waystation);
        game = Snapshot(game);
        check(game.ObjectiveSite == 14 && Job(game, "grain-road").Status == "complete" && game.Built && game.Bell &&
            Town(game).Jobs.Take(4).All(job => job.Status == "complete"), "the completed chapter and all optional town jobs survive a reload");

        var legacy = Snapshot(new Save(8, Vale.Arrival.X, Vale.Arrival.Y, 0, 0, false, true, true, true, 12));
        check(legacy.Built && legacy.Bell && legacy.ObjectiveSite == Waystation &&
            Town(legacy).Jobs.Take(4).Count(job => job.Status == "available") == 3,
            "prior saves with a rung bell gain the waystation lead and may still play the side jobs");

        var capped = Snapshot(new Save(8, Vale.Arrival.X, Vale.Arrival.Y, 0, 0, false, false, false, false, 12,
            new SavedWorld([new("wood", 1), new("reeds", 998)], [], [])));
        Visit(capped, Lamp);
        check(capped.Timber == 1 && capped.Rush == 998 && Job(capped, "landing-marker").Status == "available",
            "a nearly full pack keeps the lamp timber and leaves the reward available for later");
    }
}
