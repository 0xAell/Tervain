using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Tervain;

public sealed record SavedWestbankReport(int Victim, int Reporter, string Crime, double ReportAt,
    bool Filed = false, bool Settled = false, bool RumorHeard = false);

public sealed partial class Journey
{
    const string WestbankTheft = "theft", WestbankAssault = "assault", WestbankKilling = "killing";
    const string WestbankDeathInquiry = "death-inquiry";
    const int ReportToWestbankPlan = 7;
    const double WalkOffShockHours = .22;
    readonly List<SavedWestbankReport> westbankReports = [];

    static bool OpenWestbankReport(SavedWestbankReport report) => report.Filed && !report.Settled;
    static bool IsFatalReport(SavedWestbankReport report) => report.Crime is WestbankKilling or WestbankDeathInquiry;
    bool PublicBenchOpen => !westbankReports.Any(OpenWestbankReport) && !SocialResident(5).Dead;
    bool HasOpenViolenceComplaint => westbankReports.Exists(report => OpenWestbankReport(report) &&
        (report.Crime == WestbankAssault || IsFatalReport(report)));
    bool HasWestbankJusticeNotice => westbankReports.Any(OpenWestbankReport);
    bool HasWestbankRecord => westbankReports.Any(report => report.Filed);

    string WestbankSettledEntries => string.Join(" ", westbankReports.Where(report => report.Filed && report.Settled)
        .GroupBy(report => (report.Victim, report.Crime))
        .Select(entries =>
        {
            string victim = ResidentShortName(entries.Key.Victim);
            var entry = entries.First();
            int count = entries.Count();
            if (count > 1)
            {
                string crime = entry.Crime == WestbankAssault ? "assault" : "attempted-theft";
                return $"{count} {crime} complaints involving {victim} were settled for {count * RestitutionStone(entry)} stone in total.";
            }
            return entry.Crime == WestbankAssault
                ? $"{victim}’s assault complaint was settled for two stone."
                : $"{victim}’s attempted-theft complaint was settled for one stone.";
        }));

    string WestbankBenchClosedReason => SocialResident(5).Dead
        ? "Torren’s tools are unattended. Build a workbench of your own to make tools."
        : "The ferrymen are withholding their tools. Read the notice in Westbank, or use a workbench of your own.";

    static int RestitutionStone(SavedWestbankReport report) => report.Crime == WestbankAssault ? 2 : 1;
    SavedWestbankReport DueRestitution => westbankReports.FirstOrDefault(report =>
        OpenWestbankReport(report) && !IsFatalReport(report) &&
        !(report.Crime == WestbankAssault && westbankReports.Any(fatal =>
            fatal.Victim == report.Victim && IsFatalReport(fatal) && OpenWestbankReport(fatal))));

    SavedWestbankReport TheftComplaint(int victim) => westbankReports.LastOrDefault(report =>
        report.Victim == victim && report.Crime == WestbankTheft);

    string DescribeWestbankCrime(SavedWestbankReport report)
    {
        string victim = ResidentShortName(report.Victim);
        return report.Crime switch
        {
            WestbankKilling => $"The notice names {victim}’s killing. Stones and apologies cannot settle it. Essential crossings and aid stay open.",
            WestbankDeathInquiry => $"{ResidentShortName(report.Reporter)} saw the assault and later found {victim} dead. The notice calls for an inquiry. The ferrymen are holding their tools, but the crossing and aid stay open.",
            WestbankAssault => $"Compensate {victim}’s household with two stone. The notice will record payment. Anyone who saw the attack will still remember it.",
            _ => $"Leave one stone to settle the complaint for trying to steal from {victim}. The notice will record payment.",
        };
    }

    int? WestbankRestitutionQuote => DueRestitution is { } due && Count(Item.Stone) >= RestitutionStone(due)
        ? westbankReports.IndexOf(due) : null;

    string WestbankJusticeAction => WestbankRestitutionQuote is int quote
        ? "Make restitution · " + RestitutionStone(westbankReports[quote]) + " stone" : "Read the Westbank record";

    string DescribeRestitution(SavedWestbankReport due)
    {
        int missing = RestitutionStone(due) - Count(Item.Stone);
        return DescribeWestbankCrime(due) + (missing > 0 ? $" Bring {missing} more stone." : "");
    }

    string WestbankJusticeDetail
    {
        get
        {
            var open = westbankReports.Where(OpenWestbankReport).ToArray();
            if (open.Length == 0) return WestbankSettledEntries;
            var death = open.FirstOrDefault(IsFatalReport);
            if (death != null && DueRestitution is { } otherComplaint)
                return DescribeWestbankCrime(death) + " A separate complaint can be settled here. " + DescribeRestitution(otherComplaint);
            return death != null ? DescribeWestbankCrime(death) : DueRestitution is { } due ? DescribeRestitution(due) : DescribeWestbankCrime(open[0]);
        }
    }

