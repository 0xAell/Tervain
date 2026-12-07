using System;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using Tervain;

static class SoloJourneyChecks
{
    static readonly HexCoordinates Commons = new(0, 0);
    static readonly HexCoordinates Timber = new(-5, 1);
    static readonly HexCoordinates SecondTimber = new(-6, 4);
    static readonly HexCoordinates Stone = new(3, 3);
    static readonly HexCoordinates SecondStone = new(6, -3);
    static readonly HexCoordinates Reeds = new(8, 3);
    static readonly HexCoordinates Clay = new(11, 4);
    static readonly HexCoordinates Berries = new(-3, -2);
    static readonly HexCoordinates Claim = new(1, -1);
    static readonly HexCoordinates Bench = new(2, -1);
    static readonly HexCoordinates Kiln = new(2, -2);
    static readonly HexCoordinates Plot = new(3, -2);

    internal static void Run(Action<bool, string> check)
    {
        const int seed = 17392026;
        var game = new SoloJourney(seed);
        var initial = game.View();
        var steward = Cell(initial.Sites.Single(site => site.Id == "steward"));
        var chest = Cell(initial.Sites.Single(site => site.Id == "shared-stash"));
        check(Player(initial) == Commons && initial.Pack.Length == 0 && initial.Placements.Length == 0 &&
              initial.Sites.Any(site => site.Id == "settlement-bench"),
            "Solo begins at the commons with a stakekeeper, storage, workbench, and empty pockets");
        check(game.Chunk(0, 0).SequenceEqual(new SoloJourney(seed).Chunk(0, 0)) &&
              Resource(game, Timber) == SoloCatalog.Timber && Resource(game, Stone) == SoloCatalog.Stone &&
              Resource(game, Reeds) == SoloCatalog.Reeds, "the surveyed starter deposits and unmodified seed replay");

        Send(game, "use", steward);
        WaitFor(game, state => state.Station?.Kind == "stakekeeper", "reach the stakekeeper");
        check(Player(game.View()).DistanceTo(steward) <= 1 && Player(game.View()) != steward,
            "interacting routes the player to a usable adjacent hex without entering the occupied settlement site");
        check(Submit(game, "place", Kiln, "kiln").Contains("claim", StringComparison.OrdinalIgnoreCase),
            "settlement structures need a completed claim");

        Send(game, "gather", Timber);
        var route = game.View().Route;
        check(route.Length >= 4 && Pack(game, SoloCatalog.Timber) == 0,
            "a distant gather previews a route and produces nothing before arrival");
        WaitFor(game, state => Stack(state.Pack, SoloCatalog.Timber) > 0, "hand-gather the first timber");
        check(Pack(game, SoloCatalog.Timber) == 1 && Player(game.View()).DistanceTo(Timber) <= 1,
            "an untooled strike collects one timber after walking and timed work");
        WaitFor(game, state => Stack(state.Pack, SoloCatalog.Timber) >= 6, "finish the first timber run");
        Send(game, "stop", Commons);
        Gather(game, Stone, SoloCatalog.Stone, 8, steward);
        Gather(game, Reeds, SoloCatalog.Reeds, 8, steward);

        RestIfNeeded(game, steward);
        int reedsBefore = Pack(game, SoloCatalog.Reeds);
        Send(game, "craft", Commons, "cord", 3);
        check(game.View().Batch is { Id: "cord", Count: 3, Progress: 0 } &&
              Pack(game, SoloCatalog.Reeds) == reedsBefore - 6 && Pack(game, SoloCatalog.Cord) == 0,
            "crafting reserves all batch inputs once, before an output exists");
        WaitFor(game, state => state.Batch is { Id: "cord", Progress: 2 }, "braid one pair within a three-recipe batch");
        Send(game, "stop", Commons);
        string reserved = game.Save();
        var cancelled = Resume(reserved);
        Send(cancelled, "cancel-craft", Commons);
        check(Pack(cancelled, SoloCatalog.Reeds) == reedsBefore - 2 &&
              Pack(cancelled, SoloCatalog.Cord) == 2 && cancelled.View().Batch == null,
            "cancelling after reload refunds the unworked inputs and preserves completed output");
        Send(cancelled, "cancel-craft", Commons);
        check(Pack(cancelled, SoloCatalog.Reeds) == reedsBefore - 2,
            "repeating batch cancellation cannot duplicate returned resources");

        game = Resume(reserved);
        Send(game, "craft", Commons, "cord", 10);
        check(game.View().Batch is { Id: "cord", Count: 3, Progress: 2 } &&
              Pack(game, SoloCatalog.Reeds) == reedsBefore - 6,
            "resuming a saved batch keeps its original size, stroke progress and reserved materials");
        WaitFor(game, state => state.Batch == null && Stack(state.Pack, SoloCatalog.Cord) == 6, "finish the reserved batch");
        Craft(game, Commons, "mallet", SoloCatalog.Mallet, 1, steward);
        Craft(game, Commons, "flint-axe", SoloCatalog.FlintAxe, 1, steward);
        Craft(game, Commons, "flint-pick", SoloCatalog.FlintPick, 1, steward);
        check(game.View().Skills.Single(skill => skill.Id == "woodworking").Experience > 0,
            "completed tools award woodworking experience");

        RestIfNeeded(game, steward);
        int timberBefore = Pack(game, SoloCatalog.Timber);
        Send(game, "gather", Timber);
        WaitFor(game, state => Stack(state.Pack, SoloCatalog.Timber) > timberBefore, "complete the first axe strike");
        check(Pack(game, SoloCatalog.Timber) == timberBefore + 2,
            "carrying a crafted flint axe improves the yield per strike");
        WaitFor(game, state => state.Work == null && Resource(game, Timber) == -SoloCatalog.Timber, "deplete the timber node");
        check(Pack(game, SoloCatalog.Timber) == timberBefore + 6 &&
              Submit(game, "gather", Timber).Contains("recovering", StringComparison.OrdinalIgnoreCase) &&
              Resource(Resume(game.Save()), Timber) == -SoloCatalog.Timber,
            "a depleted deposit cannot yield more and stays visibly depleted through a save");
        var paused = Resume(game.Save());
        Advance(paused, 108);
        check(Resource(paused, Timber) == SoloCatalog.Timber,
            "a depleted deposit regrows after its actual recovery interval");

        Open(game, chest, "stash");
        int stoneBefore = Pack(game, SoloCatalog.Stone);
        Send(game, "deposit", Commons, ItemId(SoloCatalog.Stone), stoneBefore);
        check(Pack(game, SoloCatalog.Stone) == 0 && Stack(game.View().Store, SoloCatalog.Stone) == stoneBefore,
            "the commons chest holds a real transferred stack instead of copying it");

        Stake(game, Claim, "claim");
        Deliver(game, Claim);
        var partlyFunded = Project(game.View(), Claim);
        check(partlyFunded.Stage == "project" && partlyFunded.Funded > 0 &&
              partlyFunded.Funded < SoloCatalog.Plans.Single(plan => plan.Id == "claim").Labor,
            "partial material delivery funds a strict portion of claim labor");
        Send(game, "build", Claim);
        WaitFor(game, state => state.Work == null && Project(state, Claim).Labor == partlyFunded.Funded, "reach the partial funding limit");
        check(Submit(game, "build", Claim).Contains("supplies", StringComparison.OrdinalIgnoreCase) &&
              Submit(game, "place", Kiln, "kiln").Contains("claim", StringComparison.OrdinalIgnoreCase),
            "labor stops at the funded cap and unfinished claims cannot authorize structures");

        game = Resume(game.Save());
        Open(game, chest, "stash");
        check(Stack(game.View().Store, SoloCatalog.Stone) == stoneBefore &&
              Project(game.View(), Claim).Labor == partlyFunded.Funded,
            "reloading preserves the commons chest and the funded work already completed");
        Send(game, "withdraw", Commons, ItemId(SoloCatalog.Stone), 2);
        check(Pack(game, SoloCatalog.Stone) == 2 && Stack(game.View().Store, SoloCatalog.Stone) == stoneBefore - 2,
            "withdrawing part of a stack conserves its total across both inventories");
        FinishProject(game, Claim, steward);
        check(Project(game.View(), Claim).Stage == "complete" &&
              Submit(game, "place", new(0, 1), "claim").Contains("already", StringComparison.OrdinalIgnoreCase),
            "finishing the funded stake establishes one persistent homestead claim");

        Gather(game, SecondStone, SoloCatalog.Stone, 8, steward);
        Gather(game, SecondTimber, SoloCatalog.Timber, 9, steward);
        BuildProject(game, Bench, "bench", steward);
        Craft(game, Bench, "planks", SoloCatalog.Planks, 3, steward);
        Gather(game, Clay, SoloCatalog.Clay, 10, steward);
        BuildProject(game, Kiln, "kiln", steward);
        Craft(game, Kiln, "bricks", SoloCatalog.Bricks, 4, steward);
        check(game.View().Station?.Kind == "kiln" && Pack(game, SoloCatalog.Bricks) == 4,
            "a player-built kiln turns gathered clay and timber into real fired bricks");

        BuildProject(game, Plot, "plot", steward);
        Gather(game, Berries, SoloCatalog.Berries, 3, steward);
        Craft(game, Commons, "seeds", SoloCatalog.Seeds, 1, steward);
        Send(game, "sow", Plot);
        WaitFor(game, state => state.Station?.Kind == "plot" && Stack(state.Pack, SoloCatalog.Seeds) == 0, "sow berries in the completed plot");
        check(!Project(game.View(), Plot).HarvestReady && Submit(game, "harvest", Plot).Length > 0,
            "sowing takes one seed pouch and cannot be harvested immediately");
        game = Resume(game.Save());
        WaitFor(game, state => Project(state, Plot).HarvestReady, "ripen the saved berry row");
        Send(game, "harvest", Plot);
        check(Pack(game, SoloCatalog.Berries) == 6 && !Project(game.View(), Plot).HarvestReady &&
              Submit(game, "harvest", Plot).Length > 0,
            "a planted row survives reload, ripens with simulation time, and can only yield once");
        var finished = Resume(game.Save()).View();
        check(finished.Placements.Count(site => site.Stage == "complete") == 4 &&
              Stack(finished.Pack, SoloCatalog.Bricks) == 4 && Stack(finished.Pack, SoloCatalog.Berries) == 6 &&
              finished.Skills.Single(skill => skill.Id == "farming").Experience > 0,
            "the final checkpoint retains the claim, workshop, kiln, plot, production, and profession progress");

        VerifyMarket(seed, check);
        VerifyWorkshop(seed, check);
        VerifyLegacyMarketLot(check);
        VerifyBoating(Resume(game.Save()), steward, check);
        VerifyGroundWorks(game, steward, check);
    }

