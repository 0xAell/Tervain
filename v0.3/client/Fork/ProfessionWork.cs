// Adapted from Clockwork Labs' progressive_action_state.rs, extract.rs, and craft.rs, Apache-2.0.
// BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c, BitCraftServer/packages/game/src/game.
using System;

namespace BitCraft;

internal static class ProfessionWork
{
    // BitCraft's client RequestManager applies both additive speed bonuses to the recipe.
    internal static float ExtractionDuration(float recipeSeconds, float skillSpeed, float gatheringSpeed) =>
        recipeSeconds / (skillSpeed + gatheringSpeed - 1f);

    internal static (int Progress, int ExperienceHits) Hits(int remaining, float toolPower, int bonus, float critical)
    {
        int ordinary = (int)MathF.Round(toolPower, MidpointRounding.AwayFromZero) + bonus;
        int strike = (int)MathF.Round(toolPower * critical, MidpointRounding.AwayFromZero) + bonus;
        return (Math.Clamp(strike, 0, remaining), Math.Clamp(ordinary, 0, remaining));
    }
}

internal readonly record struct ProgressiveCraft(int Count, int Progress)
{
    internal int Required(int actionsPerCraft) => checked(Count * actionsPerCraft);
    internal int Completed(int actionsPerCraft) => Progress / actionsPerCraft;
    internal int Refundable(int actionsPerCraft) => (Required(actionsPerCraft) - Progress) / actionsPerCraft;
    internal bool Finished(int actionsPerCraft) => Progress >= Required(actionsPerCraft);

    internal ProgressiveCraft Advance(int actionsPerCraft, float toolPower, int bonus = 0, float critical = 1) =>
        this with { Progress = Progress + ProfessionWork.Hits(Required(actionsPerCraft) - Progress, toolPower, bonus, critical).Progress };
}
