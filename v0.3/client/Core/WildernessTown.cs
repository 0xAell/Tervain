using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal sealed record WildernessTownSite(string Id, string Name, int Q, int R, string Kind, string Description)
{
    internal HexCoordinates Hex => new(Q, R);
}
internal sealed record WildernessTownMaterial(string Id, string Name, int Count, int Needed);
internal sealed record WildernessTownRecipe(string Id, string Name, string Site, string Description,
    WildernessTownMaterial[] Cost, string Yield, float Time, int Progress, int Strokes, string Block);
internal sealed record WildernessTownChoice(string Id, string Label, string Detail, string Block = null);
internal sealed record WildernessTownDialogue(string Site, string Speaker, string Line, WildernessTownChoice[] Choices);
internal sealed record WildernessTownProject(int Labor, int Required, int Funded, WildernessTownMaterial[] Materials);
internal sealed record WildernessTownView(string Name, WildernessTownSite[] Sites, int Coins, WildernessTownMaterial[] Items,
    string[] Animals, bool Charter, bool CaravanReady, string Objective, string Detail, WildernessTownDialogue Dialogue,
    WildernessTownRecipe[] Recipes, WildernessTownProject Project, bool Plans, string Target);
internal sealed record WildernessTownBatch(string Id, int Progress);
internal sealed record WildernessTownSave(int Coins, bool Charter, bool Plans, int[] Stores, int[] Delivered,
    int Labor, int Animals, int Learned, WildernessTownBatch[] Batches);

internal sealed partial class WildernessJourney
{
    const int RawTimber = 0, RawStone = 1, RawReeds = 2, Boards = 3, Scrap = 4, Rivets = 5,
        Frame = 6, Canvas = 7, Wheels = 8, Fittings = 9;
    const int RequiredCaravanLabor = 12;
    static readonly string[] TownItemIds = ["wood", "stone", "reeds", "boards", "scrap", "rivets", "frame", "canvas", "wheels", "fittings"];
    static readonly string[] TownItemNames = ["Timber", "Stone", "Reeds", "Rough boards", "Salvaged iron", "Rivets",
        "Ash-frame kit", "Reedcloth panels", "Running gear", "Cabin fittings"];
    static readonly int[] TownStackLimits = [10, 10, 10, 20, 10, 8, 3, 3, 3, 3];
    static readonly string[] DraftAnimals = ["Juniper", "Flint"];
    static readonly MaterialCost[] CaravanManifest = [new(Frame, 1), new(Canvas, 1), new(Wheels, 1), new(Fittings, 1)];
    readonly record struct MaterialCost(int Item, int Amount);
    sealed record BenchRecipe(string Id, string Name, string Site, string Description,
        MaterialCost[] Cost, int Output, int Quantity, float Seconds, int Strokes, int Pay);
    static readonly WildernessTownSite[] GreybankSites =
    [
        new("joren", "Joren Voss", 0, -1, "reeve", "Reeve of Greybank. Ask about a yard charter."),
        new("sawmill", "Greybank sawmill", -3, -2, "sawmill", "Saw rough boards and join the cabin frame."),
        new("forge", "Banked forge", -4, -4, "forge", "Work salvaged iron into metal fastenings and running gear."),
        new("loom", "Floodmark loom", 5, -3, "loom", "Weave reedcloth for the cabin roof and the river."),
        new("asha", "Asha Fen", -4, 3, "stockyard", "Stockkeeper. Buy a team or barter for coin."),
        new("hesta", "Hesta Rook", 4, 2, "wainwright", "Wainwright and builder of Greybank’s flood cabins."),
        new("yard", "Caravan yard", 7, 1, "yard", "Deliver built parts and assemble the road cabin here."),
    ];
    static readonly HashSet<HexCoordinates> GreybankScenery =
    [
        new(-6,-1), new(-6,0), new(-5,-1), new(-5,0),
        new(4,-5), new(5,-5), new(4,-4), new(5,-4),
        new(0,5), new(1,5), new(0,6), new(1,6),
    ];
    static readonly Dictionary<HexCoordinates, WildernessTownSite> GreybankGrid = GreybankSites.ToDictionary(site => site.Hex);
    static readonly BenchRecipe[] GreybankRecipes =
    [
        new("craft-boards", "Saw rough boards", "sawmill", "Clamp the log and saw it into three boards.", [new(RawTimber, 3)], Boards, 3, .84f, 3, 1),
        new("craft-rivets", "Forge rivets", "forge", "Heat the salvaged iron and draw the heads at the anvil.",
            [new(RawTimber, 1), new(Scrap, 2)], Rivets, 2, .95f, 3, 1),
        new("craft-frame", "Join the ash frame", "sawmill", "Lay out the two cabin walls and pin the flanges.",
            [new(Boards, 4), new(Rivets, 1)], Frame, 1, .88f, 5, 1),
        new("craft-canvas", "Weave reedcloth", "loom", "Strip the fibers, weave two panels, and waterproof the seams.",
            [new(RawReeds, 4)], Canvas, 1, .92f, 4, 1),
        new("craft-wheels", "Fit the running gear", "forge", "Fit the axletree, bound wheels and iron brake.",
            [new(Boards, 2), new(Rivets, 1)], Wheels, 1, .90f, 4, 1),
        new("craft-fittings", "Make cabin fittings", "hesta", "Make the bunk slats, hearth base, and chest rails.",
            [new(Boards, 2), new(RawStone, 2), new(RawReeds, 2)], Fittings, 1, .88f, 5, 1),
    ];
    // Each material has its own rack. Raw inputs stay in the traveler's three pockets.
    readonly ItemPockets townLocker = new(TownStackLimits.Length, TownStackLimits,
        Enumerable.Range(0, TownStackLimits.Length).ToArray());
    readonly Dictionary<string, ProgressiveCraft> townBatches = new(StringComparer.Ordinal);
    readonly int[] townDelivered = new int[CaravanManifest.Length];
    bool townEnabled, townCharter, townPlans;
    int townCoins, townHerd, townLearned, townLabor;
    string townConversation, townReply;

