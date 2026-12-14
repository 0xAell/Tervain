using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

internal readonly record struct SoloTile(float Height, int Biome, int Resource);
internal sealed record SoloStarter(string Id, string Kind, string Name, int Q, int R);

internal sealed class SoloTerrain(int seed)
{
    internal const int Radius = 152;
    internal const int DeepWater = 0, Shallows = 1, Meadow = 2, Forest = 3, Upland = 4,
        Bank = 5, Moor = 6, Void = 7;
    internal const int Timber = 1, Stone = 2, Reeds = 3, Clay = 4, Copper = 5, Berries = 6;

    const int ChunkSize = 16;
    const int ChunkLimit = 64;
    const float WadeDepth = .32f;
    static readonly HexCoordinates Origin = new(0, 0);
    static readonly HexCoordinates[] Neighbors = [.. Origin.ImmediateNeighbors()];
    static readonly SoloTile Outside = new(-1.2f, Void, 0);
    static readonly SoloStarter[] StarterSites =
    [
        new("steward", "stakekeeper", "Elin Marr", 1, 1),
        new("shared-stash", "stash", "Common chest", -2, 1),
        new("settlement-bench", "bench", "Common workbench", 0, -2),
    ];

    readonly BitCraftOpenSimplex noise = new(seed);
    readonly Dictionary<HexCoordinates, LinkedListNode<Chunk>> chunks = new();
    readonly LinkedList<Chunk> recent = new();

    sealed record Chunk(HexCoordinates Start, SoloTile[] Tiles);

    internal SoloStarter[] Sites => StarterSites;

    internal static bool Valid(HexCoordinates h) =>
        h.X is >= -Radius and <= Radius && h.Z is >= -Radius and <= Radius &&
        h.X + h.Z is >= -Radius and <= Radius;

    internal SoloTile Get(HexCoordinates h)
    {
        if (!Valid(h)) return Outside;

        // Both axes are axial. Round toward negative infinity at every chunk boundary.
        var start = new HexCoordinates(h.X & -ChunkSize, h.Z & -ChunkSize);
        if (!chunks.TryGetValue(start, out var node))
        {
            var tiles = new SoloTile[ChunkSize * ChunkSize];
            for (int r = 0; r < ChunkSize; r++)
            for (int q = 0; q < ChunkSize; q++)
            {
                var at = new HexCoordinates(start.X + q, start.Z + r);
                tiles[r * ChunkSize + q] = Valid(at) ? Generate(at) : Outside;
            }

            node = recent.AddFirst(new Chunk(start, tiles));
            chunks.Add(start, node);
            if (recent.Count > ChunkLimit)
            {
                chunks.Remove(recent.Last!.Value.Start);
                recent.RemoveLast();
            }
        }
        else if (node != recent.First)
        {
            recent.Remove(node);
            recent.AddFirst(node);
        }

        return node.Value.Tiles[(h.Z - start.Z) * ChunkSize + h.X - start.X];
    }