    IEnumerable<TownJobView> WestbankJusticeJobs()
    {
        if (!HasWestbankRecord) yield break;
        string detail = HasWestbankJusticeNotice
            ? string.Join(" ", new[] { WestbankJusticeDetail, WestbankSettledEntries }.Where(text => text.Length > 0))
            : WestbankJusticeDetail;
        yield return new("westbank-justice", "The Westbank record", detail, NoticeSite,
            HasWestbankJusticeNotice ? "active" : "complete");
    }

    internal void GuideWestbankRecord()
    {
        if (CombatLocked || HeldResidentSite >= 0 || !HasWestbankJusticeNotice) return;
        if (IsIndoors)
        {
            ApproachRoomAction(RecordExitAction, 0);
            return;
        }
        var board = Vale.Sites[NoticeSite];
        if (Vale.InReach(Player, board.At, board.Reach, Built, Blocks)) return;
        var path = nav.Approach(Player, board.At, board.Reach, Built, TravelBlocks);
        if (path.Count == 0)
        {
            Say("hint", "The Westbank notice board is out of reach from here.");
            return;
        }
        Cancel();
        route = path;
    }

    bool ReadWestbankJusticeNotice()
    {
        if (!HasWestbankRecord) return false;
        Say("hint", WestbankJusticeDetail);
        return true;
    }

    internal void MakeWestbankRestitution(int quote)
    {
        if (IsIndoors || CombatLocked || HeldResidentSite >= 0 || DispatchDue) return;
        if (WestbankRestitutionQuote != quote)
        {
            Say("hint", WestbankJusticeDetail);
            return;
        }
        var board = Vale.Sites[NoticeSite];
        Approach(new(ActionKind.WestbankRestitution, quote), board.At, board.Reach);
    }

    void SettleWestbankRestitution(int quote)
    {
        if (DispatchDue || !CanReachSite(NoticeSite) || WestbankRestitutionQuote != quote)
        {
            Say("hint", WestbankJusticeDetail);
            return;
        }
        var due = westbankReports[quote];
        bool marketWithheld = HasOpenViolenceComplaint;
        Add(Item.Stone, -RestitutionStone(due));
        westbankReports[quote] = due with { Settled = true };
        if (due.Crime == WestbankAssault) RecordFateDeed("restitution", due.Victim);
        if (due.Crime == WestbankTheft) RepairTrustAfterTheft(SocialResident(due.Victim));
        var changes = new List<string> { "Restitution entered." };
        if (PublicBenchOpen) changes.Add("The ferrymen have reopened their bench.");
        if (marketWithheld && !HasOpenViolenceComplaint) changes.Add("Nella will trade with you again.");
        if (HasWestbankJusticeNotice) changes.Add("Other complaints remain on the board.");
        Say("restitution", string.Join(" ", changes));
        Changed();
    }

    void ScheduleWestbankReport(string crime, int victim, int reporter)
    {
        if (!IsResident(victim) || !IsResident(reporter) ||
            westbankReports.Any(report => report.Victim == victim && report.Crime == crime && !report.Settled)) return;
        westbankReports.Add(new(victim, reporter, crime, ResidentTimeHours + WalkOffShockHours));
        Dirty = true;
    }

    void KeepOutstandingComplaints(int deadReporter)
    {
        for (int i = 0; i < westbankReports.Count; i++)
        {
            var report = westbankReports[i];
            if (report.Filed || report.Reporter != deadReporter || report.Victim == deadReporter ||
                IsFatalReport(report) || SocialResident(report.Victim).Dead) continue;
            // A survivor can still tell the board what happened to them.
            westbankReports[i] = report with { Reporter = report.Victim };
            Dirty = true;
        }
    }

    bool ResidentWillReport(int site) => !CombatLocked && westbankReports.Any(report =>
        report.Reporter == site && !report.Filed && ResidentTimeHours >= report.ReportAt);

    bool ResidentHasReturnedToWork(int site)
    {
        bool reported = false;
        foreach (var report in westbankReports)
        {
            if (report.Crime == WestbankTheft || report.Victim != site && report.Reporter != site) continue;
            double recovery = IsFatalReport(report) ? 8 : 2;
            if (!report.Filed || ResidentTimeHours < report.ReportAt + recovery) return false;
            reported = true;
        }
        return reported;
    }

