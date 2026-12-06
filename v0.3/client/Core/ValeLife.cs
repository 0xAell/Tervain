using System;
using System.Collections.Generic;
using System.Linq;

namespace Tervain;

public sealed record SavedValeLife(string[] Writings = null, string Coda = "", int BellNightDay = -1);

public sealed partial class Journey
{
    const int FerryBell = 4, MillhavenWharf = 21, FrostSpire = 27, QasWaterClock = 29, MarahCistern = 30, Vespergate = 32;
    const string BellNight = "bell-night", NorthCamp = "north-camp";
    const double BellNightOpening = 20.5, BellNightClosing = 5;
    const string BellNightDirections = "Ring after dark. If you arrive during daylight, you’ll wait at the belfry until 20:30.";
    static readonly string[] WritingIds =
    [
        "mara-ledger-margin", "edda-unsent-letter", "aldric-flood-post", "bowline-letters",
        "wickmere-ledger", "water-clock-docket", "sandstone-accord", "assembly-ledger",
        "memory-first-knot", "memory-pine-tea", "memory-bowline",
        "coda-bell-rillford", "coda-bell-quarry", "coda-bell-rotation", "coda-corvin",
    ];
    readonly HashSet<string> writings = new(StringComparer.Ordinal);
    string coda = "";
    int bellNightDay = -1;

    SavedValeLife CaptureValeLife() => new(WritingIds.Where(writings.Contains).ToArray(), coda, bellNightDay);

    void LoadValeLife(SavedValeLife saved)
    {
        if (saved == null) return;
        foreach (string id in saved.Writings ?? [])
            if (Array.IndexOf(WritingIds, id) >= 0) writings.Add(id);
        if (campaign.Ending != "" && saved.Coda is (BellNight or NorthCamp)) coda = saved.Coda;
        if (coda is BellNight or NorthCamp)
            bellNightDay = Math.Clamp(saved.BellNightDay, -1, (int)(ResidentTimeHours / 24));
    }

    void RememberWriting(string id)
    {
        if (writings.Add(id)) Changed();
    }

    bool AwaitingCoda => campaign.Ending != "" && coda == "";
    int CodaObjectiveSite => AwaitingCoda ? FerryBell : -1;

    bool ExpeditionStopCompleted(int site)
    {
        int region = ExpeditionIndex(site);
        if (region < 0) return false;
        var stops = NeonExpeditions.Regions[region].Stops;
        return stops.Take(campaign.Expeditions[region].CompletedStops).Any(stop => stop.Site == site);
    }

    string DiscoverableWriting(int site)
    {
        string id = site switch
        {
            WaystationSite when town.WaystationReached => "mara-ledger-margin",
            IntakeSite when HasEvidence(IntakeEvidence) &&
                !(campaign.OarRing == 1 && !CanReturnOarRing) => "edda-unsent-letter",
            MillhavenWharf when ExpeditionStopCompleted(MillhavenWharf) => "wickmere-ledger",
            FrostSpire when ExpeditionStopCompleted(FrostSpire) => "bowline-letters",
            QasWaterClock when ExpeditionStopCompleted(QasWaterClock) => "water-clock-docket",
            MarahCistern when ExpeditionStopCompleted(MarahCistern) => "sandstone-accord",
            Vespergate when campaign.Ending != "" => "assembly-ledger",
            _ => null,
        };
        return id != null && !writings.Contains(id) ? id : null;
    }

    bool CanUseLifeSite(int site) => (AwaitingCoda && site is (FerryBell or FrostSpire)) ||
        DiscoverableWriting(site) != null;

    TownSiteView LifeSiteView(TownSiteView original)
    {
        int site = original.Site;
        if (AwaitingCoda && site == FerryBell)
            return original with
            {
                Action = "Attend Bell Night",
                Detail = BellNightDirections,
                Slot = "bell",
                Enabled = true,
            };
        // The Spire letters come first if they have not been discovered. The camp can then be visited separately.
        if (DiscoverableWriting(site) != null)
            return original with
            {
                Action = site switch
                {
                    WaystationSite => "Read Mara’s ledger margin",
                    IntakeSite => "Read Edda’s unsent letter",
                    MillhavenWharf => "Read the salvage ledger",
                    FrostSpire => "Read the letters to Bowline",
                    QasWaterClock => "Read the water-clock docket",
                    MarahCistern => "Read the Accord rubbing",
                    _ => "Read the Assembly ledger",
                },
                Detail = "Read here. Your journal will keep a copy.",
                Slot = "journal",
                Enabled = true,
            };
        if (AwaitingCoda && site == FrostSpire)
            return original with
            {
                Action = "Sit by Corvin’s fire",
                Detail = "Corvin has put the kettle on. Visit his camp for a quieter farewell.",
                Slot = "talk",
                Enabled = true,
            };
        return original;
    }

    TownSiteView BellNightView() => LifeSiteView(new(FerryBell, Vale.Sites[FerryBell].Id, Vale.Sites[FerryBell].Name,
        Vale.Sites[FerryBell].X, Vale.Sites[FerryBell].Z, "", "", false, "bell"));

    IEnumerable<TownJobView> CodaJobs()
    {
        if (campaign.Ending == "") yield break;
        if (AwaitingCoda || coda == BellNight)
            yield return new("bell-night", "Bell Night", coda == BellNight
                ? "The bell rang for each house and once for the Traveler."
                : BellNightDirections,
                FerryBell, coda == BellNight ? "complete" : "available", Expedition: true);
        if (AwaitingCoda || coda == NorthCamp)
            yield return new("north-camp", "A kettle at the Spire", coda == NorthCamp
                ? "You sat with Corvin as he tried to tie a bowline."
                : "Meet Corvin at his fire if you want a quieter farewell.",
                FrostSpire, coda == NorthCamp ? "complete" : "available", Expedition: true);
    }

    bool BeginLifeSite(int site)
    {
        if (CombatLocked) return false;
        if (DiscoverableWriting(site) is { } id)
        {
            RememberWriting(id);
            if (id == "bowline-letters") RememberWriting("memory-bowline");
            Say("reading", id);
            return true;
        }
        if (!AwaitingCoda || site is not (FerryBell or FrostSpire)) return false;
        if (site == FerryBell)
        {
            if (HeldResidentSite >= 0)
            {
                Say("hint", "Release your hold before attending Bell Night.");
                return true;
            }
            double hour = ResidentTimeHours % 24;
            if (hour is >= BellNightClosing and < BellNightOpening)
                AdvanceWorldTime(BellNightOpening - hour);
            coda = BellNight;
            bellNightDay = LivingMinute / MinutesPerDay;
            string page = "coda-bell-" + campaign.Allocation;
            RememberWriting(page);
            Say("bell", "");
            if (campaign.Allocation == "rotation") Say("life-bell-echo", "");
            Say("reading", page);
        }
        else
        {
            coda = NorthCamp;
            if (LivingMinute % MinutesPerDay >= FirstBellNightDeparture)
                bellNightDay = LivingMinute / MinutesPerDay;
            RememberWriting("memory-pine-tea");
            RememberWriting("coda-corvin");
            Say("reading", "coda-corvin");
        }
        Changed();
        return true;
    }
}
