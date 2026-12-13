// Adapted from Clockwork Labs' HexCoordinates.cs, Apache-2.0.
// Tervain uses one axial grid, System.Numerics world positions and its own scale.
using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

public readonly record struct HexCoordinates(int X, int Z)
{
    public const float OuterRadius = 0.56f;
    private const float InnerRadius = OuterRadius * 0.8660254f;
    public int Y => -X - Z;

    private static readonly HexCoordinates[] Offsets =
        [new(0, 1), new(1, 0), new(1, -1), new(0, -1), new(-1, 0), new(-1, 1)];

    public IEnumerable<HexCoordinates> ImmediateNeighbors()
    {
        foreach (var offset in Offsets)
            yield return new HexCoordinates(X + offset.X, Z + offset.Z);
    }

    public int DistanceTo(HexCoordinates other) =>
        (Math.Abs(other.X - X) + Math.Abs(other.Y - Y) + Math.Abs(other.Z - Z)) / 2;

    public Vector2 Center() => new(2f * X * InnerRadius + Z * InnerRadius, 1.5f * Z * OuterRadius);

    public static HexCoordinates FromPosition(Vector2 position)
    {
        var x = position.X / (InnerRadius * 2f);
        var y = -x;
        var offset = position.Y / (OuterRadius * 3f);
        x -= offset;
        y -= offset;
        var ix = (int)MathF.Round(x);
        var iy = (int)MathF.Round(y);
        var iz = (int)MathF.Round(-x - y);
        if (ix + iy + iz != 0)
        {
            var dx = MathF.Abs(x - ix);
            var dy = MathF.Abs(y - iy);
            var dz = MathF.Abs(-x - y - iz);
            if (dx > dy && dx > dz) ix = -iy - iz;
            else if (dz > dy) iz = -ix - iy;
        }
        return new(ix, iz);
    }
}