    internal bool TownEnabled => townEnabled;
    internal bool TownGuildCharter => townCharter;
    internal bool HasTownCaravan => !townEnabled || townLabor >= RequiredCaravanLabor;
    internal int TownAnimals => ((townHerd & 1) == 0 ? 0 : 1) + ((townHerd & 2) == 0 ? 0 : 1);

    internal void BeginTown() => townEnabled = true;

    static WildernessTownSite TownSite(string id) => GreybankSites.FirstOrDefault(site => site.Id == id);
    static WildernessTownSite TownSite(HexCoordinates hex) => GreybankGrid.GetValueOrDefault(hex);
    static BenchRecipe TownRecipe(string id) => GreybankRecipes.FirstOrDefault(recipe => recipe.Id == id);
    bool TownSolid(HexCoordinates hex) => townEnabled && (GreybankScenery.Contains(hex) || GreybankGrid.ContainsKey(hex));

    int TownResource(HexCoordinates hex, int original)
    {
        if (!townEnabled || original == 0) return original;
        if ((hex.X, hex.Z) is (-3, 1) or (2, -3) or (-1, -3) or (4, 0) or (0, 3) or (2, 3))
            return original;
        return GreybankScenery.Contains(hex) || GreybankSites.Any(site => hex.DistanceTo(site.Hex) <= 1) ? 0 : original;
    }

    static bool TownJob(Job job) => job.Kind is "town-use" or "town-build" || TownRecipe(job.Kind) != null;

    int? TownStrokes(Job job) => job.Kind == "town-build" ? RequiredCaravanLabor : TownRecipe(job.Kind)?.Strokes;
    float? TownDuration(Job job) => job.Kind switch
    {
        "town-use" => .10f,
        "town-build" => .76f,
        _ => TownRecipe(job.Kind)?.Seconds,
    };