    static void VerifyMarket(int seed, Action<bool, string> check)
    {
        var game = new SoloJourney(seed);
        var market = Cell(game.View().Sites.Single(site => site.Id == SoloMarket.Id));
        var steward = Cell(game.View().Sites.Single(site => site.Id == "steward"));
        Gather(game, Timber, SoloCatalog.Timber, 5, steward);

        Send(game, "use", market);
        check(game.View().Route.Length >= 4 && game.View().Market == null &&
              Submit(game, "sell", market, ItemId(SoloCatalog.Timber), 1).Contains("Speak to Mara", StringComparison.Ordinal),
            "the market requires walking to Mara and opening her stall before trading");
        WaitFor(game, state => state.Market != null, "arrive at Mara's stall");
        var opening = game.View().Market;
        var timber = opening.Lines.Single(line => line.Item == SoloCatalog.Timber);
        var cord = opening.Lines.Single(line => line.Item == SoloCatalog.Cord);
        check(Player(game.View()).DistanceTo(market) == 1 && opening.Name == "Mara Fen" && opening.Crowns == 0 &&
              timber.SellLimit == 5 && cord.Stock > 0 &&
              Submit(game, "buy", market, ItemId(SoloCatalog.Cord)).Contains("crowns", StringComparison.Ordinal),
            "Mara quotes real local stock, demand, and an unaffordable purchase to a new player");

        Send(game, "sell", market, ItemId(SoloCatalog.Timber), 5);
        var sold = game.View().Market;
        var stockedTimber = sold.Lines.Single(line => line.Item == SoloCatalog.Timber);
        int payout = 5 * timber.SellPrice;
        check(Pack(game, SoloCatalog.Timber) == 0 && sold.Crowns == payout && sold.Reserve == opening.Reserve - payout &&
              stockedTimber.Stock == timber.Stock + 5 && stockedTimber.Demand == timber.Demand - 5 &&
              sold.Receipts.Single() is { Direction: "sell", Item: SoloCatalog.Timber, Quantity: 5 } sale && sale.Total == payout,
            "a sale moves five gathered timbers, settles both purses, lowers demand, and records its receipt");

        Send(game, "buy", market, ItemId(SoloCatalog.Cord));
        var bought = game.View().Market;
        var stockedCord = bought.Lines.Single(line => line.Item == SoloCatalog.Cord);
        check(Pack(game, SoloCatalog.Cord) == 1 && bought.Crowns == payout - cord.BuyPrice &&
              bought.Reserve == sold.Reserve + cord.BuyPrice && stockedCord.Stock == cord.Stock - 1 &&
              bought.Receipts.Last() is { Direction: "buy", Item: SoloCatalog.Cord, Quantity: 1 } purchase &&
              purchase.Total == cord.BuyPrice,
            "a purchase moves cord from the stall into the pack and transfers its quoted price");
        check(Submit(game, "buy", market, ItemId(SoloCatalog.Cord), stockedCord.Stock + 1).Length > 0 &&
              game.View().Market.Lines.SequenceEqual(bought.Lines) && game.View().Market.Crowns == bought.Crowns &&
              game.View().Market.Receipts.SequenceEqual(bought.Receipts) && Pack(game, SoloCatalog.Cord) == 1,
            "a rejected purchase cannot partially move stock, change crowns, or append a receipt");

        game = Resume(game.Save());
        check(game.View().Crowns == bought.Crowns && Pack(game, SoloCatalog.Cord) == 1 && game.View().Market == null,
            "the loaded player keeps crowns and purchased goods without inheriting an open market panel");
        Open(game, market, SoloMarket.Kind);
        var restored = game.View().Market;
        check(restored.Lines.SequenceEqual(bought.Lines) && restored.Receipts.SequenceEqual(bought.Receipts) &&
              restored.NextDelivery == bought.NextDelivery && restored.Reserve == bought.Reserve,
            "reopening Mara after reload restores exact stock, quotas, receipts, and the delivery schedule");

        game.AdvanceOffline(120);
        var delivered = game.View().Market;
        var replenishedTimber = delivered.Lines.Single(line => line.Item == SoloCatalog.Timber);
        check(delivered.NextDelivery == bought.NextDelivery + 120 && delivered.Reserve > bought.Reserve &&
              delivered.Crowns == bought.Crowns && replenishedTimber.Demand == timber.Demand &&
              replenishedTimber.Stock < stockedTimber.Stock && delivered.Receipts.SequenceEqual(bought.Receipts),
            "the next ferry carries sold goods away, reopens demand, and changes only Mara's cash reserve");
    }

