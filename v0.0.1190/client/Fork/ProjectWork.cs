// Adapted from Clockwork Labs, Apache-2.0, BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c.
// BitCraftServer/packages/game/src/game/handlers/buildings/project_site_advance_project.rs, reduce.
// The Vale supplies its own recipe quantities and uses one unit of labor per completed stroke.
using System;

namespace BitCraft;

internal static class ProjectWork
{
    public static int FundedCap(int delivered, int required, int actions)
    {
        if (required <= 0 || actions <= 0) return 0;
        float fraction = (float)Math.Clamp(delivered, 0, required) / required;
        return Math.Clamp((int)MathF.Floor(fraction * actions), 0, actions);
    }

    public static int Advance(int progress, int fundedCap, int power)
    {
        if (fundedCap <= progress || power <= 0) return progress;
        return progress + Math.Min(fundedCap - progress, power);
    }
}
