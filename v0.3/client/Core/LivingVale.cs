using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedLivingEvent(int Minute, string Kind, string Actor, string Good, int Quantity, string Text);
public sealed record SavedLivingVale(int ThroughMinute, int Grain, int[] Stock, int[] Purses, SavedLivingEvent[] Events, int CrossingDay = -1, int Fuel = 3);

internal sealed record ValeLivingActor(string Id, string Name, string People, string Role, string Home, string Background,
    string Condition, string Activity, string Carry, int CarryCount, float X, float Z, float Yaw, bool Moving, bool Visible);
internal sealed record ValeLivingGood(string Id, string Name, int Stock, bool CanBarter, string Barter, string Block, string Use);
internal sealed record ValeLivingEvent(double Hour, string Kind, string Actor, string Good, int Quantity, string Text);
internal sealed record ValeLivingView(double Hours, int Day, double Hour, bool MarketOpen, float MarketX, float MarketZ,
    ValeLivingActor[] Actors, ValeLivingGood[] Goods, ValeLivingEvent[] Events, int Fuel, int Grain, bool CommonLoafReserved);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(ValeLivingView))]
internal partial class LivingValeDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    internal const int LivingMarketSite = 34;
    static readonly Vector2 LivingMarket = new(-13.2f, 2.08f);
    const int MinutesPerDay = 1440, StockLimit = 12, KeptMarketEvents = 24, MarketOpening = 7 * 60 + 25, MarketClosing = 17 * 60 + 25;
    const int BakeMinute = 7 * 60 + 25, BreadDeliveryMinute = 7 * 60 + 42;
    const int CommonLoafReserveMinute = 13 * 60 + 13, CommonLoafCollectMinute = 13 * 60 + 23;

    enum MarketGood { Rabbit, Bread, Herbs, Cloth }
    enum Local { Trader, Hunter, Baker, Pilgrim, Guard, Child, Herbalist, Wayfarer, Hawker, Weaver, Landlord, Runner, Prowler, Priest, Bandit, Doomsayer }
    enum MarketTask { Wages, Rent, Cart, Bake, Oven, Hunter, Pilgrim, Herbs, Child, Hawker, SetAsideLoaf, CollectLoaf, Weaver, Cloth, Prowler, RoadRaid, Rumor }

    sealed record Good(string Id, string Name, int OrdinaryPrice, Item PackItem, int Timber, string Use);
    sealed record Stop(int Minute, Vector2 At, string Activity, bool Visible = true, string Carry = "", int Count = 0);
    sealed record Person(string Id, string Name, string People, string Role, string Home, string Background, string Condition, Stop[] Stops);
    sealed record Walk(Vector2[] Points, float[] Lengths, float Distance);
    static Stop At(int hour, int minutes, float x, float z, string activity, bool visible = true, string carry = "", int count = 0) =>
        new(hour * 60 + minutes, new(x, z), activity, visible, carry, count);

    static readonly Good[] LivingGoods =
    [
        new("rabbit", "Rabbits", 4, Item.Rabbit, 2, "Cook over a campfire"),
        new("bread", "Oat loaves", 2, Item.Bread, 1, "Eat from your pack for +2 HP"),
        new("herbs", "River herbs", 3, Item.Herb, 2, "Gathered locally for dressings and offerings"),
        new("cloth", "Woven cloth", 5, Item.Cloth, 3, "Combine with river herbs to make a dressing"),
    ];

    // Walking legs sit between a departure and an arrival. Adjacent equal positions are deliberate pauses or work.
    // Market visitors stop outside the posts and counter, leaving the east entrance free for the player.
    static readonly Person[] LivingPeople =
    [
        new("trader", "Nella Flint", "Gnome", "Stall keeper", "Westbank leasehold", "Nella co-owns the stall with the baker’s household. She records credit as flour, not interest.", "Lively",
        [At(0,0,-15.1f,-2.2f,"At home",false), At(6,53,-15.1f,-2.2f,"Carrying the stock cloth",carry:"cloth",count:1),
         At(7,23,-13.32f,1.19f,"Opening the stall"), At(12,10,-13.32f,1.19f,"Weighing the morning sales"),
         At(17,25,-13.32f,1.19f,"Taking stock back to the shed",carry:"cloth",count:1), At(18,2,-15.1f,-2.2f,"At home",false)]),
        new("hunter", "Sorel Ash", "Elf", "Hunter", "Alder commonwood", "Sorel shares a managed commonwood. The households take turns resting the warrens, so some days the hooks are empty.", "Alert",
        [At(0,0,-19.8f,4.5f,"Out on the common",false), At(7,35,-19.8f,4.5f,"Walking in with the morning catch",carry:"rabbit"),
         At(8,4,-13.80f,2.86f,"Handing over the catch"), At(8,12,-13.80f,2.86f,"Heading back to the alder edge"),
         At(8,55,-19.8f,4.5f,"Out on the common",false), At(16,50,-18.45f,2.6f,"Checking the woodland boundary"),
         At(17,35,-16.6f,2.48f,"Resting at the wagon"), At(19,10,-16.6f,2.48f,"Going home"), At(20,0,-19.8f,4.5f,"At home",false)]),
        new("baker", "Merrit of the Ash Oven", "Human", "Baker", "Rented common oven", "Merrit pays to use the oven and puts aside one loaf for a traveler when there is enough.", "Steady",
        [At(0,0,-14.45f,-2.9f,"Sheltering by the oven",false), At(6,42,-14.45f,-2.9f,"Tending the oven fire"),
         At(7,25,-14.45f,-2.9f,"Taking fresh bread to market",carry:"bread"), At(7,42,-12.72f,2.93f,"Setting bread on the stall"),
         At(7,50,-12.72f,2.93f,"Returning to the oven"), At(8,35,-14.45f,-2.9f,"Mixing the next dough"), At(12,38,-14.45f,-2.9f,"Going to check for a spare loaf"),
         At(13,13,-12.72f,2.93f,"Putting a loaf aside for Ruth"), At(13,19,-12.72f,2.93f,"Going back to the oven"),
         At(14,2,-14.45f,-2.9f,"Cleaning the oven"), At(18,25,-14.45f,-2.9f,"At home",false)]),
        new("pilgrim", "Tavian", "Orc", "Pilgrim", "Saltward caravan route", "A witness to the Open Wells oath, Tavian walks to the Threefold shrine with a list of wells lost to tolls.", "Blessed",
        [At(0,0,-20.8f,2.2f,"On the west road",false), At(7,47,-20.8f,2.2f,"Coming down the west road"),
         At(8,34,-14.45f,2.56f,"Buying bread for the road"), At(8,42,-14.45f,2.56f,"Taking bread to the shrine",carry:"bread"),
         At(9,5,-12.86f,4.58f,"Keeping vigil at the shrine"), At(10,44,-12.86f,4.58f,"Going back to the market for news"),
         At(11,32,-14.43f,2.57f,"Asking how the ferry road is kept"), At(11,47,-14.43f,2.57f,"Following the ferry road"),
         At(12,55,-5.5f,1.98f,"Reading the old flood signs"), At(13,28,-5.5f,1.98f,"Following the bank back west"),
         At(15,3,-20.8f,2.2f,"On the west road",false)]),
        new("guard", "Ossa Fen", "Human", "Watch patrol", "Westbank households", "The households rotate paid watches. Ossa’s rule is to ask twice before laying hands on anyone.", "Watchful",
        [At(0,0,-10.95f,2.74f,"Keeping the night watch"), At(2,25,-10.95f,2.74f,"Checking the ferry approach"),
         At(3,7,-5.14f,1.65f,"Watching the river"), At(4,10,-5.14f,1.65f,"Walking back to the board"),
         At(4,58,-10.95f,2.74f,"Reading the night notes"), At(6,20,-10.95f,2.74f,"Going off watch"), At(6,53,-11.2f,-3.3f,"Off duty",false),
         At(8,48,-11.2f,-3.3f,"Walking the market round"), At(9,38,-12.21f,1.15f,"Watching the market lane"),
         At(12,10,-12.21f,1.15f,"Going down to the timber road"), At(12,59,-7.03f,-.27f,"Clearing the walking lane"),
         At(16,30,-7.03f,-.27f,"Heading back to the board"), At(17,29,-10.95f,2.74f,"Taking over the night watch")]),
        new("child", "Pip", "Goblin", "Oven helper", "Westbank leasehold", "Pip lives with an aunt and wants an oven of their own. They are paid in pennies for sweeping and carrying notes.", "Energetic",
        [At(0,0,-14.88f,-2.36f,"At home",false), At(7,38,-14.88f,-2.36f,"Going to check the market"),
         At(8,13,-12.11f,3.13f,"Watching the stall open"), At(8,52,-12.11f,3.13f,"Running along the track"),
         At(9,38,-8.51f,1.94f,"Skipping from stone to stone"), At(10,20,-8.51f,1.94f,"Taking the baker’s change to the stall"),
         At(11,12,-12.43f,3.08f,"Buying the household loaf"), At(11,20,-12.43f,3.08f,"Taking bread home",carry:"bread"),
         At(12,0,-14.88f,-2.36f,"Sweeping oven ash"), At(16,5,-14.88f,-2.36f,"At home",false)]),
        new("herbalist", "Anwen Reed", "Elf", "Herbalist", "Bank garden", "Anwen keeps part of every harvest for people who cannot pay. The riverside plots pass by use and care.", "Low on sleep",
        [At(0,0,-7.55f,5.35f,"Resting beside the garden",false), At(6,34,-7.55f,5.35f,"Sorting river herbs"),
         At(8,30,-7.55f,5.35f,"Carrying a bundle to market",carry:"herbs",count:2), At(9,20,-12.76f,2.87f,"Selling the morning herbs"),
         At(9,27,-12.76f,2.87f,"Walking back to the bank plots"), At(10,22,-7.55f,5.35f,"Harvesting spare leaves"),
         At(18,30,-7.55f,5.35f,"Resting beside the garden",false)]),
        new("wayfarer", "Ruth Vale", "Human", "Day laborer", "No fixed home", "The flood took Ruth’s room and work. She offers to mend baskets but sometimes has to eat at the common oven.", "Tired",
        [At(0,0,-16.05f,3.08f,"Sleeping in the wagon shelter"), At(7,35,-16.05f,3.08f,"Looking for day work"),
         At(8,6,-14.6f,2.04f,"Waiting to see who needs help"), At(10,35,-14.6f,2.04f,"Heading over to the notice board"),
         At(11,12,-11.59f,2.2f,"Looking for posted work"), At(12,40,-11.59f,2.2f,"Going to the baker’s meeting place"),
         At(13,20,-12.02f,1.52f,"Checking for the common loaf"), At(13,23,-12.02f,1.52f,"Collecting the common loaf",carry:"bread"),
         At(13,36,-12.02f,1.52f,"Going back to the shelter",carry:"bread"),
         At(14,16,-16.05f,3.08f,"Mending a spare basket"), At(20,0,-16.05f,3.08f,"Sleeping in the wagon shelter")]),
        new("hawker", "Kes Tallow", "Gnome", "Road hawker", "East-road rooming house", "Kes walks ahead of caravans selling weather gossip. Ossa has already caught them pretending to collect a road fee once.", "Restless",
        [At(0,0,-19.8f,1.45f,"Out on the road",false), At(10,19,-19.8f,1.45f,"Coming in ahead of the carts"),
         At(11,22,-14.62f,1.72f,"Calling out a road warning"), At(12,25,-14.62f,1.72f,"Going back before the evening watch"),
         At(13,15,-19.8f,1.45f,"Out on the road",false)]),
        new("weaver", "Siva Knot", "Goblin", "Weaver", "Rented loom room", "Siva rents the loom by the week. Their cousin left bonded service in the old salt towns. The household refuses to sell labor by the bond.", "Focused",
        [At(0,0,-16.02f,-2.52f,"At home",false), At(7,37,-16.02f,-2.52f,"Weaving on the rented loom"),
         At(12,50,-16.02f,-2.52f,"Taking a folded bolt to the exchange",carry:"cloth",count:1), At(13,43,-14.25f,2.78f,"Trading cloth for food"),
         At(13,53,-14.25f,2.78f,"Taking the household provisions home",carry:"rabbit"), At(14,44,-16.02f,-2.52f,"Dressing the loom"),
         At(18,15,-16.02f,-2.52f,"At home",false)]),
        new("landlord", "Idris Kettle", "Orc", "House steward", "Cottage freehold", "Idris holds the kiln shed and three rooms in trust for their family. The oven’s lease is posted where anyone can read it.", "Businesslike",
        [At(0,0,-15.27f,-3.2f,"At home",false), At(6,5,-15.27f,-3.2f,"Walking to inspect the shared oven"),
         At(6,47,-14.1f,-2.55f,"Collecting the oven rent when due"), At(7,2,-14.1f,-2.55f,"Making rounds"),
         At(7,39,-12.26f,-2.48f,"Checking a tenant’s broken step"), At(11,51,-12.26f,-2.48f,"Going back to the cottage"), At(12,31,-15.27f,-3.2f,"At home",false)]),
        new("runner", "Rilo Dock", "Gnome", "Charter courier", "Windrow caravan yards", "Rilo worked under a debt bond before the crossing charter freed them. They carry written claims for travelers refused a fair hearing.", "Reserved",
        [At(0,0,-20.7f,6.1f,"On the south road",false), At(9,17,-20.7f,6.1f,"Running in with road letters"), At(10,26,-11.92f,2.47f,"Leaving a copy at the board"),
         At(11,8,-11.92f,2.47f,"Heading out toward the next hold"), At(12,38,-20.7f,6.1f,"On the south road",false)]),
        new("prowler", "Jori Pike", "Human", "Prowler", "Old river sheds", "Jori slept in the abandoned sheds after the toll road closed. The baker’s free loaf and Ossa’s watch both change how much trouble reaches the stall.", "Nervous",
        [At(0,0,-18.28f,3.78f,"Out of sight",false), At(19,33,-18.28f,3.78f,"Skirting the west road"), At(20,7,-14.38f,2.31f,"Looking through the closing stock"),
         At(20,19,-14.38f,2.31f,"Leaving the market lane",carry:"bread"), At(21,5,-18.28f,3.78f,"Out of sight",false)]),
        new("priest", "Mira Lowstep", "Goblin", "Shrine caretaker", "Threefold shelter", "Mira takes vows for the Threefold shrine. The offering basin feeds people before the priests eat.", "Calm",
        [At(0,0,-13.82f,4.46f,"Keeping a night lantern"), At(6,19,-13.82f,4.46f,"Sweeping the shrine steps"), At(10,44,-13.82f,4.46f,"Going to visit the stall"),
         At(11,22,-11.86f,3.28f,"Asking after sick households"), At(12,6,-11.86f,3.28f,"Returning to the shrine"), At(12,48,-13.82f,4.46f,"Hearing the afternoon vows"),
         At(19,0,-13.82f,4.46f,"Keeping a night lantern")]),
        new("bandit", "Tarn Splitrail", "Human", "Road brigand", "The disused toll post", "Tarn’s crew sells stolen grain two villages away. They watch the pass for times a carter is alone.", "Guarded",
        [At(0,0,-19.8f,6.2f,"Waiting out of sight",false), At(16,40,-19.8f,6.2f,"Coming down the old toll track"),
         At(17,32,-18.25f,2.2f,"Watching the goods road"), At(17,48,-18.25f,2.2f,"Leaving by the toll track",carry:"grain"),
         At(18,35,-19.8f,6.2f,"Out of sight",false)]),
        new("doomsayer", "Vessa Bellmark", "Elf", "Roadside preacher", "The westbound pilgrim road", "Vessa survived the flood and hears warnings in ordinary weather. Some households offer a place at the hearth. Others tire of the noise.", "Uneasy",
        [At(0,0,-20.2f,4.4f,"On the west road",false), At(14,8,-20.2f,4.4f,"Walking into the village"),
         At(15,15,-12.2f,1.46f,"Warning travelers beside the board"), At(16,25,-12.2f,1.46f,"Leaving before dark"),
         At(17,14,-20.2f,4.4f,"On the west road",false)]),
    ];

    static readonly Stop[] EastPilgrim =
    [
        .. LivingPeople[(int)Local.Pilgrim].Stops.TakeWhile(stop => stop.Minute < 12 * 60 + 55),
        At(12,55,-5.5f,1.98f,"Reading the old flood signs"), At(13,7,-5.5f,1.98f,"Crossing the repaired span"),
        At(14,39,11.7f,4.4f,"Stopping at Rillford waystation"), At(15,20,11.7f,4.4f,"Taking the east road"),
        At(16,35,20.3f,3.2f,"On the east road",false),
    ];

    static readonly Stop[] GuardAfterTheft =
    [
        .. LivingPeople[(int)Local.Guard].Stops.TakeWhile(stop => stop.Minute < 6 * 60 + 20),
        At(6,20,-10.95f,2.74f,"Heading to check the missing bread"),
        At(6,55,-12.21f,1.15f,"Checking the stall after the missing loaf"),
        At(8,13,-12.21f,1.15f,"Walking back when the stall opens"),
        .. LivingPeople[(int)Local.Guard].Stops.SkipWhile(stop => stop.Minute < 8 * 60 + 48),
    ];

    static readonly Stop[] GuardAfterViolence =
    [
        .. LivingPeople[(int)Local.Guard].Stops.TakeWhile(stop => stop.Minute < 6 * 60 + 20),
        At(6,20,-10.95f,2.74f,"Checking complaints at the notice board"),
        At(8,13,-10.95f,2.74f,"Walking the notice lane on watch"),
        At(8,55,-12.21f,1.15f,"Watching the lane between the market and notice board"),
        .. LivingPeople[(int)Local.Guard].Stops.SkipWhile(stop => stop.Minute < 12 * 60 + 10),
    ];

    static readonly Stop[] HerbalistSick = [At(0,0,-7.55f,5.35f,"Resting beside the garden")];
    static bool HerbalistHasFever(int day) => day > 0 && DayChoice(day, 31, 7) == 0;

    static readonly (int Minute, MarketTask Task)[] DayMarket =
    [
        (390, MarketTask.Wages), (415, MarketTask.Rent), (443, MarketTask.Cart), (BakeMinute, MarketTask.Bake), (BreadDeliveryMinute, MarketTask.Oven),
        (484, MarketTask.Hunter), (514, MarketTask.Pilgrim), (560, MarketTask.Herbs), (672, MarketTask.Child),
        (700, MarketTask.Hawker), (CommonLoafReserveMinute, MarketTask.SetAsideLoaf),
        (CommonLoafCollectMinute, MarketTask.CollectLoaf), (823, MarketTask.Cloth), (833, MarketTask.Weaver),
        (915, MarketTask.Rumor), (1063, MarketTask.RoadRaid), (1215, MarketTask.Prowler),
    ];

    readonly Navigator livingNavigator = new();
    readonly Dictionary<(Vector2 From, Vector2 To), Walk> livingWalks = new();
    readonly int[] livingStock = new int[LivingGoods.Length];
    readonly int[] livingPurses = new int[LivingPeople.Length];
    readonly List<SavedLivingEvent> livingEvents = [];
    int livingThrough = -1, livingGrain, livingFuel, livingPathStamp = -1, livingCrossingDay = -1;
    bool livingPathBuilt;

    static bool StallIsOpen(int minute) => minute is >= MarketOpening and < MarketClosing;
    int LivingMinute => (int)Math.Floor(ResidentTimeHours * 60);
    static int DayChoice(int day, int salt, int options) => (int)(unchecked(((uint)day + 1) * 2654435761u + (uint)salt * 2246822519u) % (uint)options);
    static int HunterCatch(int day) => DayChoice(day, 7, 5) switch { 0 => 3, 1 => 2, 2 => 4, 3 => 2, _ => 0 };

    void StartLivingVale()
    {
        int day = Math.Max(0, LivingMinute / MinutesPerDay);
        livingThrough = day * MinutesPerDay - 1;
        livingGrain = 3;
        livingFuel = 3;
        livingStock[(int)MarketGood.Herbs] = 2;
        livingStock[(int)MarketGood.Cloth] = 1;
        livingPurses[(int)Local.Trader] = 28;
        livingPurses[(int)Local.Hunter] = 8;
        livingPurses[(int)Local.Baker] = 8;
        livingPurses[(int)Local.Pilgrim] = 15;
        livingPurses[(int)Local.Child] = 2;
        livingPurses[(int)Local.Herbalist] = 5;
        livingPurses[(int)Local.Weaver] = 12;
        livingPurses[(int)Local.Landlord] = 8;
    }

    SavedLivingVale CaptureLivingVale()
    {
        AdvanceLivingVale();
        return new(livingThrough, livingGrain, (int[])livingStock.Clone(), (int[])livingPurses.Clone(), livingEvents.ToArray(), livingCrossingDay, livingFuel);
    }

    void LoadLivingVale(SavedLivingVale saved)
    {
        if (saved == null || saved.ThroughMinute < -1 || saved.Stock?.Length != livingStock.Length || saved.Purses?.Length != livingPurses.Length) return;
        livingThrough = Math.Clamp(saved.ThroughMinute, 0, LivingMinute);
        livingGrain = Math.Clamp(saved.Grain, 0, StockLimit);
        livingFuel = Math.Clamp(saved.Fuel, 0, StockLimit);
        livingCrossingDay = Math.Clamp(saved.CrossingDay, -1, LivingMinute / MinutesPerDay);
        for (int i = 0; i < livingStock.Length; i++) livingStock[i] = Math.Clamp(saved.Stock[i], 0, StockLimit);
        for (int i = 0; i < livingPurses.Length; i++) livingPurses[i] = Math.Clamp(saved.Purses[i], 0, 999);
        livingEvents.AddRange((saved.Events ?? []).Where(action => action is { Minute: >= 0, Quantity: > 0, Text.Length: <= 200 }
            && action.Minute <= livingThrough && (action.Actor == "player" || LivingPeople.Any(person => person.Id == action.Actor))
            && (action.Good is ("" or "grain") || LivingGoods.Any(good => good.Id == action.Good))).OrderBy(action => action.Minute).TakeLast(KeptMarketEvents));
        int day = livingThrough / MinutesPerDay;
        // Older saves from the walk to market have not recorded the baked batch yet.
        if (livingThrough % MinutesPerDay is >= BakeMinute and < BreadDeliveryMinute &&
            LastCarry(Local.Baker, "bread", "bake", day) == 0 && LastCarry(Local.Baker, "bread", "bake-skipped", day) == 0)
            BakeForTheStall(livingThrough);
    }

    void AddMarketEvent(int time, string kind, Local actor, string good, int quantity, string text) =>
        AddMarketEvent(time, kind, LivingPeople[(int)actor].Id, good, quantity, text);

    void AddMarketEvent(int time, string kind, string actor, string good, int quantity, string text)
    {
        if (livingEvents.Count >= KeptMarketEvents) livingEvents.RemoveAt(0);
        livingEvents.Add(new(time, kind, actor, good, quantity, text));
    }

    // Prices are in pennies. Cloth and provisions are more expensive when only the last units remain.
    int PennyPrice(MarketGood good)
    {
        int stock = livingStock[(int)good];
        return Math.Max(1, LivingGoods[(int)good].OrdinaryPrice + (stock <= 1 ? 1 : stock >= 7 ? -1 : 0));
    }

    void TransferPennies(Local source, Local recipient, int amount)
    {
        int paid = Math.Min(amount, Math.Min(livingPurses[(int)source], 999 - livingPurses[(int)recipient]));
        livingPurses[(int)source] -= paid;
        livingPurses[(int)recipient] += paid;
    }

    int StallBid(MarketGood good) => Math.Max(1, LivingGoods[(int)good].OrdinaryPrice - 1);
    int DeliverySize(MarketGood good, int supply) => Math.Min(StockLimit - livingStock[(int)good],
        Math.Min(supply, livingPurses[(int)Local.Trader] / StallBid(good)));

    int BakeForTheStall(int minute)
    {
        int batch = DeliverySize(MarketGood.Bread, Math.Min(livingGrain * 2, livingFuel * 4));
        if (batch == 0)
        {
            AddMarketEvent(minute, "bake-skipped", Local.Baker, "bread", 1, "Merrit leaves the oven idle for the morning.");
            return 0;
        }
        livingGrain -= (batch + 1) / 2;
        livingFuel -= (batch + 3) / 4;
        AddMarketEvent(minute, "bake", Local.Baker, "bread", batch, $"Merrit takes {batch} fresh oat loaves out of the oven.");
        return batch;
    }

    void Deliver(int minute, MarketGood good, int supply, Local producer, string description)
    {
        int amount = DeliverySize(good, supply);
        if (amount <= 0) return;
        livingStock[(int)good] += amount;
        TransferPennies(Local.Trader, producer, StallBid(good) * amount);
        AddMarketEvent(minute, "delivery", producer, LivingGoods[(int)good].Id, amount, description);
    }

    void Purchase(int minute, MarketGood good, Local buyer, string description)
    {
        int index = (int)good;
        int price = PennyPrice(good);
        if (livingStock[index] == 0 || livingPurses[(int)buyer] < price) return;
        livingStock[index]--;
        TransferPennies(buyer, Local.Trader, price);
        AddMarketEvent(minute, "purchase", buyer, LivingGoods[index].Id, 1, description);
    }

    void ProcessMarketTask(int day, int minute, MarketTask task)
    {
        switch (task)
        {
            case MarketTask.Wages:
                // Imported caravan spending and outside wages bring a small amount of currency into the village.
                livingPurses[(int)Local.Pilgrim] = Math.Min(22, livingPurses[(int)Local.Pilgrim] + 3);
                if (livingPurses[(int)Local.Baker] >= 1) TransferPennies(Local.Baker, Local.Child, 1);
                if (GuardsWatchViolence(day)) AddMarketEvent(minute, "patrol", Local.Guard, "", 1,
                    "After a complaint was posted, Ossa takes the morning watch between the board and the market.");
                else if (GuardsInvestigate(day)) AddMarketEvent(minute, "patrol", Local.Guard, "", 1,
                    "Ossa takes an extra morning shift after the theft.");
                break;
            case MarketTask.Rent when day % 3 == 0 && livingPurses[(int)Local.Baker] >= 2:
                TransferPennies(Local.Baker, Local.Landlord, 2);
                AddMarketEvent(minute, "rent", Local.Landlord, "", 2, "Idris collects two pennies from Merrit under the posted oven lease.");
                break;
            case MarketTask.Cart:
                livingGrain = Math.Min(StockLimit, livingGrain + (Bell ? 3 : day % 2));
                livingFuel = Math.Min(StockLimit, livingFuel + (Bell ? 2 : 1 - day % 2));
                if (Bell) livingPurses[(int)Local.Trader] = Math.Min(36, livingPurses[(int)Local.Trader] + 7);
                break;
            case MarketTask.Bake:
                BakeForTheStall(minute);
                break;
            case MarketTask.Oven:
                int batch = LastCarry(Local.Baker, "bread", "bake", day);
                Deliver(minute, MarketGood.Bread, batch, Local.Baker, "Merrit sets fresh oat loaves on the counter.");
                break;
            case MarketTask.Hunter:
                Deliver(minute, MarketGood.Rabbit, HunterCatch(day), Local.Hunter, "Sorel hands the morning’s rabbits over to Nella.");
                break;
            case MarketTask.Pilgrim:
                Purchase(minute, MarketGood.Bread, Local.Pilgrim, "Tavian buys a loaf to take to the shrine.");
                break;
            case MarketTask.Herbs when !HerbalistHasFever(day):
                Deliver(minute, MarketGood.Herbs, 1 + DayChoice(day, 13, 3), Local.Herbalist, "Anwen delivers herbs from the bank garden.");
                break;
            case MarketTask.Child:
                Purchase(minute, MarketGood.Bread, Local.Child, "Pip buys bread for the oven household.");
                break;
            case MarketTask.Hawker when DayChoice(day, 5, 3) == 0 && livingPurses[(int)Local.Pilgrim] > 1:
                TransferPennies(Local.Pilgrim, Local.Hawker, 1);
                AddMarketEvent(minute, "fraud", Local.Hawker, "", 1, "Tavian pays Kes a penny for a road fee that the ferry charter never authorized.");
                break;
            case MarketTask.SetAsideLoaf:
                SetAsideCommonLoaf(minute);
                break;
            case MarketTask.CollectLoaf:
                // Older saves can reach pickup after the new reservation time has already passed.
                if (livingThrough >= day * MinutesPerDay + CommonLoafReserveMinute &&
                    LastCarry(Local.Wayfarer, "bread", "gift", day) == 0 && !CommonLoafReserved(day))
                    SetAsideCommonLoaf(minute);
                if (CommonLoafReserved(day))
                    AddMarketEvent(minute, "gift", Local.Wayfarer, "bread", 1, "Ruth collects the common loaf from the stall.");
                break;
            case MarketTask.Cloth:
                Deliver(minute, MarketGood.Cloth, 1, Local.Weaver, "Siva exchanges a bolt woven on the rented loom.");
                break;
            case MarketTask.Weaver:
                Purchase(minute, MarketGood.Rabbit, Local.Weaver, "Siva buys a rabbit to share with the loom household.");
                break;
            case MarketTask.Rumor when DayChoice(day, 37, 3) == 0:
                AddMarketEvent(minute, "rumor", Local.Doomsayer, "", 1,
                    "Vessa warns that the river will rise. Ossa checks the depth marks before asking anyone to move their goods.");
                break;
            case MarketTask.RoadRaid when Bell && !GuardsInvestigate(day) && DayChoice(day, 41, 4) == 0 && livingGrain > 0:
                int lostGrain = Math.Min(2, livingGrain);
                livingGrain -= lostGrain;
                AddMarketEvent(minute, "raid", Local.Bandit, "grain", lostGrain,
                    "Tarn’s crew takes grain from a cart near the toll track. There will be less flour at tomorrow’s oven.");
                break;
            case MarketTask.Prowler when DayChoice(day, 19, 3) == 0 && livingStock[(int)MarketGood.Bread] > 0:
                livingStock[(int)MarketGood.Bread]--;
                AddMarketEvent(minute, "theft", Local.Prowler, "bread", 1, "A loaf goes missing from the closed stall. Ossa checks the lane at dawn.");
                break;
        }
    }

    void AdvanceLivingVale()
    {
        if (livingThrough < 0) StartLivingVale();
        int now = LivingMinute;
        if (Bell && livingCrossingDay < 0) livingCrossingDay = now / MinutesPerDay;
        if (now <= livingThrough) return;
        for (int day = Math.Max(0, livingThrough) / MinutesPerDay; day <= now / MinutesPerDay; day++)
            foreach (var (minute, task) in DayMarket)
            {
                int absolute = day * MinutesPerDay + minute;
                if (absolute > livingThrough && absolute <= now) ProcessMarketTask(day, absolute, task);
            }
        livingThrough = now;
    }

    bool NearLivingMarket => !IsIndoors && Vale.InReach(Player, LivingMarket, 1.72f, Built, Blocks);

    int BarterTimber(int index) => LivingGoods[index].Timber + (livingStock[index] == 1 ? 1 : 0);

    string BarterBlock(int index, int cost)
    {
        if (!StallIsOpen(LivingMinute % MinutesPerDay)) return "Stall closed";
        if (!NearLivingMarket) return "Move closer to the stall";
        if (CombatLocked || HeldResidentSite >= 0) return "Finish the confrontation before trading";
        if (livingStock[index] == 0) return "Sold out";
        if (livingFuel + cost > StockLimit) return "The oven’s fuel bin is full";
        if (Timber < cost) return $"Bring {cost - Timber} more timber";
        return inventory.RoomFor((int)LivingGoods[index].PackItem) == 0 ? "Make room in your pack" : "";
    }

    public bool BarterLivingVale(string good)
    {
        int index = Array.FindIndex(LivingGoods, item => item.Id == good);
        if (index < 0) return false;
        AdvanceLivingVale();
        int cost = BarterTimber(index);
        string block = BarterBlock(index, cost);
        if (block.Length > 0)
        {
            Say("hint", block + ".");
            return false;
        }
        Item packItem = LivingGoods[index].PackItem;
        Add(Item.Wood, -cost);
        livingFuel += cost;
        livingStock[index]--;
        Add(packItem, 1);
        string text = $"Nella trades 1 {ItemNames[(int)packItem].ToLowerInvariant()} for {cost} timber for the oven.";
        AddMarketEvent(LivingMinute, "barter", "player", good, 1, text);
        Changed();
        Say("store", "+1 " + ItemNames[(int)packItem] + " · " + cost + " timber delivered to the oven");
        return true;
    }

    internal float LivingSurface(Vector2 point) => Vale.Surface(point, Built);

    internal float LivingStep(Vector2 from, Vector2 to) => Vale.Segment(from, to, Built, Blocks)
        ? Vale.Surface(to, Built) : float.NaN;

    Walk LivingRoute(Vector2 from, Vector2 to)
    {
        var key = (from, to);
        if (livingWalks.TryGetValue(key, out var cached)) return cached;
        var start = Vale.NearestStandable(from, Built, Blocks);
        var end = Vale.NearestStandable(to, Built, Blocks);
        var points = livingNavigator.Route(start, end, Built, Blocks).Prepend(start).ToArray();
        var lengths = new float[points.Length];
        for (int i = 1; i < points.Length; i++) lengths[i] = lengths[i - 1] + Vector2.Distance(points[i - 1], points[i]);
        return livingWalks[key] = new(points, lengths, lengths[^1]);
    }

    int LastCarry(Local actor, string good, string kind, int day) => livingEvents.LastOrDefault(action =>
        action.Actor == LivingPeople[(int)actor].Id && action.Good == good && action.Kind == kind && action.Minute / MinutesPerDay == day)?.Quantity ?? 0;

    bool CommonLoafReserved(int day) => LastCarry(Local.Baker, "bread", "gift-reserved", day) > 0 &&
        LastCarry(Local.Wayfarer, "bread", "gift", day) == 0;

    void SetAsideCommonLoaf(int minute)
    {
        if (livingStock[(int)MarketGood.Bread] <= 1) return;
        livingStock[(int)MarketGood.Bread]--;
        AddMarketEvent(minute, "gift-reserved", Local.Baker, "bread", 1, "Merrit sets a spare loaf aside at the stall for Ruth.");
    }

    bool GuardsInvestigate(int day) => livingEvents.Any(action =>
        action.Kind is ("theft" or "raid") && action.Minute / MinutesPerDay == day - 1);

    bool GuardsWatchViolence(int day) => westbankReports.Any(report => OpenWestbankReport(report) &&
        (report.Crime == WestbankAssault || IsFatalReport(report)) && (int)(report.ReportAt / 24) == day - 1);

    ValeLivingActor LivingActor(Local local, int day, double minute)
    {
        var person = LivingPeople[(int)local];
        var stops = local switch
        {
            Local.Pilgrim when Bell && day > livingCrossingDay => EastPilgrim,
            Local.Guard when GuardsWatchViolence(day) => GuardAfterViolence,
            Local.Guard when GuardsInvestigate(day) => GuardAfterTheft,
            Local.Herbalist when HerbalistHasFever(day) => HerbalistSick,
            _ => person.Stops,
        };
        int index = Array.FindLastIndex(stops, stop => stop.Minute <= minute);
        var stop = stops[index];
        var next = index + 1 < stops.Length ? stops[index + 1] : stop;
        var at = Vale.NearestStandable(stop.At, Built, Blocks);
        float yaw = 0;
        bool moving = false;
        var marker = at - LivingMarket;
        if (marker.LengthSquared() < 1.65f * 1.65f)
            yaw = MathF.Atan2(LivingMarket.X - at.X, LivingMarket.Y - at.Y);
        if (stop.Visible && stop.At != next.At)
        {
            var route = LivingRoute(stop.At, next.At);
            float traveled = route.Distance * (float)Math.Clamp((minute - stop.Minute) / (next.Minute - stop.Minute), 0, 1);
            for (int i = 1; i < route.Points.Length; i++)
            {
                if (route.Lengths[i] < traveled || route.Lengths[i] <= route.Lengths[i - 1]) continue;
                Vector2 delta = route.Points[i] - route.Points[i - 1];
                at = route.Points[i - 1] + delta * ((traveled - route.Lengths[i - 1]) / (route.Lengths[i] - route.Lengths[i - 1]));
                yaw = MathF.Atan2(delta.X, delta.Y);
                moving = true;
                break;
            }
        }
        int count = local switch
        {
            Local.Hunter when stop.Carry == "rabbit" => HunterCatch(day),
            Local.Baker when stop.Carry == "bread" => LastCarry(local, "bread", "bake", day),
            Local.Herbalist when stop.Carry == "herbs" => 1 + DayChoice(day, 13, 3),
            Local.Pilgrim or Local.Child when stop.Carry == "bread" => LastCarry(local, "bread", "purchase", day),
            Local.Wayfarer when stop.Carry == "bread" => LastCarry(local, "bread", "gift", day),
            Local.Weaver when stop.Carry == "rabbit" => LastCarry(local, "rabbit", "purchase", day),
            Local.Prowler when stop.Carry == "bread" => LastCarry(local, "bread", "theft", day),
            Local.Bandit when stop.Carry == "grain" => LastCarry(local, "grain", "raid", day),
            _ => stop.Count,
        };
        string condition = local switch
        {
            Local.Wayfarer when LastCarry(local, "bread", "gift", day) > 0 => "Relieved",
            Local.Pilgrim when livingEvents.Any(action => action.Kind == "fraud" && action.Minute / MinutesPerDay == day) => "Troubled",
            Local.Hunter when HunterCatch(day) == 0 => "Empty-handed",
            Local.Weaver when DayChoice(day, 27, 7) == 0 => "Aching hands",
            Local.Herbalist when HerbalistHasFever(day) => "Feverish",
            Local.Baker when livingFuel == 0 => "Out of oven fuel",
            Local.Wayfarer when minute > 13 * 60 + 25 => "Hungry",
            _ => person.Condition,
        };
        string activity = local switch
        {
            Local.Hunter when stop.Carry == "rabbit" && count == 0 => "Walking in with an empty game hook",
            Local.Hunter when stop.Minute == 8 * 60 + 4 && LastCarry(local, "rabbit", "delivery", day) == 0 => "Talking with Nella",
            Local.Baker when stop.Carry == "bread" && count == 0 => "Going to the market empty-handed",
            Local.Baker when stop.Minute == BreadDeliveryMinute && LastCarry(local, "bread", "delivery", day) == 0 => "Checking when the oven can bake again",
            Local.Baker when stop.Minute == CommonLoafReserveMinute && !CommonLoafReserved(day) => "Checking a nearly empty bread shelf",
            Local.Wayfarer when stop.Minute == CommonLoafCollectMinute && count == 0 => "Waiting by an empty shelf",
            Local.Wayfarer when stop.Minute == 13 * 60 + 36 && count == 0 => "Heading back without a loaf",
            _ => stop.Activity,
        };
        return new(person.Id, person.Name, person.People, person.Role, person.Home, person.Background, condition,
            activity, count > 0 ? stop.Carry : "", count, at.X, at.Y, yaw, moving, stop.Visible && (local != Local.Bandit || Bell));
    }

    public string ReadLivingVale()
    {
        AdvanceLivingVale();
        // A new build changes ferry paths. Player construction can also close a walking lane.
        if (livingPathBuilt != Built || livingPathStamp != WorldRevision)
        {
            livingPathBuilt = Built;
            livingPathStamp = WorldRevision;
            livingWalks.Clear();
        }
        int day = LivingMinute / MinutesPerDay;
        double minute = ResidentTimeHours * 60 % MinutesPerDay;
        return JsonSerializer.Serialize(new ValeLivingView(ResidentTimeHours, day + 1, minute / 60,
            StallIsOpen((int)minute), LivingMarket.X, LivingMarket.Y,
            Enumerable.Range(0, LivingPeople.Length).Select(i => LivingActor((Local)i, day, minute)).ToArray(),
            Enumerable.Range(0, LivingGoods.Length).Select(i =>
            {
                var good = LivingGoods[i];
                int cost = BarterTimber(i);
                string block = BarterBlock(i, cost);
                return new ValeLivingGood(good.Id, good.Name, livingStock[i], block.Length == 0, $"{cost} timber", block, good.Use);
            }).ToArray(),
            livingEvents.Select(action => new ValeLivingEvent(action.Minute / 60d, action.Kind, action.Actor, action.Good, action.Quantity, action.Text)).ToArray(),
            livingFuel, livingGrain, CommonLoafReserved(day)),
            LivingValeDisplayContext.Default.ValeLivingView);
    }
}
