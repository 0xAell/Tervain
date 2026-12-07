using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;

namespace Tervain;

internal static class WildernessTradeChecks
{
    internal static void Run(Action<bool, string> check)
    {
        CheckFreightLanes(check);
        var game = new WildernessJourney(17392026);
        game.BeginTown();
        var stops = game.State().Trade.Stops;
        check(stops.Select(stop => stop.Id).Order().SequenceEqual(new[] { "alderreach", "beaconfall", "kilnwatch", "larkspur", "reedgate", "saltcross" }) &&
            game.State().Trade.Merchants.Length == 12, "six trading districts each have a clerk and a circulating supplier");

        var quay = stops.Single(stop => stop.Id == "alderreach");
        WalkUpAndTrade(game, quay, check);
        var emptyDeal = game.Save();
        check(game.Command("trade-sell-wood", 0, 0).Length > 0 && game.Save() == emptyDeal,
            "an unmet request cannot change either side's balance");
        Run(game, "trade-close", check: check);

        var joren = game.TownState().Sites.Single(site => site.Id == "joren");
        Run(game, "town-use", joren.Q, joren.R, check);
        Wait(game, () => game.TownState().Dialogue?.Site == "joren", check);
        Run(game, "town-charter", check: check);
        Run(game, "gather", -3, 1, check);
        Wait(game, () => game.State().Pack[0] == 5, check);
        WalkUpAndTrade(game, quay, check);
        int coinsBefore = game.TownState().Coins;
        for (int n = 0; n < 4; n++) Run(game, "trade-sell-wood", check: check);
        var supplied = game.State();
        check(supplied.Pack[0] == 1 && supplied.Town.Coins == coinsBefore + 12 &&
            supplied.Trade.Supplied.Contains("alderreach") && supplied.Trade.Receipts.Last() is { Direction: "supply", Coins: 3 },
            "the quay pays a real supply order from its treasury and remembers the delivery");
        check(supplied.Trade.Dialogue.Stock.Single(row => row.Id == "wood").Receivable == 0 &&
            game.Command("trade-sell-wood", 0, 0).Contains("filled") && game.State().Pack[0] == 1,
            "a filled requisition turns away surplus rather than taking inventory without paying");
        var beforePurchase = supplied.Trade.Dialogue.Stock.Single(row => row.Id == "reeds").Stock;
        Run(game, "trade-buy-reeds", check: check);
        var purchased = game.State();
        check(purchased.Pack[2] == 1 && purchased.Town.Coins == supplied.Town.Coins - 1 &&
            purchased.Trade.Dialogue.Stock.Single(row => row.Id == "reeds").Stock == beforePurchase - 1 &&
            purchased.Trade.Receipts.Last() is { Direction: "purchase", Quantity: 1, Coins: 1 },
            "accepting an order pays exactly, moves the goods to a pocket and decreases actual order stock");
        var departure = game.State();
        Run(game, "move", quay.Road[^10], quay.Road[^9], check);
        check(game.State().Trade.Dialogue == null && game.Command("trade-buy-reeds", 0, 0).Length > 0,
            "a new travel route closes commerce and a stale choice cannot execute");
        game = WildernessJourney.Load(game.Save());
        check(game.State().Trade.Receipts.SequenceEqual(departure.Trade.Receipts) &&
            game.State().Trade.Supplied.SequenceEqual(departure.Trade.Supplied),
            "trade receipts and relationship milestones survive reload");

        var start = new WildernessJourney(17392026);
        start.BeginTown();
        var unloaded = StagedAtStop(start, quay, onShip: false);
        WalkUpAndTrade(unloaded, quay, check);
        int fishAtOpening = unloaded.State().Trade.Dialogue.Stock.Single(row => row.Id == "fish").Stock;
        Wait(unloaded, () => Freight(unloaded).Moving, check);
        var loaded = Freight(unloaded);
        check(loaded.Carried == "fish" && !unloaded.State().Trade.Receipts.Any(row => row.Stop == quay.Id),
            "the scheduled supplier physically travels with the catch before stock changes");
        Wait(unloaded, () => unloaded.State().Trade.Receipts.Any(row => row.Stop == quay.Id), check);
        var atBerth = Freight(unloaded);
        check(atBerth.Activity == "Unloading at berth" && atBerth.Q == quay.Unloading.X && atBerth.R == quay.Unloading.Z &&
            unloaded.State().Trade.Dialogue.Stock.Single(row => row.Id == "fish").Stock == fishAtOpening + 3,
            "three fish enter the market only when the supplier reaches the berth and hands them off");

        var full = StagedAtStop(start, quay, onShip: false, fullPack: true);
        WalkUpAndTrade(full, quay, check);
        var beforeFull = full.Save();
        check(full.Command("trade-buy-reeds", 0, 0).Contains("room") && full.Save() == beforeFull,
            "rejecting a purchase into full pockets changes no stock, funds or receipts");

        var kiln = stops.Single(stop => stop.Id == "kilnwatch");
        var inland = StagedAtStop(start, kiln, onShip: false);
        WalkUpAndTrade(inland, kiln, check);
        Run(inland, "trade-buy-stone", check: check);
        check(inland.State().Pack[1] == 1 && inland.TownState().Coins == 7,
            "Kilnwatch's quarry order sells one stone for one crown");
        Run(inland, "move", 0, 0, check);
        Wait(inland, () => inland.State() is { Q: 0, R: 0, Route.Length: 0 }, check);
        WalkUpAndTrade(inland, quay, check);
        Run(inland, "trade-sell-stone", check: check);
        check(inland.State().Pack[1] == 0 && inland.TownState().Coins == 9 &&
            inland.State().Trade.Receipts.Any(row => row.Stop == kiln.Id && row.Direction == "purchase") &&
            inland.State().Trade.Receipts.Any(row => row.Stop == quay.Id && row.Direction == "supply"),
            "carrying Kilnwatch stone to the quay earns a one-crown margin between local stock and demand");

        var exchange = stops.Single(stop => stop.Id == "larkspur");
        var dyers = StagedAtStop(start, exchange, onShip: false);
        WalkUpAndTrade(dyers, exchange, check);
        check(dyers.State().Trade.Dialogue.Stock.Any(row => row.Id == "meal" && row.Offered && row.Price == 3) &&
            dyers.State().Trade.Dialogue.Stock.Any(row => row.Id == "fish" && row.Request && row.Receivable > 0),
            "Larkspur lists purchased provisions and fish requisitions independently from the quarry");

        var ship = StagedAtStop(start, quay, onShip: true, fullPack: true);
        check(ship.State().Voyage?.Form == "ship" && ship.State().Interior != null, "the trade fixture uses an actual commissioned ship at the quay");
        Run(ship, "trade-open", quay.Q, quay.R, check);
        Run(ship, "trade-sell-wood", check: check);
        check(ship.State().Cargo[0] == 1 && ship.State().Pack[0] == 30 &&
            ship.State().Trade.Supplied.Contains(quay.Id), "a moored ship supplies from its cargo rather than debiting a full personal pack");
        Run(ship, "trade-buy-reeds", check: check);
        Run(ship, "trade-buy-fish", check: check);
        check(ship.State().Voyage.Fish == 1 && ship.State().Cargo[2] == 1 && ship.State().Pack[2] == 0,
            "a moored ship can transfer both cargo supplies and fish directly to its galley locker");
        ship = WildernessJourney.Load(ship.Save());
        check(ship.State().Voyage.Fish == 1 && ship.State().Cargo.SequenceEqual(new[] { 1, 0, 1 }) &&
            ship.State().Trade.Receipts.Count(row => row.Direction is "supply" or "purchase") == 3,
            "ship cargo, provisions, funds and all three exchanges survive reload");
    }