    float? TownProgress(Job job)
    {
        if (job.Kind == "town-build")
            return Math.Clamp((townLabor + action.Progress(time)) / RequiredCaravanLabor, 0, 1);
        var recipe = TownRecipe(job.Kind);
        if (recipe == null) return null;
        int credited = townBatches.GetValueOrDefault(job.Kind).Progress;
        return Math.Clamp((credited + action.Progress(time)) / recipe.Strokes, 0, 1);
    }

    int TownItemCount(int item) => item < Boards ? pack.Count(item) : townLocker.Count(item);
    static string Quantity(int count, string name) => $"{count} {name.ToLowerInvariant()}";
    string TownWorkBlock(Job job)
    {
        if (!TownJob(job)) return null;
        if (!townEnabled) return "There is no town workstation here.";
        var site = TownSite(job.Hex);
        if (job.Kind == "town-use")
            return site == null ? "Choose a person or workstation." : "";
        if (job.Kind == "town-build")
            return site?.Id == "yard" ? YardBlock() : "Assemble the caravan in Greybank’s yard.";
        var recipe = TownRecipe(job.Kind);
        if (site?.Id != recipe.Site) return $"Use {TownSite(recipe.Site).Name}.";
        return CraftBlock(recipe);
    }

    string CraftBlock(BenchRecipe recipe)
    {
        if (!townCharter) return "Ask Joren Voss for a yard charter first.";
        if (recipe.Output >= Frame && !townPlans) return "Go over the cabin plans with Hesta Rook first.";
        if (HasTownCaravan && recipe.Output >= Frame) return "Your caravan already has this fitting.";
        if (townLocker.RoomFor(recipe.Output) < recipe.Quantity) return "The workshop rack has no room for more.";
        if (townBatches.ContainsKey(recipe.Id)) return "";
        foreach (var ingredient in recipe.Cost)
        {
            int missing = ingredient.Amount - TownItemCount(ingredient.Item);
            if (missing > 0) return $"Need {Quantity(missing, TownItemNames[ingredient.Item])} more.";
        }
        return "";
    }

    string YardBlock()
    {
        if (!townCharter || !townPlans) return "Go over the cabin plans with Hesta Rook first.";
        if (HasTownCaravan) return "Your caravan is assembled.";
        if (townLabor >= TownFundedLabor()) return "Deliver more fittings before working.";
        if (townLabor == RequiredCaravanLabor - 1 && TownAnimals < 2) return "Bring a pair of draft animals to finish commissioning.";
        return "";
    }

    int TownFundedLabor() => ProjectWork.FundedCap(townDelivered.Sum(), CaravanManifest.Sum(entry => entry.Amount), RequiredCaravanLabor);

    void BeginTownWork(Job job)
    {
        var recipe = TownRecipe(job.Kind);
        if (recipe == null || townBatches.ContainsKey(job.Kind)) return;
        // BitCraft reserves the inputs of a new batch once, then restores the outstanding work by recipe.
        foreach (var ingredient in recipe.Cost)
        {
            var inventory = ingredient.Item < Boards ? pack : townLocker;
            inventory.Remove(ingredient.Item, ingredient.Amount);
        }
        townBatches.Add(job.Kind, new(1, 0));
    }

