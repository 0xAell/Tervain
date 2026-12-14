using System;
using System.Linq;
using System.Text.Json;
using Tervain;
using static Tervain.SoloCatalog;

static class SoloVoyageChecks
{
    const int Seed = 17392026;
    static readonly HexCoordinates Commons = new(0, 0);
    static readonly HexCoordinates Claim = new(1, -1);

    internal static void Run(Action<bool, string> check)
    {
        var game = new SoloJourney(Seed);
        check(game.View().Crew.Lead?.Target == "elin", "the unopened voyage guides the traveler to Elin");
        Open(game, "steward", "stakekeeper");
        Choose(game, "elin/brief");
        Choose(game, "elin/follow-ledger");
        check(game.View().Crew.Lead?.Target == "claim", "Elin's briefing directs the player to establish a claim");

        Gather(game, new(-5, 1), Timber, 8);
        Gather(game, new(3, 3), Stone, 6);
        Gather(game, new(8, 3), Reeds, 8);
        Gather(game, new(11, 4), Clay, 5);
        Gather(game, new(-3, -2), Berries, 5);
        Open(game, "steward", "stakekeeper");
        Send(game, "fill-order", id: "commons-supplies");
        int crowns = game.View().Crowns;
        check(crowns > 0 && game.View().Contracts.Receipts.Any(entry => entry.Key == "commons-supplies") &&
            Command(game, "fill-order", id: "commons-supplies").Length > 0 && game.View().Crowns == crowns,
            "the voyage starts with a real delivered commission and cannot claim its payment twice");

        Open(game, SoloMarket.Id, "market");
        foreach (var item in new[] { Timber, Stone, Reeds, Clay, Berries })
        {
            int quantity = game.View().Market.Lines.Single(line => line.Item == item).SellLimit;
            if (quantity > 0) Send(game, "sell", id: item.ToString(), amount: quantity);
        }
        check(game.View().Crowns >= 44 && game.View().Market.Receipts.All(entry => entry.Direction == "sell"),
            "town sales of gathered goods fund Ida, Fenn, and two draft animals");

        // This checkpoint stocks basic materials. The tools, fittings, and all three caravan stages
        // are still crafted or built through the normal journey commands.
        game = Restore(Snapshot(game) with
        {
            Pack = [new(Timber, 8), new(Stone, 5), new(Reeds, 6), new(Planks, 17),
                new(Cord, 11), new(WovenPanels, 4), new(Berries, 3), new(Rations, 2)],
        });
        Send(game, "rest", Site(game, "steward"));
        Wait(game, state => state.Stamina > 99, "rest at the commons before outfitting the wagon");
        Craft(game, Commons, "mallet", Mallet);
        Send(game, "place", Claim, "claim");
        Send(game, "supply", Claim);
        Wait(game, state => state.Placements.Any(site => site.Kind == "claim" && site.Funded >= 4), "fund the homestead claim");
        Send(game, "build", Claim);
        Wait(game, state => state.Placements.Any(site => site.Kind == "claim" && site.Stage == "complete"), "complete the homestead claim");

        var bench = Site(game, "settlement-bench");
        Craft(game, bench, "wheelset", Wheelset, 2);
        Craft(game, bench, "rafters", CabinRafters, 2);
        Craft(game, bench, "river-fittings", RiverFittings);
        check(game.View().Crew.Lead?.Target == "ida", "crafted running gear unlocks the lead to the driver");

        Open(game, "ida", "cartwright");
        Choose(game, "ida/history");
        Choose(game, "ida/assist");
        Choose(game, "ida/hire");
        Open(game, "fenn", "hearthkeeper");
        Choose(game, "fenn/history");
        Choose(game, "fenn/assist");
        Choose(game, "fenn/hire");
        Open(game, "stable", "stable");
        int cash = game.View().Crowns;
        Send(game, "caravan-purchase", id: "yak-birch");
        Send(game, "caravan-purchase", id: "yak-moss");
        check(game.View().Crew.HasDriver && game.View().Crew.HasQuartermaster &&
            game.View().Caravan.Animals.SequenceEqual(["yak-birch", "yak-moss"]) && game.View().Crowns == cash - 24 &&
            Command(game, "caravan-purchase", id: "yak-birch").Length > 0 && game.View().Crowns == cash - 24,
            "the driver and quartermaster join through conversation, and stockyard sales pay for two distinct animals");

        Open(game, "caravan-yard", "yard");
        Send(game, "caravan-found");
        Wait(game, state => state.Station?.Kind == "yard" && state.Station.Q == state.Caravan.Q &&
            state.Station.R == state.Caravan.R, "reach the marked wagon lot");
        foreach (var (stage, next) in new[] { ("frame", "wheels"), ("wheels", "cabin"), ("cabin", "ready") })
        {
            check(game.View().Caravan.Stage == stage && Command(game, "caravan-build").Length > 0,
                $"the {stage} requires its own delivery");
            Send(game, "caravan-supply");
            Send(game, "caravan-build");
            if (stage == "wheels") game = Restore(Snapshot(game));
            Wait(game, state => state.Caravan.Stage == next, $"complete timed {stage} construction");
        }
        check(Stack(game.View().Pack, Wheelset) == 0 && Stack(game.View().Pack, CabinRafters) == 0 &&
            game.View().Caravan.Rooms.Length == 5, "crafted wheelsets and rafters become an actual furnished caravan");
        Send(game, "caravan-hitch", id: "yak-birch/yak-moss");
        Board(game);
        check(Command(game, "caravan-walk", id: "-1/1").Length > 0,
            "the cargo chest footprint blocks deck footsteps");
        Fixture(game, "storage");
        Send(game, "caravan-transfer", id: $"in/{Stone}", amount: 1);
        var wagon = game.View().Caravan;
        check(Stack(wagon.Storage, Stone) == 1 && wagon.Aboard, "the player climbs aboard, walks to storage and moves a real stack");

        var bell = Site(game, "bellbarrow");
        Route(game, "bellbarrow", bell);
        Send(game, "caravan-use", id: "galley");
        Wait(game, state => state.Station?.Kind == "galley", "walk the moving deck to the galley");
        var underway = game.View();
        check(underway.Caravan.Travelling && underway.Voyage.HasPilot && underway.Caravan.DeckZ != wagon.DeckZ,
            "Ida keeps the land route going while the player walks to a cabin fixture");
        Craft(game, Commons, "caravan-rations", Rations, previous: Stack(underway.Pack, Rations));
        check(Stack(game.View().Pack, Rations) == Stack(underway.Pack, Rations) + 3 &&
            game.View().Caravan.Travelling, "the galley uses real ingredients and cooks a batch while the driver stays on course");
        Send(game, "crew-talk", id: "fenn");
        Choose(game, "fenn/road-fenn");
        check(game.View().Crew.Journal.Any(note => note.Id == "road-fenn") && game.View().Caravan.Travelling,
            "the quartermaster has a cabin conversation while the pilot stays on route");
        Send(game, "caravan-use", id: "bed");
        game.Tick(.12f, 0, 0);
        var midStep = game.View().Voyage;
        game.AdvanceOffline(.2);
        check(float.IsFinite(game.View().Voyage.DeckSpeed),
            "offline caravan travel cannot corrupt active cabin movement");
        game = Restore(Snapshot(game));
        check(Math.Abs(game.View().Voyage.DeckX - midStep.DeckX) < .001 &&
            Math.Abs(game.View().Voyage.DeckZ - midStep.DeckZ) < .001,
            "saving during a cabin step resumes at the precise point on deck");
        Wait(game, state => state.Station?.Kind == "bed", "continue the cabin path to its fixture after reload");
        Send(game, "caravan-rest");
        Wait(game, state => state.Work == null && state.Notice.Contains("wake rested", StringComparison.Ordinal),
            "sleep in the berth while the driver handles the road");
        check(game.View().Stamina > 99 && game.View().Caravan.Travelling,
            "the sleeping berth restores stamina without interrupting the driver's route");
        Arrive(game, mode: "land");
        Send(game, "caravan-leave");
        Discover(game, "bellbarrow");
        Discover(game, "bellbarrow", "rubbing");
        check(game.View().Crew.Lead?.Target == "greywake-slip", "Bellbarrow's rubbing leads toward the first slip");
        Board(game);

        var grey = Landing(game, "greywake-slip");
        var reed = Landing(game, "reedbridge-landing");
        Route(game, grey.Id, grey.Land);
        Arrive(game, grey.Id, "land");
        Send(game, "caravan-refit", id: grey.Id);
        check(game.View().Voyage.RefitRemaining > 0 && Stack(game.View().Pack, RiverFittings) == 1 &&
            game.View().Caravan.Mode == "land", "refitting reserves time at the actual slip rather than consuming the rig immediately");
        game = Restore(Snapshot(game));
        Wait(game, state => state.Caravan.Mode == "ship", "resume and finish the river refit");
        check(game.View().Caravan.Aboard && Player(game.View()) == grey.Water &&
            Stack(game.View().Pack, RiverFittings) == 0 && Stack(game.View().Caravan.Storage, Stone) == 1,
            "the refit launches at the surveyed wet hex, spends one set of fittings, and preserves the passenger and cargo");

        Route(game, reed.Id, reed.Land);
        Wait(game, state => Vehicle(state) != grey.Water && state.Caravan.Travelling, "reach moving water");
        var afloat = game.View();
        check(Command(game, "caravan-leave").Length > 0 && afloat.Caravan.DestinationQ == reed.Water.X &&
            afloat.Caravan.DestinationR == reed.Water.Z, "disembarkation requires a stop and the river route targets the actual nearshore water hex");
        game = Restore(Snapshot(game));
        check(game.View().Caravan is { Aboard: true, Travelling: true, Mode: "ship" } &&
            Vehicle(game.View()) == Vehicle(afloat) && game.View().Caravan.Route.SequenceEqual(afloat.Caravan.Route),
            "saving afloat restores the full pending ship route and physically located passenger");
        Arrive(game, reed.Id, "ship");
        check(Player(game.View()) == reed.Water && game.View().Crew.Journal.Any(note => note.Id == reed.Id),
            "the moving ship reaches Reedbridge and adds the landing to the journal");
        Send(game, "caravan-leave");
        check(Player(game.View()) == reed.Land && !game.View().Caravan.Aboard,
            "the passenger steps onto the authored land hex at Reedbridge");
        Discover(game, "wren");
        Open(game, "wren", "surveyor");
        Choose(game, "wren/lash-wren");
        Discover(game, "memory-ledger");
        Discover(game, "saltwind-watch");
        check(game.View().Crew is { RescuedSurveyor: true, LedgerRecovered: true } &&
            game.View().Crew.Journal.Any(note => note.Id == "saltwind-watch"),
            "the shore itinerary rescues Wren and records the two pieces of evidence");

        Board(game);
        Fixture(game, "storage");
        Send(game, "caravan-transfer", id: $"out/{Stone}", amount: 1);
        check(Stack(game.View().Caravan.Storage, Stone) == 0 && Stack(game.View().Pack, Stone) > 0,
            "the original cargo remains withdrawable after disembarking and boarding again");
        Route(game, grey.Id, grey.Land);
        Arrive(game, grey.Id, "ship");
        Send(game, "caravan-refit", id: grey.Id);
        Wait(game, state => state.Caravan.Mode == "land", "finish the return refit");
        game = Restore(Snapshot(game));
        check(game.View().Caravan is { Aboard: true, Mode: "land", FirstHitch: "yak-birch", SecondHitch: "yak-moss" } &&
            Player(game.View()) == grey.Land && game.View().Voyage.RiverRigged,
            "the return landing restores the same land team and keeps the reusable river rig through reload");
        var elin = Site(game, "steward");
        foreach (var neighbor in elin.ImmediateNeighbors())
            if (Command(game, "caravan-route", neighbor).Length == 0) break;
        check(game.View().Caravan.Travelling, "the refitted wagon can travel back to the home commons");
        Arrive(game, mode: "land");
        Send(game, "caravan-leave");
        Open(game, "steward", "stakekeeper");
        Choose(game, "elin/return-ledger");
        var finished = Restore(Snapshot(game)).View().Crew;
        check(finished.MysterySolved && finished.Lead == null,
            "returning to Elin closes both the mystery and its guidance after reload");

        CheckAlternateSeeds(check);
        CheckDenseRoads(check);
    }

