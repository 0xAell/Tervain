using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;

internal static class LivingValeChecks
{
    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);
    static Journey Restore(Save save) => Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    static ValeLivingView Read(Journey game) => JsonSerializer.Deserialize(game.ReadLivingVale(), LivingValeDisplayContext.Default.ValeLivingView);
    static ValeLivingGood Good(ValeLivingView view, string id) => view.Goods.Single(good => good.Id == id);
    static ValeLivingActor Actor(ValeLivingView view, string id) => view.Actors.Single(actor => actor.Id == id);

    static Journey At(double time, bool market = false, bool bell = false)
    {
        var original = Snapshot(new Journey());
        var point = market ? Vale.Sites[34].Approach : Vale.Arrival;
        return Restore(original with
        {
            X = point.X, Z = point.Y, Hp = 8, Built = bell, Bell = bell, GuardDown = bell,
            ResidentClock = original.ResidentClock with { Hours = time },
            World = new SavedWorld([new("wood", 9)], [], []), LivingVale = null,
        });
    }

    static Journey Advance(Journey game, double hour)
    {
        var save = Snapshot(game);
        return Restore(save with { ResidentClock = save.ResidentClock with { Hours = hour } });
    }

    static void CheckMarketTraffic(bool repaired, Action<bool, string> check)
    {
        // Use the live clock and the public cast view, including normal route-cache invalidation.
        var game = Advance(At(12, bell: repaired), 24);
        var market = Vale.Sites[Journey.LivingMarketSite];
        ValeLivingActor[] previous = [];
        int peakShoppers = 0;
        float closestIdlePair = float.MaxValue, longestStep = 0;
        bool standable = true, pilgrimEntered = false, courierEntered = false, pilgrimCrossed = false;
        for (int minute = 0; minute < 1440; minute++)
        {
            var people = Read(game).Actors;
            int visitors = 0;
            for (int i = 0; i < people.Length; i++)
            {
                var actor = people[i];
                if (!actor.Visible) continue;
                var feet = new Vector2(actor.X, actor.Z);
                standable &= float.IsFinite(game.LivingStep(feet, feet));
                if (Vector2.Distance(feet, market.At) < 2.3f) visitors++;
                pilgrimCrossed |= actor.Id == "pilgrim" && actor.X > 10;
                if (previous.Length > 0 && previous[i].Visible)
                    longestStep = Math.Max(longestStep, Vector2.Distance(feet, new(previous[i].X, previous[i].Z)));
                else if (actor.X < -18)
                {
                    pilgrimEntered |= actor.Id == "pilgrim";
                    courierEntered |= actor.Id == "runner";
                }
                if (actor.Moving) continue;
                foreach (var neighbor in people.Take(i).Where(person => person.Visible && !person.Moving))
                    closestIdlePair = Math.Min(closestIdlePair, Vector2.Distance(feet, new(neighbor.X, neighbor.Z)));
            }
            peakShoppers = Math.Max(peakShoppers, visitors);
            previous = people;
            for (int tenth = 0; tenth < 10; tenth++) game.AdvanceResidentCombatClock();
        }
        string crossing = repaired ? "repaired" : "broken";
        check(peakShoppers <= 3 && closestIdlePair >= .80f,
            $"a full day with the {crossing} crossing keeps the counter clear (peak {peakShoppers}) and leaves standing room ({closestIdlePair:F2} m)");
        check(standable && longestStep < 1.5f && pilgrimEntered && courierEntered && pilgrimCrossed == repaired,
            $"every visible errand on the {crossing} crossing stays on walkable ground without teleporting (longest one-minute step {longestStep:F2} m), and travelers enter by road");
    }

    static void CheckBlockedDelivery(Action<bool, string> check)
    {
        var before = Snapshot(At(8));
        var blocked = Restore(before with { X = -14.62f, Z = 2.15f });
        blocked = Advance(blocked, 8 + 5d / 60);
        var atBerth = Read(blocked);
        check(Good(atBerth, "rabbit").Stock == 0 && Actor(atBerth, "hunter") is { Carry: "rabbit", CarryCount: 3 } &&
            !atBerth.Events.Any(e => e.Actor == "hunter" && e.Kind == "delivery"),
            "a blocked stall delivery stays in Sorel’s hands instead of appearing in the inventory");
        var saved = Snapshot(blocked);
        var resumed = Restore(saved);
        check(Good(Read(resumed), "rabbit").Stock == 0, "a pending rabbit delivery survives save and reload");
        var cleared = Restore(saved with { X = -11.4f, Z = 2.4f });
        var delivered = Read(Advance(cleared, 8 + 6d / 60));
        check(Good(delivered, "rabbit").Stock == 3 && delivered.Events.Count(e => e.Actor == "hunter" && e.Kind == "delivery") == 1,
            "clearing the delivery berth allows exactly one handoff");
        var legacy = Restore(saved with {
            X = -11.4f, Z = 2.4f,
            LivingVale = saved.LivingVale with { PendingHunterDelivery = 484, PendingDeliveries = null, PendingHandoffs = null },
        });
        check(Good(Read(Advance(legacy, 8 + 6d / 60)), "rabbit").Stock == 3,
            "a save with the old pending hunter field still delivers the catch");
        var missed = Read(Advance(resumed, 8 + 13d / 60));
        check(Good(missed, "rabbit").Stock == 0 && missed.Events.Any(e => e.Actor == "hunter" && e.Kind == "delivery-missed") &&
            Actor(missed, "hunter").CarryCount == 3,
            "Sorel leaves with the catch if the berth remains blocked through his service window");
    }

    static void CheckSupplierBerths(Action<bool, string> check)
    {
        foreach (var (id, good, due, x, z) in new (string, string, int, float, float)[] {
            ("baker", "bread", 462, -14.62f, 2.15f),
            ("runner", "stone", 503, -11.15f, 2.52f),
            ("herbalist", "herbs", 560, -14.62f, 2.15f),
        })
        {
            var original = Snapshot(At((due - 2) / 60d, bell: id == "runner"));
            var blocked = Restore(original with {
                X = x, Z = z,
                Town = original.Town with { WaystationReached = id == "runner" },
                Campaign = original.Campaign with { Evidence = 7, Allocation = "rotation" },
            });
            var before = Read(blocked);
            int stock = Good(before, good).Stock;
            var waiting = Advance(blocked, (due + 1.2) / 60d);
            var atBerth = Read(waiting);
            int bundle = Actor(atBerth, id).CarryCount;
            check(Good(atBerth, good).Stock == stock && bundle > 0 && Actor(atBerth, id).Carry == good,
                $"{id} keeps the shipment while the berth is blocked");
            var cleared = Restore(Snapshot(waiting) with { X = -9, Z = 2 });
            var delivered = Read(Advance(cleared, (due + 2.2) / 60d));
            check(delivered.Events.Count(e => e.Actor == id && e.Kind == "delivery" && e.Good == good) == 1 &&
                Good(delivered, good).Stock > stock && Actor(delivered, id).CarryCount == 0,
                $"{id} completes one delivery after the space clears and drops the carried shipment");
        }
    }

    static void CheckShopperQueues(Action<bool, string> check)
    {
        foreach (var (buyer, due) in new[] { ("pilgrim", 514), ("child", 672) })
        {
            var original = Snapshot(At((due - 2) / 60d));
            var blocked = Restore(original with { X = -13.25f, Z = 3.25f });
            int stock = Good(Read(blocked), "bread").Stock;
            var waiting = Advance(blocked, (due + 1.2) / 60d);
            var atCounter = Read(waiting);
            check(Good(atCounter, "bread").Stock == stock &&
                Actor(atCounter, buyer).Activity.Contains("Waiting for room") &&
                !atCounter.Events.Any(e => e.Actor == buyer && e.Kind == "purchase"),
                $"{buyer} waits for room without buying early");
            var save = Snapshot(waiting);
            var cleared = Restore(save with { X = -9, Z = 3.25f });
            var purchased = Read(Advance(cleared, (due + 2.2) / 60d));
            check(Good(purchased, "bread").Stock == stock - 1 &&
                purchased.Events.Count(e => e.Actor == buyer && e.Kind == "purchase") == 1,
                $"{buyer} completes the purchase once after the counter clears");
            var missed = Read(Advance(Restore(save), (due + 9.2) / 60d));
            check(Good(missed, "bread").Stock == stock && Actor(missed, buyer).CarryCount == 0 &&
                missed.Events.Any(e => e.Actor == buyer && e.Kind == "purchase-missed"),
                $"{buyer} leaves empty-handed when the counter stays blocked");
        }
    }

    static void CheckWeaverExchange(Action<bool, string> check)
    {
        var original = Snapshot(At(13 + 50d / 60));
        var blocked = Restore(original with { X = -14.62f, Z = 2.15f });
        var before = Read(blocked);
        int cloth = Good(before, "cloth").Stock, rabbits = Good(before, "rabbit").Stock;
        var waiting = Advance(blocked, 13 + 54d / 60);
        var queued = Read(waiting);
        check(Good(queued, "cloth").Stock == cloth && Good(queued, "rabbit").Stock == rabbits &&
            Actor(queued, "weaver") is { Carry: "cloth", CarryCount: 1 },
            "Siva keeps the cloth and neither stock changes while the counter is blocked");
        var save = Snapshot(waiting);
        var cleared = Restore(save with { X = -9, Z = 2 });
        var exchanged = Read(Advance(cleared, 13 + 56d / 60));
        var transfers = exchanged.Events.Where(e => e.Actor == "weaver" && e.Kind is "delivery" or "purchase").ToArray();
        check(transfers.Length == 2 && transfers[0].Hour == transfers[1].Hour &&
            Good(exchanged, "cloth").Stock == cloth + 1 && Good(exchanged, "rabbit").Stock == rabbits - 1 &&
            Actor(exchanged, "weaver") is { Carry: "rabbit", CarryCount: 1 },
            "the cloth sale and rabbit purchase book together once and Siva visibly receives the food");
        var oldMarket = original.LivingVale;
        int[] oldStock = (int[])oldMarket.Stock.Clone();
        oldStock[3]++;
        var legacy = Restore(original with {
            LivingVale = oldMarket with {
                Stock = oldStock,
                Events = [.. oldMarket.Events, new(823, "delivery", "weaver", "cloth", 1, "Siva sold a bolt.")],
            },
        });
        var legacyResult = Read(Advance(legacy, 13 + 56d / 60));
        check(Good(legacyResult, "cloth").Stock == cloth + 1 && Good(legacyResult, "rabbit").Stock == rabbits - 1 &&
            legacyResult.Events.Count(e => e.Actor == "weaver" && e.Kind == "delivery") == 1,
            "an older save with the bolt already sold buys the rabbit without selling a second bolt");
        var expired = Read(Advance(Restore(save), 14 + 1d / 60));
        check(Good(expired, "cloth").Stock == cloth && Good(expired, "rabbit").Stock == rabbits &&
            Actor(expired, "weaver") is { Carry: "cloth", CarryCount: 1 },
            "Siva walks home with unsold cloth if the counter never clears");
    }

    static void CheckBlockedCommonLoaf(Action<bool, string> check)
    {
        var before = Snapshot(At(13 + 21d / 60));
        var blocked = Restore(before with { X = -13.25f, Z = 3.25f });
        int stock = Good(Read(blocked), "bread").Stock;
        var waiting = Advance(blocked, 13 + 25d / 60);
        var queued = Read(waiting);
        check(queued.CommonLoafReserved && Good(queued, "bread").Stock == stock &&
            Actor(queued, "wayfarer") is { CarryCount: 0, Activity: "Waiting to collect the reserved loaf" },
            "Ruth waits at the blocked counter while the common loaf stays reserved");
        var saved = Snapshot(waiting);
        var cleared = Restore(saved with { X = -9, Z = 3.25f });
        var delivered = Read(Advance(cleared, 13 + 27d / 60));
        check(!delivered.CommonLoafReserved && Good(delivered, "bread").Stock == stock &&
            Actor(delivered, "wayfarer") is { Carry: "bread", CarryCount: 1, Condition: "Relieved" } &&
            delivered.Events.Count(e => e.Actor == "wayfarer" && e.Kind == "gift") == 1,
            "Ruth collects the existing reserved loaf once after reload and clearing the counter");
        var observed = Restore(saved with { X = -9, Z = 3.25f });
        observed.ObserveMarketArrivals("trader,child");
        var beforeArrival = Read(observed);
        check(beforeArrival.CommonLoafReserved && !beforeArrival.Events.Any(e => e.Kind == "gift"),
            "a clear counter and a different shopper do not complete Ruth’s handoff");
        observed.ObserveMarketArrivals("wayfarer");
        var unattended = Read(observed);
        check(unattended.CommonLoafReserved && !unattended.VendorAtCounter && !unattended.Events.Any(e => e.Kind == "gift"),
            "an arrived shopper keeps waiting if Nella is away from the counter");
        observed.ObserveMarketArrivals("wayfarer,trader");
        check(Read(observed).Events.Count(e => e.Actor == "wayfarer" && e.Kind == "gift") == 1 &&
            Read(observed).Events.Count(e => e.Actor == "wayfarer" && e.Kind == "gift") == 1,
            "Ruth’s observed arrival completes the pending handoff once without waiting another market minute");
        var expired = Read(Advance(Restore(saved), 13 + 34d / 60));
        check(!expired.CommonLoafReserved && Good(expired, "bread").Stock == stock + 1 &&
            Actor(expired, "wayfarer").CarryCount == 0 && expired.Events.Count(e => e.Kind == "gift-returned") == 1 &&
            !expired.Events.Any(e => e.Kind == "gift"),
            "a missed collection returns the reserved loaf to stock once and sends Ruth home without it");
    }

    internal static void Run(Action<bool, string> check)
    {
        CheckBlockedDelivery(check);
        CheckSupplierBerths(check);
        CheckShopperQueues(check);
        CheckWeaverExchange(check);
        CheckBlockedCommonLoaf(check);
        CheckMarketTraffic(false, check);
        CheckMarketTraffic(true, check);
        var pursuit = At(8);
        check(pursuit.ApproachNeighbor(new(-13.25f, 3.25f), retarget: false) && pursuit.Planned > 0,
            "approaching a resident uses a walkable destination inside speaking range");
        var firstApproach = pursuit.Destination;
        var stillInEarshot = Vector2.Lerp(firstApproach, new(-13.25f, 3.25f), .85f);
        check(pursuit.ApproachNeighbor(stillInEarshot, retarget: true) && pursuit.Destination == firstApproach,
            "a moving neighbor who can still hear from the walking destination does not restart the route");
        check(pursuit.ApproachNeighbor(new(-16.15f, 3.55f), retarget: true) && pursuit.Destination != firstApproach,
            "a moving resident can change the endpoint of an existing approach");
        var movingApproach = pursuit.Destination;
        check(!pursuit.ApproachNeighbor(new(200, 200), retarget: true) && pursuit.Destination == movingApproach,
            "a failed replan leaves the current approach intact");
        var opening = Read(new Journey());
        check(opening.MarketOpen && Actor(opening, "trader").Visible && Good(opening, "herbs").Stock == 2 &&
            opening.Actors.Select(actor => actor.People).Distinct().Count() >= 5,
            "Westbank opens with a staffed market, available stock and a mixed cast");
        check(!Good(opening, "herbs").CanBarter, "the player cannot trade with the open stall from a distance");

        var midmorning = Read(At(10.5));
        bool LookingAt(string id, int site)
        {
            var person = Actor(midmorning, id);
            var direction = Vector2.Normalize(Vale.Sites[site].At - new Vector2(person.X, person.Z));
            return !person.Moving && Vector2.Dot(new(MathF.Sin(person.Yaw), MathF.Cos(person.Yaw)), direction) > .99f;
        }
        check(LookingAt("runner", 7) && LookingAt("pilgrim", 33) && LookingAt("trader", Journey.LivingMarketSite),
            "the courier reads the board, the pilgrim faces the shrine and the keeper attends the counter");

        var waiting = At(17.1, market: true);
        check(waiting.WaitAtLivingMarket() && Math.Abs(Read(waiting).Hour - 18.1) < .001 && !Read(waiting).MarketOpen &&
            !new Journey().WaitAtLivingMarket(), "waiting at a reachable stall advances the common clock and crosses closing time");

        var waitingOnLoaf = At(13 + 25d / 60, market: true);
        waitingOnLoaf.ObserveMarketArrivals("");
        check(Read(waitingOnLoaf).CommonLoafReserved && waitingOnLoaf.WaitAtLivingMarket(),
            "waiting starts with Ruth’s loaf still reserved and the visible counter unattended");
        var afterLoafWait = Read(waitingOnLoaf);
        check(!afterLoafWait.CommonLoafReserved && afterLoafWait.Events.Count(e => e.Kind == "gift") == 1 &&
            afterLoafWait.Events.Single(e => e.Kind == "gift").Hour < 13 + 32d / 60 &&
            !afterLoafWait.Events.Any(e => e.Kind == "gift-returned"),
            "a wait resolves Ruth’s pending visit before her departure, even without a live arrival report");

        var waitingOnMarket = At(7 + 40d / 60, market: true);
        waitingOnMarket.ObserveMarketArrivals("");
        check(waitingOnMarket.WaitAtLivingMarket() && Read(waitingOnMarket).Events.Any(e =>
            e.Actor == "pilgrim" && e.Kind == "purchase" && Math.Abs(e.Hour - (8 + 34d / 60)) < .001),
            "a visit near the end of a wait uses its scheduled time without waiting for foreground movement");

        var overnight = At(22, market: true);
        check(overnight.WaitAtLivingMarket(true) && Read(overnight) is { MarketOpen: true, Day: 2 } atOpen &&
            Math.Abs(atOpen.Hour - (7 + 25d / 60)) < .001 &&
            atOpen.Events.Any(e => e.Kind == "bake" && e.Hour >= 24) && !overnight.WaitAtLivingMarket(true),
            "waiting for opening stops at the next morning’s market bell and simulates the oven’s overnight work");

        const int bakeDay = 48;
        var beforeBake = At(bakeDay + 7.40);
        var cooling = Advance(beforeBake, bakeDay + 7 + 26d / 60);
        var coolingView = Read(cooling);
        check(coolingView.OvenTrayLoaves == 6 && Actor(coolingView, "baker") is { CarryCount: 0, Moving: false },
            "the full batch sits at the oven before Merrit loads it for the market");
        var onTheWay = Advance(cooling, bakeDay + 7.50);
        check(Read(onTheWay).OvenTrayLoaves == 0, "the tray empties when the baker leaves with the loaves");
        var baker = Actor(Read(onTheWay), "baker");
        var oven = Read(Advance(onTheWay, bakeDay + 7.75));
        check(baker is { Carry: "bread", CarryCount: 6, Moving: true } && Good(Read(onTheWay), "bread").Stock == 0 &&
            Read(onTheWay).Grain == Read(beforeBake).Grain - 3 && Read(onTheWay).Fuel == Read(beforeBake).Fuel - 2 &&
            Good(oven, "bread").Stock == baker.CarryCount && oven.Grain == Read(onTheWay).Grain && oven.Fuel == Read(onTheWay).Fuel,
            "Merrit bakes, carries and sells the same batch while the oven pays for it once");
        var legacyBake = Snapshot(beforeBake);
        var restoredBake = Read(Restore(legacyBake with { ResidentClock = legacyBake.ResidentClock with { Hours = bakeDay + 7.50 },
            LivingVale = legacyBake.LivingVale with { ThroughMinute = bakeDay * 60 + 450 } }));
        check(Actor(restoredBake, "baker").CarryCount == 6 && restoredBake.Grain == Read(onTheWay).Grain,
            "baking and carrying also line up when upgrading in the middle of the baker’s morning walk");

        var morning = At(7.85, market: true);
        var bringing = Read(morning);
        var hunter = Actor(bringing, "hunter");
        check(hunter is { Moving: true, Carry: "rabbit", CarryCount: 3 } &&
            Vale.CanStand(new Vector2(hunter.X, hunter.Z), false),
            "the hunter visibly carries three rabbits over a legal walking route before delivery");
        var delivered = Advance(morning, 8.20);
        var atStall = Read(delivered);
        check(Good(atStall, "rabbit").Stock == 3 && Actor(atStall, "hunter").CarryCount == 0 &&
            atStall.Events.Any(e => e is { Kind: "delivery", Actor: "hunter", Good: "rabbit", Quantity: 3 }),
            "the hunter unloads real stock at the same time the visible load leaves their hands");

        var afterPurchases = Advance(delivered, 14.0);
        var afternoon = Read(afterPurchases);
        check(afternoon.Events.Count(e => e.Kind == "purchase") == 3 &&
            Good(afternoon, "bread").Stock == Good(atStall, "bread").Stock - 3 && Good(afternoon, "rabbit").Stock == 2 &&
            Actor(afternoon, "wayfarer").Condition == "Relieved",
            "three separate households deplete real goods and the common loaf changes Ruth’s condition");
        var beforeLoaf = Advance(delivered, 13 + 12d / 60);
        var afterReserve = Advance(beforeLoaf, 13 + 14d / 60);
        var afterCollection = Advance(afterReserve, 13 + 24d / 60);
        check(!Read(beforeLoaf).CommonLoafReserved && Read(afterReserve).CommonLoafReserved && !Read(afterCollection).CommonLoafReserved &&
            Good(Read(afterReserve), "bread").Stock == Good(Read(beforeLoaf), "bread").Stock - 1 &&
            Good(Read(afterCollection), "bread").Stock == Good(Read(afterReserve), "bread").Stock &&
            Actor(Read(afterCollection), "wayfarer") is { Carry: "bread", CarryCount: 1 } &&
            Read(afterCollection).Events.Count(e => e.Kind == "gift") == 1,
            "Merrit reserves one loaf from the counter and Ruth collects the same loaf without reducing stock again");
        var oldPickup = Restore(Snapshot(beforeLoaf) with { ResidentClock = Snapshot(beforeLoaf).ResidentClock with { Hours = 13.30 },
            LivingVale = Snapshot(beforeLoaf).LivingVale with { ThroughMinute = 798 } });
        var migratedLoaf = Read(Advance(oldPickup, 13.40));
        check(migratedLoaf.Events.Count(e => e.Kind == "gift") == 1 &&
            Good(migratedLoaf, "bread").Stock == Good(Read(beforeLoaf), "bread").Stock - 1,
            "a save made during the common loaf errand still gives Ruth one loaf after upgrading");
        check(afternoon.Events.Any(e => e.Kind == "rent" && e.Actor == "landlord") &&
            Snapshot(afterPurchases).LivingVale.Purses.Sum() == Snapshot(delivered).LivingVale.Purses.Sum(),
            "rent, purchases and delivery pay move existing pennies between the day's households");
        var noonReload = Read(Restore(Snapshot(afterPurchases)));
        check(Good(noonReload, "rabbit").Stock == 2 && noonReload.Events.SequenceEqual(afternoon.Events),
            "reloading at the same hour does not replay the morning’s payments or deliveries");

        int wood = afterPurchases.Timber, herbStock = Good(afternoon, "herbs").Stock;
        check(Good(afternoon, "herbs").CanBarter && afterPurchases.BarterLivingVale("herbs") &&
            afterPurchases.Timber == wood - 2 && Good(Read(afterPurchases), "herbs").Stock == herbStock - 1 &&
            Read(afterPurchases).Fuel == afternoon.Fuel + 2 &&
            Snapshot(afterPurchases).World.Inventory.Single(item => item.Id == "herb").Count == 1,
            "barter fuels the next bake, adds a real herb and takes the same bundle out of the stall");
        var regularTrade = Snapshot(At(7.85, market: true));
        var unattendedTrade = Restore(regularTrade);
        unattendedTrade.ObserveMarketArrivals("");
        var unattendedGoods = Good(Read(unattendedTrade), "herbs");
        check(!unattendedGoods.CanBarter && unattendedGoods.Block == "Wait for Nella to reach the counter" &&
            !unattendedTrade.BarterLivingVale("herbs") && unattendedTrade.Timber == 9,
            "an unattended stall explains the delay and cannot take firewood for barter");
        unattendedTrade.ObserveMarketArrivals("trader");
        check(Good(Read(unattendedTrade), "herbs").CanBarter && unattendedTrade.BarterLivingVale("herbs"),
            "player barter becomes available when Nella reaches the counter");
        var pendingReport = new SavedWestbankReport(6, 6, "assault", 8);
        Journey WithReport(SavedWestbankReport report) => Restore(regularTrade with
        {
            Residents = regularTrade.Residents with { Reports = [report] },
        });
        var refused = WithReport(pendingReport with { Filed = true });
        var refuseView = Read(refused);
        check(refuseView.MarketOpen && refuseView.TradeRestriction.Contains("Nella") &&
            !refused.BarterLivingVale("bread") && refused.Timber == 9 &&
            Good(Read(refused), "bread").Stock == Good(refuseView, "bread").Stock,
            "a filed assault blocks the player's purchase while the market and its stock stay available to townspeople");
        check(WithReport(pendingReport).BarterLivingVale("bread") &&
            WithReport(pendingReport with { Filed = true, Settled = true }).BarterLivingVale("bread"),
            "Nella trades before a report reaches the notice board and after restitution");
        var evening = Advance(afterPurchases, 19.25);
        check(!Read(evening).MarketOpen && !evening.BarterLivingVale("bread") && evening.Hp == 8 &&
            evening.Timber == afterPurchases.Timber,
            "after closing, a rejected barter spends no timber and does not heal the player");

        var missedMeal = Snapshot(At(14.4));
        missedMeal = missedMeal with
        {
            World = new SavedWorld([new("bread", 2)], [], []),
            LivingVale = missedMeal.LivingVale with
            {
                Events = missedMeal.LivingVale.Events.Where(action => !action.Kind.StartsWith("gift")).ToArray(),
            },
        };
        var donor = Restore(missedMeal);
        var hungry = Actor(Read(donor), "wayfarer");
        check(hungry.Condition == "Hungry" && !donor.OfferRuthLoaf(),
            "an offer from across the village cannot take food from the pack");
        donor = Restore(missedMeal with { X = hungry.X, Z = hungry.Z });
        int stockBefore = Good(Read(donor), "bread").Stock;
        check(donor.OfferRuthLoaf() && !donor.OfferRuthLoaf() &&
            Actor(Read(donor), "wayfarer") is { Condition: "Relieved", Carry: "bread", CarryCount: 1 } &&
            Good(Read(donor), "bread") is { InPack: 1 } remaining && remaining.Stock == stockBefore,
            "Ruth accepts one carried loaf, holds it in the world, and leaves Nella’s stock alone");
        var meal = Read(Advance(donor, 14.8));
        check(meal.RuthLoafFromTraveler && Actor(meal, "wayfarer") is { Condition: "Relieved", CarryCount: 0 } &&
            meal.Events.Count(e => e.Kind == "player-gift" && e.Actor == "wayfarer") == 1,
            "after reload Ruth eats the offered loaf and stays relieved for the day");
        var rescuedWagon = Snapshot(At(18));
        rescuedWagon = rescuedWagon with { Town = rescuedWagon.Town with { WagonFreed = true, WagonGrainDay = 1 } };
        var loading = Read(Advance(Restore(rescuedWagon), 24 + 7 + 14d / 60));
        var pickup = Actor(loading, "baker");
        var hauling = Advance(Restore(rescuedWagon), 24 + 7 + 19d / 60);
        var loaded = Read(hauling);
        var carrier = Actor(loaded, "baker");
        check(loading.SalvageSackOnWagon && !loaded.SalvageSackOnWagon && pickup is { Activity: "Lifting the grain off the wagon", Moving: false, CarryCount: 0 } &&
            carrier is { Moving: true, Carry: "grain", CarryCount: 2 } &&
            Math.Abs(carrier.X - pickup.X) + Math.Abs(carrier.Z - pickup.Z) > .5,
            "Merrit loads at the wagon and walks toward the oven visibly carrying grain");
        var grainDelivery = Advance(hauling, 24 + 7.4);
        var morningGrain = Read(grainDelivery);
        check(!morningGrain.SalvageSackOnWagon && Actor(morningGrain, "baker") is { Moving: false, CarryCount: 0 } unloaded &&
            unloaded.Activity.Contains("grain bin") && unloaded.Z < carrier.Z,
            "after a reload and delivery Merrit sets the sack down at the oven");
        var ordinaryGrain = Read(Advance(At(18), 24 + 7.4));
        check(morningGrain.Grain == ordinaryGrain.Grain + 2 &&
            morningGrain.Events.Count(e => e.Kind == "wagon-grain" && e.Quantity == 2) == 1,
            "the freed wagon contributes two additional grain before the next morning bake");
        var largerBake = Read(Advance(grainDelivery, 24 + 7.5)).Events.Single(e => e.Kind == "bake" && e.Hour >= 24);
        var ordinaryBake = Read(Advance(At(18), 24 + 7.5)).Events.Single(e => e.Kind == "bake" && e.Hour >= 24);
        check(largerBake.Quantity > ordinaryBake.Quantity,
            "the salvaged grain lets Merrit bake more loaves when the oven has fuel");
        var breadSave = Snapshot(Advance(grainDelivery, 24 + 7.55));
        var blockingBaker = Restore(breadSave with { X = -14.62f, Z = 2.15f });
        blockingBaker = Advance(blockingBaker, 24 + 7 + 52d / 60);
        var lateBread = Read(blockingBaker);
        check(lateBread.PlayerBlocksDelivery && lateBread.BlockedDelivery is { X: -14.62f, Z: 2.15f, Radius: .85f } && Actor(lateBread, "baker") is { Carry: "bread", CarryCount: > 0 } &&
            !lateBread.Events.Any(e => e is { Kind: "delivery", Actor: "baker" } && e.Hour >= 24),
            "even after the old departure time the loaf delivery waits and identifies the blocked player berth");
        var clearBread = Restore(Snapshot(blockingBaker) with { X = -11.4f, Z = 2.4f });
        var receivedBread = Read(Advance(clearBread, 24 + 7 + 54d / 60));
        check(!receivedBread.PlayerBlocksDelivery && receivedBread.Events.Count(e =>
            e is { Kind: "delivery", Actor: "baker" } && e.Hour >= 24) == 1,
            "clearing the berth near closing completes the loaf handoff once");
        var followingDay = Read(Advance(grainDelivery, 48 + 7.4));
        check(followingDay.Events.Count(e => e.Kind == "wagon-grain") <= 1 &&
            !followingDay.Events.Any(e => e.Kind == "wagon-grain" && e.Hour >= 48),
            "the wagon supply is spent once and cannot recur after reload");
        var late = At(48 + 20.5, market: true, bell: true);
        var theft = Read(late);
        var watch = Read(Advance(late, 72 + 7.6));
        check(theft.Events.Any(e => e.Kind == "theft" && e.Actor == "prowler") &&
            watch.Events.Any(e => e.Kind == "patrol" && e.Actor == "guard") &&
            Actor(watch, "guard").Activity.Contains("missing loaf"),
            "a stolen loaf removes stock and changes the next morning’s actual patrol schedule");
        var dusk = Snapshot(At(18, market: true));
        var withComplaint = Restore(dusk with { Residents = dusk.Residents with { Reports = [new(6, 5, "assault", 17, Filed: true)] } });
        var afterComplaint = Read(Advance(withComplaint, 24 + 7.60));
        var withSettlement = Restore(dusk with { Residents = dusk.Residents with { Reports = [new(6, 5, "assault", 17, Filed: true, Settled: true)] } });
        var afterSettlement = Read(Advance(withSettlement, 24 + 7.60));
        check(afterComplaint.Events.Any(e => e.Kind == "patrol" && e.Text.Contains("complaint")) &&
            Actor(afterComplaint, "guard").Activity.Contains("complaints") &&
            !afterSettlement.Events.Any(e => e.Kind == "patrol" && e.Text.Contains("complaint")),
            "a filed, unsettled assault complaint brings Ossa onto the notice lane the next morning");
        var stillOpen = Read(Advance(withComplaint, 48 + 7.60));
        check(Actor(stillOpen, "guard").Activity.Contains("complaints"),
            "an open violence complaint keeps the following morning's watch on the notice lane");
        var duringWatch = Snapshot(Advance(withComplaint, 24 + 7.60));
        var settledDuringWatch = Restore(duringWatch with { Residents = duringWatch.Residents with
            { Reports = [new(6, 5, "assault", 17, Filed: true, Settled: true)] } });
        check(Actor(Read(settledDuringWatch), "guard").Activity.Contains("complaints") &&
            !Actor(Read(Advance(settledDuringWatch, 48 + 7.60)), "guard").Activity.Contains("complaints"),
            "settlement lets the watch finish its current shift and changes the next day's assignment");
        var withLoss = Restore(dusk with { Residents = dusk.Residents with
            { Reports = [new(5, 6, "killing", 17, Filed: true)] } });
        var vigil = Advance(withLoss, 24 + 12);
        var mourning = Read(vigil);
        check(Actor(mourning, "priest").Activity.Contains("vigil") &&
            mourning.Events.Count(e => e.Kind == "vigil" && e.Text.Contains("Torren")) == 1 &&
            Read(Restore(Snapshot(vigil))).Events.SequenceEqual(mourning.Events),
            "a public death notice changes Mira’s route and produces one named shrine vigil across reloads");
        check(!Read(Advance(withComplaint, 24 + 12)).Events.Any(e => e.Kind == "vigil"),
            "an assault complaint does not trigger the death vigil");
        var allocationStart = Snapshot(At(24 + 7.20, bell: true));
        var emptyOven = allocationStart.LivingVale with { Grain = 0, Fuel = 3, Stock = [0, 0, 0, 0] };
        Journey AfterWaterChoice(string allocation) => Advance(Restore(allocationStart with
        {
            Town = new(Briefed: true, WaystationReached: true),
            Campaign = new(Evidence: 7, Allocation: allocation),
            LivingVale = emptyOven,
        }), 24 + 7.75);
        var milling = AfterWaterChoice("rillford");
        check(Read(milling).OvenHot && !Read(Advance(milling, 24 + 8.2)).OvenHot,
            "the oven stays visibly hot through the morning batch and cools after the baker returns");
        var millFirst = Read(AfterWaterChoice("rillford"));
        var quarryFirst = Read(AfterWaterChoice("quarry"));
        var shared = Read(AfterWaterChoice("rotation"));
        check(millFirst.Events.Any(e => e.Kind == "grain-cart" && e.Quantity == 4) &&
            shared.Events.Any(e => e.Kind == "grain-cart" && e.Quantity == 2) &&
            Good(millFirst, "bread").Stock > Good(shared, "bread").Stock && Good(shared, "bread").Stock > 0 &&
            Good(quarryFirst, "bread").Stock == 0 && quarryFirst.WaterSupply.Contains("quarry") &&
            !quarryFirst.OvenHot && quarryFirst.Events.Any(e => e.Kind == "bake-skipped" && e.Text.Contains("no grain")),
            "the council allocation changes physical grain deliveries and the loaves actually available for barter");
        var quarryWithStone = Advance(AfterWaterChoice("quarry"), 24 + 8.5);
        var quarryMarket = Read(quarryWithStone);
        var sharedMarket = Read(Advance(AfterWaterChoice("rotation"), 24 + 8.5));
        var millMarket = Read(Advance(AfterWaterChoice("rillford"), 24 + 8.5));
        check(Actor(Read(AfterWaterChoice("quarry")), "runner") is { Visible: true, Carry: "stone", CarryCount: 4 } &&
            Good(quarryMarket, "stone").Stock > Good(sharedMarket, "stone").Stock &&
            Good(sharedMarket, "stone").Stock > 0 && Good(millMarket, "stone").Stock == 0 &&
            quarryMarket.Events.Any(e => e is { Actor: "runner", Good: "stone", Kind: "delivery" }) &&
            Good(Read(Restore(Snapshot(quarryWithStone))), "stone").Stock == Good(quarryMarket, "stone").Stock,
            "the quarry sends a visible courier whose stone joins market stock and persists through saves");
        var almostFull = Snapshot(AfterWaterChoice("quarry"));
        almostFull.LivingVale.Stock[4] = 11;
        var afterPartialDelivery = Advance(Restore(almostFull), 24 + 8.65);
        var returns = Read(Restore(Snapshot(afterPartialDelivery)));
        check(Good(returns, "stone").Stock == 12 &&
            returns.Events.Any(e => e is { Kind: "delivery", Actor: "runner", Quantity: 1 }) &&
            returns.Events.Any(e => e is { Kind: "delivery-return", Actor: "runner", Quantity: 3 }) &&
            Actor(returns, "runner") is { Carry: "stone", CarryCount: 3, Moving: true },
            "when only one quarry stone fits, Rilo walks away with the other three even after reload");
        var fullRabbitStall = Snapshot(At(24 + 7.75));
        fullRabbitStall.LivingVale.Stock[0] = 12;
        var catchReturn = Read(Advance(Restore(fullRabbitStall), 24 + 8.25));
        check(Good(catchReturn, "rabbit").Stock == 12 &&
            catchReturn.Events.Any(e => e is { Kind: "delivery-return", Actor: "hunter", Good: "rabbit" } && e.Text.Contains("no more room")) &&
            Actor(catchReturn, "hunter") is { Carry: "rabbit", CarryCount: > 0, Moving: true, UnsoldCargo: true },
            "a full stall takes no rabbits and Sorel carries the unsold catch back out of town");
        fullRabbitStall.LivingVale.Stock[0] = 0;
        fullRabbitStall.LivingVale.Purses[0] = 0;
        var shortPurse = Read(Advance(Restore(fullRabbitStall), 24 + 8.25));
        check(Good(shortPurse, "rabbit").Stock == 0 &&
            shortPurse.Events.Any(e => e is { Kind: "delivery-return", Actor: "hunter", Good: "rabbit" } && e.Text.Contains("short on coin")),
            "an empty purse leaves open shelf space and logs a different reason for declining the catch");

        Journey AfterAssembly(string ending) => Advance(Restore(allocationStart with
        {
            Town = new(Briefed: true, WaystationReached: true),
            Campaign = new(Evidence: 7, Allocation: "rotation", RoadOpen: true, Ending: ending,
                Expeditions: NeonExpeditions.Regions.Select(region => new SavedExpedition(region.Stops.Length, "witness")).ToArray()),
            LivingVale = emptyOven,
        }), 24 + 7.75);
        var charter = Read(AfterAssembly("iron-charter"));
        var ledger = Read(AfterAssembly("open-ledger"));
        var stillWater = Read(AfterAssembly("still-water"));
        check(charter.Events.Any(e => e.Kind == "assembly-freight" && e.Actor == "freighter" && e.Quantity == 2) &&
            ledger.Events.Any(e => e.Kind == "assembly-freight" && e.Quantity == 1) &&
            !stillWater.Events.Any(e => e.Kind == "assembly-freight") &&
            Good(charter, "bread").Stock > Good(ledger, "bread").Stock &&
            Good(ledger, "bread").Stock > Good(stillWater, "bread").Stock &&
            stillWater.WaterSupply.Contains("no outside shipment") &&
            Actor(charter, "freighter") is { Visible: true, Moving: true, CarryCount: 0 } &&
            stillWater.Actors.All(actor => actor.Id != "freighter"),
            "Assembly agreements have distinct freight deliveries and leave the local rotation intact");
        var bridgeStart = Snapshot(At(8, bell: true));
        var cartTest = Restore(bridgeStart with { X = 0, Z = 0 });
        cartTest.SetFreightFootprint(new(1.35f, 0), MathF.PI / 2, true);
        check(cartTest.FreightAt(new(1.35f, 0)) && !cartTest.Go(1.35f, 0),
            "the loaded cart occupies its hex in player routing");
        for (int i = 0; i < 48; i++) cartTest.Tick(1f / 60, 1, 0, false);
        check(cartTest.Player.X is > .4f and < .75f, "manual movement stops at the cart on the bridge");
        cartTest.SetFreightFootprint(Vector2.Zero, 0, false);
        for (int i = 0; i < 48; i++) cartTest.Tick(1f / 60, 1, 0, false);
        check(cartTest.Player.X > 1.6f, "walking continues when the cart moves on");
        var crossingRoute = Restore(bridgeStart with { X = 0, Z = 0 });
        check(crossingRoute.Go(2.6f, 0), "a walking route can be set before the cart enters the crossing");
        crossingRoute.SetFreightFootprint(new(1.35f, 0), MathF.PI / 2, true);
        for (int i = 0; i < 85; i++) crossingRoute.Tick(1f / 60, 0, 0, false);
        check(crossingRoute.Player.X is > .4f and < .75f && crossingRoute.Destination.X == 2.6f &&
            crossingRoute.ReadNotice().Contains("Waiting for the cart") && crossingRoute.ReadNotice() == "",
            "a cart blocking the bridge pauses the walking route, explains the wait once and keeps its destination");
        crossingRoute.SetFreightFootprint(Vector2.Zero, 0, false);
        for (int i = 0; i < 100; i++) crossingRoute.Tick(1f / 60, 0, 0, false);
        check(crossingRoute.Player.X > 2.55f && crossingRoute.Planned == 0,
            "the queued crossing resumes on its own when the handcart clears");
        var roadside = Restore(bridgeStart with { X = -9.3f, Z = .42f });
        check(roadside.Go(-5.2f, .42f), "a roadside route can be set before the cart arrives");
        roadside.SetFreightFootprint(new(-7.25f, .42f), MathF.PI / 2, true);
        bool detoured = false;
        for (int i = 0; i < 150; i++)
        {
            roadside.Tick(1f / 60, 0, 0, false);
            detoured |= MathF.Abs(roadside.Player.Y - .42f) > .45f;
        }
        check(detoured && roadside.Player.X > -5.3f && roadside.Planned == 0,
            "a walking route bends around a cart on open ground and keeps its destination");
        var afterBell = At(7.6, bell: true);
        var beyond = Read(Advance(afterBell, 24 + 14.8));
        check(Actor(beyond, "pilgrim") is { Visible: true, X: > 9 } &&
            Actor(beyond, "pilgrim").Activity.Contains("Rillford"),
            "opening the crossing sends the next day's pilgrims through the bridge to Rillford");
    }
}
