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

    internal static void Run(Action<bool, string> check)
    {
        var opening = Read(new Journey());
        check(opening.MarketOpen && Actor(opening, "trader").Visible && Good(opening, "herbs").Stock == 2 &&
            opening.Actors.Select(actor => actor.People).Distinct().Count() >= 5,
            "Westbank opens with a staffed market, available stock and a mixed cast");
        check(!Good(opening, "herbs").CanBarter, "the player cannot trade with the open stall from a distance");

        var waiting = At(17.1, market: true);
        check(waiting.WaitAtLivingMarket() && Math.Abs(Read(waiting).Hour - 18.1) < .001 && !Read(waiting).MarketOpen &&
            !new Journey().WaitAtLivingMarket(), "waiting at a reachable stall advances the common clock and crosses closing time");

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
        var evening = Advance(afterPurchases, 19.25);
        check(!Read(evening).MarketOpen && !evening.BarterLivingVale("bread") && evening.Hp == 8 &&
            evening.Timber == afterPurchases.Timber,
            "after closing, a rejected barter spends no timber and does not heal the player");

        var late = At(48 + 20.5, market: true, bell: true);
        var theft = Read(late);
        var watch = Read(Advance(late, 72 + 7.6));
        check(theft.Events.Any(e => e.Kind == "theft" && e.Actor == "prowler") &&
            watch.Events.Any(e => e.Kind == "patrol" && e.Actor == "guard") &&
            Actor(watch, "guard").Activity.Contains("missing loaf"),
            "a stolen loaf removes stock and changes the next morning’s actual patrol schedule");
        var afterBell = At(7.6, bell: true);
        var beyond = Read(Advance(afterBell, 24 + 14.8));
        check(Actor(beyond, "pilgrim") is { Visible: true, X: > 9 } &&
            Actor(beyond, "pilgrim").Activity.Contains("Rillford"),
            "opening the crossing sends the next day's pilgrims through the bridge to Rillford");
    }
}