    bool CompleteTownStroke(Job job)
    {
        if (!TownJob(job)) return false;
        if (job.Kind == "town-use")
        {
            var site = TownSite(job.Hex);
            if (site != null)
            {
                townConversation = site.Id;
                townReply = null;
            }
            return true;
        }
        if (job.Kind == "town-build")
        {
            townLabor = ProjectWork.Advance(townLabor, TownFundedLabor(), 1);
            if (townLabor == RequiredCaravanLabor)
            {
                ActivateTownCaravan(job.Hex);
                Announce("The cabin is finished. Juniper and Flint are ready at the hitch.");
            }
            else if (YardBlock() is { Length: > 0 } block) Announce(block);
            else action.Start(job, action.ScheduledEnd, Duration(job));
            return true;
        }

        var recipe = TownRecipe(job.Kind);
        var batch = townBatches[recipe.Id].Advance(recipe.Strokes, 1);
        if (!batch.Finished(recipe.Strokes))
        {
            townBatches[recipe.Id] = batch;
            action.Start(job, action.ScheduledEnd, Duration(job));
            return true;
        }

        townBatches.Remove(recipe.Id);
        townLocker.AddPartial(recipe.Output, recipe.Quantity);
        int mark = 1 << Array.IndexOf(GreybankRecipes, recipe);
        bool first = (townLearned & mark) == 0;
        townLearned |= mark;
        if (first) townCoins += recipe.Pay;
        Announce($"{Quantity(recipe.Quantity, TownItemNames[recipe.Output])} set on the workshop rack." +
            (first ? $" Joren paid {recipe.Pay} crown for your first batch." : ""));
        return true;
    }

    string TownCommand(string kind, int q, int r)
    {
        if (!townEnabled) return null;
        if (kind == "town-close")
        {
            CloseTownDialogue();
            return "";
        }
        if (kind is "town-use" or "town-build" || TownRecipe(kind) != null)
        {
            if (!ValidAxes(q, r)) return "Choose a visible town site.";
            var hex = new HexCoordinates(q, r);
            var site = TownSite(hex);
            if (site?.Id != townConversation) CloseTownDialogue();
            return Order(kind, hex);
        }
        if (kind is not ("town-charter" or "town-mystery" or "town-workshop" or "town-plan" or "town-river" or
            "town-buy-juniper" or "town-buy-flint" or "town-sell-timber" or "town-sell-reeds" or "town-supply" or "town-supply-build")) return null;
        var open = TownSite(townConversation);
        if (open == null || !StandingAt(open.Hex)) return "Speak to the person or use the site first.";
        return kind switch
        {
            "town-charter" when open.Id == "joren" => AcceptGreybankCharter(),
            "town-mystery" when open.Id == "joren" => ReplyTown("The flood gauge at the old ferry rang while it was under water. Ask a river pilot what that means before you follow the lights."),
            "town-workshop" when open.Id == "joren" => ReplyTown("The mill pays for a first batch. Asha also trades for wood and bedding reed. Look for the smith’s dark roof north of the sawmill."),
            "town-plan" when open.Id == "hesta" => ReadCaravanPlans(),
            "town-river" when open.Id == "hesta" => ReplyTown("The cabin stays whole. At sheltered water we can move the running gear onto deck and set ribs beneath the floor. A pilot will know where there’s room to do it."),
            "town-buy-juniper" when open.Id == "asha" => BuyDraftYak(0),
            "town-buy-flint" when open.Id == "asha" => BuyDraftYak(1),
            "town-sell-timber" when open.Id == "asha" => SellTownSupplies(RawTimber),
            "town-sell-reeds" when open.Id == "asha" => SellTownSupplies(RawReeds),
            "town-supply" when open.Id == "yard" => DeliverForCaravan(),
            "town-supply-build" when open.Id == "yard" => DeliverForCaravan(build: true),
            _ => "That choice is unavailable here.",
        };
    }

    void TickTown()
    {
        if (townConversation != null && TownSite(townConversation) is { } site && !StandingAt(site.Hex))
            CloseTownDialogue();
    }

    void CloseTownDialogue()
    {
        townConversation = null;
        townReply = null;
    }

    string ReplyTown(string reply)
    {
        townReply = reply;
        return "";
    }

    string AcceptGreybankCharter()
    {
        if (townCharter) return "You already hold Greybank’s charter.";
        townCharter = true;
        townCoins += 2;
        townLocker.AddPartial(Scrap, 2);
        return ReplyTown("Two crowns from our yard fund. You’ll find some salvaged iron at the forge. I’ll pay for your first batch at each bench. Have Hesta show you how the cabin goes together.");
    }