    void FileWestbankReports(int reporter, bool notify)
    {
        if (!ResidentWillReport(reporter) || ResidentCondition(reporter) != "well") return;
        var board = Vale.Sites[NoticeSite];
        if (!Vale.InReach(ResidentPosition(reporter), board.At, board.Reach + .02f, Built, Blocks)) return;

        bool filed = false;
        for (int i = 0; i < westbankReports.Count; i++)
        {
            var report = westbankReports[i];
            if (report.Reporter != reporter || report.Filed || ResidentTimeHours < report.ReportAt) continue;
            westbankReports[i] = report with { Filed = true, ReportAt = ResidentTimeHours };
            filed = true;
        }
        if (!filed) return;
        if (notify && Vector2.DistanceSquared(Player, board.At) <= 81f)
            Say("hint", "A complaint has been posted at the Westbank notice board. The ferrymen are withholding access to their tools.");
        Changed();
    }

    void AdvanceWestbankRumors()
    {
        var board = Vale.Sites[NoticeSite];
        for (int i = 0; i < westbankReports.Count; i++)
        {
            var report = westbankReports[i];
            if (!report.Filed || report.RumorHeard || report.Reporter != report.Victim) continue;
            // With two live residents, the person who could learn by rumor is the one who neither suffered nor filed the act.
            int otherSite = report.Victim == 5 ? 6 : 5;
            var other = SocialResident(otherSite);
            if (other.Condition != "well") continue;
            var from = ResidentPosition(otherSite);
            bool readNotice = Vector2.DistanceSquared(from, board.Approach) <= 6.25f;
            var reporter = SocialResident(report.Reporter);
            var reportedFrom = ResidentPosition(reporter.Site);
            bool spoke = ResidentTimeHours >= report.ReportAt + .12 && reporter.Condition == "well" &&
                Vector2.DistanceSquared(from, reportedFrom) <= 9f && Vale.CombatLineOfSight(from, reportedFrom, Built, Blocks);
            if (!readNotice && !spoke) continue;
            westbankReports[i] = report with { RumorHeard = true };
            if (!report.Settled && other.Trust > -1) ChangeResidentTrust(other, -1);
            Dirty = true;
        }
    }

    void DiscoverWestbankKilling(ResidentState witness)
    {
        if (witness.Condition != "well" || !witness.WitnessedAssault ||
            witness.WitnessedOutcome == KillingWitnessed) return;
        var victim = SocialResident(witness.Site == 5 ? 6 : 5);
        if (!victim.Dead || westbankReports.Any(report => report.Victim == victim.Site && IsFatalReport(report))) return;
        Vector2 from = ResidentPosition(witness.Site), body = ResidentPosition(victim.Site);
        if (Vector2.DistanceSquared(from, body) > AssaultWitnessDistance * AssaultWitnessDistance ||
            !Vale.CombatLineOfSight(from, body, Built, Blocks)) return;
        // Someone who saw the assault can connect it to the later death. They still cannot claim to have seen the killing.
        witness.WitnessedOutcome = KillingSuspected;
        witness.Trust = Math.Min(witness.Trust, -4);
        ScheduleWestbankReport(WestbankDeathInquiry, victim.Site, witness.Site);
        Dirty = true;
    }

    void LoadWestbankReports(SavedWestbankReport[] saved)
    {
        if (saved == null)
        {
            foreach (var resident in socialResidents)
            {
                int other = resident.Site == 5 ? 6 : 5;
                if (resident.WitnessedOutcome == KillingWitnessed && SocialResident(other).Dead)
                    ScheduleWestbankReport(WestbankKilling, other, resident.Site);
                if (resident.WitnessedAssault && SocialResident(other).Assaulted)
                    ScheduleWestbankReport(WestbankAssault, other, resident.Site);
                else if (resident.Assaulted && !resident.Dead)
                    ScheduleWestbankReport(WestbankAssault, resident.Site, resident.Site);
                if (resident.Rolls.TryGetValue("steal", out var theft) && !theft.Success)
                    ScheduleWestbankReport(WestbankTheft, resident.Site, resident.Site);
            }
        }
        foreach (var report in saved ?? [])
        {
            if (report == null || !IsResident(report.Victim) || !IsResident(report.Reporter) ||
                report.Crime is not (WestbankTheft or WestbankAssault or WestbankKilling or WestbankDeathInquiry) ||
                !double.IsFinite(report.ReportAt)) continue;
            var entry = report with
            {
                ReportAt = Math.Clamp(report.ReportAt, 0, ResidentTimeHours + 1),
                Settled = report.Filed && report.Settled && !IsFatalReport(report),
            };
            if (westbankReports.Any(existing => existing.Victim == entry.Victim && existing.Crime == entry.Crime &&
                ((!existing.Settled && !entry.Settled) ||
                 (existing.Settled && entry.Settled && existing.ReportAt == entry.ReportAt)))) continue;
            westbankReports.Add(entry);
        }
        // Older apologies could reset trust while the report was still pending.
        foreach (var resident in socialResidents)
        {
            if (resident.Dead) KeepOutstandingComplaints(resident.Site);
            if (TheftComplaint(resident.Site) is { Settled: false })
                resident.Trust = Math.Min(resident.Trust, -2);
        }
    }
}