    static void VerifyWorkshop(int seed, Action<bool, string> check)
    {
        var game = new SoloJourney(seed);
        var steward = Cell(game.View().Sites.Single(site => site.Id == "steward"));
        var bench = Cell(game.View().Sites.Single(site => site.Id == "settlement-bench"));
        Gather(game, Timber, SoloCatalog.Timber, 9, steward);
        Open(game, bench, "bench");

        var workshop = game.View().Workshop;
        int first = workshop.NextId;
        string firstToken = "planks:" + ItemId(first);
        Send(game, "queue-craft", bench, firstToken, 2);
        var running = game.View().Workshop;
        check(running.Jobs.Single() is { Recipe: "planks", Count: 2, Status: "processing",
                  Output: { Item: SoloCatalog.Planks, Count: 6 } } && running.NextId == first + 1 &&
              Pack(game, SoloCatalog.Timber) == 3 && Pack(game, SoloCatalog.Planks) == 0,
            "the common bench reserves six gathered timbers for two plank batches and produces no immediate items");
        check(Submit(game, "queue-craft", bench, firstToken, 1).Contains("changed", StringComparison.Ordinal) &&
              Submit(game, "collect-craft", bench, ItemId(first)).Contains("still running", StringComparison.Ordinal) &&
              Pack(game, SoloCatalog.Timber) == 3,
            "replaying a queue token or collecting before completion cannot debit or award materials");

        int second = game.View().Workshop.NextId;
        Send(game, "queue-craft", bench, "planks:" + ItemId(second));
        check(game.View().Workshop.Jobs.Select(job => job.Status).SequenceEqual(new[] { "processing", "queued" }) &&
              Pack(game, SoloCatalog.Timber) == 0,
            "a second batch reserves timber and waits for the common bench's single working slot");
        Send(game, "move", Commons);
        WaitFor(game, state => Player(state) == Commons && state.Route.Length == 0, "walk away from the common bench");
        var awaySave = game.Save();
        var reserved = JsonSerializer.Deserialize(awaySave, SoloJson.Default.SoloSave).Passive.Jobs;
        check(reserved.SelectMany(job => job.Reserved).SequenceEqual(new[]
              {
                  new SoloAmount(SoloCatalog.Timber, 6), new SoloAmount(SoloCatalog.Timber, 3),
              }) && reserved.All(job => job.Q == bench.X && job.R == bench.Z),
            "leaving the bench saves both exact recipe reservations at the actual workshop");

        game = Resume(awaySave);
        game.AdvanceOffline(35);
        check(Player(game.View()) == Commons && Pack(game, SoloCatalog.Timber) == 0 && Pack(game, SoloCatalog.Planks) == 0 &&
              game.View().Workshop == null &&
              Submit(game, "collect-craft", bench, ItemId(first)).Contains("nearby workshop", StringComparison.Ordinal),
            "offline work advances at the bench without moving the player, refunding inputs, or delivering products remotely");

        Open(game, bench, "bench");
        var pending = game.View().Workshop.Jobs;
        check(pending is [{ Id: var ready, Status: "ready" }, { Id: var next, Status: "processing" }] &&
              ready == first && next == second,
            "the first saved job finishes offline and starts the next batch at the freed slot");
        Send(game, "collect-craft", bench, ItemId(first));
        check(Pack(game, SoloCatalog.Planks) == 6 && Submit(game, "collect-craft", bench, ItemId(first)).Length > 0 &&
              Pack(game, SoloCatalog.Planks) == 6,
            "collecting the ready workshop job credits its exact output only once");
        game.AdvanceOffline(20);
        game = Resume(game.Save());
        Open(game, bench, "bench");
        Send(game, "collect-craft", bench, ItemId(second));
        check(Pack(game, SoloCatalog.Planks) == 9 && Pack(game, SoloCatalog.Timber) == 0 &&
              game.View().Workshop.Jobs.Length == 0 &&
              game.View().Skills.Single(skill => skill.Id == "woodworking").Experience == 144,
            "after a second reload, the two jobs settle nine planks and award each recipe's experience once");
    }

