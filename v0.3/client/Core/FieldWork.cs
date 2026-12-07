using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using BitCraft;

namespace Tervain;

public sealed record SavedCraftJob(string Recipe, int Count, int Progress);

public sealed partial class Journey
{
    bool repeatHarvest;
    int requestedCrafts;
    readonly Dictionary<int, ProgressiveCraft> crafts = [];

    // The browser uses the tool accepted by the work action to dress the active pose.
    internal int GatherTool
    {
        get
        {
            if (activeWork is not { Kind: ActionKind.Gather or ActionKind.Uproot } work) return -1;
            return GetNode(work.Id)?.Tool switch
            {
                Item.Hatchet when Count(Item.Hatchet) > 0 => 1,
                Item.Pickaxe when Count(Item.Pickaxe) > 0 => 2,
                Item.Sickle when Count(Item.Sickle) > 0 => 3,
                _ => 0
            };
        }
    }

    public void HarvestNode(int id)
    {
        if (CombatLocked || IsIndoors || GetNode(id) is not Gathering { StumpCleared: false } node) return;
        if (QueueGather(node)) repeatHarvest = node.Work.Kind == ActionKind.Gather;
    }

    float GatherDuration(Gathering node)
    {
        int level = Rank(experience[(int)SkillFor(node.Output)]).Level;
        // Vale ranks grant up to the existing twofold extraction speed.
        float skillSpeed = Math.Min(2f, 1f + .04f * (level - 1));
        return ProfessionWork.ExtractionDuration(1.05f, skillSpeed, 1f);
    }

    void CompleteHarvest(WorkTarget work, double scheduledEnd)
    {
        var node = GetNode(work.Id);
        Gather(node, work);
        if (repeatHarvest && GatherBlock(node, work) == null) StartWork(work, node.At, scheduledEnd);
        else repeatHarvest = false;
    }

    int CraftLimit(Recipe recipe)
    {
        if (recipe.Output is not Item output) return 0;
        int limit = inventory.RoomFor((int)output);
        foreach (var material in recipe.Cost) limit = Math.Min(limit, Count(material.Item) / material.Quantity);
        return Math.Max(0, limit);
    }

    string CraftAvailability(Recipe recipe, ProgressiveCraft? job)
    {
        if (!job.HasValue && !Has(recipe.Cost)) return "Missing materials.";
        if (recipe.Output is Item output)
        {
            int room = inventory.RoomFor((int)output);
            if (!job.HasValue && room == 0) return "No space for another " + ItemNames[(int)output].ToLowerInvariant() + ".";
            if (job is { } saved && saved.Finished(CraftSteps(recipe)) && room < saved.Count)
                return "Make room in your pack to collect the finished batch.";
        }
        if (recipe.Station == CraftStation.Hand) return "";
        if (IsIndoors) return "Step outside to reach the crafting station.";
        if (recipe.Station == CraftStation.Fire && !Campfires().Any()) return "Build a campfire to cook here.";
        if (recipe.Station == CraftStation.Bench && !PublicBenchOpen &&
            !structures.Any(s => !s.Project && s.Recipe.Id == "workbench")) return WestbankBenchClosedReason;
        return "";
    }

    static int CraftSteps(Recipe recipe) => recipe.Station == CraftStation.Hand ? 1 : 2;
    bool AtCraftStation(CraftStation station, bool includeClosedPublic = false) => station switch
    {
        CraftStation.Bench => !IsIndoors && NearBench(includeClosedPublic),
        CraftStation.Fire => !IsIndoors && Campfires().Any(s => CanUse(s)),
        _ => true,
    };

    IEnumerable<Structure> Campfires() => structures.Where(s => !s.Project && s.Recipe.Id == "campfire");
    ProgressiveCraft? CraftJobFor(int recipe) => crafts.TryGetValue(recipe, out var job) ? job : null;
    bool FerryRopeJobExists => crafts.ContainsKey(RecipeId("rope"));

    static int RecoveryFrom(Item item) => item switch
    {
        Item.Bread => 2,
        Item.RoastRabbit => 4,
        Item.Dressing => 3,
        _ => 0,
    };

    string ProvisionBlock => Hp <= 0 ? "You cannot use supplies while down." :
        CombatLocked ? "Use after combat." :
        HeldResidentSite >= 0 ? "Release your hold first." :
        Hp >= DndEncounter.PlayerMaxHp ? "Already at full health." : "";

