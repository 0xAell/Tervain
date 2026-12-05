using System;

namespace Tervain;

public sealed partial class Journey
{
    bool repeatHarvest;
    int craftRemaining;

    public void HarvestNode(int id)
    {
        if (CombatLocked || GetNode(id) is not Gathering node) return;
        var work = new WorkTarget(ActionKind.Gather, id);
        if (activeWork != work && arrivalAction != work) Approach(work, node.At, node.Reach);
        repeatHarvest = activeWork == work || arrivalAction == work;
    }

    void CompleteHarvest(WorkTarget work)
    {
        var node = GetNode(work.Id);
        Gather(node);
        if (repeatHarvest && CanGather(node)) StartWork(work, node.At);
        else repeatHarvest = false;
    }

    int CraftLimit(Recipe recipe)
    {
        if (recipe.Output is not Item output) return 0;
        int limit = (output >= Item.Hatchet ? 1 : StackLimit) - Count(output);
        foreach (var material in recipe.Cost) limit = Math.Min(limit, Count(material.Item) / material.Quantity);
        return Math.Max(0, limit);
    }

    public void CraftBatch(string id, int quantity)
    {
        int index = RecipeId(id);
        if (CombatLocked || index < 0 || Recipes[index].Places || quantity <= 0) return;
        int count = Math.Min(quantity, CraftLimit(Recipes[index]));
        if (count == 0) { Craft(id); return; }
        var work = new WorkTarget(ActionKind.Craft, index);
        if (activeWork != work && arrivalAction != work) Craft(id);
        if (activeWork == work || arrivalAction == work) craftRemaining = count;
    }

    void CompleteCraft(WorkTarget work)
    {
        var recipe = Recipes[work.Id];
        if (!CanCraft(recipe) || (recipe.Bench && !NearBench())) { craftRemaining = 0; return; }
        Make(recipe);
        if (craftRemaining > 0) craftRemaining--;
        if (craftRemaining > 0 && CanCraft(recipe)) StartWork(work, Player);
        else craftRemaining = 0;
    }

    public bool CancelAction()
    {
        if (CombatLocked || (Planned == 0 && activeWork is null)) return false;
        Cancel();
        return true;
    }
}