    static void VerifyLegacyMarketLot(Action<bool, string> check)
    {
        // This version 1 snapshot predates the market and workshop save fields.
        const string old = """
            {"version":1,"seed":17392026,"x":0,"z":0,"facing":3.14,"clock":0,"stamina":100,
             "pack":[{"item":8,"count":1}],
             "projects":[{"id":"claim","kind":"claim","q":-1,"r":4,"delivered":[2,2,1],"labor":4}],
             "stores":[],"deposits":[],"experience":[0,0,0,140,0,0,0],"batch":null}
            """;
        var formerLot = new HexCoordinates(-1, 4);
        var migrated = Resume(old);
        var currentMarket = Cell(migrated.View().Sites.Single(site => site.Id == SoloMarket.Id));
        var project = Project(migrated.View(), formerLot);
        check(project is { Kind: "claim", Stage: "complete", Labor: 4 } && project.Delivered.SequenceEqual(new[] { 2, 2, 1 }) &&
              Pack(migrated, SoloCatalog.Mallet) == 1 && migrated.View().Crowns == 0 && currentMarket != formerLot &&
              Cell(new SoloJourney(17392026).View().Sites.Single(site => site.Id == SoloMarket.Id)) == formerLot,
            "a pre-market save preserves the completed claim on Mara's usual lot and relocates her");
        Open(migrated, currentMarket, SoloMarket.Kind);

        var resumed = Resume(migrated.Save());
        check(Cell(resumed.View().Sites.Single(site => site.Id == SoloMarket.Id)) == currentMarket &&
              Project(resumed.View(), formerLot).Stage == "complete",
            "Mara's relocated stall remains usable and keeps its new position across saves");
    }

