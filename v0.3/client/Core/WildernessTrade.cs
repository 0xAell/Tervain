using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using BitCraft;

namespace Tervain;

internal sealed record WildernessTradeMerchant(string Id, string Name, string Stop, int Q, int R,
    float X, float Z, float Height, float Facing, string Activity, string Carried, bool Moving);
internal sealed record WildernessTradeQuote(string Id, string Name, int Stock, int Price, bool Offered, bool Request, int Receivable);
internal sealed record WildernessTradeDialogue(string Id, string Speaker, string Line,
    WildernessTownChoice[] Choices, WildernessTradeQuote[] Stock);
internal sealed record WildernessTradeReceipt(int Id, string Stop, string Line, string Item, int Quantity, int Coins,
    string Direction, int Minute);
internal sealed record WildernessTradeView(WildernessRoadStop[] Stops, WildernessTradeMerchant[] Merchants,
    WildernessTradeDialogue Dialogue, WildernessTradeReceipt[] Receipts, string[] Supplied, WildernessFreightView Contract);
internal sealed record WildernessTradeMarketSave(string Id, int[] Stock, int[] Demand, int Treasury, long LastDelivery);
internal sealed record WildernessTradeSave(WildernessTradeMarketSave[] Markets, WildernessTradeReceipt[] Receipts, int Serial, string[] Supplied = null, WildernessFreightSave Contract = null);

internal sealed partial class WildernessJourney
{
    // Orders and stocked pockets follow BitCraftPublic's trade_order_state.rs and its
    // barter_stall_order_accept.rs reducer. A stop uses local stock and a local treasury.
    const int TradeWood = 0, TradeStone = 1, TradeReeds = 2, TradeFish = 3, TradeMeals = 4;
    const int TradeTreasuryLimit = 24, TradeReceiptLimit = 14, TradeWalletLimit = 100;
    const double FreightPeriod = 58, FreightDelay = 5, UnloadingSeconds = 3.2, UnloadingHandoff = 1.1;
    static readonly string[] TradeItemIds = ["wood", "stone", "reeds", "fish", "meal"];
    static readonly string[] TradeItemNames = ["Timber", "Stone", "Reeds", "River fish", "Cooked meal"];
    static readonly int[] TradeStockLimits = [10, 10, 10, 8, 8];
    readonly record struct TradeOffer(int Item, int Price, int Start, int Delivery);
    readonly record struct TradeDemand(int Item, int Price, int Quantity);
    sealed record TradeDistrict(string Id, string Clerk, string Carrier, string Greeting,
        string Work, TradeOffer[] Offers, TradeDemand[] Demands);
    static readonly TradeDistrict[] TradeDistricts =
    [
        new("alderreach", "Nessa Pell", "Tavin Beck",
            "The boat crews bring fish up to this shed. We need sound beams and stone to keep the quay pilings from walking out again.",
            "Tavin has the upper nets. Watch the road to the sorting berth to see his catch come in.",
            [new(TradeFish, 2, 2, 3), new(TradeReeds, 1, 3, 1)],
            [new(TradeWood, 3, 4), new(TradeStone, 2, 3)]),
        new("larkspur", "Rina Ashby", "Deryn Moss",
            "If the loom shed is open, we're buying for the dyers. The road kitchens put what they can spare on this counter.",
            "Deryn brings reed from the commons and covered meals from the bakehouse. The dyers will buy fish and timber until their bins are full.",
            [new(TradeReeds, 2, 3, 3), new(TradeMeals, 3, 2, 1)],
            [new(TradeFish, 2, 3), new(TradeWood, 2, 4)]),
        new("kilnwatch", "Kester Pike", "Bera Cole",
            "Road stone is cheap here while the quarry carts are running. We'd pay more for hot dinners and dry reed to keep the kiln crew fed and warm.",
            "Bera counts the quarry stone at the weigh berth. Nobody touches it until it's on the ground and she's signed it off.",
            [new(TradeStone, 1, 4, 3), new(TradeWood, 2, 2, 1)],
            [new(TradeReeds, 3, 4), new(TradeMeals, 3, 3)]),
        new("reedgate", "Fen Brice", "Mave Holt",
            "I check the tallies at the tide gauge. The loft sells reed and bank stone as the wet harvest comes in.",
            "Mave cuts reed on the high bank, then checks stone from the old weir at our sorting berth.",
            [new(TradeReeds, 2, 3, 3), new(TradeStone, 2, 2, 1)],
            [new(TradeWood, 3, 4), new(TradeMeals, 3, 2)]),
        new("saltcross", "Ivo Darn", "Bram Ellis",
            "The salt sheds buy stone for counterweights and reed to pad the baskets. Wood and fish are on the wet side of the counter.",
            "Bram sorts the fish on the causeway and brings the good dry wood down from the pile before the flood comes back.",
            [new(TradeWood, 2, 2, 2), new(TradeFish, 1, 3, 3)],
            [new(TradeStone, 3, 4), new(TradeReeds, 2, 3)]),
        new("beaconfall", "Nera Sorn", "Cale Fen",
            "The light keeps the outer channel marked. We buy timber and reeds for the repairs and sell what the fisheries can bring in.",
            "Cale gathers the wet baskets at the harbor steps. The night crews put a fish supper in the locker when there is enough to spare.",
            [new(TradeFish, 2, 2, 3), new(TradeMeals, 3, 2, 1), new(TradeStone, 2, 2, 1)],
            [new(TradeWood, 3, 4), new(TradeReeds, 2, 4)]),
    ];
    sealed record FreightRoute(Vector2[] Points, float[] Distances, double Travel, double Offset);
    sealed class TradeMarket(WildernessRoadStop stop, TradeDistrict district, FreightRoute route)
    {
        public WildernessRoadStop Stop { get; } = stop;
        public TradeDistrict District { get; } = district;
        public FreightRoute Route { get; } = route;
        public ItemPockets Stock { get; } = new(TradeStockLimits.Length, TradeStockLimits,
            Enumerable.Range(0, TradeStockLimits.Length).ToArray());
        public int[] Demand { get; } = new int[TradeItemIds.Length];
        public int Treasury { get; set; } = TradeTreasuryLimit;
        public long LastDelivery { get; set; } = -1;
        public HexCoordinates Clerk => new(Stop.Q, Stop.R);
    }

