using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

public sealed partial class Journey
{
    enum InteractionKind { Site, Resource, Structure }

    // Keep the keyboard prompt on the same range and line-of-sight checks as world actions.
    public double[] NearbyInteractions()
    {
        if (CombatLocked) return [];
        var nearby = new List<(InteractionKind Kind, int Id, float Distance)>();
        for (int i = 2; i < Vale.Sites.Length; i++)
        {
            if ((i < NoticeSite || CanUseTownSite(i)) && CanReachSite(i))
                nearby.Add((InteractionKind.Site, i, Vector2.DistanceSquared(Player, ResidentPosition(i))));
        }
        foreach (var node in gathering)
        {
            if (Vale.InReach(Player, node.At, node.Reach, Built, Blocks) && GatherBlock(node, node.Work) == null)
                nearby.Add((InteractionKind.Resource, node.Id, Vector2.DistanceSquared(Player, node.At)));
        }
        foreach (var structure in structures)
        {
            if (CanUse(structure)) nearby.Add((InteractionKind.Structure, structure.Id, Vector2.DistanceSquared(Player, structure.At)));
        }
        nearby.Sort((a, b) => a.Distance.CompareTo(b.Distance));
        var snapshot = new double[nearby.Count * 2];
        for (int i = 0; i < nearby.Count; i++)
        {
            var (kind, id, _) = nearby[i];
            snapshot[i * 2] = (int)kind;
            snapshot[i * 2 + 1] = id;
        }
        return snapshot;
    }
}