    static void VerifyBoating(SoloJourney game, HexCoordinates steward, Action<bool, string> check)
    {
        var commonBench = Cell(game.View().Sites.Single(site => site.Id == "settlement-bench"));
        var shelter = new HexCoordinates(3, -1);

        // The starter economy above supplied the claim, kiln, and first bricks.
        int moreWood = 14 - Pack(game, SoloCatalog.Timber);
        if (moreWood > 0) Gather(game, new(2, -7), SoloCatalog.Timber, Math.Min(moreWood, 12), steward);
        if (Pack(game, SoloCatalog.Timber) < 14)
            Gather(game, SecondTimber, SoloCatalog.Timber, 14 - Pack(game, SoloCatalog.Timber), steward);
        Gather(game, new(9, 5), SoloCatalog.Reeds, 10, steward);
        Gather(game, Reeds, SoloCatalog.Reeds, 2, steward);
        while (Pack(game, SoloCatalog.Cord) < 3) Craft(game, Commons, "cord", SoloCatalog.Cord, 2, steward);
        while (Pack(game, SoloCatalog.Planks) < 12) Craft(game, commonBench, "planks", SoloCatalog.Planks, 3, steward);
        Gather(game, Clay, SoloCatalog.Clay, 2, steward);
        Craft(game, Kiln, "hearth-tiles", SoloCatalog.HearthTiles, 4, steward);
        Craft(game, commonBench, "woven-panels", SoloCatalog.WovenPanels, 2, steward);
        BuildProject(game, shelter, "shelter", steward);

        Open(game, commonBench, "bench");
        int planks = Pack(game, SoloCatalog.Planks);
        int reeds = Pack(game, SoloCatalog.Reeds);
        int cord = Pack(game, SoloCatalog.Cord);
        Send(game, "craft", commonBench, "punt", 3);
        check(game.View().Batch is { Id: "punt", Count: 1, Progress: 0 } &&
              Pack(game, SoloCatalog.Planks) == planks - 6 && Pack(game, SoloCatalog.Reeds) == reeds - 4 &&
              Pack(game, SoloCatalog.Cord) == cord - 2 && Pack(game, SoloCatalog.ReedPunt) == 0,
            "the common bench reserves one punt's six planks, four reeds and two cord even for a larger request");
        WaitFor(game, state => state.Batch == null && Stack(state.Pack, SoloCatalog.ReedPunt) == 1, "finish the reed punt");
        check(game.View().Boat == null && Submit(game, "craft", commonBench, "punt").Contains("already have", StringComparison.Ordinal),
            "a crafted punt occupies one pack slot and prevents producing another vessel");

        var westBank = new HexCoordinates(22, 4);
        var westWater = new HexCoordinates(23, 3);
        var easternWater = new HexCoordinates(26, 5);
        var eastBank = new HexCoordinates(27, 4);
        WalkTo(game, westBank);
        check(ChunkSample(game, westWater, 0) is < -.06 and > -.18 &&
              ChunkSample(game, easternWater, 0) < -.18 &&
              game.Preview("launch", westWater.X, westWater.Z, "").Length == 0 &&
              Submit(game, "move", easternWater).Length > 0,
            "the surveyed river has an adjacent shallow launch and a deeper destination that cannot be reached on foot");
        Send(game, "launch", westWater);
        var moored = game.View();
        check(moored.Boat is { Q: 23, R: 3, Aboard: false } && Player(moored) == westBank &&
              Stack(moored.Pack, SoloCatalog.ReedPunt) == 0 &&
              Submit(game, "fish", westWater).Contains("Board", StringComparison.Ordinal),
            "launching moves the unique punt from the pack to shallow water while leaving the player ashore");
        WalkTo(game, new(20, 4));
        Send(game, "board", westWater);
        check(game.View().Boat is { Aboard: false } && game.View().Route.Length > 0,
            "selecting a distant punt queues a dry approach before boarding");
        WaitFor(game, state => state.Boat is { Aboard: true }, "walk up to the launch and board");
        var boarded = game.View();
        check(Player(boarded) == westWater && boarded.Boat is { Q: 23, R: 3, Aboard: true } &&
              Submit(game, "recover-boat", westWater).Contains("Step ashore", StringComparison.Ordinal) &&
              Submit(game, "fish", westWater).Contains("deeper", StringComparison.Ordinal),
            "boarding shares the punt's hex, with shallow fishing and packing while aboard rejected");

        check(Submit(game, "move", eastBank).Length > 0 && Player(game.View()) == westWater,
            "a sailing command rejects a dry destination");
        Send(game, "move", easternWater);
        var course = game.View().Route.Chunk(2).Select(pair => new HexCoordinates(pair[0], pair[1])).ToArray();
        check(course.Length >= 4 && course.All(cell => ChunkSample(game, cell, 0) < -.06),
            "the routed river crossing contains only navigable water hexes");
        WaitFor(game, state =>
        {
            if (state.Boat is not { Aboard: true } boat || new HexCoordinates(boat.Q, boat.R) != Player(state) ||
                ChunkSample(game, Player(state), 0) >= -.06)
                throw new Exception("The punt and passenger left their shared water route.");
            return Player(state) == easternWater && state.Route.Length == 0;
        }, "cross the river aboard the punt");

        var arrived = game.View();
        game = Resume(game.Save());
        var afloat = game.View();
        check(afloat.Boat == arrived.Boat && afloat.Boat is { Aboard: true, CanLand: true } &&
              Player(afloat) == easternWater && afloat.Player.X == arrived.Player.X && afloat.Player.Z == arrived.Player.Z &&
              Pack(game, SoloCatalog.ReedPunt) == 0,
            "a real save reloads the deployed boat, position, heading, and player together on the far side of the river");
        reeds = Pack(game, SoloCatalog.Reeds);
        Send(game, "fish", easternWater);
        check(game.View().Work is { Kind: "fish" } && Pack(game, SoloCatalog.RiverFish) == 0 &&
              Pack(game, SoloCatalog.Reeds) == reeds,
            "fishing starts timed work in deeper water without an early catch or debit");
        WaitFor(game, state => state.Work == null && Stack(state.Pack, SoloCatalog.RiverFish) == 1, "haul in the first fish");
        check(Pack(game, SoloCatalog.Reeds) == reeds - 1 && Pack(game, SoloCatalog.RiverFish) == 1,
            "one completed catch consumes exactly one reed and awards one raw fish");

        Send(game, "disembark", eastBank);
        check(Player(game.View()) == eastBank && game.View().Boat is { Q: 26, R: 5, Aboard: false } &&
              Pack(game, SoloCatalog.ReedPunt) == 0,
            "disembarking leaves the deployed hull in the river beside the opposite bank");
        Send(game, "recover-boat", easternWater);
        check(game.View().Boat == null && Pack(game, SoloCatalog.ReedPunt) == 1 &&
              Submit(game, "recover-boat", easternWater).Length > 0 && Pack(game, SoloCatalog.ReedPunt) == 1,
            "packing the empty punt restores the single inventory item exactly once");

        check(Submit(game, "eat", eastBank, amount: SoloCatalog.RiverFish).Length > 0 &&
              Pack(game, SoloCatalog.RiverFish) == 1, "raw river fish stays in the pack until cooked");
        int timber = Pack(game, SoloCatalog.Timber);
        Craft(game, shelter, "cook-fish", SoloCatalog.CookedFish, 1, steward);
        check(Project(game.View(), shelter).Stage == "complete" && game.View().Station?.Kind == "shelter" &&
              Pack(game, SoloCatalog.Timber) == timber - 1 && Pack(game, SoloCatalog.RiverFish) == 0 &&
              Pack(game, SoloCatalog.CookedFish) == 1,
            "the finished shelter cooks one real fish with one timber");
        float spentStamina = game.View().Stamina;
        Send(game, "eat", shelter, amount: SoloCatalog.CookedFish);
        var returned = Resume(game.Save()).View();
        check(returned.Stamina > spentStamina && returned.Boat == null &&
              Stack(returned.Pack, SoloCatalog.CookedFish) == 0 && Stack(returned.Pack, SoloCatalog.ReedPunt) == 1,
            "the cooked fish restores stamina and the packed vessel remains singular after reloading");
    }

