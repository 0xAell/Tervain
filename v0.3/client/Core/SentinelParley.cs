using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

public sealed record SavedSentinelParley(bool ReadFloodPost = false, int WatchwordRoll = 0, bool Attested = false);

public sealed partial class Journey
{
    internal const int FloodPostSite = 12, WatchwordSite = 13;
    const int WatchwordDifficulty = 14;
    const int WatchwordHistoryModifier = 2;
    static readonly Vector2 ReleasedSentinelPost = new(10.65f, .8f);
    SavedSentinelParley aldric = new();
    List<Vector2> releasedGuardRoute = [];

    internal bool WatchwordLearned => aldric.ReadFloodPost;
    internal int WatchwordRoll => aldric.WatchwordRoll;
    public bool SentinelReleased => WatchwordLearned && (aldric.Attested || WatchwordRoll > 0 &&
        WatchwordRoll + WatchwordHistoryModifier >= WatchwordDifficulty);
    internal bool SentinelBlocksPassage => GuardHp > 0 && !SentinelReleased;
    bool HasFordProof => town.DispatchReturned && (town.LandingLit || town.WagonFreed);

    int FordObjectiveSite => !SentinelBlocksPassage ? 4 : !WatchwordLearned ? FloodPostSite :
        CanUseSentinelSite(WatchwordSite) ? WatchwordSite : !town.DispatchRecovered ? DispatchSite :
        !town.DispatchReturned ? NoticeSite :
        TownWorkBlock(LampSite) == null || !WagonCanSupplyRope ? LampSite : WagonSite;

    string FordObjectiveTitle(int site) => site switch
    {
        FloodPostSite => "Read the old flood post",
        WatchwordSite => WatchwordRoll == 0 ? "Call the flood watchword" : "Show proof the crossing is safe",
        DispatchSite => "Recover the sealed river dispatch",
        NoticeSite => "Register the river dispatch",
        LampSite => "Light the landing beacon",
        WagonSite => "Free the wagon to prove the road is safe",
        _ => "Ring the Rillford bell",
    };

    string FordProofDetail => "Aldric refused the watchword. Register the sealed dispatch and relight the ferry beacon or free the grain wagon. The written record will prove the crossing is safe.";

    internal bool CanUseSentinelSite(int site) => site switch
    {
        FloodPostSite => !WatchwordLearned,
        WatchwordSite => Built && WatchwordLearned && (WatchwordRoll == 0 || HasFordProof) && SentinelBlocksPassage && !CombatLocked,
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
            RememberWriting("aldric-flood-post");
            Say("hint", "You copy the old flood watchword into your journal.");
            Say("story", "aldric-flood-post");
            return;
        }

        if (!CanUseSentinelSite(WatchwordSite))
        {
            Say("hint", SentinelReleased ? "Sir Aldric has yielded the road." :
                WatchwordRoll > 0 ? FordProofDetail :
                !Built ? "Repair the crossing before you can call to the watch." :
                "Read the old flood post on the west bank before calling out.");
            return;
        }

        var toward = Guard - Player;
        Facing = System.MathF.Atan2(toward.X, toward.Y);
        if (WatchwordRoll > 0)
        {
            aldric = aldric with { Attested = true };
            Changed();
            Say("hint", "Aldric reads the dispatch and the ferry record. The crossing is safe under the old oath.");
            ReleaseAldric();
            return;
        }
        // The inscription grants the attempt. Recognizing the correct release formula is an Intelligence (History) check.
        int die = NextResidentDie(20);
        aldric = aldric with { WatchwordRoll = die };
        Changed();
        string result = SentinelReleased ? "Sir Aldric yields the road." : "Sir Aldric keeps his watch.";
        Say("hint", $"History · d20 {die} + {WatchwordHistoryModifier} = {die + WatchwordHistoryModifier} · DC {WatchwordDifficulty}. {result}");
        if (SentinelReleased) ReleaseAldric();
        else Say("story", "aldric-refusal");
    }

    void ReleaseAldric()
    {
        releasedGuardRoute = nav.Route(Guard, ReleasedGuardEnd(), Built, Blocks);
        RecordFateDeed("watchword-kept");
        Say("story", "aldric-release");
    }

    Vector2 ReleasedGuardEnd() => Vale.NearestStandable(ReleasedSentinelPost, Built, Blocks);

    void TickReleasedSentinel(float dt)
    {
        if (releasedGuardRoute.Count == 0) return;
        var waypoint = releasedGuardRoute[0];
        var delta = waypoint - Guard;
        float distance = delta.Length();
        var nextPoint = distance > .001f ? Guard + delta * Math.Min(2.1f * dt / distance, 1) : waypoint;
        if (!Vale.Segment(Guard, nextPoint, Built, Blocks))
        {
            releasedGuardRoute.Clear();
            return;
        }
        Guard = nextPoint;
        if (Vector2.DistanceSquared(Guard, waypoint) < .000004f) releasedGuardRoute.RemoveAt(0);
    }

    void LoadSentinelParley(SavedSentinelParley saved)
    {
        bool read = saved?.ReadFloodPost == true;
        int roll = read && Built && saved.WatchwordRoll is >= 1 and <= 20 ? saved.WatchwordRoll : 0;
        aldric = new(read, roll, roll > 0 && saved.Attested && HasFordProof);
        if (SentinelReleased) Guard = ReleasedGuardEnd();
    }
}