    TradeMarket[] tradeMarkets;
    readonly List<WildernessTradeReceipt> tradeReceipts = [];
    readonly HashSet<string> suppliedStops = new(StringComparer.Ordinal);
    int tradeSerial;
    string tradeApproach, tradeSpeaker, tradeLine;
    readonly Dictionary<string, WildernessTradeMerchant> tradeClerks = new(StringComparer.Ordinal);
    WildernessTradeView stampedTrade;
    double tradeStamp = double.NaN;

    TradeMarket[] Markets()
    {
        if (tradeMarkets != null) return tradeMarkets;
        var markets = new List<TradeMarket>();
        foreach (var stop in RoadStops)
        {
            var district = TradeDistricts.FirstOrDefault(row => row.Id == stop.Id);
            if (district == null) continue;
            var route = FreightTrack(stop, Array.IndexOf(TradeDistricts, district));
            var market = new TradeMarket(stop, district, route);
            foreach (var offer in district.Offers) market.Stock.AddPartial(offer.Item, offer.Start);
            foreach (var demand in district.Demands) market.Demand[demand.Item] = demand.Quantity;
            markets.Add(market);
            tradeClerks.Add(stop.Id, TradeActor(market, $"clerk-{stop.Id}", district.Clerk, market.Clerk.Center(), 0,
                "Keeping the supply ledger", null, false));
        }
        return tradeMarkets = markets.ToArray();
    }