    static void VerifyGroundWorks(SoloJourney game, HexCoordinates steward, Action<bool, string> check)
    {
        const double step = .16;
        var bench = Cell(game.View().Sites.Single(site => site.Id == "settlement-bench"));
        check(Project(game.View(), Claim).Stage == "complete" &&
              game.Preview("grade", 0, 1, "lower").Contains("wooden spade", StringComparison.Ordinal),
            "a finished claim still requires the player to make a spade before grading");
        int wood = Pack(game, SoloCatalog.Timber);
        int cord = Pack(game, SoloCatalog.Cord);
        Craft(game, bench, "spade", SoloCatalog.WoodenSpade, 1, steward);
        check(Pack(game, SoloCatalog.Timber) == wood - 2 && Pack(game, SoloCatalog.Cord) == cord - 1 &&
              Pack(game, SoloCatalog.Soil) == 0,
            "the common bench turns two carried timbers and one cord into a spade without creating soil");
        RestIfNeeded(game, steward);
        check(game.Preview("grade", steward.X, steward.Z, "lower").Contains("site", StringComparison.Ordinal) &&
              game.Preview("grade", Stone.X, Stone.Z, "lower").Contains("deposit", StringComparison.Ordinal) &&
              game.Preview("grade", 20, 0, "lower").Contains("claim", StringComparison.Ordinal),
            "grading previews reject a commons fixture, a resource deposit, and land outside the claim");

        var cut = LevelLots(game, "lower").First();
        double cutHeight = ChunkSample(game, cut, 0);
        int terrainBefore = game.View().TerrainRevision;
        check(game.Preview("grade", cut.X, cut.Z, "raise").Contains("soil", StringComparison.Ordinal),
            "raising a legal lot with an empty soil pocket is blocked");
        Send(game, "grade", cut, "lower");
        WaitFor(game, state => state.Work is { Kind: "grade" } work && work.Q == cut.X && work.R == cut.Z,
            "begin a timed dig");
        check(NearHeight(ChunkSample(game, cut, 0), cutHeight) && Pack(game, SoloCatalog.Soil) == 0 &&
              game.View().TerrainRevision == terrainBefore,
            "a timed dig neither changes the chunk nor transfers soil before finishing");
        WaitFor(game, state => state.Work == null && Stack(state.Pack, SoloCatalog.Soil) == 1, "finish digging one soil");
        check(NearHeight(ChunkSample(game, cut, 0), cutHeight - step) && game.View().TerrainRevision == terrainBefore + 1,
            "the finished dig takes exactly 0.16 height from one hex and yields one soil");

        game = Resume(game.Save());
        check(NearHeight(ChunkSample(game, cut, 0), cutHeight - step) && Pack(game, SoloCatalog.Soil) == 1,
            "a cut's chunk height and its one carried soil survive reload");
        var fill = LevelLots(game, "raise").First(cell => cell.DistanceTo(cut) >= 2);
        double fillHeight = ChunkSample(game, fill, 0);
        Send(game, "grade", fill, "raise");
        WaitFor(game, state => state.Work == null && Stack(state.Pack, SoloCatalog.Soil) == 0, "finish raising a second lot");
        check(NearHeight(ChunkSample(game, fill, 0), fillHeight + step) &&
              NearHeight(ChunkSample(game, cut, 0), cutHeight - step),
            "raising a second lot uses the soil dug from the first and adds exactly 0.16 height");
        Send(game, "grade", fill, "level");
        WaitFor(game, state => state.Work == null && Stack(state.Pack, SoloCatalog.Soil) == 1, "finish leveling the raised lot");
        check(NearHeight(ChunkSample(game, fill, 0), fillHeight) && Pack(game, SoloCatalog.Soil) == 1 &&
              game.Preview("grade", fill.X, fill.Z, "level").Contains("already level", StringComparison.Ordinal),
            "leveling brings the raised lot back toward its neighbors and returns exactly one soil");

        if (Pack(game, SoloCatalog.Stone) < 2)
            Gather(game, SecondStone, SoloCatalog.Stone, 2, steward);
        var dirt = Resume(game.Save());
        int fieldstone = Pack(game, SoloCatalog.Stone);
        check(game.Preview("place", cut.X, cut.Z, "trail").Length == 0, "the lowered lot can be paved");
        BuildProject(game, cut, "trail", steward);
        var paved = Project(game.View(), cut);
        check(paved is { Kind: "trail", Stage: "complete", Labor: 2, Funded: 2 } &&
              paved.Delivered.SequenceEqual(new[] { 2 }) && Pack(game, SoloCatalog.Stone) == fieldstone - 2,
            "a finished gravel path uses exactly two carried fieldstone and two labor");

        game = Resume(game.Save());
        check(Project(game.View(), cut).Stage == "complete" && NearHeight(ChunkSample(game, cut, 0), cutHeight - step) &&
              NearHeight(ChunkSample(game, fill, 0), fillHeight) && Pack(game, SoloCatalog.Soil) == 1 &&
              game.Preview("grade", cut.X, cut.Z, "raise").Contains("site", StringComparison.Ordinal),
            "a reload preserves the lowered terrain underneath the finished path and protects it from further digging");

        WalkTo(dirt, cut);
        WalkTo(game, cut);
        dirt.Tick(.1f, 1, 0);
        game.Tick(.1f, 1, 0);
        check(Player(game.View()) == cut && Player(dirt.View()) == cut && dirt.View().Player.Speed > 0 &&
              game.View().Player.Speed > dirt.View().Player.Speed * 1.1f,
            "normal navigation enters the gravel hex and foot movement there is faster than on the same unpaved lot");
    }