    static void CheckDenseRoads(Action<bool, string> check)
    {
        foreach (int seed in new[] { -99, 99, 817104, 1254862297 })
        {
            var start = Snapshot(new SoloJourney(seed));
            var game = Restore(start with { Pack = [new(SoloCatalog.Mallet, 1)] });
            Open(game, "caravan-yard", "yard");
            Send(game, "caravan-found");
            var lot = Snapshot(game);
            var point = lot.Caravan.Site.Value;
            var center = new HexCoordinates(point.Q, point.R).Center();
            var wagon = lot.Caravan with { Stage = 3, Delivered = [], Aboard = true,
                Animals = ["yak-birch", "yak-moss"], FirstHitch = "yak-birch", SecondHitch = "yak-moss" };
            game = Restore(lot with { X = center.X, Z = center.Y, Caravan = wagon,
                Crew = lot.Crew with { Flags = ["hire:ida"] } });
            var berth = Landing(game, "greywake-slip");
            Route(game, berth.Id, berth.Land);
            Arrive(game, berth.Id, "land");
            check(Player(game.View()) == berth.Land,
                $"the budgeted clearance search reaches Greywake from the actual new lot on seed {seed}");
        }
    }

    static void CheckAlternateSeeds(Action<bool, string> check)
    {
        foreach (int seed in new[] { 1776, -91904, 817104 })
        {
            var world = new SoloJourney(seed);
            var save = Snapshot(world);
            var migrated = Restore(save with { Caravan = null, Crew = null, Refit = null, Contracts = null });
            var view = migrated.View();
            var grey = Landing(migrated, "greywake-slip");
            var reed = Landing(migrated, "reedbridge-landing");
            check(!view.Caravan.Exists && view.Player.Q == 0 && view.Player.R == 0 &&
                !view.Crew.HasDriver && grey.Land != reed.Land && grey.Water.DistanceTo(grey.Land) == 1 &&
                reed.Water.DistanceTo(reed.Land) == 1 && view.Voyage.Landings.SequenceEqual(world.View().Voyage.Landings),
                $"legacy save on seed {seed} gains two stable, distinct shore berths and an unbuilt caravan");

            var at = grey.Water.Center();
            var crew = save.Crew with { Flags = ["hire:ida"] };
            var hull = save.Caravan with { Site = new(grey.Water.X, grey.Water.Z), Stage = 3, Mode = "ship",
                Aboard = true, Rigged = true, Delivered = [] };
            var afloat = Restore(save with { X = at.X, Z = at.Y, Caravan = hull, Crew = crew });
            Route(afloat, reed.Id, reed.Land);
            Arrive(afloat, reed.Id, "ship");
            Send(afloat, "caravan-leave");
            check(Player(afloat.View()) == reed.Land, $"the generated ship route on seed {seed} lets the passenger reach Reedbridge by water");
            Board(afloat);
            Route(afloat, grey.Id, grey.Land);
            Arrive(afloat, grey.Id, "ship");
            Send(afloat, "caravan-leave");
            check(Player(afloat.View()) == grey.Land, $"the generated ship route on seed {seed} also returns to Greywake");
        }
    }