    static void CheckFreightLanes(Action<bool, string> check)
    {
        foreach (var seed in new[] { 17392026, 7243, 42 })
        {
            var game = new WildernessJourney(seed);
            game.BeginTown();
            var stops = game.State().Trade.Stops.ToDictionary(stop => stop.Id);
            var minimum = float.PositiveInfinity;
            var serviced = new System.Collections.Generic.HashSet<string>();
            for (int tick = 0; tick <= 408; tick++)
            {
                foreach (var merchant in game.State().Trade.Merchants.Where(row => row.Id.StartsWith("freight-", StringComparison.Ordinal)))
                {
                    var stop = stops[merchant.Stop];
                    var at = new Vector2(merchant.X, merchant.Z);
                    minimum = Math.Min(minimum, Vector2.Distance(at, stop.Unloading.Center()));
                    if (stop.BerthQ is int q && stop.BerthR is int r)
                        minimum = Math.Min(minimum, Vector2.Distance(at, new HexCoordinates(q, r).Center()));
                    if (merchant.Activity == "Unloading at berth") serviced.Add(merchant.Stop);
                }
                game.Tick(.15f, 0, 0);
            }
            check(minimum >= .4f && serviced.Count == stops.Count,
                $"seed {seed} delivers at every market while leaving the passenger and service stance centers clear");
        }
    }

    static WildernessJourney StagedAtStop(WildernessJourney source, WildernessRoadStop stop, bool onShip, bool fullPack = false)
    {
        var saved = JsonSerializer.Deserialize(source.Save(), WildernessJson.Default.WildernessSave);
        var point = (onShip ? new HexCoordinates(stop.WaterQ.Value, stop.WaterR.Value) : stop.Unloading).Center();
        var town = saved.Town with { Charter = true, Plans = true, Coins = 8 };
        if (onShip) town = town with { Animals = 3, Labor = 12, Delivered = [1, 1, 1, 1] };
        var data = saved with
        {
            X = point.X, Z = point.Y, CartX = point.X, CartZ = point.Y, Mode = "parked",
            Town = town, Pack = fullPack ? [30, 0, 0] : [0, 0, 0], Cargo = onShip ? [2, 0, 0] : [0, 0, 0],
            Vessel = onShip ? new(true, "ship", 0, 0, 0, 0, 0, 0, null, null, null, null, 0, null, 0) : null,
        };
        return WildernessJourney.Load(JsonSerializer.Serialize(data, WildernessJson.Default.WildernessSave));
    }

    static WildernessTradeMerchant Freight(WildernessJourney game) =>
        game.State().Trade.Merchants.Single(merchant => merchant.Id == "freight-alderreach");

    static void WalkUpAndTrade(WildernessJourney game, WildernessRoadStop stop, Action<bool, string> check)
    {
        Run(game, "trade-open", stop.Q, stop.R, check);
        Wait(game, () => game.State().Trade.Dialogue?.Id == stop.Id, check);
    }

    static void Run(WildernessJourney game, string command, int q = 0, int r = 0, Action<bool, string> check = null)
    {
        var reason = game.Command(command, q, r);
        check(reason.Length == 0, $"{command} at {q},{r} accepted: {reason}");
    }

    static void Wait(WildernessJourney game, Func<bool> complete, Action<bool, string> check)
    {
        for (int i = 0; i < 1800 && !complete(); i++) game.Tick(.05f, 0, 0);
        check(complete(), $"trade option reaches its promised state: {game.State().Notice}");
    }
}