    static System.Collections.Generic.IEnumerable<HexCoordinates> LevelLots(SoloJourney game, string mode)
    {
        // Near-level parcels let us verify a single reversible leveling step on the generated terrain.
        for (int r = -4; r <= 4; r++)
        for (int q = -4; q <= 4; q++)
        {
            var cell = new HexCoordinates(q, r);
            if (game.Preview("grade", q, r, mode).Length != 0) continue;
            double surrounding = cell.ImmediateNeighbors().Average(neighbor => ChunkSample(game, neighbor, 0));
            if (Math.Abs(ChunkSample(game, cell, 0) - surrounding) < .05) yield return cell;
        }
    }

    static void WalkTo(SoloJourney game, HexCoordinates cell)
    {
        Send(game, "move", cell);
        WaitFor(game, state => Player(state) == cell && state.Route.Length == 0, $"walk to {cell}");
    }

    static bool NearHeight(double actual, double expected) => Math.Abs(actual - expected) < .0001;

    static HexCoordinates Cell(SoloStarter site) => new(site.Q, site.R);
    static HexCoordinates Player(SoloState state) => new(state.Player.Q, state.Player.R);
    static SoloSiteView Project(SoloState state, HexCoordinates cell) =>
        state.Placements.Single(site => site.Q == cell.X && site.R == cell.Z);
    static int Stack(SoloAmount[] items, int item) => items.SingleOrDefault(stack => stack.Item == item).Count;
    static int Pack(SoloJourney game, int item) => Stack(game.View().Pack, item);
    static string ItemId(int item) => item.ToString(CultureInfo.InvariantCulture);
    static SoloJourney Resume(string save) => SoloJourney.Load(save) ?? throw new Exception("Could not restore a normal solo save.");