    static int Stack(SoloAmount[] items, int item) => items.Where(stack => stack.Item == item).Sum(stack => stack.Count);
    static HexCoordinates Player(SoloState state) => new(state.Player.Q, state.Player.R);
    static HexCoordinates Vehicle(SoloState state) => new(state.Caravan.Q, state.Caravan.R);
    static HexCoordinates Site(SoloJourney game, string id)
    {
        var site = game.View().Sites.Single(item => item.Id == id);
        return new(site.Q, site.R);
    }
    static SoloLanding Landing(SoloJourney game, string id) => game.View().Voyage.Landings.Single(item => item.Id == id);
    static SoloSave Snapshot(SoloJourney game) => JsonSerializer.Deserialize(game.Save(), SoloJson.Default.SoloSave);
    static SoloJourney Restore(SoloSave save) => SoloJourney.Load(JsonSerializer.Serialize(save, SoloJson.Default.SoloSave))
        ?? throw new Exception($"Solo voyage save rejected at ({save.X},{save.Z}), mode {save.Caravan?.Mode}.");
    static string Command(SoloJourney game, string kind, HexCoordinates at = default, string id = null, int amount = 1) =>
        game.Command(kind, at.X, at.Z, id, amount);
    static void Send(SoloJourney game, string kind, HexCoordinates at = default, string id = null, int amount = 1)
    {
        var error = Command(game, kind, at, id, amount);
        if (error.Length > 0) throw new Exception($"{kind} {id} at {at}: {error}");
    }
    static void Wait(SoloJourney game, Func<SoloState, bool> done, string purpose, int limit = 1400)
    {
        for (int n = 0; n < limit; n++)
        {
            if (done(game.View())) return;
            game.Tick(.125f, 0, 0);
        }
        var state = game.View();
        throw new Exception($"Unable to {purpose} at {Player(state)}. Notice {state.Notice}. Station {state.Station?.Kind}.");
    }
    static void Gather(SoloJourney game, HexCoordinates at, int item, int count)
    {
        Send(game, "gather", at);
        Wait(game, state => Stack(state.Pack, item) >= count, $"gather {count} of item {item}");
        Send(game, "stop");
    }
    static void Craft(SoloJourney game, HexCoordinates at, string recipe, int item, int count = 1, int previous = 0)
    {
        Send(game, "craft", at, recipe, count);
        Wait(game, state => state.Batch == null && Stack(state.Pack, item) > previous, $"craft {recipe}");
    }
    static void Open(SoloJourney game, string id, string kind)
    {
        var hex = Site(game, id);
        Send(game, "use", hex);
        Wait(game, state => state.Station is { } station && station.Kind == kind &&
            station.Q == hex.X && station.R == hex.Z, $"open {id}");
    }
    static void Choose(SoloJourney game, string choice) => Send(game, "crew-choice", id: choice);
    static void Board(SoloJourney game)
    {
        Send(game, "caravan-enter", Vehicle(game.View()));
        Wait(game, state => state.Caravan.Aboard, "board the caravan");
    }
    static void Fixture(SoloJourney game, string id)
    {
        Send(game, "caravan-use", id: id);
        Wait(game, state => state.Station?.Kind == id, $"reach the onboard {id}");
    }
    static void Route(SoloJourney game, string site, HexCoordinates destination)
    {
        Send(game, "caravan-route", destination, site);
        if (!game.View().Caravan.Travelling) throw new Exception($"No accepted vehicle route to {site}.");
    }
    static void Arrive(SoloJourney game, string landing = null, string mode = null) =>
        Wait(game, state => !state.Caravan.Travelling && state.Caravan.Mode == mode &&
            (landing == null || state.Voyage.NearLanding == landing), $"reach {landing ?? "the waypoint"}");
    static void Discover(SoloJourney game, string id, string action = null)
    {
        var hex = Site(game, id);
        Send(game, "discover", hex, action);
        Wait(game, state => state.Station is { Kind: "landmark" } station && station.Q == hex.X && station.R == hex.Z,
            $"survey {id}");
    }
}