    public bool UseProvision(string item)
    {
        int index = Array.IndexOf(ItemIds, item);
        var provision = (Item)index;
        int recovery = RecoveryFrom(provision);
        if (recovery == 0 || Count(provision) <= 0) return false;
        if (ProvisionBlock is { Length: > 0 } block)
        {
            Say("hint", block);
            return false;
        }
        Cancel();
        int recovered = Math.Min(recovery, DndEncounter.PlayerMaxHp - Hp);
        Add(provision, -1);
        Hp += recovered;
        Changed();
        string action = provision == Item.Dressing ? "You apply an herbal dressing." : $"You eat the {ItemNames[index].ToLowerInvariant()}.";
        Say("provision", $"{item}|{action} +{recovered} HP");
        return true;
    }

    int QueuedCraftRecipe(WorkTarget? target) => target switch
    {
        { Kind: ActionKind.Craft } craft => craft.Id,
        { Kind: ActionKind.Room, Id: DressingRoomAction } => RecipeId("dressing"),
        _ => -1,
    };

    public void Craft(string id) => CraftBatch(id, 1);

    int? requestedCampfireId;

    internal int CookingFire => activeWork is { Kind: ActionKind.Craft } craft &&
        Recipes[craft.Id].Station == CraftStation.Fire
        ? requestedCampfireId ?? Campfires().Where(fire => CanUse(fire))
            .MinBy(fire => Vector2.DistanceSquared(Player, fire.At))?.Id ?? -1
        : -1;

    public void CookAtCampfire(int id) => CraftBatch("roast-rabbit", 1, id);
    public void CraftBatch(string id, int quantity) => CraftBatch(id, quantity, null);

    void CraftBatch(string id, int quantity, int? campfireId)
    {
        int index = RecipeId(id);
        if (CombatLocked || HeldResidentSite >= 0 || index < 0 || Recipes[index].Places || quantity <= 0) return;
        var work = new WorkTarget(ActionKind.Craft, index);
        if (activeWork == work || QueuedCraftRecipe(arrivalAction) == index) return;
        var recipe = Recipes[index];
        var fire = campfireId.HasValue ? GetPlacement(campfireId.Value) : null;
        if (campfireId.HasValue && fire is not { Project: false, Recipe.Id: "campfire" }) return;
        string block = CraftAvailability(recipe, CraftJobFor(index));
        if (block.Length > 0)
        {
            Say("hint", block);
            return;
        }
        if (fire == null ? AtCraftStation(recipe.Station) : CanUse(fire))
        {
            Cancel();
            requestedCampfireId = fire?.Id;
            BeginCraft(work, quantity);
            return;
        }

        var stations = recipe.Station == CraftStation.Fire
            ? Campfires().Where(s => fire == null || s.Id == fire.Id).Select(s => (s.At, Reach: PlacementReach))
            : structures.Where(s => !s.Project && s.Recipe.Id == "workbench").Select(s => (s.At, Reach: PlacementReach));
        if (recipe.Station == CraftStation.Bench && PublicBenchOpen) stations = stations.Append((Vale.Sites[2].At, Vale.Sites[2].Reach));
        foreach (var station in stations.OrderBy(s => Vector2.DistanceSquared(Player, s.At)))
        {
            if (!RouteTo(work, nav.Approach(Player, station.At, station.Reach, Built, Blocks))) continue;
            requestedCrafts = quantity;
            requestedCampfireId = fire?.Id;
            return;
        }
        Say("hint", recipe.Station == CraftStation.Fire ? "Build or reach a campfire to cook the rabbit." :
            PublicBenchOpen ? "You need a reachable workbench to make this tool." : WestbankBenchClosedReason);
    }

    void BeginCraft(WorkTarget work, int quantity)
    {
        var recipe = Recipes[work.Id];
        if (!AtCraftStation(recipe.Station)) return;
        if (!crafts.TryGetValue(work.Id, out var job))
        {
            int count = Math.Min(quantity, CraftLimit(recipe));
            if (count <= 0) return;
            // BitCraft reserves the multiplied ingredients once, when the job begins.
            Spend(CraftMaterials(recipe, count));
            job = new(count, 0);
            crafts[work.Id] = job;
            Changed();
        }
        if (job.Finished(CraftSteps(recipe))) ClaimCraft(work.Id, job);
        else StartWork(work, Player);
    }