    FreightRoute FreightTrack(WildernessRoadStop stop, int order)
    {
        // Keep the freight track inside the reserved loading lane. Its shoulder leaves the
        // middle of the walking route and both place-to-stand markers clear for passengers.
        var road = stop.Road;
        var cells = new List<HexCoordinates>();
        for (int i = Math.Max(0, road.Length - 26) & ~1; i + 1 < road.Length; i += 2)
        {
            var hex = new HexCoordinates(road[i], road[i + 1]);
            if (cells.Count == 0 || cells[^1] != hex) cells.Add(hex);
        }
        var unloading = stop.Unloading.Center();
        Vector2? berth = stop.BerthQ is int q && stop.BerthR is int r ? new HexCoordinates(q, r).Center() : null;
        var points = FreightShoulder(cells, unloading, berth);
        var distances = new float[points.Length];
        for (int i = 1; i < points.Length; i++)
            distances[i] = distances[i - 1] + Vector2.Distance(points[i - 1], points[i]);
        var seed = new CommonRNG(unchecked(Seed + 1973 * order));
        // Keep the delivery window stable for stock already credited in an older save.
        double travel = Math.Max(2, (cells.Count - 1) * .64);
        return new(points, distances, travel, seed.Float(0, 3f) + 6 * order);
    }

