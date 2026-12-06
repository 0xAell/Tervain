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
        if (CombatLocked || GetNode(id) is not Gathering { StumpCleared: false } node) return;
        var work = node.Work;
        if (activeWork != work && arrivalAction != work) Approach(work, node.At, node.Reach);
        repeatHarvest = work.Kind == ActionKind.Gather && (activeWork == work || arrivalAction == work);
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

    static int CraftSteps(Recipe recipe) => recipe.Bench ? 2 : 1;
    ProgressiveCraft? CraftJobFor(int recipe) => crafts.TryGetValue(recipe, out var job) ? job : null;
    bool FerryRopeJobExists => crafts.ContainsKey(RecipeId("rope"));

    public void Craft(string id) => CraftBatch(id, 1);

    public void CraftBatch(string id, int quantity)
    {
        int index = RecipeId(id);
        if (CombatLocked || index < 0 || Recipes[index].Places || quantity <= 0) return;
        var work = new WorkTarget(ActionKind.Craft, index);
        if (activeWork == work || arrivalAction == work) return;
        var recipe = Recipes[index];
        if (!crafts.ContainsKey(index) && CraftLimit(recipe) == 0)
        {
            Say("hint", Has(recipe.Cost) ? "You already carry that tool or a full stack." : "Gather the materials listed in the recipe.");
            return;
        }
        if (!recipe.Bench || NearBench())
        {
            Cancel();
            BeginCraft(work, quantity);
            return;
        }

        var workshop = Vale.Sites[2];
        var benches = structures.Where(s => !s.Project && s.Recipe.Id == "workbench")
            .Select(s => (s.At, Reach: PlacementReach));
        if (PublicBenchOpen) benches = benches.Append((workshop.At, workshop.Reach));
        foreach (var bench in benches.OrderBy(s => Vector2.DistanceSquared(Player, s.At)))
        {
            if (!RouteTo(work, nav.Approach(Player, bench.At, bench.Reach, Built, Blocks))) continue;
            requestedCrafts = quantity;
            return;
        }
        Say("hint", PublicBenchOpen ? "You need a reachable workbench to make this tool." : WestbankBenchClosedReason);
    }

    void BeginCraft(WorkTarget work, int quantity)
    {
        var recipe = Recipes[work.Id];
        if (recipe.Bench && !NearBench()) return;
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
        if (!crafts.TryGetValue(work.Id, out var job) || (recipe.Bench && !NearBench())) return;
        var next = job.Advance(CraftSteps(recipe), 1);
        crafts[work.Id] = next;
        Changed();
        if (next.Finished(CraftSteps(recipe))) ClaimCraft(work.Id, next);
        else StartWork(work, Player, scheduledEnd);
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
        if (CombatLocked || !crafts.TryGetValue(index, out var job)) return false;
        var recipe = Recipes[index];
        if (recipe.Bench && !NearBench(includeClosedPublic: true))
        {
            Say("hint", "Return to a workbench to cancel this batch.");
            return false;
        }
        int steps = CraftSteps(recipe);
        var returns = CraftMaterials(recipe, job.Refundable(steps)).Append(new((Item)recipe.Output, job.Completed(steps))).ToArray();
        if (!CanStore(returns, inventory))
        {
            Say("hint", "Make room in your pack for the finished work and unused materials.");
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
            if (index < 0 || Recipes[index].Output is not Item output || output >= Item.Hatchet && item.Count > 1) continue;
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