    SoloTile Generate(HexCoordinates h)
    {
        Vector2 p = h.Center();
        int distance = h.DistanceTo(Origin);
        float broad = noise.Fractal(p, .019f, 4, new(63, -61));
        float detail = noise.Fractal(p, .081f, 3, new(-41, 19));
        float moisture = noise.Fractal(p, .031f, 3, new(157, -113));

        float ridge = Math.Max(Hill(p, new(-37, -28), new(39, 35)), Hill(p, new(30, -41), new(31, 29)));
        float height = .91f + broad * 1.22f + detail * .39f + ridge * 2.36f;
        float commons = 1 - Smooth(15.5f, 23.5f, p.Length());
        height = Mix(height, .32f + detail * .15f, commons);

        // Coast and river levels use the same zero datum. The road meets the ford at the same grade.
        float coast = 62 + 13 * MathF.Sin(p.Y * .024f) + broad * 16;
        float coastBlend = Smooth(coast - 8, coast + 9, p.X);
        float outerSea = Smooth(119, 148, distance);
        height = Mix(height, -.92f + broad * .28f, Math.Max(coastBlend, outerSea));
        float riverLine = 25 + MathF.Sin(p.Y * .063f) * 5 + noise.Fractal(new(0, p.Y), .036f, 3, new(91, 182)) * 5;
        float riverDistance = MathF.Abs(p.X - riverLine);
        float ford = Math.Max(1 - Smooth(1.9f, 5.3f, MathF.Abs(p.Y - .7f)),
            1 - Smooth(1.7f, 4.9f, MathF.Abs(p.Y + 29)));
        float riverBed = Mix(-.83f, -.17f, ford) + Smooth(1, 4.8f, riverDistance) * .98f;
        height = Mix(Math.Min(height, riverBed), height, Smooth(3.6f, 6.25f, riverDistance));

        // Broad depressions form smaller bodies within the continuous terrain field.
        float basin = Math.Max(Hill(p, new(-30, 30), new(15, 23)), Hill(p, new(37, 44), new(14, 15)));
        float ponds = Smooth(.22f, .71f, basin + detail * .14f) * (1 - commons);
        float reedPool = Hill(p, new(10.2f, 5.6f), new(3.7f, 2.6f));
        ponds = Math.Max(ponds, Smooth(.12f, .85f, reedPool) * .9f);
        height = Mix(height, -.68f, ponds);

        bool road = OnRoad(p);
        if (road && height >= 0) height = Mix(height, .34f, commons * .62f);
        int starter = StarterResource(h);
        if (starter != 0 || distance <= 4) height = Math.Max(.19f, height);
        if (height < 0) return new(height, height >= -WadeDepth ? Shallows : DeepWater, 0);

        float pineBelt = Hill(p, new(-16, -16), new(24, 25));
        float heath = Hill(p, new(-25, 21), new(26, 24));
        int biome = road || distance <= 4 ? Meadow
            : ((riverDistance < 6.1f || coastBlend > .20f || ponds > .19f || reedPool > 0) && height < .64f
                || starter is Reeds or Clay) ? Bank
            : height > 1.82f ? Upland
            : pineBelt + moisture * .61f > .29f || moisture > .135f ? Forest
            : heath - moisture * .61f > .35f || moisture < -.14f ? Moor
            : Meadow;
        return new(height, biome, starter != 0 ? starter : ResourceAt(h, biome, road, distance));
    }

    int ResourceAt(HexCoordinates h, int biome, bool road, int distance)
    {
        if (road || distance <= 7) return 0;
        uint weight = ResourceWeight(h);
        foreach (var offset in Neighbors)
        {
            var neighbor = new HexCoordinates(h.X + offset.X, h.Z + offset.Z);
            if (ResourceWeight(neighbor) >= weight || StarterResource(neighbor) != 0) return 0;
        }

        float roll = (weight & 65535u) / 65536f;
        return biome switch
        {
            Forest => roll < .77f ? Timber : roll < .94f ? Berries : Stone,
            Upland => roll < .12f ? Copper : roll < .84f ? Stone : 0,
            Bank => roll < .48f ? Reeds : roll < .88f ? Clay : Berries,
            Moor => roll < .29f ? Stone : roll < .52f ? Clay : roll < .81f ? Berries : 0,
            _ => roll < .22f ? Timber : roll < .43f ? Stone : roll < .61f ? Berries : 0,
        };
    }

    static int StarterResource(HexCoordinates h) => (h.X, h.Z) switch
    {
        (-5, 1) or (-6, 4) or (2, -7) => Timber,
        (3, 3) or (6, -3) => Stone,
        (8, 3) or (9, 5) => Reeds,
        (11, 4) or (10, 6) => Clay,
        (18, -12) or (18, -14) => Copper,
        (-3, -2) or (5, 4) => Berries,
        _ => 0,
    };

    uint ResourceWeight(HexCoordinates h)
    {
        uint hash = unchecked((uint)seed + (uint)h.X * 0x9e3779b9u + (uint)h.Z * 0x85ebca77u);
        hash = unchecked((hash ^ (hash >> 16)) * 0x21f0aaadu);
        hash = unchecked((hash ^ (hash >> 15)) * 0x735a2d97u);
        return hash ^ (hash >> 15);
    }

    static bool OnRoad(Vector2 p) =>
        (p.X >= -13 && p.X < 34 && MathF.Abs(p.Y - .55f * MathF.Sin(p.X * .19f)) < .49f)
        || (p.Y > -8 && p.Y < 9 && MathF.Abs(p.X + .19f * p.Y) < .46f);

    static float Hill(Vector2 p, Vector2 center, Vector2 extent) =>
        1 - Smooth(0, 1, ((p - center) / extent).Length());

    static float Mix(float from, float to, float amount) => from + (to - from) * amount;

    static float Smooth(float from, float to, float value)
    {
        float t = Math.Clamp((value - from) / (to - from), 0, 1);
        return t * t * (3 - 2 * t);
    }
}
