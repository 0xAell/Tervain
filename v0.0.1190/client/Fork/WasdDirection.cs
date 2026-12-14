// Adapted from Clockwork Labs' WasdController.cs, Apache-2.0.
// BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c, GameSystems/UserInput/WasdController.cs.
using System;
using System.Numerics;

namespace BitCraft;

internal sealed class WasdDirection
{
    private const float LerpSpeed = 15f;
    private Vector2 direction;

    internal bool IsMoving { get; private set; }

    internal Vector2 Steer(Vector2 input, float deltaTime)
    {
        IsMoving = true;
        direction = Vector2.Lerp(direction, input, Math.Clamp(deltaTime * LerpSpeed, 0, 1));
        return direction;
    }

    internal void Reset()
    {
        IsMoving = false;
        direction = Vector2.Zero;
    }
}
