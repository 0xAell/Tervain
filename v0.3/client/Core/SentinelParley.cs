using System.Numerics;

namespace Tervain;

public sealed record SavedSentinelParley(bool ReadFloodPost = false, int WatchwordRoll = 0);

public sealed partial class Journey
{
    internal const int FloodPostSite = 12, WatchwordSite = 13;
    const int WatchwordDifficulty = 14;
    const int WatchwordHistoryModifier = 2;
    static readonly Vector2 ReleasedSentinelPost = new(10.65f, .8f);
    SavedSentinelParley aldric = new();

    internal bool WatchwordLearned => aldric.ReadFloodPost;
    internal int WatchwordRoll => aldric.WatchwordRoll;
    public bool SentinelReleased => WatchwordLearned && WatchwordRoll > 0 &&
        WatchwordRoll + WatchwordHistoryModifier >= WatchwordDifficulty;
    internal bool SentinelBlocksPassage => GuardHp > 0 && !SentinelReleased;

    internal bool CanUseSentinelSite(int site) => site switch
    {
        FloodPostSite => !WatchwordLearned,
        WatchwordSite => Built && WatchwordLearned && WatchwordRoll == 0 && SentinelBlocksPassage && !CombatLocked,
        _ => false,
    };

    void ReadFloodWatch(int site)
    {
        if (site == FloodPostSite)
        {
            if (WatchwordLearned)
            {
                Say("hint", "The flood post names Sir Aldric Fen and records the words that release his watch.");
                return;
            }
            aldric = aldric with { ReadFloodPost = true };
            Changed();
            Say("hint", "You copy the old flood watchword into your journal.");
            Say("story", "aldric-flood-post");
            return;
        }

        if (!CanUseSentinelSite(WatchwordSite))
        {
            Say("hint", SentinelReleased ? "Sir Aldric has yielded the road." :
                WatchwordRoll > 0 ? "Sir Aldric refused the watchword. His oath still bars the road." :
                !Built ? "Repair the crossing before you can call to the watch." :
                "Read the old flood post on the west bank before calling out.");
            return;
        }

        var toward = Guard - Player;
        Facing = System.MathF.Atan2(toward.X, toward.Y);
        // The inscription grants the attempt. Recognizing the correct release formula is an Intelligence (History) check.
        int die = NextResidentDie(20);
        aldric = aldric with { WatchwordRoll = die };
        Changed();
        if (SentinelReleased) MoveReleasedSentinel();
        string result = SentinelReleased ? "Sir Aldric yields the road." : "Sir Aldric keeps his watch.";
        Say("hint", $"History · d20 {die} + {WatchwordHistoryModifier} = {die + WatchwordHistoryModifier} · DC {WatchwordDifficulty}. {result}");
        Say("story", SentinelReleased ? "aldric-release" : "aldric-refusal");
    }

    void MoveReleasedSentinel() => Guard = Vale.NearestStandable(ReleasedSentinelPost, Built, Blocks);

    void LoadSentinelParley(SavedSentinelParley saved)
    {
        bool read = saved?.ReadFloodPost == true;
        int roll = read && Built && saved.WatchwordRoll is >= 1 and <= 20 ? saved.WatchwordRoll : 0;
        aldric = new(read, roll);
        if (SentinelReleased) MoveReleasedSentinel();
    }
}