    string ReadCaravanPlans()
    {
        if (!townCharter) return "Bring a charter from Joren Voss.";
        if (townPlans) return ReplyTown("Frame, cloth, gear and fittings. Let the yard clerk count them before you swing a hammer.");
        townPlans = true;
        return ReplyTown("First the ash frame. The reedcloth and running gear come next. Make the cabin fittings here with me. Bring all four to the yard and find a steady pair at Asha’s pen.");
    }

    string AnimalBlock(int index) => !townCharter ? "Ask Joren for a charter." :
        (townHerd & (1 << index)) != 0 ? $"{DraftAnimals[index]} is already yours." :
        townCoins < 3 ? "You need 3 crowns." : "";

    string BuyDraftYak(int index)
    {
        var block = AnimalBlock(index);
        if (block.Length > 0) return block;
        townCoins -= 3;
        townHerd |= 1 << index;
        return ReplyTown(index == 0
            ? "Juniper’ll put her head against your hand if she trusts you. Keep Flint on her right if you take both."
            : "Flint knows what a brake sounds like. Keep an eye on his shoulders at a ford. I’ll see he’s in harness for you at the yard.");
    }

    string SellTownSupplies(int item)
    {
        if (!townCharter) return "Ask Joren for a charter.";
        if (townCoins >= 98) return "Spend some of your crowns before selling again.";
        if (!pack.Remove(item, 3)) return $"Bring {Quantity(3, TownItemNames[item])} from your pack.";
        townCoins += 2;
        return ReplyTown(item == RawTimber ? "Three lengths, two crowns. Those will mend the fence before the foals put it over."
            : "Three bundles, two crowns. Good. They'll keep the yaks off wet ground tonight.");
    }

    int DeliverableParts() => CaravanManifest.Select((entry, index) =>
        Math.Min(entry.Amount - townDelivered[index], townLocker.Count(entry.Item))).Sum();

    string DeliverForCaravan(bool build = false)
    {
        if (!townPlans) return "Go over the cabin plans with Hesta Rook first.";
        if (HasTownCaravan) return "Your caravan is assembled.";
        int transferred = 0;
        for (int i = 0; i < CaravanManifest.Length; i++)
        {
            var entry = CaravanManifest[i];
            int amount = Math.Min(entry.Amount - townDelivered[i], townLocker.Count(entry.Item));
            if (!townLocker.Remove(entry.Item, amount)) continue;
            townDelivered[i] += amount;
            transferred += amount;
        }
        if (transferred > 0) Announce($"Fittings delivered. {TownFundedLabor()} of {RequiredCaravanLabor} strokes are funded.");
        if (build)
        {
            var block = YardBlock();
            if (block.Length == 0) return Order("town-build", TownSite("yard").Hex);
            if (transferred == 0) return block;
            return ReplyTown(block);
        }
        if (transferred == 0) return "There are no undelivered fittings on the workshop rack.";
        return ReplyTown("I've counted the fittings. You can work up to the funded labor mark.");
    }

    WildernessTownMaterial TownMaterial(MaterialCost entry) => new(TownItemIds[entry.Item], TownItemNames[entry.Item],
        TownItemCount(entry.Item), entry.Amount);

    WildernessTownRecipe RecipeView(BenchRecipe recipe) => new(recipe.Id, recipe.Name, recipe.Site, recipe.Description,
        recipe.Cost.Select(TownMaterial).ToArray(), Quantity(recipe.Quantity, TownItemNames[recipe.Output]),
        recipe.Seconds, townBatches.GetValueOrDefault(recipe.Id).Progress, recipe.Strokes, CraftBlock(recipe));