    void CompleteCraft(WorkTarget work, double scheduledEnd)
    {
        var recipe = Recipes[work.Id];
        if (!crafts.TryGetValue(work.Id, out var job) || !AtCraftStation(recipe.Station)) return;
        var next = job.Advance(CraftSteps(recipe), 1);
        crafts[work.Id] = next;
        Changed();
        if (next.Finished(CraftSteps(recipe))) ClaimCraft(work.Id, next);
        else StartWork(work, Player, scheduledEnd);
    }

    int craftContactStage;

    void TickCraftContacts(int index)
    {
        string recipe = Recipes[index].Id;
        if (recipe is not ("dressing" or "rope" or "roast-rabbit") || craftContactStage >= 2) return;
        float progress = workAction.Progress(simulationTime);
        int stage = progress >= .7f ? 2 : progress >= .28f ? 1 : 0;
        if (stage <= craftContactStage) return;
        craftContactStage = stage;
        Say("craft-contact", recipe == "dressing"
            ? stage == 1 ? "herb-crush" : "cloth-wrap"
            : recipe == "roast-rabbit" ? "roast-sizzle"
            : stage == 1 ? "reed-twist" : "rope-pull");
    }

    void ClaimCraft(int index, ProgressiveCraft job)
    {
        var recipe = Recipes[index];
        if (recipe.Output is not Item output || inventory.RoomFor((int)output) < job.Count)
        {
            Say("hint", "Make room in your pack to collect the finished batch.");
            return;
        }
        Add(output, job.Count);
        if (output == Item.Rope) RememberWriting("memory-first-knot");
        crafts.Remove(index);
        Changed();
        Say("craft", job.Count == 1 ? ItemNames[(int)output] + " ready." : job.Count + " × " + ItemNames[(int)output] + " ready.");
    }

    public bool CancelCraft(string id)
    {
        int index = RecipeId(id);
        if (CombatLocked || HeldResidentSite >= 0 || !crafts.TryGetValue(index, out var job)) return false;
        var recipe = Recipes[index];
        int steps = CraftSteps(recipe);
        var returns = CraftCancellationReturns(recipe, job);
        if (CraftCancellationBlock(recipe, returns) is { Length: > 0 } block)
        {
            Say("hint", block);
            return false;
        }
        if (activeWork == new WorkTarget(ActionKind.Craft, index) ||
            arrivalAction == new WorkTarget(ActionKind.Craft, index)) Cancel();
        foreach (var item in returns) Add(item.Item, item.Quantity);
        crafts.Remove(index);
        Changed();
        Say("store", job.Progress % steps == 0
            ? "Batch cancelled. Finished work and unused supplies returned to your pack."
            : "Batch cancelled. Materials already worked into an unfinished item were spent.");
        return true;
    }

    static Cost[] CraftCancellationReturns(Recipe recipe, ProgressiveCraft job)
    {
        int steps = CraftSteps(recipe);
        return CraftMaterials(recipe, job.Refundable(steps))
            .Append(new((Item)recipe.Output, job.Completed(steps))).ToArray();
    }

    string CraftCancellationBlock(Recipe recipe, Cost[] returns)
    {
        if (CombatLocked || HeldResidentSite >= 0) return "Finish the confrontation before cancelling.";
        if (!AtCraftStation(recipe.Station, includeClosedPublic: true))
            return recipe.Station == CraftStation.Fire ? "Return to a campfire to cancel this batch." :
                "Return to a workbench to cancel this batch.";
        return CanStore(returns, inventory) ? "" : "Make room in your pack for the finished work and unused materials.";
    }

    static Cost[] CraftMaterials(Recipe recipe, int count) =>
        recipe.Cost.Select(cost => new Cost(cost.Item, checked(cost.Quantity * count))).ToArray();

    SavedCraftJob[] SaveCrafts() => crafts.Select(entry => new SavedCraftJob(
        Recipes[entry.Key].Id, entry.Value.Count, entry.Value.Progress)).ToArray();

    void LoadCrafts(SavedCraftJob[] saved)
    {
        foreach (var item in saved ?? [])
        {
            if (item == null || item.Count <= 0 || item.Count > StackLimit) continue;
            int index = RecipeId(item.Recipe);
            if (index < 0 || Recipes[index].Output is not Item output || item.Count > PocketLimits[(int)output]) continue;
            int progress = Math.Clamp(item.Progress, 0, CraftSteps(Recipes[index]) * item.Count);
            crafts.TryAdd(index, new(item.Count, progress));
        }
    }

    public bool CancelAction()
    {
        if (CombatLocked || (Planned == 0 && activeWork is null)) return false;
        Cancel();
        return true;
    }
}
