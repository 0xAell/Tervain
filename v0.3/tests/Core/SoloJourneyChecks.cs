using System;
using System.Globalization;
using System.Linq;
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
    }

    static HexCoordinates Cell(SoloStarter site) => new(site.Q, site.R);
    static HexCoordinates Player(SoloState state) => new(state.Player.Q, state.Player.R);
    static SoloSiteView Project(SoloState state, HexCoordinates cell) =>
        state.Placements.Single(site => site.Q == cell.X && site.R == cell.Z);
    static int Stack(SoloAmount[] items, int item) => items.SingleOrDefault(stack => stack.Item == item).Count;
    static int Pack(SoloJourney game, int item) => Stack(game.View().Pack, item);
    static string ItemId(int item) => item.ToString(CultureInfo.InvariantCulture);
    static SoloJourney Resume(string save) => SoloJourney.Load(save) ?? throw new Exception("Could not restore a normal solo save.");

    static int Resource(SoloJourney game, HexCoordinates cell)
    {
        const int chunkSize = 16;
        int chunkQ = (int)Math.Floor(cell.X / (double)chunkSize);
        int chunkR = (int)Math.Floor(cell.Z / (double)chunkSize);
        int q = cell.X - chunkQ * chunkSize;
        int r = cell.Z - chunkR * chunkSize;
        return (int)game.Chunk(chunkQ, chunkR)[(r * chunkSize + q) * 3 + 2];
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