    WildernessTownDialogue TownDialogue()
    {
        var site = TownSite(townConversation);
        if (site == null || !StandingAt(site.Hex)) return null;
        WildernessTownChoice[] choices;
        string line;
        switch (site.Id)
        {
            case "joren":
                line = townCharter ? "A town lives by what its people can make. How's the yard work going?"
                    : "Welcome to Greybank. The road beyond the flood trees is open again. Bring a house with you if you mean to follow it.";
                choices =
                [
                    new("town-charter", "Take a yard charter", "Open the workshops and receive starting materials.", townCharter ? "Charter granted." : null),
                    new("town-workshop", "Ask where to begin", "Hear about workshops and paid work."),
                    new("town-mystery", "Ask what the flood left", "Find a lead worth taking downriver."),
                ];
                break;
            case "hesta":
                line = townPlans ? "A good cabin rides as one piece. Leave room between the chest and the bunk."
                    : "Last year I built cabins to stay put. The flood taught me what that costs. Shall I show you the new plans?";
                choices = [new("town-plan", "Study the cabin plans", "Unlock the frame, running gear, reedcloth and fittings.", townCharter ? null : "Ask Joren for a charter."),
                    new("town-river", "Ask how it takes to water", "Learn why Hesta fits the cabin to removable running gear."),
                    .. BenchChoices(site.Id)];
                break;
            case "asha":
                line = "These two used to haul wet cedar out of the hills. They know the bridge and each other. Three crowns apiece.";
                choices =
                [
                    new("town-buy-juniper", "Buy Juniper · 3 crowns", "Patient lead yak. She picks her footing before pulling.", AnimalBlock(0)),
                    new("town-buy-flint", "Buy Flint · 3 crowns", "Steady draft yak. He follows Juniper’s lead.", AnimalBlock(1)),
                    new("town-sell-timber", "Sell 3 timber · 2 crowns", "Trade wood for fence repairs.", SellBlock(RawTimber)),
                    new("town-sell-reeds", "Sell 3 reeds · 2 crowns", "Trade reeds for dry winter bedding.", SellBlock(RawReeds)),
                ];
                break;
            case "yard":
                line = HasTownCaravan ? "Your work here is done. The yard is open if you need to return."
                    : "The yard takes finished parts from the workshop rack. Hammer in the joinery as soon as there’s labor funded.";
                choices =
                [
                    new("town-supply-build", "Deliver and assemble", "Fund the next set of strokes with available parts.",
                        DeliverableParts() == 0 ? YardBlock() : ""),
                    new("town-supply", "Deliver fittings", "Move completed parts from the workshop rack.", DeliverableParts() == 0 ? "No fittings on the rack." : ""),
                    new("town-build", "Continue assembly", "Work up to the current funded labor mark.", YardBlock()),
                ];
                break;
            default:
                line = site.Description;
                choices = BenchChoices(site.Id);
                break;
        }
        return new(site.Id, site.Name, townReply ?? line, choices);
    }

    WildernessTownChoice[] BenchChoices(string site) => GreybankRecipes.Where(recipe => recipe.Site == site)
        .Select(recipe => new WildernessTownChoice(recipe.Id, (townBatches.ContainsKey(recipe.Id) ? "Resume · " : "") + recipe.Name,
            townBatches.ContainsKey(recipe.Id) ? "Ingredients are already set aside." :
            string.Join(" · ", recipe.Cost.Select(entry => Quantity(entry.Amount, TownItemNames[entry.Item]))), CraftBlock(recipe))).ToArray();

    string SellBlock(int item) => !townCharter ? "Ask Joren for a charter." :
        TownItemCount(item) < 3 ? $"Need {Quantity(3, TownItemNames[item])}." : "";

