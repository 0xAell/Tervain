// Adapted from Clockwork Labs' player_action_state.rs, Apache-2.0.
// BitCraftPublic 2b54b028216a4b479997bfbbf9c2b66edec2551c, game/entities/player_action_state.rs.
using System;

namespace BitCraft;

internal sealed class PlayerActionState<T> where T : struct, IEquatable<T>
{
    double startedAt;
    double duration;

    internal T? Current { get; private set; }
    internal double ScheduledEnd => startedAt + duration;

    internal void Start(T action, double now, double seconds)
    {
        Current = action;
        startedAt = now;
        // The upstream client RequestManager rounds queued work windows to milliseconds.
        duration = Math.Round(seconds * 1000d) / 1000d;
    }

    internal float Progress(double now) => Current.HasValue
        ? (float)(duration <= 0 ? 1 : Math.Clamp((now - startedAt) / duration, 0, 1))
        : 0;

    internal bool Due(double now) => Current.HasValue && now >= ScheduledEnd;

    internal bool TryConsume(T request, double now)
    {
        if (Current is not T action || !action.Equals(request) || now < startedAt ||
            (duration > 0 && (now - startedAt) / duration < .95)) return false;
        Current = null;
        return true;
    }

    internal void Cancel() => Current = null;
}
