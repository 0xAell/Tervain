// Adapted from Clockwork Labs' world_gen/open_simplex_noise.rs and noise_helper.rs, Apache-2.0.
// KdotJPG’s C# OpenSimplex port (derived from digitalshadow’s refactor):
// https://gist.github.com/KdotJPG/f271080228b55056e6da70c73eb3e9b1
// This version keeps the 2D permutations, gradients, contributions and octave weighting.
// It samples world coordinates so chunk boundaries do not affect the result.
using System;
using System.Numerics;
using BitCraft;

namespace Tervain;

internal sealed class BitCraftOpenSimplex
{
    const int PermutationLength = 2048;
    const int Mask = PermutationLength - 1;
    const double Stretch = -0.211324865405187;
    const double Squish = 0.366025403784439;
    const double Normalization = 7.69084574549313;
    const int Octaves = 4;

    readonly record struct Vertex(int X, int Y)
    {
        public double Dx => -X - (X + Y) * Squish;
        public double Dy => -Y - (X + Y) * Squish;
    }

    static readonly Vertex[][] Contributions =
    [
        [new(1, 0), new(0, 1), new(0, 0), new(1, -1)],
        [new(1, 0), new(0, 1), new(0, 0), new(-1, 1)],
        [new(1, 0), new(0, 1), new(0, 0), new(1, 1)],
        [new(1, 0), new(0, 1), new(1, 1), new(2, 0)],
        [new(1, 0), new(0, 1), new(1, 1), new(0, 2)],
        [new(1, 0), new(0, 1), new(1, 1), new(0, 0)],
    ];

    static readonly (double X, double Y)[] Gradients = MakeGradients();
    readonly int[] permutation = new int[PermutationLength];
    readonly Vector2[] offsets = new Vector2[Octaves];

    static (double X, double Y)[] MakeGradients()
    {
        var result = new (double X, double Y)[24];
        for (int i = 0; i < result.Length; i++)
        {
            double angle = (82.5 - i * 15) * Math.PI / 180;
            result[i] = (Math.Cos(angle) / Normalization, Math.Sin(angle) / Normalization);
        }
        return result;
    }

    public BitCraftOpenSimplex(int seed)
    {
        var rng = new CommonRNG(seed);
        for (int i = 0; i < offsets.Length; i++)
            offsets[i] = new(rng.Float(-100000f, 100000f), rng.Float(-100000f, 100000f));

        var source = new int[PermutationLength];
        for (int i = 0; i < source.Length; i++) source[i] = i;
        long state = seed;
        for (int i = source.Length - 1; i >= 0; i--)
        {
            state = unchecked(state * 6364136223846793005L + 1442695040888963407L);
            int at = (int)(unchecked(state + 31) % (i + 1));
            if (at < 0) at += i + 1;
            permutation[i] = source[at];
            source[at] = source[i];
        }
    }

    public float Fractal(Vector2 position, float scale, int octaves, Vector2 fieldOffset, float persistence = .5f, float lacunarity = 2)
    {
        double amplitude = 1, totalAmplitude = 0, value = 0;
        double frequency = scale;
        for (int i = 0; i < octaves; i++)
        {
            Vector2 offset = offsets[i] + fieldOffset;
            value += Evaluate(position.X * frequency + offset.X, position.Y * frequency + offset.Y) * amplitude;
            totalAmplitude += amplitude;
            amplitude *= persistence;
            frequency *= lacunarity;
        }
        return (float)(value / totalAmplitude);
    }

    internal double Evaluate(double x, double y)
    {
        double stretch = (x + y) * Stretch;
        double xs = x + stretch, ys = y + stretch;
        int cellX = (int)Math.Floor(xs), cellY = (int)Math.Floor(ys);
        double insideX = xs - cellX, insideY = ys - cellY;
        double sum = insideX + insideY;
        double dx0 = insideX + sum * Squish, dy0 = insideY + sum * Squish;
        int hash = (int)(insideX - insideY + 1) | (int)sum << 1 |
            (int)(sum + insideY) << 2 | (int)(sum + insideX) << 4;

        int contribution = hash switch
        {
            1 or 17 => 0,
            0 or 4 => 1,
            20 or 21 => 2,
            39 or 43 => 3,
            26 or 42 => 4,
            _ => 5,
        };
        double value = 0;
        foreach (var vertex in Contributions[contribution])
        {
            double dx = dx0 + vertex.Dx, dy = dy0 + vertex.Dy;
            double attenuation = 2 - dx * dx - dy * dy;
            if (attenuation <= 0) continue;
            int index = permutation[(cellX + vertex.X) & Mask] ^ ((cellY + vertex.Y) & Mask);
            var gradient = Gradients[permutation[index] % Gradients.Length];
            attenuation *= attenuation;
            value += attenuation * attenuation * (gradient.X * dx + gradient.Y * dy);
        }
        return value;
    }
}