    (string Objective, string Detail, string Target) GreybankLead()
    {
        if (!townCharter) return ("Meet Joren Voss", "Speak with Greybank’s reeve by the yard charter post.", "joren");
        if (!townPlans) return ("Learn the cabin plans", "Ask Hesta Rook how to fit out the caravan.", "hesta");
        if (HasTownCaravan) return ("Find a pilot", "Speak to Leda Marr at the riverside end of town.", "leda");
        var next = CaravanManifest.FirstOrDefault(entry => !PartAvailable(entry.Item));
        if (next.Amount > 0)
        {
            var recipe = GreybankRecipes.First(row => row.Output == next.Item);
            var predecessor = recipe.Cost.FirstOrDefault(ingredient => ingredient.Item >= Boards &&
                TownItemCount(ingredient.Item) < ingredient.Amount);
            if (predecessor.Amount > 0 && !townBatches.ContainsKey(recipe.Id))
                recipe = GreybankRecipes.FirstOrDefault(row => row.Output == predecessor.Item) ?? recipe;
            return (recipe.Name, $"{TownSite(recipe.Site).Name} · {string.Join(" · ", recipe.Cost.Select(entry => Quantity(entry.Amount, TownItemNames[entry.Item])))}.", recipe.Site);
        }
        if (TownAnimals < 2) return ("Choose a draft team", "Buy Juniper and Flint from Asha Fen. Paid work and barter cover the cost.", "asha");
        return ("Assemble your caravan", "Deliver the workshop fittings and complete the funded work in the yard.", "yard");

        bool PartAvailable(int item)
        {
            int index = Array.FindIndex(CaravanManifest, entry => entry.Item == item);
            return townLocker.Count(item) + townDelivered[index] >= CaravanManifest[index].Amount;
        }
    }

    internal WildernessTownView TownState()
    {
        if (!townEnabled) return null;
        var (objective, detail, target) = GreybankLead();
        return new("Greybank", GreybankSites, townCoins,
            Enumerable.Range(Boards, TownItemIds.Length - Boards).Where(item => TownItemCount(item) > 0)
                .Select(item => TownMaterial(new(item, 0))).ToArray(),
            DraftAnimals.Where((_, index) => (townHerd & (1 << index)) != 0).ToArray(),
            townCharter, HasTownCaravan, objective, detail, TownDialogue(), GreybankRecipes.Select(RecipeView).ToArray(),
            new(townLabor, RequiredCaravanLabor, TownFundedLabor(), CaravanManifest.Select((entry, index) =>
                new WildernessTownMaterial(TownItemIds[entry.Item], TownItemNames[entry.Item], townDelivered[index], entry.Amount)).ToArray()), townPlans, target);
    }

    WildernessTownSave SaveTown() => !townEnabled ? null : new(townCoins, townCharter, townPlans,
        Enumerable.Range(Boards, TownItemIds.Length - Boards).Select(townLocker.Count).ToArray(),
        (int[])townDelivered.Clone(), townLabor, townHerd, townLearned,
        townBatches.Select(pair => new WildernessTownBatch(pair.Key, pair.Value.Progress)).ToArray());

    void RestoreTown(WildernessTownSave town)
    {
        if (town == null) return;
        BeginTown();
        townCharter = town.Charter;
        townPlans = town.Charter && town.Plans;
        townCoins = Math.Clamp(town.Coins, 0, 100);
        townHerd = town.Animals & 3;
        townLearned = town.Learned & ((1 << GreybankRecipes.Length) - 1);
        for (int i = 0; i < Math.Min(town.Stores?.Length ?? 0, TownItemIds.Length - Boards); i++)
            townLocker.AddPartial(i + Boards, Math.Clamp(town.Stores[i], 0, TownStackLimits[i + Boards]));
        for (int i = 0; i < Math.Min(town.Delivered?.Length ?? 0, CaravanManifest.Length); i++)
            townDelivered[i] = Math.Clamp(town.Delivered[i], 0, CaravanManifest[i].Amount);
        townLabor = Math.Clamp(town.Labor, 0, TownFundedLabor());
        foreach (var batch in town.Batches ?? [])
        {
            var recipe = TownRecipe(batch?.Id);
            if (recipe != null && batch.Progress >= 0 && batch.Progress < recipe.Strokes)
                townBatches.TryAdd(recipe.Id, new(1, batch.Progress));
        }
    }
}
