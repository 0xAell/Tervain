using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedLivingEvent(int Minute, string Kind, string Actor, string Good, int Quantity, string Text);
public sealed record SavedMarketHandoff(int Minute, int Quantity);
public sealed record SavedLivingVale(int ThroughMinute, int Grain, int[] Stock, int[] Purses, SavedLivingEvent[] Events, int CrossingDay = -1, int Fuel = 3, int PendingHunterDelivery = -1, SavedMarketHandoff[] PendingDeliveries = null, SavedMarketHandoff[] PendingHandoffs = null, int ComplaintWatchDay = -1, int RuthPlayerLoafMinute = -1);

internal sealed record ValeLivingActor(string Id, string Name, string People, string Role, string Home, string Background,
    string Condition, string Activity, string Carry, int CarryCount, float X, float Z, float Yaw, bool Moving, bool Visible, string SupportStage = null, bool UnsoldCargo = false);
internal sealed record ValeLivingGood(string Id, string Name, int Stock, bool CanBarter, string Barter, string Block, string Use, int InPack, bool LastInStock);
internal sealed record ValeLivingEvent(double Hour, string Kind, string Actor, string Good, int Quantity, string Text);
internal sealed record ValeDeliverySpace(float X, float Z, float Radius);
internal sealed record ValeLivingView(double Hours, int Day, double Hour, bool MarketOpen, float MarketX, float MarketZ,
    ValeLivingActor[] Actors, ValeLivingGood[] Goods, ValeLivingEvent[] Events, int Fuel, int Grain, bool CommonLoafReserved, AllyView Supporter = null, string TradeRestriction = "", int OpensAt = 0, int ClosesAt = 0, string WaterSupply = "", bool VendorAtCounter = true, bool RuthLoafFromTraveler = false, bool SalvageSackOnWagon = true, bool OvenHot = false, int OvenTrayLoaves = 0, ValeDeliverySpace BlockedDelivery = null)
{
    public bool PlayerBlocksDelivery => BlockedDelivery != null;
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(ValeLivingView))]
internal partial class LivingValeDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    internal const int LivingMarketSite = 34;
    static readonly Vector2 LivingMarket = new(-13.2f, 2.08f);
    static readonly Vector2 CommonOven = new(-15.35f, -2.1f);
    static readonly Vector2 WeaverLoom = new(-18.05f, -1.55f);
    static readonly Vector2 HerbGarden = new(-6.35f, 6.45f);
    static readonly Vector2 CampHearth = new(-15.1f, 3.25f);
    const int MinutesPerDay = 1440, StockLimit = 12, KeptMarketEvents = 24, MarketOpening = 7 * 60 + 25, MarketClosing = 17 * 60 + 25;
    const string ComplaintPatrol = "Ossa takes the morning watch between the notice board and the market while a violence complaint remains open.";
    const string PriorComplaintPatrol = "After a complaint was posted, Ossa takes the morning watch between the board and the market.";
    const int WagonGrainPickup = 7 * 60 + 15;
    const int FreightDelivery = 7 * 60 + 23;
    const int OvenStokeMinute = 6 * 60 + 42, OvenCoolMinute = 8 * 60 + 8;
    const int BakeMinute = 7 * 60 + 25, BreadPickupMinute = 7 * 60 + 28, BreadDeliveryMinute = 7 * 60 + 42;
    const int CommonLoafReserveMinute = 13 * 60 + 13, CommonLoafCollectMinute = 13 * 60 + 23, RuthLeavesStall = 13 * 60 + 32;

    enum MarketGood { Rabbit, Bread, Herbs, Cloth, Stone }
    enum Local { Trader, Hunter, Baker, Pilgrim, Guard, Child, Herbalist, Wayfarer, Hawker, Weaver, Landlord, Runner, Prowler, Priest, Bandit, Doomsayer, Freighter }
    const int HunterDelivery = 8 * 60 + 4, HunterLeavesStall = 8 * 60 + 12;
    const int BreadLeavesStall = 7 * 60 + 56, HerbDelivery = 9 * 60 + 20, HerbsLeaveStall = 9 * 60 + 27;
    const int QuarryLeavesStall = 8 * 60 + 35;
    static readonly Vector2 SupplierBerth = new(-14.62f, 2.15f), QuarryBerth = new(-11.15f, 2.52f);

    const int PilgrimPurchase = 8 * 60 + 34, PilgrimLeavesStall = 8 * 60 + 42;
    const int WeaverExchange = 13 * 60 + 53, WeaverLeavesStall = 13 * 60 + 59;
    const int ChildPurchase = 11 * 60 + 12, ChildLeavesStall = 11 * 60 + 20;
    static readonly Vector2 ShopperBerth = new(-13.25f, 3.25f);

    enum HandoffKind { Delivery, Purchase, Gift }

    sealed record MarketHandoff(Local Person, MarketGood Good, int Arrival, int Departure, Vector2 Berth, string Receipt,
        HandoffKind Kind = HandoffKind.Delivery);
    static readonly MarketHandoff[] MarketHandoffs = [
        new(Local.Baker, MarketGood.Bread, BreadDeliveryMinute, BreadLeavesStall, SupplierBerth, "Merrit sets fresh oat loaves on the counter."),
        new(Local.Hunter, MarketGood.Rabbit, HunterDelivery, HunterLeavesStall, SupplierBerth, "Sorel hands the morning’s rabbits over to Nella."),
        new(Local.Runner, MarketGood.Stone, QuarryDelivery, QuarryLeavesStall, QuarryBerth, "Rilo unloads quarried stone at Nella’s stall."),
        new(Local.Herbalist, MarketGood.Herbs, HerbDelivery, HerbsLeaveStall, SupplierBerth, "Anwen delivers herbs from the bank garden."),
        new(Local.Pilgrim, MarketGood.Bread, PilgrimPurchase, PilgrimLeavesStall, ShopperBerth, "Tavian buys a loaf to take to the shrine.", HandoffKind.Purchase),
        new(Local.Child, MarketGood.Bread, ChildPurchase, ChildLeavesStall, ShopperBerth, "Pip buys bread for the oven household.", HandoffKind.Purchase),
        new(Local.Weaver, MarketGood.Rabbit, WeaverExchange, WeaverLeavesStall, SupplierBerth, "Siva buys a rabbit to share with the loom household.", HandoffKind.Purchase),
        new(Local.Wayfarer, MarketGood.Bread, CommonLoafCollectMinute, RuthLeavesStall, ShopperBerth, "Ruth collects the common loaf from the stall.", HandoffKind.Gift),
    ];
    static MarketHandoff HandoffFor(int minute) => Array.Find(MarketHandoffs, handoff => handoff.Arrival == minute);

    enum MarketTask { Watch, Wages, Rent, Cart, Bake, Oven, Hunter, Pilgrim, Herbs, Child, Hawker, SetAsideLoaf, CollectLoaf, Weaver, Prowler, RoadRaid, Rumor, Vigil, Quarry }

    sealed record Good(string Id, string Name, int OrdinaryPrice, Item PackItem, int Timber, string Use);
    sealed record Stop(int Minute, Vector2 At, string Activity, bool Visible = true, string Carry = "", int Count = 0, int FaceSite = -1, Vector2? FacePoint = null);
    sealed record Person(string Id, string Name, string People, string Role, string Home, string Background, string Condition, Stop[] Stops);
    sealed record Walk(Vector2[] Points, float[] Lengths, float Distance);
    static Stop At(int hour, int minutes, float x, float z, string activity, bool visible = true, string carry = "", int count = 0, int faceSite = -1, Vector2? facePoint = null) =>
        new(hour * 60 + minutes, new(x, z), activity, visible, carry, count, faceSite, facePoint);

    static readonly Good[] LivingGoods =
    [
        new("rabbit", "Rabbits", 4, Item.Rabbit, 2, "Cook over a campfire"),
        new("bread", "Oat loaves", 2, Item.Bread, 1, "Eat from your pack for +2 HP"),
        new("herbs", "River herbs", 3, Item.Herb, 2, "Gathered locally for dressings and offerings"),
        new("cloth", "Woven cloth", 5, Item.Cloth, 3, "Combine with river herbs to make a dressing"),
        new("stone", "Quarry stone", 4, Item.Stone, 2, "Use in construction"),
    ];

    // Walking legs sit between a departure and an arrival. Adjacent equal positions are deliberate pauses or work.
    // Westbank's market uses four clear sides: Nella behind the north counter, suppliers on the west,
    // shoppers along the open south front, and the traveler on the east approach. Craft stations give
    // the oven, loom, herb garden, shrine grove, and carters' hearth their own uncrowded space.
    static readonly Person[] LivingPeople =
    [
        new("trader", "Nella Flint", "Gnome", "Stall keeper", "Westbank leasehold", "Nella co-owns the stall with the baker’s household. She records credit as flour, not interest.", "Lively",
        [At(0,0,-14.1f,-2.5f,"At home",false), At(7,9,-14.1f,-2.5f,"Carrying the stock cloth",carry:"cloth",count:1),
         At(7,23,-13.25f,.98f,"Opening the stall"), At(12,10,-13.25f,.98f,"Weighing the morning sales"),
         At(17,25,-13.25f,.98f,"Taking stock back to the shed",carry:"cloth",count:1), At(17,42,-14.1f,-2.5f,"At home",false)]),
        new("hunter", "Sorel Ash", "Elf", "Hunter", "Alder commonwood", "Sorel shares a managed commonwood. The households take turns resting the warrens, so some days the hooks are empty.", "Alert",
        [At(0,0,-19.8f,4.5f,"Out on the common",false), At(7,50,-19.8f,4.5f,"Walking in with the morning catch",carry:"rabbit"),
         At(8,4,SupplierBerth.X,SupplierBerth.Y,"Handing over the catch"), At(8,12,SupplierBerth.X,SupplierBerth.Y,"Heading back to the alder edge"),
         At(8,24,-19.8f,4.5f,"Out on the common",false), At(16,50,-18.45f,3.65f,"Checking the woodland boundary"),
         At(16,56,-16.6f,2.48f,"Resting by the carters’ fire",facePoint:CampHearth), At(19,10,-16.6f,2.48f,"Going home"), At(19,19,-19.8f,4.5f,"At home",false)]),
        new("baker", "Merrit of the Ash Oven", "Human", "Baker", "Rented common oven", "Merrit pays to use the oven and puts aside one loaf for a traveler when there is enough.", "Steady",
        [At(0,0,-14.35f,-2.35f,"Sheltering by the oven",false), At(6,42,-14.35f,-2.35f,"Tending the oven fire",facePoint:CommonOven),
         new(BakeMinute, new(-14.35f, -2.35f), "Cooling fresh loaves on the oven tray", FacePoint: CommonOven),
         new(BreadPickupMinute, new(-14.35f, -2.35f), "Taking fresh bread to market", Carry: "bread"), At(7,42,SupplierBerth.X,SupplierBerth.Y,"Setting bread on the stall"),
         new(BreadLeavesStall, SupplierBerth,"Returning to the oven"), At(8,8,-14.35f,-2.35f,"Mixing the next dough",facePoint:CommonOven), At(12,58,-14.35f,-2.35f,"Going to check for a spare loaf"),
         At(13,13,-14.62f,2.15f,"Putting a loaf aside for Ruth"), At(13,19,-14.62f,2.15f,"Going back to the oven"),
         At(13,36,-14.35f,-2.35f,"Cleaning the oven",facePoint:CommonOven), At(18,25,-14.35f,-2.35f,"At home",false)]),
        new("pilgrim", "Tavian", "Orc", "Pilgrim", "Saltward caravan route", "A witness to the Open Wells oath, Tavian walks to the Threefold shrine with a list of wells lost to tolls.", "Blessed",
        [At(0,0,-19.7f,3.25f,"On the west road",false), At(8,9,-19.7f,3.25f,"Coming down the west road"),
         At(8,34,ShopperBerth.X,ShopperBerth.Y,"Buying bread for the road"), At(8,42,ShopperBerth.X,ShopperBerth.Y,"Taking bread to the shrine",carry:"bread"),
         At(9,5,-15.55f,7.10f,"Keeping vigil at the shrine",faceSite:33), At(11,22,-15.55f,7.10f,"Walking to the carters’ road for news"),
         At(11,32,-16.52f,3.67f,"Asking how the ferry road is kept",faceSite:11), At(11,47,-16.52f,3.67f,"Following the ferry road"),
         At(12,11,-5.5f,1.98f,"Reading the old flood signs",faceSite:12), At(13,28,-5.5f,1.98f,"Following the bank back west"),
         At(14,0,-19.7f,3.25f,"On the west road",false)]),
        new("guard", "Ossa Fen", "Human", "Watch patrol", "Westbank households", "The households rotate paid watches. Ossa’s rule is to ask twice before laying hands on anyone.", "Watchful",
        [At(0,0,-10.95f,2.74f,"Keeping the night watch",faceSite:7), At(2,25,-10.95f,2.74f,"Checking the ferry approach"),
         At(2,38,-5.14f,1.65f,"Watching the river",faceSite:3), At(4,10,-5.14f,1.65f,"Walking back to the board"),
         At(4,23,-10.95f,2.74f,"Reading the night notes",faceSite:7), At(6,20,-10.95f,2.74f,"Going off watch"), At(6,36,-11.2f,-3.3f,"Off duty",false),
         At(8,48,-11.2f,-3.3f,"Walking the market round"), At(9,0,-9.55f,1.25f,"Watching the market lane",faceSite:34),
         At(12,10,-9.55f,1.25f,"Going down to the timber road"), At(12,17,-7.03f,-.27f,"Clearing the walking lane",faceSite:3),
         At(16,30,-7.03f,-.27f,"Heading back to the board"), At(16,42,-10.95f,2.74f,"Taking over the night watch",faceSite:7)]),
        new("child", "Pip", "Goblin", "Oven helper", "Westbank leasehold", "Pip lives with an aunt and wants an oven of their own. They are paid in pennies for sweeping and carrying notes.", "Energetic",
        [At(0,0,-15.45f,-1.05f,"At home",false), At(8,10,-15.45f,-1.05f,"Going to help at the grain wagon"),
         At(8,13,-16.55f,-.96f,"Sorting the grain sacks",faceSite:11), At(8,52,-16.55f,-.96f,"Running along the track"),
         At(9,4,-8.51f,1.94f,"Skipping from stone to stone"), At(11,5,-8.51f,1.94f,"Taking the baker’s change to the stall"),
         At(11,12,ShopperBerth.X,ShopperBerth.Y,"Buying the household loaf"), At(11,20,ShopperBerth.X,ShopperBerth.Y,"Taking bread home",carry:"bread"),
         At(11,31,-15.45f,-1.05f,"Sweeping oven ash",facePoint:CommonOven), At(16,5,-15.45f,-1.05f,"At home",false)]),
        new("herbalist", "Anwen Reed", "Elf", "Herbalist", "Bank garden", "Anwen keeps part of every harvest for people who cannot pay. The riverside plots pass by use and care.", "Low on sleep",
        [At(0,0,-6.82f,5.46f,"Resting beside the garden",false), At(6,34,-6.82f,5.46f,"Sorting river herbs",facePoint:HerbGarden),
         At(9,0,-6.82f,5.46f,"Carrying a bundle to market",carry:"herbs",count:2), At(9,20,SupplierBerth.X,SupplierBerth.Y,"Selling the morning herbs"),
         At(9,27,SupplierBerth.X,SupplierBerth.Y,"Walking back to the bank plots"), At(9,47,-6.82f,5.46f,"Harvesting spare leaves",facePoint:HerbGarden),
         At(18,30,-6.82f,5.46f,"Resting beside the garden",false)]),
        new("wayfarer", "Ruth Vale", "Human", "Day laborer", "No fixed home", "The flood took Ruth’s room and work. She offers to mend baskets but sometimes has to eat at the common oven.", "Tired",
        [At(0,0,-16.15f,3.55f,"Sleeping by the carters’ hearth",facePoint:CampHearth), At(8,2,-16.15f,3.55f,"Looking for day work"),
         At(8,6,-16.92f,1.86f,"Waiting for day work at the wagon",faceSite:11), At(10,54,-16.92f,1.86f,"Heading over to the notice board"),
         At(11,12,-10.25f,2.85f,"Looking for posted work",faceSite:7), At(13,12,-10.25f,2.85f,"Going to the baker’s meeting place"),
         At(13,20,-13.25f,3.25f,"Checking for the common loaf"), At(13,23,ShopperBerth.X,ShopperBerth.Y,"Collecting the common loaf",carry:"bread"),
         At(13,32,ShopperBerth.X,ShopperBerth.Y,"Going back to the shelter",carry:"bread"),
         At(13,39,-16.15f,3.55f,"Mending a spare basket",facePoint:CampHearth), At(20,0,-16.15f,3.55f,"Sleeping by the carters’ hearth",facePoint:CampHearth)]),
        new("hawker", "Kes Tallow", "Gnome", "Road hawker", "East-road rooming house", "Kes walks ahead of caravans selling weather gossip. Ossa has already caught them pretending to collect a road fee once.", "Restless",
        [At(0,0,-19.8f,1.45f,"Out on the road",false), At(11,14,-19.8f,1.45f,"Coming in ahead of the carts"),
         At(11,22,-17.45f,3.25f,"Calling to the passing carters",faceSite:11), At(12,25,-17.45f,3.25f,"Going back before the evening watch"),
         At(12,33,-19.8f,1.45f,"Out on the road",false)]),
        new("weaver", "Siva Knot", "Goblin", "Weaver", "Rented loom room", "Siva rents the loom by the week. Their cousin left bonded service in the old salt towns. The household refuses to sell labor by the bond.", "Focused",
        [At(0,0,-17.05f,-1.65f,"At home",false), At(7,37,-17.05f,-1.65f,"Weaving on the rented loom",facePoint:WeaverLoom),
         At(13,28,-17.05f,-1.65f,"Taking a folded bolt to the exchange",carry:"cloth",count:1), At(13,43,SupplierBerth.X,SupplierBerth.Y,"Waiting to trade cloth for food",carry:"cloth"),
         At(13,53,SupplierBerth.X,SupplierBerth.Y,"Trading cloth for food",carry:"cloth"),
         At(13,59,SupplierBerth.X,SupplierBerth.Y,"Taking the household provisions home",carry:"rabbit"), At(14,8,-17.05f,-1.65f,"Dressing the loom",facePoint:WeaverLoom),
         At(18,15,-17.05f,-1.65f,"At home",false)]),
        new("landlord", "Idris Kettle", "Orc", "House steward", "Cottage freehold", "Idris holds the kiln shed and three rooms in trust for their family. The oven’s lease is posted where anyone can read it.", "Businesslike",
        [At(0,0,-16.1f,-2.65f,"At home",false), At(6,42,-16.1f,-2.65f,"Walking to inspect the shared oven"),
         At(6,47,-13.35f,-2.55f,"Collecting the oven rent when due",facePoint:CommonOven), At(7,2,-13.35f,-2.55f,"Making rounds"),
         At(7,5,-12.26f,-2.48f,"Checking a tenant’s broken step"), At(11,51,-12.26f,-2.48f,"Going back to the cottage"), At(11,59,-16.1f,-2.65f,"At home",false)]),
        new("runner", "Rilo Dock", "Gnome", "Charter courier", "Windrow caravan yards", "Rilo worked under a debt bond before the crossing charter freed them. They carry written claims for travelers refused a fair hearing.", "Reserved",
        [At(0,0,-19.6f,6.10f,"On the south road",false), At(10,10,-19.6f,6.10f,"Running in with road letters"), At(10,26,-10.85f,2.8f,"Leaving a copy at the board",faceSite:7),
         At(10,54,-10.85f,2.8f,"Heading out toward the next hold"), At(11,10,-19.6f,6.10f,"On the south road",false)]),
        new("prowler", "Jori Pike", "Human", "Prowler", "Old river sheds", "Jori slept in the abandoned sheds after the toll road closed. The baker’s free loaf and Ossa’s watch both change how much trouble reaches the stall.", "Nervous",
        [At(0,0,-18.28f,3.78f,"Out of sight",false), At(19,57,-18.28f,3.78f,"Skirting the west road"), At(20,7,-14.62f,2.15f,"Looking through the closing stock"),
         At(20,19,-14.62f,2.15f,"Leaving the market lane",carry:"bread"), At(20,29,-18.28f,3.78f,"Out of sight",false)]),
        new("priest", "Mira Lowstep", "Goblin", "Shrine caretaker", "Threefold shelter", "Mira takes vows for the Threefold shrine. The offering basin feeds people before the priests eat.", "Calm",
        [At(0,0,-13.75f,6.95f,"Keeping a night lantern",faceSite:33), At(6,19,-13.75f,6.95f,"Sweeping the shrine steps",faceSite:33), At(11,11,-13.75f,6.95f,"Going to visit the bank households"),
         At(11,22,-8.42f,3.84f,"Asking after sick households"), At(12,6,-8.42f,3.84f,"Returning to the shrine"), At(12,18,-13.75f,6.95f,"Hearing the afternoon vows",faceSite:33),
         At(19,0,-13.75f,6.95f,"Keeping a night lantern",faceSite:33)]),
        new("bandit", "Tarn Splitrail", "Human", "Road brigand", "The disused toll post", "Tarn’s crew sells stolen grain two villages away. They watch the pass for times a carter is alone.", "Guarded",
        [At(0,0,-19.8f,6.2f,"Waiting out of sight",false), At(17,18,-19.8f,6.2f,"Coming down the old toll track"),
         At(17,32,-18.09f,1.30f,"Watching the goods road"), At(17,48,-18.09f,1.30f,"Leaving by the toll track",carry:"grain"),
         At(18,1,-19.8f,6.2f,"Out of sight",false)]),
        new("doomsayer", "Vessa Bellmark", "Elf", "Roadside preacher", "The westbound pilgrim road", "Vessa survived the flood and hears warnings in ordinary weather. Some households offer a place at the hearth. Others tire of the noise.", "Uneasy",
        [At(0,0,-20.2f,4.4f,"On the west road",false), At(14,54,-20.2f,4.4f,"Walking into the village"),
         At(15,15,-10.22f,3.74f,"Warning travelers beside the board",faceSite:7), At(16,25,-10.22f,3.74f,"Leaving before dark"),
         At(16,46,-20.2f,4.4f,"On the west road",false)]),
        new("freighter", "Brin Axle", "Human", "Freight carter", "Rillford waystation",
            "Brin hauls the bins that the road agreement pays for. They check the bridge pins on every return trip.", "Focused",
        [At(0,0,11.7f,4.4f,"Waiting at the waystation",false),
         At(6,24,11.7f,4.4f,"Pulling grain to the shared oven",carry:"grain"),
         new(FreightDelivery,new(-13.55f,-1.75f),"Unloading the Assembly freight",Carry:"grain"),
         At(7,36,-13.55f,-1.75f,"Returning the handcart to Rillford",carry:"grain"),
         At(8,38,11.7f,4.4f,"Storing the cart at the waystation",false)]),
    ];

    static Stop[] BellNightRoute(Local local, int leave, int arrive, int returnAt, Vector2 spot, string duty)
    {
        var ordinary = LivingPeople[(int)local].Stops;
        Stop home = ordinary[^1];
        return
        [
            .. ordinary,
            new(leave, home.At, "Walking to the belfry for Bell Night"),
            new(arrive, spot, duty, FaceSite: FerryBell),
            new(returnAt, spot, "Heading home from Bell Night"),
            home with { Minute = returnAt + arrive - leave },
        ];
    }

    const int FirstBellNightDeparture = 19 * 60 + 13;
    static readonly Stop[] BellNightNella = BellNightRoute(Local.Trader, FirstBellNightDeparture, 20 * 60 + 21,
        21 * 60 + 2, new(10.0f, -4.85f), "Listening for the household names on Bell Night");
    static readonly Stop[] BellNightMerrit = BellNightRoute(Local.Baker, 19 * 60 + 21, 20 * 60 + 25,
        21 * 60 + 9, new(10.25f, -3.8f), "Keeping the oven household’s place on Bell Night");
    static Stop[] WagonGrainRoute(Stop[] baker) =>
    [
        .. baker.TakeWhile(stop => stop.Minute < 7 * 60 + 3),
        At(7,3,-14.35f,-2.35f,"Going to collect the salvaged grain"),
        At(7,13,-15.7f,1.55f,"Lifting the grain off the wagon",faceSite:WagonSite),
        new(WagonGrainPickup, new(-15.7f, 1.55f), "Carrying salvaged grain to the oven", Carry: "grain", Count: 2),
        new(FreightDelivery, new(-14.35f,-2.35f),"Emptying the wagon sack into the oven’s grain bin",FacePoint:CommonOven),
        .. baker.SkipWhile(stop => stop.Minute <= FreightDelivery),
    ];

    static readonly Stop[] WagonGrainMerrit = WagonGrainRoute(LivingPeople[(int)Local.Baker].Stops);
    static readonly Stop[] WagonGrainBellNightMerrit = WagonGrainRoute(BellNightMerrit);

    static readonly Stop[] BellNightPip = BellNightRoute(Local.Child, 19 * 60 + 26, 20 * 60 + 27,
        21 * 60 + 7, new(11.0f, -4.9f), "Calling the household names on Bell Night");

    const int QuarryDelivery = 8 * 60 + 23;
    static readonly Stop[] QuarryCourier =
    [
        At(0,0,11.7f,4.4f,"Waiting at Rillford waystation",false),
        At(7,28,11.7f,4.4f,"Taking the quarry shipment to Westbank",carry:"stone"),
        At(8,23,QuarryBerth.X,QuarryBerth.Y,"Unloading quarry stone",facePoint:LivingMarket),
        At(8,35,QuarryBerth.X,QuarryBerth.Y,"Heading back to the south road"),
        .. LivingPeople[(int)Local.Runner].Stops.Skip(1),
    ];

    static readonly Stop[] EastPilgrim =
    [
        .. LivingPeople[(int)Local.Pilgrim].Stops.TakeWhile(stop => stop.Minute < 12 * 60 + 11),
        At(12,11,-5.5f,1.98f,"Reading the old flood signs",faceSite:12), At(13,7,-5.5f,1.98f,"Crossing the repaired span"),
        At(13,49,11.7f,4.4f,"Stopping at Rillford waystation",faceSite:10), At(15,20,11.7f,4.4f,"Taking the east road"),
        At(15,40,19.65f,3.25f,"On the east road",false),
    ];

    static readonly Stop[] GuardAfterTheft =
    [
        .. LivingPeople[(int)Local.Guard].Stops.TakeWhile(stop => stop.Minute < 6 * 60 + 20),
        At(6,20,-10.95f,2.74f,"Heading to check the missing bread"),
        At(6,55,-12.02f,.88f,"Checking the stall after the missing loaf"),
        At(8,13,-12.02f,.88f,"Walking back when the stall opens"),
        .. LivingPeople[(int)Local.Guard].Stops.SkipWhile(stop => stop.Minute < 8 * 60 + 48),
    ];

    static readonly Stop[] GuardAfterViolence =
    [
        .. LivingPeople[(int)Local.Guard].Stops.TakeWhile(stop => stop.Minute < 6 * 60 + 20),
        At(6,20,-10.95f,2.74f,"Checking complaints at the notice board",faceSite:7),
        At(8,13,-10.95f,2.74f,"Walking the notice lane on watch"),
        At(8,55,-9.55f,1.25f,"Watching the lane between the market and notice board"),
        .. LivingPeople[(int)Local.Guard].Stops.SkipWhile(stop => stop.Minute < 12 * 60 + 10),
    ];

    static readonly Stop[] PriestAfterLoss =
    [
        .. LivingPeople[(int)Local.Priest].Stops.TakeWhile(stop => stop.Minute < 10 * 60 + 35),
        At(10,35,-13.75f,6.95f,"Going to read the Westbank notice"),
        At(10,58,-10.95f,2.74f,"Reading the name on the notice",faceSite:7),
        At(11,14,-10.95f,2.74f,"Returning to light a remembrance candle"),
        At(11,37,-13.75f,6.95f,"Keeping vigil for a lost neighbor",faceSite:33),
        At(18,40,-13.75f,6.95f,"Keeping a night lantern",faceSite:33),
    ];

    static readonly Stop[] HerbalistSick = [At(0,0,-6.82f,5.46f,"Resting beside the garden",facePoint:HerbGarden)];
    static bool HerbalistHasFever(int day) => day > 0 && DayChoice(day, 31, 7) == 0;

    static readonly (int Minute, MarketTask Task)[] DayMarket =
    [
        (380, MarketTask.Watch), (390, MarketTask.Wages), (415, MarketTask.Rent), (FreightDelivery, MarketTask.Cart), (BakeMinute, MarketTask.Bake), (BreadDeliveryMinute, MarketTask.Oven),
        (HunterDelivery, MarketTask.Hunter), (QuarryDelivery, MarketTask.Quarry), (PilgrimPurchase, MarketTask.Pilgrim), (HerbDelivery, MarketTask.Herbs), (ChildPurchase, MarketTask.Child),
        (697, MarketTask.Vigil), (700, MarketTask.Hawker), (CommonLoafReserveMinute, MarketTask.SetAsideLoaf),
        (CommonLoafCollectMinute, MarketTask.CollectLoaf), (WeaverExchange, MarketTask.Weaver),
        (915, MarketTask.Rumor), (1063, MarketTask.RoadRaid), (1215, MarketTask.Prowler),
    ];

    readonly Navigator livingNavigator = new();
    readonly Dictionary<(Vector2 From, Vector2 To), Walk> livingWalks = new();
    readonly int[] livingStock = new int[LivingGoods.Length];
    readonly int[] livingPurses = new int[LivingPeople.Length];
    readonly List<SavedLivingEvent> livingEvents = [];
    readonly List<SavedMarketHandoff> pendingHandoffs = [];
    int livingThrough = -1, livingGrain, livingFuel, livingPathStamp = -1, livingCrossingDay = -1;
    bool livingPathBuilt;
    int complaintWatchDay = -1, ruthPlayerLoafMinute = -1;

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
        return new(livingThrough, livingGrain, (int[])livingStock.Clone(), (int[])livingPurses.Clone(), livingEvents.ToArray(), livingCrossingDay, livingFuel, PendingHandoffs: pendingHandoffs.ToArray(), ComplaintWatchDay: complaintWatchDay, RuthPlayerLoafMinute: ruthPlayerLoafMinute);
    }

    void LoadLivingVale(SavedLivingVale saved)
    {
        if (saved == null || saved.ThroughMinute < -1 || (saved.Stock == null || saved.Stock.Length < (int)MarketGood.Stone || saved.Stock.Length > livingStock.Length) || (saved.Purses == null || saved.Purses.Length < (int)Local.Freighter || saved.Purses.Length > livingPurses.Length)) return;
        livingThrough = Math.Clamp(saved.ThroughMinute, 0, LivingMinute);
        foreach (var pending in saved.PendingHandoffs ?? saved.PendingDeliveries ?? [])
            if (pending is { Minute: >= 0, Quantity: > 0 and <= StockLimit } &&
                pending.Minute <= livingThrough && HandoffFor(pending.Minute % MinutesPerDay) != null &&
                !pendingHandoffs.Any(delivery => delivery.Minute == pending.Minute))
                pendingHandoffs.Add(pending);
        int legacyHunter = saved.PendingHunterDelivery;
        if (legacyHunter >= 0 && legacyHunter % MinutesPerDay == HunterDelivery && legacyHunter <= livingThrough &&
            !pendingHandoffs.Any(delivery => delivery.Minute == legacyHunter))
            pendingHandoffs.Add(new(legacyHunter, HunterCatch(legacyHunter / MinutesPerDay)));
        livingGrain = Math.Clamp(saved.Grain, 0, StockLimit);
        livingFuel = Math.Clamp(saved.Fuel, 0, StockLimit);
        livingCrossingDay = Math.Clamp(saved.CrossingDay, -1, LivingMinute / MinutesPerDay);
        if (saved.RuthPlayerLoafMinute is >= 0 && saved.RuthPlayerLoafMinute <= livingThrough)
            ruthPlayerLoafMinute = saved.RuthPlayerLoafMinute;
        for (int i = 0; i < saved.Stock.Length; i++) livingStock[i] = Math.Clamp(saved.Stock[i], 0, StockLimit);
        for (int i = 0; i < saved.Purses.Length; i++) livingPurses[i] = Math.Clamp(saved.Purses[i], 0, 999);
        livingEvents.AddRange((saved.Events ?? []).Where(action => action is { Minute: >= 0, Quantity: > 0, Text.Length: <= 200 }
            && action.Minute <= livingThrough && (action.Actor == "player" || LivingPeople.Any(person => person.Id == action.Actor))
            && (action.Good is ("" or "grain") || LivingGoods.Any(good => good.Id == action.Good))).OrderBy(action => action.Minute).TakeLast(KeptMarketEvents));
        int day = livingThrough / MinutesPerDay;
        complaintWatchDay = saved.ComplaintWatchDay == day || livingEvents.Any(action =>
            action.Minute / MinutesPerDay == day && action.Kind == "patrol" &&
            action.Actor == LivingPeople[(int)Local.Guard].Id && action.Text is ComplaintPatrol or PriorComplaintPatrol)
            ? day : -1;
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
        int dough = livingGrain * 2, heat = livingFuel * 4;
        int batch = DeliverySize(MarketGood.Bread, Math.Min(dough, heat));
        if (batch == 0)
        {
            string reason = dough == 0 ? "there is no grain to mill" :
                heat == 0 ? "the oven has no fuel" :
                livingStock[(int)MarketGood.Bread] == StockLimit
                    ? "the stall’s bread shelf is full" : "Nella cannot pay for a batch";
            AddMarketEvent(minute, "bake-skipped", Local.Baker, "bread", 1, $"Merrit skips the morning bake because {reason}.");
            return 0;
        }
        livingGrain -= (batch + 1) / 2;
        livingFuel -= (batch + 3) / 4;
        string limit = batch < Math.Min(dough, heat) ? " Merrit bakes only what the stall can take." :
            heat < dough ? " The fuel on hand limits the batch." :
            dough < heat ? " The grain on hand limits the batch." : "";
        AddMarketEvent(minute, "bake", Local.Baker, "bread", batch,
            $"Merrit takes {batch} fresh oat loaves out of the oven.{limit}");
        return batch;
    }

    int Deliver(int minute, MarketGood good, int supply, Local producer, string description)
    {
        int amount = DeliverySize(good, supply);
        if (amount <= 0) return 0;
        livingStock[(int)good] += amount;
        TransferPennies(Local.Trader, producer, StallBid(good) * amount);
        AddMarketEvent(minute, "delivery", producer, LivingGoods[(int)good].Id, amount, description);
        return amount;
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

    string OvenWaterSupply => LocalWaterSupply + (campaign.Ending switch
    {
        "iron-charter" => " The Marcher charter sends two grain on the road each morning.",
        "open-ledger" => " The councils share one grain on alternating mornings.",
        "still-water" => " There is no outside shipment. The households keep their shared draw.",
        _ => "",
    });

    string LocalWaterSupply => campaign.Allocation switch
    {
        "rillford" => "The mill has first draw. The baker receives a full grain delivery.",
        "quarry" => "The quarry has first draw. Westbank receives quarry stone. The baker uses grain already on hand.",
        "rotation" => "The shared draw brings smaller shipments of grain and quarry stone.",
        _ => "",
    };

    static (int Grain, int Stone) WaterShipments(string allocation) => allocation switch
    {
        "rillford" => (4, 0),
        "quarry" => (0, 4),
        "rotation" => (2, 2),
        _ => (0, 0),
    };

    int GrainCartSupply(int day) => campaign.Allocation.Length > 0
        ? WaterShipments(campaign.Allocation).Grain : Bell ? 3 : day % 2;

    int AssemblyGrain(int day) => day < campaign.FreightFromDay ? 0 : campaign.Ending switch
    {
        "iron-charter" => 2,
        "open-ledger" when day % 2 == 1 => 1,
        _ => 0,
    };

    int QuarryShipment => WaterShipments(campaign.Allocation).Stone;

    const float DeliveryClearance = .85f;
    bool BerthBlocked(Vector2 berth) => !IsIndoors &&
        Vector2.DistanceSquared(Player, berth) < DeliveryClearance * DeliveryClearance;

    // The visible cast can lag behind its schedule while yielding to other people.
    string[] marketArrivals;

    internal void ObserveMarketArrivals(string arrived) =>
        marketArrivals = arrived.Split(',', StringSplitOptions.RemoveEmptyEntries);

    bool ObservingMarket => marketArrivals != null && !IsIndoors &&
        Vector2.DistanceSquared(Player, LivingMarket) < 12 * 12;

    bool AtMarketCounter(Local person) =>
        !ObservingMarket || marketArrivals.Contains(LivingPeople[(int)person].Id);

    bool HandoffMustWait(MarketHandoff handoff) =>
        BerthBlocked(handoff.Berth) || !AtMarketCounter(Local.Trader) || !AtMarketCounter(handoff.Person);

    void TradeWeaverProvisions(int minute, MarketHandoff handoff)
    {
        int day = minute / MinutesPerDay;
        // An older save may already have sold this day’s bolt before the rabbit purchase.
        if (LastCarry(Local.Weaver, "cloth", "delivery", day) == 0)
        {
            int price = PennyPrice(MarketGood.Rabbit);
            int clothPay = StallBid(MarketGood.Cloth);
            if (livingStock[(int)MarketGood.Rabbit] <= 0 || DeliverySize(MarketGood.Cloth, 1) == 0 ||
                Math.Min(999, livingPurses[(int)Local.Weaver] + clothPay) < price) return;
            Deliver(minute, MarketGood.Cloth, 1, Local.Weaver, "Siva exchanges a bolt woven on the rented loom.");
        }
        Purchase(minute, MarketGood.Rabbit, Local.Weaver, handoff.Receipt);
    }

    void BookHandoff(int minute, int quantity, MarketHandoff handoff)
    {
        if (handoff.Person == Local.Weaver) TradeWeaverProvisions(minute, handoff);
        else if (handoff.Kind == HandoffKind.Gift)
        {
            if (CommonLoafReserved(minute / MinutesPerDay))
                AddMarketEvent(minute, "gift", handoff.Person, "bread", quantity, handoff.Receipt);
        }
        else if (handoff.Kind == HandoffKind.Purchase) Purchase(minute, handoff.Good, handoff.Person, handoff.Receipt);
        else
        {
            int free = StockLimit - livingStock[(int)handoff.Good];
            int delivered = Deliver(minute, handoff.Good, quantity, handoff.Person, handoff.Receipt);
            if (delivered < quantity)
            {
                var good = LivingGoods[(int)handoff.Good];
                string name = LivingPeople[(int)handoff.Person].Name.Split(' ')[0];
                string limit = free <= delivered ? "The stall has no more room" : "Nella is short on coin";
                string sale = delivered == 0 ? "takes none" : $"takes {delivered} of {quantity}";
                AddMarketEvent(minute, "delivery-return", handoff.Person, good.Id, quantity - delivered,
                    $"{limit}. Nella {sale} from the {good.Name.ToLowerInvariant()} shipment. {name} keeps the rest.");
            }
        }
    }

    void ScheduleHandoff(int minute, int quantity, bool timeSkipped)
    {
        if (quantity <= 0) return;
        var delivery = HandoffFor(minute % MinutesPerDay);
        if (!timeSkipped && LivingMinute < minute + delivery.Departure - delivery.Arrival && HandoffMustWait(delivery))
            pendingHandoffs.Add(new(minute, quantity));
        else BookHandoff(minute, quantity, delivery);
    }

    void CheckPendingHandoffs(int minute, bool timeSkipped = false)
    {
        for (int i = 0; i < pendingHandoffs.Count;)
        {
            var pending = pendingHandoffs[i];
            var delivery = HandoffFor(pending.Minute % MinutesPerDay);
            int departure = pending.Minute + delivery.Departure - delivery.Arrival;
            if (delivery.Person == Local.Hunter && supporter?.Id == "hunter")
                pendingHandoffs.RemoveAt(i);
            else if (minute >= departure)
            {
                string good = LivingGoods[(int)delivery.Good].Id;
                string name = LivingPeople[(int)delivery.Person].Name.Split(' ')[0];
                if (delivery.Kind == HandoffKind.Gift)
                {
                    if (CommonLoafReserved(departure / MinutesPerDay))
                    {
                        livingStock[(int)MarketGood.Bread] = Math.Min(StockLimit, livingStock[(int)MarketGood.Bread] + 1);
                        AddMarketEvent(departure, "gift-returned", Local.Wayfarer, good, 1,
                            "Ruth leaves empty-handed. Nella puts the reserved loaf back on the shelf.");
                    }
                }
                else if (delivery.Kind == HandoffKind.Purchase)
                    AddMarketEvent(departure, "purchase-missed", delivery.Person, good, 1,
                        delivery.Person == Local.Weaver && LastCarry(Local.Weaver, "cloth", "delivery", departure / MinutesPerDay) == 0
                            ? "Siva takes the unsold cloth home before reaching the counter."
                            : $"{name} leaves empty-handed before reaching the counter.");
                else AddMarketEvent(departure, "delivery-missed", delivery.Person, good, pending.Quantity,
                    $"{name} takes the shipment away before reaching the delivery space.");
                pendingHandoffs.RemoveAt(i);
            }
            else if (minute > pending.Minute && (timeSkipped || !HandoffMustWait(delivery)))
            {
                BookHandoff(minute, pending.Quantity, delivery);
                pendingHandoffs.RemoveAt(i);
            }
            else i++;
        }
    }

    void ProcessMarketTask(int day, int minute, MarketTask task, bool timeSkipped)
    {
        switch (task)
        {
            case MarketTask.Wages:
                // Imported caravan spending and outside wages bring a small amount of currency into the village.
                livingPurses[(int)Local.Pilgrim] = Math.Min(22, livingPurses[(int)Local.Pilgrim] + 3);
                if (livingPurses[(int)Local.Baker] >= 1) TransferPennies(Local.Baker, Local.Child, 1);
                break;
            case MarketTask.Watch:
                if (GuardsWatchViolence(day))
                {
                    complaintWatchDay = day;
                    AddMarketEvent(minute, "patrol", Local.Guard, "", 1, ComplaintPatrol);
                }
                else if (GuardsInvestigate(day)) AddMarketEvent(minute, "patrol", Local.Guard, "", 1,
                    "Ossa takes an extra morning shift after the theft.");
                break;
            case MarketTask.Rent when day % 3 == 0 && livingPurses[(int)Local.Baker] >= 2:
                TransferPennies(Local.Baker, Local.Landlord, 2);
                AddMarketEvent(minute, "rent", Local.Landlord, "", 2, "Idris collects two pennies from Merrit under the posted oven lease.");
                break;
            case MarketTask.Cart:
                int grainBefore = livingGrain;
                livingGrain = Math.Min(StockLimit, livingGrain + GrainCartSupply(day));
                int delivered = livingGrain - grainBefore;
                if (delivered > 0 && campaign.Allocation.Length > 0)
                    AddMarketEvent(minute, "grain-cart", Local.Baker, "grain", delivered,
                        $"Merrit receives {delivered} grain for the oven.");
                else if (campaign.Allocation == "quarry")
                    AddMarketEvent(minute, "grain-shortage", Local.Baker, "", 1,
                        "No mill grain arrives while the quarry takes first draw.");
                if (town.WagonFreed && town.WagonGrainDay >= 0 && day >= town.WagonGrainDay)
                {
                    int rescued = Math.Min(2, StockLimit - livingGrain);
                    livingGrain += rescued;
                    if (rescued > 0)
                        AddMarketEvent(minute, "wagon-grain", Local.Baker, "grain", rescued,
                            $"Merrit receives {rescued} salvaged grain from the wagon you freed.");
                    town = town with { WagonGrainDay = -1, WagonGrainUnloadedDay = day };
                    Changed();
                }
                int imported = Math.Min(StockLimit - livingGrain, AssemblyGrain(day));
                if (imported > 0)
                {
                    livingGrain += imported;
                    string shipment = campaign.Ending == "iron-charter" ? "the Marcher freight charter" : "the councils’ shared cart";
                    AddMarketEvent(minute, "assembly-freight", Local.Freighter, "grain", imported,
                        $"Merrit receives {imported} extra grain from {shipment}.");
                }
                livingFuel = Math.Min(StockLimit, livingFuel + (Bell ? 2 : 1 - day % 2));
                if (Bell) livingPurses[(int)Local.Trader] = Math.Min(36, livingPurses[(int)Local.Trader] + 7);
                break;
            case MarketTask.Bake:
                BakeForTheStall(minute);
                break;
            case MarketTask.Oven:
                int batch = LastCarry(Local.Baker, "bread", "bake", day);
                ScheduleHandoff(minute, batch, timeSkipped);
                break;
            case MarketTask.Hunter when supporter?.Id != "hunter":
                ScheduleHandoff(minute, HunterCatch(day), timeSkipped);
                break;
            case MarketTask.Quarry:
                ScheduleHandoff(minute, QuarryShipment, timeSkipped);
                break;
            case MarketTask.Pilgrim:
                ScheduleHandoff(minute, 1, timeSkipped);
                break;
            case MarketTask.Herbs when !HerbalistHasFever(day):
                ScheduleHandoff(minute, 1 + DayChoice(day, 13, 3), timeSkipped);
                break;
            case MarketTask.Child:
                ScheduleHandoff(minute, 1, timeSkipped);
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
                    ScheduleHandoff(minute, 1, timeSkipped);
                break;
            case MarketTask.Vigil:
                if (RememberedLoss(day) is { } loss)
                    AddMarketEvent(minute, "vigil", Local.Priest, "", 1,
                        $"Mira lights a candle at the Threefold shrine for {ResidentShortName(loss.Victim)}.");
                break;
            case MarketTask.Weaver:
                ScheduleHandoff(minute, 1, timeSkipped);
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

    void AdvanceLivingVale(bool timeSkipped = false)
    {
        if (livingThrough < 0) StartLivingVale();
        int now = LivingMinute;
        if (Bell && livingCrossingDay < 0) livingCrossingDay = now / MinutesPerDay;
        if (now <= livingThrough)
        {
            if (now == livingThrough && marketArrivals != null && pendingHandoffs.Count > 0)
                CheckPendingHandoffs(now);
            return;
        }
        // A deliberate wait lets the town run without the player's foreground crowd position.
        // Give visits already in progress their next minute before replaying newer market tasks.
        if (timeSkipped) CheckPendingHandoffs(livingThrough + 1, timeSkipped: true);
        for (int day = Math.Max(0, livingThrough) / MinutesPerDay; day <= now / MinutesPerDay; day++)
            foreach (var (minute, task) in DayMarket)
            {
                int absolute = day * MinutesPerDay + minute;
                if (absolute <= livingThrough || absolute > now) continue;
                CheckPendingHandoffs(absolute, timeSkipped);
                ProcessMarketTask(day, absolute, task, timeSkipped);
            }
        CheckPendingHandoffs(now, timeSkipped);
        livingThrough = now;
    }

    bool NearLivingMarket => !IsIndoors && Vale.InReach(Player, LivingMarket, 1.72f, Built, Blocks);

    bool RuthReceivedPlayerLoaf(int day) =>
        ruthPlayerLoafMinute >= 0 && ruthPlayerLoafMinute / MinutesPerDay == day;

    internal bool OfferRuthLoaf()
    {
        if (IsIndoors || CombatLocked || HeldResidentSite >= 0 || Count(Item.Bread) == 0) return false;
        AdvanceLivingVale();
        PrepareLivingRoutes();
        int day = LivingMinute / MinutesPerDay;
        int minute = LivingMinute % MinutesPerDay;
        if (minute is < RuthLeavesStall or >= 20 * 60 || CommonLoafReserved(day)) return false;
        var ruth = LivingActor(Local.Wayfarer, day, ResidentTimeHours * 60 % MinutesPerDay);
        if (!ruth.Visible || ruth.Condition != "Hungry" || !CanTalkToNeighbor(new(ruth.X, ruth.Z))) return false;
        Add(Item.Bread, -1);
        ruthPlayerLoafMinute = LivingMinute;
        AddMarketEvent(LivingMinute, "player-gift", Local.Wayfarer, "bread", 1, "Ruth accepts an oat loaf from the traveler.");
        Changed();
        return true;
    }

    int BarterTimber(int index) => LivingGoods[index].Timber + (livingStock[index] == 1 ? 1 : 0);

    string MarketTradeRestriction => HasOpenViolenceComplaint
        ? "Nella is withholding trade while the violence complaint is open." : "";

    string BarterBlock(int index, int cost)
    {
        if (!StallIsOpen(LivingMinute % MinutesPerDay)) return "Stall closed";
        if (!NearLivingMarket) return "Move closer to the stall";
        if (CombatLocked || HeldResidentSite >= 0) return "Finish the confrontation before trading";
        if (HasOpenViolenceComplaint) return MarketTradeRestriction;
        if (!AtMarketCounter(Local.Trader)) return "Wait for Nella to reach the counter";
        if (livingStock[index] == 0) return "Sold out";
        int fuelRoom = StockLimit - livingFuel;
        if (fuelRoom == 0) return "The oven’s fuel bin is full. Try after the next bake";
        if (cost > fuelRoom) return $"The oven can take {fuelRoom} timber, but this trade costs {cost}";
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
            Say("hint", block.TrimEnd('.') + ".");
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

    Vector2 freightCenter, freightForward;
    bool freightPresent, freightRouteNotice;
    double freightRouteRetryAt;

    internal void SetFreightFootprint(Vector2 center, float yaw, bool present)
    {
        freightPresent = present && float.IsFinite(center.X) && float.IsFinite(center.Y) && float.IsFinite(yaw);
        if (!freightPresent) return;
        freightCenter = center;
        freightForward = new(MathF.Sin(yaw), MathF.Cos(yaw));
    }

    const float FreightHalfWidth = .68f;

    float FreightClearance(Vector2 point)
    {
        Vector2 delta = point - freightCenter;
        float across = MathF.Abs(delta.X * freightForward.Y - delta.Y * freightForward.X);
        float along = MathF.Abs(Vector2.Dot(delta, freightForward));
        // Wheel-to-wheel width and cart bed, with room for the traveler's body.
        return Math.Max(across - FreightHalfWidth, along - .62f);
    }

    internal bool FreightAt(Vector2 point) => freightPresent && FreightClearance(point) < 0;

    string PlacementTrafficBlock(Vector2 point)
    {
        const float personClearance = .74f;
        if (freightPresent && FreightClearance(point) < ValeScenery.StructureRadius)
            return "Wait for the delivery cart to pass.";
        if (Built && GuardHp > 0 && Touches(Guard, point, personClearance) ||
            residents.Any(resident => Touches(resident.Position, point, personClearance)))
            return "Leave room for the person beside this hex.";

        PrepareLivingRoutes();
        int day = LivingMinute / MinutesPerDay;
        double minute = ResidentTimeHours * 60 % MinutesPerDay;
        int count = AssemblyGrain(day) > 0 ? LivingPeople.Length : (int)Local.Freighter;
        for (int i = 0; i < count; i++)
        {
            var actor = DisplaySupporter(LivingActor((Local)i, day, minute));
            if (actor.Visible && Touches(new(actor.X, actor.Z), point, personClearance))
                return "Leave room for the person beside this hex.";
        }
        return "";
    }

    bool TravelBlocks(Vector2 point) => Blocks(point) ||
        FreightAt(point) && FreightClearance(point) < FreightClearance(Player) - .0001f;

    void WaitForFreightRoute()
    {
        if (freightRouteRetryAt == 0) freightRouteRetryAt = simulationTime + .30;
        if (simulationTime < freightRouteRetryAt) return;
        freightRouteRetryAt = simulationTime + .85;

        // The raised deck has no passing lane. Elsewhere, prefer a short detour to waiting.
        if (!Built || !Vale.Deck(freightCenter) || !Vale.Deck(Player))
        {
            var detour = nav.Route(Player, route[^1], Built, TravelBlocks);
            if (detour.Count > 0 && RouteDistance(Player, detour, 0) <= RouteDistance(Player, route, next) + 2.5f)
            {
                route = detour;
                next = 0;
                return;
            }
        }
        if (freightRouteNotice) return;
        freightRouteNotice = true;
        Say("hint", "Waiting for the cart to clear the way.");
    }

    static float RouteDistance(Vector2 from, List<Vector2> path, int first)
    {
        float distance = 0;
        for (int i = first; i < path.Count; i++)
        {
            distance += Vector2.Distance(from, path[i]);
            from = path[i];
        }
        return distance;
    }

    internal float LivingSurface(Vector2 point) => Vale.Surface(point, Built);

    // Wider shoulders need room beside the counter, shrine, board and wagon.
    bool LivingBlocks(Vector2 point) => Blocks(point) || MathF.Abs(point.X - LivingMarket.X) < 4.5f
        && MathF.Abs(point.Y - LivingMarket.Y) < 3 && !Vale.HasFixtureClearance(point, .36f);

    bool WithinNeighborEarshot(Vector2 from, Vector2 point, float reach) =>
        Vector2.DistanceSquared(from, point) <= reach * reach && Vale.CombatLineOfSight(from, point, Built, Blocks);

    internal bool CanTalkToNeighbor(Vector2 point) => !IsIndoors && WithinNeighborEarshot(Player, point, 2.2f);

    internal bool ApproachNeighbor(Vector2 point, bool retarget)
    {
        if (IsIndoors || CombatLocked || HeldResidentSite >= 0 || !float.IsFinite(point.X) || !float.IsFinite(point.Y))
            return false;
        // Keep a usable waypoint when the neighbor makes a small move around a crowded lane.
        if (retarget && Planned > 0 && WithinNeighborEarshot(Destination, point, 1.95f)) return true;
        var path = nav.Approach(Player, point, 1.7f, Built, TravelBlocks);
        if (path.Count == 0 || path[^1] == Player) return false;
        if (!retarget) Cancel();
        route = path;
        next = 0;
        return true;
    }

    internal bool WildlifeClear(Vector2 point) => !Blocks(point) && Vale.HasFixtureClearance(point, .10f);

    internal float LivingStep(Vector2 from, Vector2 to) => Vale.Segment(from, to, Built, LivingBlocks)
        ? Vale.Surface(to, Built) : float.NaN;

    internal double[] LivingDetour(Vector2 from, Vector2 to) => livingNavigator.Route(from, to, Built, LivingBlocks)
        .SelectMany(point => new double[] { point.X, point.Y }).ToArray();

    Walk LivingRoute(Vector2 from, Vector2 to)
    {
        var key = (from, to);
        if (livingWalks.TryGetValue(key, out var cached)) return cached;
        var start = Vale.NearestStandable(from, Built, LivingBlocks);
        var end = Vale.NearestStandable(to, Built, LivingBlocks);
        var points = livingNavigator.Route(start, end, Built, LivingBlocks).Prepend(start).ToArray();
        var lengths = new float[points.Length];
        for (int i = 1; i < points.Length; i++) lengths[i] = lengths[i - 1] + Vector2.Distance(points[i - 1], points[i]);
        return livingWalks[key] = new(points, lengths, lengths[^1]);
    }

    float StationaryFacing(Stop[] stops, int index, Vector2 at)
    {
        var stop = stops[index];
        if (stop.FaceSite >= 0) return Bearing(Vale.Sites[stop.FaceSite].At - at);
        if (stop.FacePoint is Vector2 look && Vector2.DistanceSquared(look, at) > .01f) return Bearing(look - at);
        if (Vector2.DistanceSquared(at, LivingMarket) < 1.65f * 1.65f) return Bearing(LivingMarket - at);

        // A worker pausing on the road keeps the heading of the last part of their walk.
        for (int previous = index - 1; previous >= 0; previous--)
        {
            if (stops[previous].At == stop.At) continue;
            var path = LivingRoute(stops[previous].At, stop.At).Points;
            for (int i = path.Length - 1; i > 0; i--)
                if (path[i] != path[i - 1]) return Bearing(path[i] - path[i - 1]);
            break;
        }
        return 0;

        static float Bearing(Vector2 direction) => MathF.Atan2(direction.X, direction.Y);
    }

    int LastCarry(Local actor, string good, string kind, int day) => livingEvents.LastOrDefault(action =>
        action.Actor == LivingPeople[(int)actor].Id && action.Good == good && action.Kind == kind && action.Minute / MinutesPerDay == day)?.Quantity ?? 0;

    bool CommonLoafReserved(int day) => LastCarry(Local.Baker, "bread", "gift-reserved", day) > 0 &&
        LastCarry(Local.Wayfarer, "bread", "gift", day) == 0 &&
        LastCarry(Local.Wayfarer, "bread", "gift-returned", day) == 0;

    void SetAsideCommonLoaf(int minute)
    {
        if (livingStock[(int)MarketGood.Bread] <= 1) return;
        livingStock[(int)MarketGood.Bread]--;
        AddMarketEvent(minute, "gift-reserved", Local.Baker, "bread", 1, "Merrit sets a spare loaf aside at the stall for Ruth.");
    }

    bool GuardsInvestigate(int day) => livingEvents.Any(action =>
        action.Kind is ("theft" or "raid") && action.Minute / MinutesPerDay == day - 1);

    bool GuardsWatchViolence(int day) => westbankReports.Any(report => OpenWestbankReport(report) &&
        (report.Crime == WestbankAssault || IsFatalReport(report)) && (int)(report.ReportAt / 24) < day);

    SavedWestbankReport RememberedLoss(int day) => westbankReports.FirstOrDefault(report =>
        report.Filed && IsFatalReport(report) && (int)(report.ReportAt / 24) == day - 1);

    ValeLivingActor LivingActor(Local local, int day, double minute)
    {
        var person = LivingPeople[(int)local];
        bool bellNight = AwaitingCoda || day == bellNightDay;
        bool wagonGrain = town.WagonFreed && (town.WagonGrainDay == day || town.WagonGrainUnloadedDay == day);
        var stops = local switch
        {
            Local.Trader when AwaitingCoda || day == bellNightDay => BellNightNella,
            Local.Baker when wagonGrain => bellNight ? WagonGrainBellNightMerrit : WagonGrainMerrit,
            Local.Baker when bellNight => BellNightMerrit,
            Local.Child when AwaitingCoda || day == bellNightDay => BellNightPip,
            Local.Pilgrim when Bell && day > livingCrossingDay => EastPilgrim,
            Local.Guard when complaintWatchDay == day => GuardAfterViolence,
            Local.Guard when GuardsInvestigate(day) => GuardAfterTheft,
            Local.Priest when RememberedLoss(day) != null => PriestAfterLoss,
            Local.Herbalist when HerbalistHasFever(day) => HerbalistSick,
            Local.Runner when QuarryShipment > 0 => QuarryCourier,
            _ => person.Stops,
        };
        int index = Array.FindLastIndex(stops, stop => stop.Minute <= minute);
        var stop = stops[index];
        var next = index + 1 < stops.Length ? stops[index + 1] : stop;
        var at = Vale.NearestStandable(stop.At, Built, LivingBlocks);
        float yaw = 0;
        bool moving = false;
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
        if (!moving && stop.Visible)
            yaw = StationaryFacing(stops, index, at);
        var shipment = Array.Find(MarketHandoffs, delivery => delivery.Person == local);
        string shipmentGood = shipment == null ? "" : LivingGoods[(int)shipment.Good].Id;
        int queued = shipment != null && stop.Minute == shipment.Arrival
            ? pendingHandoffs.FirstOrDefault(pending => pending.Minute == day * MinutesPerDay + shipment.Arrival)?.Quantity ?? 0 : 0;
        int waiting = shipment is { Kind: HandoffKind.Delivery } ? queued : 0;
        int missed = shipment is { Kind: HandoffKind.Delivery } && stop.Minute == shipment.Departure
            ? LastCarry(local, shipmentGood, "delivery-missed", day) : 0;
        int unsold = shipment is { Kind: HandoffKind.Delivery } &&
            (stop.Minute == shipment.Arrival || stop.Minute == shipment.Departure)
            ? LastCarry(local, shipmentGood, "delivery-return", day) : 0;
        int heldShipment = waiting + missed + unsold;
        string carry = heldShipment > 0 ? shipmentGood : stop.Carry;
        if (local == Local.Weaver && stop.Minute is >= WeaverExchange and <= WeaverLeavesStall)
        {
            if (LastCarry(local, "rabbit", "purchase", day) > 0) carry = "rabbit";
            else carry = LastCarry(local, "cloth", "delivery", day) > 0 ? "" : "cloth";
        }
        bool gifted = local == Local.Wayfarer && RuthReceivedPlayerLoaf(day);
        bool carryingPlayerLoaf = gifted && LivingMinute - ruthPlayerLoafMinute < 18;
        if (carryingPlayerLoaf) carry = "bread";
        int count = local switch
        {
            _ when heldShipment > 0 => heldShipment,
            Local.Hunter when carry == "rabbit" => HunterCatch(day),
            Local.Baker when stop.Carry == "bread" => LastCarry(local, "bread", "bake", day),
            Local.Herbalist when stop.Carry == "herbs" => 1 + DayChoice(day, 13, 3),
            Local.Pilgrim or Local.Child when stop.Carry == "bread" => LastCarry(local, "bread", "purchase", day),
            Local.Wayfarer when carryingPlayerLoaf => 1,
            Local.Wayfarer when stop.Carry == "bread" => LastCarry(local, "bread", "gift", day),
            Local.Weaver when carry == "rabbit" => LastCarry(local, "rabbit", "purchase", day),
            Local.Weaver when carry == "cloth" => 1,
            Local.Prowler when stop.Carry == "bread" => LastCarry(local, "bread", "theft", day),
            Local.Bandit when stop.Carry == "grain" => LastCarry(local, "grain", "raid", day),
            Local.Runner when stop.Carry == "stone" => QuarryShipment,
            Local.Freighter when stop.Carry == "grain" => AssemblyGrain(day) -
                (minute >= FreightDelivery ? LastCarry(local, "grain", "assembly-freight", day) : 0),
            _ => stop.Count,
        };
        string condition = local switch
        {
            Local.Wayfarer when gifted || LastCarry(local, "bread", "gift", day) > 0 => "Relieved",
            Local.Pilgrim when livingEvents.Any(action => action.Kind == "fraud" && action.Minute / MinutesPerDay == day) => "Troubled",
            Local.Hunter when HunterCatch(day) == 0 => "Empty-handed",
            Local.Priest when stops == PriestAfterLoss && minute >= 11 * 60 + 37 => "In mourning",
            Local.Guard when stops == GuardAfterViolence && minute is >= 380 and < 730 => "On the notice watch",
            Local.Weaver when DayChoice(day, 27, 7) == 0 => "Aching hands",
            Local.Herbalist when HerbalistHasFever(day) => "Feverish",
            Local.Baker when livingFuel == 0 => "Out of oven fuel",
            Local.Wayfarer when minute is >= RuthLeavesStall and < 20 * 60 && !CommonLoafReserved(day) => "Hungry",
            _ => person.Condition,
        };
        string activity = local switch
        {
            _ when waiting > 0 => "Waiting for the delivery berth to clear",
            Local.Wayfarer when queued > 0 => "Waiting to collect the reserved loaf",
            _ when queued > 0 => "Waiting for room at the counter",
            Local.Hunter when stop.Carry == "rabbit" && count == 0 => "Walking in with an empty game hook",
            Local.Hunter when stop.Minute == HunterDelivery && LastCarry(local, "rabbit", "delivery", day) == 0 => "Talking with Nella",
            Local.Baker when stop.Minute == BakeMinute && LastCarry(local, "bread", "bake", day) == 0 => "Checking the oven supplies",
            Local.Baker when stop.Carry == "bread" && count == 0 => "Going to the market empty-handed",
            Local.Baker when stop.Minute == BreadDeliveryMinute && LastCarry(local, "bread", "delivery", day) == 0 => "Checking when the oven can bake again",
            Local.Baker when stop.Minute == CommonLoafReserveMinute && !CommonLoafReserved(day) => "Checking a nearly empty bread shelf",
            Local.Wayfarer when stop.Minute == CommonLoafCollectMinute && count == 0 => "Waiting by an empty shelf",
            Local.Wayfarer when stop.Minute == 13 * 60 + 36 && count == 0 => "Heading back without a loaf",
            Local.Runner when stop.Minute == QuarryLeavesStall && unsold + missed > 0 => "Carrying unsold stone back to the south road",
            Local.Hunter when stop.Minute == HunterLeavesStall && unsold + missed > 0 => "Taking the unsold catch back to the alder edge",
            Local.Baker when stop.Minute == BreadLeavesStall && unsold + missed > 0 => "Taking unsold bread back to the common oven",
            Local.Herbalist when stop.Minute == HerbsLeaveStall && unsold + missed > 0 => "Taking unsold herbs back to the bank garden",
            Local.Runner when stop.Minute == QuarryDelivery && LastCarry(local, "stone", "delivery", day) == 0 => "Checking whether Nella can take another shipment",
            _ => stop.Activity,
        };
        return new(person.Id, person.Name, person.People, person.Role, person.Home, person.Background, condition,
            activity, count > 0 ? carry : "", count, at.X, at.Y, yaw, moving, stop.Visible && (local != Local.Bandit || Bell),
            UnsoldCargo: unsold > 0);
    }

    void PrepareLivingRoutes()
    {
        // A new build changes ferry paths. Player construction can also close a walking lane.
        if (livingPathBuilt != Built || livingPathStamp != walkGeometryRevision)
        {
            livingPathBuilt = Built;
            livingPathStamp = walkGeometryRevision;
            livingWalks.Clear();
        }
    }
    public string ReadLivingVale()
    {
        AdvanceLivingVale();
        PrepareLivingRoutes();
        int day = LivingMinute / MinutesPerDay;
        double minute = ResidentTimeHours * 60 % MinutesPerDay;
        var blocked = pendingHandoffs.Select(pending => HandoffFor(pending.Minute % MinutesPerDay))
            .FirstOrDefault(delivery => delivery is { Kind: HandoffKind.Delivery } && BerthBlocked(delivery.Berth));
        return JsonSerializer.Serialize(new ValeLivingView(ResidentTimeHours, day + 1, minute / 60,
            StallIsOpen((int)minute), LivingMarket.X, LivingMarket.Y,
            Enumerable.Range(0, AssemblyGrain(day) > 0 ? LivingPeople.Length : (int)Local.Freighter).Select(i => DisplaySupporter(LivingActor((Local)i, day, minute))).ToArray(),
            Enumerable.Range(0, campaign.Allocation.Length == 0 ? (int)MarketGood.Stone : LivingGoods.Length).Select(i =>
            {
                var good = LivingGoods[i];
                int cost = BarterTimber(i);
                string block = BarterBlock(i, cost);
                return new ValeLivingGood(good.Id, good.Name, livingStock[i], block.Length == 0, $"{cost} timber", block, good.Use,
                    Count(good.PackItem), livingStock[i] == 1);
            }).ToArray(),
            livingEvents.Select(action => new ValeLivingEvent(action.Minute / 60d, action.Kind, action.Actor, action.Good, action.Quantity, action.Text)).ToArray(),
            livingFuel, livingGrain, CommonLoafReserved(day), CurrentAllyView(), MarketTradeRestriction, MarketOpening, MarketClosing, OvenWaterSupply, AtMarketCounter(Local.Trader), RuthReceivedPlayerLoaf(day),
            !town.WagonFreed || town.WagonGrainDay > day || town.WagonGrainDay == day && minute < WagonGrainPickup,
            minute is >= OvenStokeMinute and < OvenCoolMinute &&
                (minute < BakeMinute ? livingFuel > 0 : LastCarry(Local.Baker, "bread", "bake", day) > 0),
            minute is >= BakeMinute and < BreadPickupMinute ? LastCarry(Local.Baker, "bread", "bake", day) : 0,
            blocked == null ? null : new(blocked.Berth.X, blocked.Berth.Y, DeliveryClearance)),
            LivingValeDisplayContext.Default.ValeLivingView);
    }
}