    static int Resource(SoloJourney game, HexCoordinates cell) => (int)ChunkSample(game, cell, 2);

    static double ChunkSample(SoloJourney game, HexCoordinates cell, int field)
    {
        const int chunkSize = 16;
        int chunkQ = (int)Math.Floor(cell.X / (double)chunkSize);
        int chunkR = (int)Math.Floor(cell.Z / (double)chunkSize);
        int q = cell.X - chunkQ * chunkSize;
        int r = cell.Z - chunkR * chunkSize;
        return game.Chunk(chunkQ, chunkR)[(r * chunkSize + q) * 3 + field];
    }

    static string Submit(SoloJourney game, string action, HexCoordinates cell, string id = null, int amount = 1) =>
        game.Command(action, cell.X, cell.Z, id, amount);

    static void Send(SoloJourney game, string action, HexCoordinates cell, string id = null, int amount = 1)
    {
        string blocked = Submit(game, action, cell, id, amount);
        if (blocked.Length != 0) throw new Exception($"Solo ${action} ${id} at ${cell}: ${blocked}");
    }

    static void WaitFor(SoloJourney game, Func<SoloState, bool> goal, string action)
    {
        for (int tick = 0; tick < 1100; tick++)
        {
            if (goal(game.View())) return;
            game.Tick(.1f, 0, 0);
        }
        var state = game.View();
        throw new Exception($"Could not ${action}. Player at ${Player(state)}. Last notice: ${state.Notice}");
    }

    static void Advance(SoloJourney game, int seconds)
    {
        for (int tick = 0; tick < seconds * 10; tick++) game.Tick(.1f, 0, 0);
    }

    static void Open(SoloJourney game, HexCoordinates cell, string kind)
    {
        Send(game, "use", cell);
        WaitFor(game, state => state.Station?.Kind == kind && state.Station.Q == cell.X && state.Station.R == cell.Z, $"open ${kind}");
    }

    static void RestIfNeeded(SoloJourney game, HexCoordinates steward)
    {
        if (game.View().Stamina >= 42) return;
        Send(game, "rest", steward);
        WaitFor(game, state => state.Work == null && state.Route.Length == 0 && state.Stamina >= 99, "rest at the commons");
    }

    static void Gather(SoloJourney game, HexCoordinates cell, int item, int gain, HexCoordinates steward)
    {
        RestIfNeeded(game, steward);
        int count = Pack(game, item);
        Send(game, "gather", cell);
        WaitFor(game, state => Stack(state.Pack, item) >= count + gain, $"gather ${gain} ${SoloCatalog.DescribeItem(item).Name}");
        Send(game, "stop", Commons);
    }

    static void Craft(SoloJourney game, HexCoordinates cell, string recipe, int item, int gain, HexCoordinates steward)
    {
        RestIfNeeded(game, steward);
        int count = Pack(game, item);
        Send(game, "craft", cell, recipe);
        WaitFor(game, state => state.Batch == null && Stack(state.Pack, item) == count + gain, $"craft ${recipe}");
    }

    static void Stake(SoloJourney game, HexCoordinates cell, string plan)
    {
        if (Player(game.View()).DistanceTo(cell) > 9 || Player(game.View()) == cell)
        {
            Send(game, "move", Commons);
            WaitFor(game, state => Player(state) == Commons && state.Route.Length == 0, "return to the commons before staking");
        }
        Send(game, "place", cell, plan);
    }

    static void Deliver(SoloJourney game, HexCoordinates cell)
    {
        int delivered = Project(game.View(), cell).Delivered.Sum();
        Send(game, "supply", cell);
        WaitFor(game, state => Project(state, cell).Delivered.Sum() > delivered, $"deliver materials at ${cell}");
    }

    static void FinishProject(SoloJourney game, HexCoordinates cell, HexCoordinates steward)
    {
        RestIfNeeded(game, steward);
        Deliver(game, cell);
        Send(game, "build", cell);
        WaitFor(game, state => Project(state, cell).Stage == "complete", $"finish project at ${cell}");
    }

    static void BuildProject(SoloJourney game, HexCoordinates cell, string plan, HexCoordinates steward)
    {
        Stake(game, cell, plan);
        FinishProject(game, cell, steward);
    }
}