    Vector2[] FreightShoulder(List<HexCoordinates> cells, Vector2 unloading, Vector2? berth)
    {
        const float shoulder = .45f, standingGap = .42f, walkingGap = .22f;
        var reserved = cells.ToHashSet();
        var centers = cells.Select(hex => hex.Center()).ToArray();

        bool NearStandingPoint(Vector2 point) =>
            Vector2.DistanceSquared(point, unloading) < standingGap * standingGap ||
            berth.HasValue && Vector2.DistanceSquared(point, berth.Value) < standingGap * standingGap;

        bool ClearPoint(Vector2 point, bool keepWalkingLane)
        {
            var hex = HexCoordinates.FromPosition(point);
            if (NearStandingPoint(point) || !reserved.Contains(hex) || RoadSolid(hex) || !terrain.Get(hex).Walkable)
                return false;
            if (terrain.Get(hex).Buildable && HeightAt(point) < 0) return false;
            if (keepWalkingLane)
                for (int i = 1; i < centers.Length; i++)
                    if (FreightLaneDistance(point, centers[i - 1], centers[i]) < walkingGap * walkingGap)
                        return false;
            return true;
        }

        bool ClearSegment(Vector2 from, Vector2 to, bool keepWalkingLane)
        {
            int steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(from, to) / .075f));
            for (int step = 0; step <= steps; step++)
                if (!ClearPoint(Vector2.Lerp(from, to, (float)step / steps), keepWalkingLane)) return false;
            return true;
        }

        Vector2[] Sides(Vector2 center, float turn, bool keepWalkingLane)
        {
            var points = new List<Vector2>(12);
            for (int i = 0; i < 12; i++)
            {
                int step = i % 2 == 0 ? i / 2 : -(i + 1) / 2;
                float angle = turn + step * MathF.PI / 6;
                var point = center + new Vector2(MathF.Cos(angle), MathF.Sin(angle)) * shoulder;
                if (ClearPoint(point, keepWalkingLane)) points.Add(point);
            }
            return points.ToArray();
        }

        var candidates = new List<Vector2[]>();
        for (int i = 0; i < centers.Length; i++)
        {
            var before = centers[Math.Max(0, i - 1)];
            var after = centers[Math.Min(centers.Length - 1, i + 1)];
            float angle = MathF.Atan2(after.Y - before.Y, after.X - before.X) + MathF.PI / 2;
            candidates.Add(Sides(centers[i], angle, true));
            if (i + 1 >= centers.Length) continue;
            // The road is wider through a tile center than at its shared hex edge.
            // Join the shoulders through actual dry points on that edge.
            var along = Vector2.Normalize(centers[i + 1] - centers[i]);
            var normal = new Vector2(-along.Y, along.X) * .25f;
            var middle = (centers[i] + centers[i + 1]) / 2;
            candidates.Add(new[] { middle + normal, middle - normal }.Where(point => ClearPoint(point, true)).ToArray());
        }

        var links = new int[candidates.Count][];
        var lengths = new int[candidates.Count][];
        for (int i = 0; i < candidates.Count; i++)
        {
            links[i] = new int[candidates[i].Length];
            lengths[i] = new int[candidates[i].Length];
            Array.Fill(links[i], -1);
            for (int current = 0; current < candidates[i].Length; current++)
            {
                lengths[i][current] = 1;
                if (i == 0) continue;
                for (int prior = 0; prior < candidates[i - 1].Length; prior++)
                {
                    int length = lengths[i - 1][prior] + 1;
                    if (length <= lengths[i][current] ||
                        !ClearSegment(candidates[i - 1][prior], candidates[i][current], true)) continue;
                    links[i][current] = prior;
                    lengths[i][current] = length;
                }
            }
        }

        if (lengths.Length > 0 && lengths[^1].Length > 0)
        {
            int length = lengths[^1].Max();
            if (length >= 3)
            {
                int last = Array.IndexOf(lengths[^1], length);
                var path = new Vector2[length];
                for (int layer = candidates.Count - 1, point = length - 1; point >= 0; layer--, point--)
                {
                    path[point] = candidates[layer][last];
                    last = links[layer][last];
                }
                return path;
            }
        }

        // A sharply turning, one-tile jetty might only have room for a local handoff.
        // Use the clear side of its reserved service hex instead of the passenger's berth.
        var stand = Sides(unloading, 0, false);
        foreach (var home in stand)
            foreach (var delivery in stand)
                if (Vector2.DistanceSquared(home, delivery) > .04f && ClearSegment(home, delivery, false))
                    return [home, delivery];
        return [stand.FirstOrDefault(unloading)];
    }

    static float FreightLaneDistance(Vector2 point, Vector2 from, Vector2 to)
    {
        var segment = to - from;
        float lengthSquared = segment.LengthSquared();
        if (lengthSquared == 0) return Vector2.DistanceSquared(point, from);
        float fraction = Math.Clamp(Vector2.Dot(point - from, segment) / lengthSquared, 0, 1);
        return Vector2.DistanceSquared(point, from + segment * fraction);
    }

    string TradeCommand(string kind, int q, int r)
    {
        if (!TownEnabled || kind?.StartsWith("trade-", StringComparison.Ordinal) != true) return null;
        if (kind == "trade-close") { CancelTradeApproach(); return ""; }
        if (kind == "trade-open")
        {
            if (!ValidAxes(q, r)) return "Choose a known trading stop.";
            var hex = new HexCoordinates(q, r);
            var destination = Markets().FirstOrDefault(market => market.Clerk == hex ||
                market.Stop.BerthQ == q && market.Stop.BerthR == r || market.Stop.WaterQ == q && market.Stop.WaterR == r);
            if (destination == null) return "Choose a trading stop on the map.";
            if (TradeInReach(destination))
            {
                CancelTravelAndWork();
                OpenTrade(destination);
                return "";
            }
            if (IsAboard) return ship ? "Moor at the marked berth before trading." : "Bring the road cabin up to the market and stop.";
            if (PlayerHex.DistanceTo(destination.Clerk) > MaxRoute) return "Travel nearer before approaching this market.";
            var path = Plan(destination.Clerk, exact: false);
            if (path == null) return "There is no clear path to that market.";
            CancelTravelAndWork();
            route = path;
            pathIndex = path.Count > 1 ? 1 : 0;
            tradeApproach = destination.Stop.Id;
            return "";
        }

        var open = Markets().FirstOrDefault(market => market.Stop.Id == tradeSpeaker);
        if (open == null || !TradeInReach(open)) return "Meet the clerk before trading.";
        if (kind == "trade-inquire")
        {
            tradeLine = open.District.Work;
            tradeStamp = double.NaN;
            return "";
        }

        if (kind.StartsWith("trade-contract-", StringComparison.Ordinal))
            return ApplyFreightAction(open, kind);

        const string buyPrefix = "trade-buy-", sellPrefix = "trade-sell-";
        bool buy = kind.StartsWith(buyPrefix, StringComparison.Ordinal);
        if (!buy && !kind.StartsWith(sellPrefix, StringComparison.Ordinal)) return "That exchange is not available.";
        int item = Array.IndexOf(TradeItemIds, kind[(buy ? buyPrefix.Length : sellPrefix.Length)..]);
        if (item < 0) return "That exchange is not available.";
        return buy ? BuyAtStop(open, item) : SupplyStop(open, item);
    }

    void CancelTradeApproach()
    {
        tradeApproach = tradeSpeaker = tradeLine = null;
        tradeStamp = double.NaN;
    }

    void OpenTrade(TradeMarket market)
    {
        tradeApproach = null;
        tradeSpeaker = market.Stop.Id;
        tradeLine = null;
        tradeStamp = double.NaN;
    }

    bool VesselTradingNow() => voyageRoute.Count == 0 && shoreRefit == null && mode != "hitched";

    bool TradeInReach(TradeMarket market)
    {
        if (!IsAboard) return StandingAt(market.Clerk) ||
            market.Stop.BerthQ is int landQ && market.Stop.BerthR is int landR && PlayerHex == new HexCoordinates(landQ, landR);
        if (!VesselTradingNow()) return false;
        if (!ship) return CartHex.DistanceTo(market.Clerk) <= 2;
        return market.Stop.WaterQ is int waterQ && market.Stop.WaterR is int waterR &&
            CartHex == new HexCoordinates(waterQ, waterR);
    }

    bool CargoForTrade(TradeMarket market)
    {
        if (!HasTownCaravan || !VesselTradingNow()) return false;
        if (IsAboard) return TradeInReach(market);
        if (!AccessCargo) return false;
        return CartHex.DistanceTo(market.Clerk) <= 3 ||
            market.Stop.WaterQ is int q && market.Stop.WaterR is int r && CartHex == new HexCoordinates(q, r);
    }

    ItemPockets[] TradePockets(TradeMarket market) => !CargoForTrade(market) ? [pack] :
        IsAboard ? [cargo, pack] : [pack, cargo];

    int CountForTrade(TradeMarket market, int item) => item switch
    {
        TradeFish => CargoForTrade(market) ? fish : 0,
        TradeMeals => CargoForTrade(market) ? meals : 0,
        _ => TradePockets(market).Sum(pockets => pockets.Count(item)),
    };

    bool RoomForTrade(TradeMarket market, int item) => item switch
    {
        TradeFish => CargoForTrade(market) && fish < 24,
        TradeMeals => CargoForTrade(market) && meals < 24,
        _ => TradePockets(market).Any(pockets => pockets.RoomFor(item) > 0),
    };

    static string CrownPrice(int amount) => amount == 1 ? "1 crown" : $"{amount} crowns";

    string BuyBlock(TradeMarket market, TradeOffer offer)
    {
        if (!CoastalMarketOpen(market)) return "The sea market opens when the beacon is lit.";
        if (market.Stock.Count(offer.Item) <= 0) return "Sold out. Wait for the next delivery.";
        if (townCoins < offer.Price) return $"Need {CrownPrice(offer.Price)}.";
        if (offer.Item >= TradeFish && !CargoForTrade(market)) return "Bring your stopped travel home to the berth for fresh provisions.";
        if (!RoomForTrade(market, offer.Item)) return "There is no room in any nearby hold.";
        return "";
    }

    string SupplyBlock(TradeMarket market, TradeDemand demand)
    {
        if (!CoastalMarketOpen(market)) return "The sea market opens when the beacon is lit.";
        if (market.Demand[demand.Item] == 0) return "This supply order is filled for now.";
        if (market.Treasury < demand.Price) return "The clerk is waiting on another payment.";
        if (townCoins > TradeWalletLimit - demand.Price) return "Spend a few crowns before taking payment.";
        if (demand.Item >= TradeFish && !CargoForTrade(market)) return "Bring your stopped travel home to deliver provisions.";
        if (CountForTrade(market, demand.Item) <= 0) return $"Bring {TradeItemNames[demand.Item].ToLowerInvariant()} to the market.";
        return "";
    }

    string BuyAtStop(TradeMarket market, int item)
    {
        var offer = market.District.Offers.FirstOrDefault(row => row.Item == item);
        if (offer.Price == 0) return "The clerk does not sell that item.";
        var block = BuyBlock(market, offer);
        if (block.Length > 0) return block;

        // Validate both sides and destination capacity first. A rejected order leaves every pocket unchanged.
        string destination = "in your provision locker";
        if (item == TradeFish) fish++;
        else if (item == TradeMeals) meals++;
        else
        {
            var pockets = TradePockets(market).First(inventory => inventory.RoomFor(item) > 0);
            pockets.AddPartial(item, 1);
            destination = pockets == cargo ? "in your cargo" : "in your pack";
        }
        market.Stock.Remove(item, 1);
        townCoins -= offer.Price;
        market.Treasury = Math.Min(TradeTreasuryLimit, market.Treasury + offer.Price);
        var line = $"Bought {TradeItemNames[item].ToLowerInvariant()} for {CrownPrice(offer.Price)}. It's {destination}.";
        TradeRecord(market, line, item, 1, offer.Price, "purchase");
        tradeLine = line;
        return "";
    }

    string SupplyStop(TradeMarket market, int item)
    {
        var demand = market.District.Demands.FirstOrDefault(row => row.Item == item);
        if (demand.Price == 0) return "No one here has requested that good.";
        var block = SupplyBlock(market, demand);
        if (block.Length > 0) return block;
        if (item == TradeFish) fish--;
        else if (item == TradeMeals) meals--;
        else TradePockets(market).First(inventory => inventory.Count(item) > 0).Remove(item, 1);
        market.Demand[item]--;
        market.Treasury -= demand.Price;
        townCoins += demand.Price;
        var line = $"Delivered {TradeItemNames[item].ToLowerInvariant()} at {market.Stop.Name}. Received {CrownPrice(demand.Price)}.";
        TradeRecord(market, line, item, 1, demand.Price, "supply");
        suppliedStops.Add(market.Stop.Id);
        NoteCrewDelivery(market.Stop.Id);
        tradeLine = line;
        Announce(line);
        return "";
    }

    void TradeRecord(TradeMarket market, string text, int item, int quantity, int coins, string direction) =>
        RecordTradeReceipt(market, text, TradeItemIds[item], quantity, coins, direction);

    WildernessTradeReceipt RecordTradeReceipt(TradeMarket market, string text, string item, int quantity, int coins, string direction)
    {
        var receipt = new WildernessTradeReceipt(++tradeSerial, market.Stop.Id, text, item, quantity, coins, direction,
            (int)Math.Clamp(Math.Floor(time), 0, int.MaxValue));
        if (tradeReceipts.Count >= TradeReceiptLimit)
        {
            int freight = tradeReceipts.FindIndex(row => row.Direction == "freight");
            if (freight < 0 && direction == "freight") return receipt;
            tradeReceipts.RemoveAt(Math.Max(0, freight));
        }
        tradeReceipts.Add(receipt);
        tradeStamp = double.NaN;
        return receipt;
    }

    static long FreightDeliveryCycle(TradeMarket market, double clock)
    {
        var route = market.Route;
        double arrival = FreightDelay + route.Travel + route.Offset + UnloadingHandoff;
        return (long)Math.Floor(Math.Clamp(clock - arrival, -FreightPeriod, 1e12) / FreightPeriod);
    }

    void TickTrade(float dt)
    {
        if (!TownEnabled) return;
        TickFreight();
        var markets = Markets();
        if (tradeApproach != null && route.Count == 0)
        {
            var target = markets.FirstOrDefault(market => market.Stop.Id == tradeApproach);
            if (target != null && TradeInReach(target)) OpenTrade(target);
            else CancelTradeApproach();
        }
        if (tradeSpeaker != null)
        {
            var speaker = markets.FirstOrDefault(market => market.Stop.Id == tradeSpeaker);
            if (speaker == null || !TradeInReach(speaker)) CancelTradeApproach();
        }
        foreach (var market in markets)
        {
            long cycle = FreightDeliveryCycle(market, time);
            if (cycle <= market.LastDelivery) continue;
            long cycles = cycle - market.LastDelivery;
            market.LastDelivery = cycle;
            foreach (var offer in market.District.Offers)
            {
                int amount = market.Stock.AddPartial(offer.Item, (int)Math.Min(TradeStockLimits[offer.Item], cycles * offer.Delivery));
                if (amount <= 0) continue;
                var line = $"{market.District.Carrier} unloaded {amount} {TradeItemNames[offer.Item].ToLowerInvariant()} at {market.Stop.Name}.";
                TradeRecord(market, line, offer.Item, amount, 0, "freight");
            }
            // Workshop crews consume delivered supplies while the carrier is out. Further pay comes
            // from the next supply fund, with the same finite purse limit as an ordinary sale.
            foreach (var demand in market.District.Demands)
                market.Demand[demand.Item] = (int)Math.Min(demand.Quantity, market.Demand[demand.Item] + cycles);
            market.Treasury = (int)Math.Min(TradeTreasuryLimit, market.Treasury + cycles * 3);
        }
    }

    WildernessTradeMerchant TradeActor(TradeMarket market, string id, string name, Vector2 point, float facing,
        string activity, string carried, bool moving)
    {
        var hex = HexCoordinates.FromPosition(point);
        return new(id, name, market.Stop.Id, hex.X, hex.Z, point.X, point.Y, HeightAt(point), facing, activity, carried, moving);
    }

    WildernessTradeMerchant FreightActor(TradeMarket market)
    {
        var route = market.Route;
        double phase = ((time - route.Offset) % FreightPeriod + FreightPeriod) % FreightPeriod - FreightDelay;
        bool outward = phase >= 0 && phase < route.Travel;
        bool unloading = phase >= route.Travel && phase < route.Travel + UnloadingSeconds;
        double afterBerth = phase - route.Travel - UnloadingSeconds;
        bool returning = afterBerth >= 0 && afterBerth < route.Travel;
        var distance = outward ? phase / route.Travel : unloading ? 1 : returning ? 1 - afterBerth / route.Travel : 0;
        float progress = (float)Math.Clamp(distance, 0, 1) * route.Distances[^1];
        int i = 0;
        while (i + 2 < route.Distances.Length && route.Distances[i + 1] < progress) i++;
        int next = Math.Min(i + 1, route.Points.Length - 1);
        var from = route.Points[i];
        var to = route.Points[next];
        float length = route.Distances[next] - route.Distances[i];
        var position = length > 0 ? Vector2.Lerp(from, to, (progress - route.Distances[i]) / length) : from;
        var direction = returning ? from - to : to - from;
        var facing = MathF.Atan2(direction.X, direction.Y);
        string activity = outward ? "Hauling supplies" : unloading ? "Unloading at berth" :
            returning ? "Returning to source" : "Waiting for the next load";
        string carried = outward || unloading && phase < route.Travel + UnloadingHandoff ? TradeItemIds[market.District.Offers[0].Item] : null;
        return TradeActor(market, $"freight-{market.Stop.Id}", market.District.Carrier, position, facing,
            activity, carried, outward || returning);
    }

    WildernessTradeDialogue TradeDialogue(TradeMarket market)
    {
        var choices = new List<WildernessTownChoice>();
        var quotes = new List<WildernessTradeQuote>();
        if (FreightChoice(market) is { } freight) choices.Add(freight);
        choices.AddRange(OffshoreClerkChoices(market.Stop.Id));
        foreach (var offer in CoastalMarketOpen(market) ? market.District.Offers : [])
        {
            int stock = market.Stock.Count(offer.Item);
            choices.Add(new("trade-buy-" + TradeItemIds[offer.Item],
                $"Buy {TradeItemNames[offer.Item].ToLowerInvariant()} · {CrownPrice(offer.Price)}",
                $"{stock} in stock", BuyBlock(market, offer)));
            quotes.Add(new(TradeItemIds[offer.Item], TradeItemNames[offer.Item], stock, offer.Price, true, false, 0));
        }
        foreach (var demand in CoastalMarketOpen(market) ? market.District.Demands : [])
        {
            int wanted = market.Demand[demand.Item];
            choices.Add(new("trade-sell-" + TradeItemIds[demand.Item],
                $"Deliver {TradeItemNames[demand.Item].ToLowerInvariant()} · {CrownPrice(demand.Price)}",
                $"{wanted} requested", SupplyBlock(market, demand)));
            quotes.Add(new(TradeItemIds[demand.Item], TradeItemNames[demand.Item], 0, demand.Price, false, true, wanted));
        }
        choices.Add(new("trade-inquire", "Ask what the stop needs", "Learn who works here and where the supplies come from."));
        return new(market.Stop.Id, market.District.Clerk, tradeLine ?? OffshoreClerkLine(market.Stop.Id) ?? FreightClerkLine(market) ?? market.District.Greeting, choices.ToArray(), quotes.ToArray());
    }

    WildernessTradeView TradeView()
    {
        if (!TownEnabled) return null;
        if (tradeStamp == time) return stampedTrade;
        tradeStamp = time;
        var markets = Markets();
        var open = markets.FirstOrDefault(market => market.Stop.Id == tradeSpeaker);
        var merchants = new WildernessTradeMerchant[markets.Length * 2];
        for (int i = 0; i < markets.Length; i++)
        {
            merchants[i * 2] = tradeClerks[markets[i].Stop.Id];
            merchants[i * 2 + 1] = FreightActor(markets[i]);
        }
        return stampedTrade = new(RoadStops, merchants, open == null ? null : TradeDialogue(open), tradeReceipts.ToArray(), suppliedStops.Order().ToArray(), FreightView(open));
    }

    WildernessTradeSave SaveTrade()
    {
        if (!TownEnabled) return null;
        return new(Markets().Select(market => new WildernessTradeMarketSave(market.Stop.Id,
            Enumerable.Range(0, TradeItemIds.Length).Select(market.Stock.Count).ToArray(), (int[])market.Demand.Clone(),
            market.Treasury, market.LastDelivery)).ToArray(), tradeReceipts.ToArray(), tradeSerial, suppliedStops.Order().ToArray(), SaveFreight());
    }

    void RestoreTrade(WildernessTradeSave data)
    {
        if (!TownEnabled || data == null) return;
        var markets = Markets();
        foreach (var market in markets)
        {
            var saved = data.Markets?.FirstOrDefault(row => row?.Id == market.Stop.Id);
            if (saved == null) continue;
            market.Stock.Clear();
            foreach (var offer in market.District.Offers)
            {
                int held = offer.Item < (saved.Stock?.Length ?? 0) ? saved.Stock[offer.Item] : 0;
                market.Stock.AddPartial(offer.Item, Math.Clamp(held, 0, TradeStockLimits[offer.Item]));
            }
            foreach (var demand in market.District.Demands)
            {
                int remaining = demand.Item < (saved.Demand?.Length ?? 0) ? saved.Demand[demand.Item] : demand.Quantity;
                market.Demand[demand.Item] = Math.Clamp(remaining, 0, demand.Quantity);
            }
            market.Treasury = Math.Clamp(saved.Treasury, 0, TradeTreasuryLimit);
            market.LastDelivery = Math.Clamp(saved.LastDelivery, -1, FreightDeliveryCycle(market, time));
        }
        foreach (var receipt in (data.Receipts ?? []).TakeLast(TradeReceiptLimit))
            if (receipt is { Id: > 0 and < int.MaxValue - TradeReceiptLimit } && markets.Any(market => market.Stop.Id == receipt.Stop) &&
                receipt.Direction is "purchase" or "supply" or "freight" or "contract")
                tradeReceipts.Add(receipt);
        foreach (var stop in data.Supplied ?? tradeReceipts.Where(receipt => receipt.Direction == "supply").Select(receipt => receipt.Stop).ToArray())
            if (markets.Any(market => market.Stop.Id == stop)) suppliedStops.Add(stop);
        tradeSerial = Math.Max(Math.Clamp(data.Serial, 0, int.MaxValue - 200), tradeReceipts.Select(receipt => receipt.Id).DefaultIfEmpty().Max());
        RestoreFreight(data.Contract);
    }
}
