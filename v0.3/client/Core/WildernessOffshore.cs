using System;
using System.Collections.Generic;
using System.Linq;
using BitCraft;

namespace Tervain;

internal sealed record WildernessOffshoreSite(string Id, string Island, string Name, int Q, int R, string Kind,
    string Detail, bool Known, bool Discovered)
{
    internal HexCoordinates Hex => new(Q, R);
}
internal sealed record WildernessOffshoreIsland(string Id, string Name, int Q, int R, int BerthQ, int BerthR,
    int WaterQ, int WaterR, int EvidenceQ, int EvidenceR, int[] Approach, bool Known, bool Discovered);
internal sealed record WildernessOffshoreClue(string Id, string Title, string Detail);
internal sealed record WildernessOffshoreDialogue(string Id, string Name, string Role, string Line, SavedResidentRoll Roll,
    WildernessCrewChoice[] Choices);
internal sealed record WildernessOffshoreView(string Stage, string Title, string Detail, string Target,
    WildernessOffshoreIsland[] Islands, WildernessOffshoreSite[] Sites, WildernessOffshoreDialogue Dialogue,
    WildernessOffshoreClue[] Clues, bool SoundingLead, bool PublicRecord, bool HearthLit);
internal sealed record WildernessOffshoreSave(bool Heard, bool Stave, bool Counterplate, bool SwornLetter, bool Hearth,
    string Verdict, string[] Visited, SavedResidentRoll Investigation, SavedResidentRoll History, SavedResidentRoll Insight,
    ulong DiceX, ulong DiceY);

internal sealed partial class WildernessJourney
{
    const string SignalSite = "gullrest-signal", StaveSite = "gullrest-tide-stave", HearthSite = "gullrest-refuge",
        ArchiveSite = "tidevault-archive", CounterplateSite = "tidevault-counterplate";
    readonly HashSet<string> offshoreVisited = new(StringComparer.Ordinal);
    CommonRNG offshoreDice;
    SavedResidentRoll offshoreInvestigation, offshoreHistory, offshoreInsight;
    string offshoreApproach, offshoreSpeaker, offshoreReply, offshoreVerdict;
    SavedResidentRoll offshoreRoll;
    bool offshoreHeard, offshoreStave, offshoreCounterplate, offshoreLetter, offshoreHearth;
    WildernessOffshoreSite[] offshoreFixtureLayout;
    WildernessOffshoreView offshoreSnapshot;

    internal bool HasOffshoreSoundings => offshoreVerdict is "public" or "private";
    bool GullrestProof => offshoreInvestigation?.Success == true || offshoreStave;
    bool TidevaultProof => offshoreHistory?.Success == true || offshoreCounterplate;
    bool WitnessProof => offshoreInsight?.Success == true || offshoreLetter;
    bool CanReportOffshore => BeaconLit && offshoreHeard && GullrestProof && TidevaultProof && WitnessProof && !HasOffshoreSoundings;

    WildernessOffshoreSite[] OffshoreFixtures()
    {
        if (offshoreFixtureLayout != null) return offshoreFixtureLayout;
        var sites = new List<WildernessOffshoreSite>(5);
        foreach (var island in OffshoreIslands)
        {
            if (island.Id == "gullrest")
            {
                sites.Add(new(SignalSite, island.Id, "Gullrest signal plate", island.Q, island.R, "signal",
                    "An old lantern bracket with iron scoring around the lower mount.", false, false));
                sites.Add(new(StaveSite, island.Id, "Gullrest tide-stave", island.EvidenceQ, island.EvidenceR, "stave",
                    "Tide marks and an instruction cut into a stave where the patrol could reach it.", false, false));
                var berthing = new HexCoordinates(island.BerthQ, island.BerthR);
                var signal = new HexCoordinates(island.Q, island.R);
                var stave = new HexCoordinates(island.EvidenceQ, island.EvidenceR);
                var path = Enumerable.Range(0, island.Approach.Length / 2)
                    .Select(i => new HexCoordinates(island.Approach[2 * i], island.Approach[2 * i + 1]));
                var hearth = path.FirstOrDefault(hex => hex != berthing && hex != signal && hex != stave, berthing);
                if (hearth != berthing)
                    sites.Add(new(HearthSite, island.Id, "Gullrest refuge", hearth.X, hearth.Z, "hearth",
                        "A stone wick cup and a windbreak that still keep the spray off.", false, false));
            }
            else if (island.Id == "tidevault")
            {
                sites.Add(new(ArchiveSite, island.Id, "Tidevault archive", island.Q, island.R, "archive",
                    "Keeper Kes Renn watches the surviving tide registers.", false, false));
                sites.Add(new(CounterplateSite, island.Id, "Tidevault counterplate", island.EvidenceQ, island.EvidenceR, "counterplate",
                    "A duplicate plate and sealed witness slate kept outside the archive.", false, false));
            }
        }
        return offshoreFixtureLayout = sites.ToArray();
    }

    WildernessOffshoreSite OffshoreSite(string id) => OffshoreFixtures().FirstOrDefault(site => site.Id == id);
    bool IslandDiscovered(string id) => OffshoreFixtures().Any(site => site.Island == id && offshoreVisited.Contains(site.Id));

    string OffshoreCommand(string kind, int q, int r)
    {
        if (!TownEnabled || kind?.StartsWith("offshore-", StringComparison.Ordinal) != true) return null;
        if (kind == "offshore-close") { CancelOffshoreApproach(); return ""; }
        if (kind is "offshore-lead" or "offshore-report" or "offshore-report-private") return SpeakOffshoreToKeeper(kind);
        if (kind == "offshore-use")
        {
            if (IsAboard) return "Step onto the island and approach the fixture on foot.";
            if (!ValidAxes(q, r)) return "Choose a site on the island.";
            var site = OffshoreFixtures().FirstOrDefault(candidate => candidate.Q == q && candidate.R == r);
            if (site == null) return "There is no evidence fixture at that hex.";
            if (StandingAt(site.Hex))
            {
                CancelTravelAndWork();
                OpenOffshoreSite(site);
                return "";
            }
            if (PlayerHex.DistanceTo(site.Hex) > MaxRoute) return "Travel nearer before approaching that site.";
            var path = Plan(site.Hex, exact: false);
            if (path == null) return "There is no safe footpath to that site.";
            CancelTravelAndWork();
            route = path;
            pathIndex = path.Count > 1 ? 1 : 0;
            offshoreApproach = site.Id;
            return "";
        }

        var active = OffshoreSite(offshoreSpeaker);
        if (active == null || IsAboard || !StandingAt(active.Hex))
            return "Approach the evidence before trying to read it.";
        offshoreRoll = null;
        switch (kind)
        {
            case "offshore-investigate" when active.Id == SignalSite && !GullrestProof && offshoreInvestigation == null:
                offshoreInvestigation = RollOffshore(kind, "Investigation", 2, 13);
                offshoreReply = offshoreInvestigation.Success
                    ? "Fresh scoring runs only below the upper bracket. Rescuers shifted the lantern down to mark a safe passage under the shoal."
                    : "The old scoring can be read as wear or a repair. An instruction stave still stands farther down the bank.";
                offshoreRoll = offshoreInvestigation;
                break;
            case "offshore-history" when active.Id == ArchiveSite && GullrestProof && !TidevaultProof && offshoreHistory == null:
                offshoreHistory = RollOffshore(kind, "History", 1, 14);
                offshoreReply = offshoreHistory.Success
                    ? "The scratched seal is the long-retired rescue bond. You match the low lantern entry to the bond’s original copy and set the certified order beside it."
                    : "The scratched seal could come from either of two offices. Kes points to the duplicate plate set into the outer wall, away from the damp.";
                offshoreRoll = offshoreHistory;
                break;
            case "offshore-insight" when active.Id == ArchiveSite && TidevaultProof && !WitnessProof && offshoreInsight == null:
                offshoreInsight = RollOffshore(kind, "Insight", 2, 13);
                offshoreReply = offshoreInsight.Success
                    ? "Kes stops at a surname, not a charge. When you ask whom she’s protecting, she shows you the keeper’s sworn order: rescue first, tolls left blank."
                    : "Kes asks you to read her sworn copy by the counterplate. Her memory of that night is too close for guesses.";
                offshoreRoll = offshoreInsight;
                break;
            case "offshore-study" when active.Id == StaveSite && !offshoreStave:
                offshoreStave = true;
                offshoreReply = "The tide-stave tells skiffs to turn inside the bar at half ebb when the low lantern is lit. The lower signal saved a route for boats too loaded to turn.";
                break;
            case "offshore-study" when active.Id == CounterplateSite && !offshoreCounterplate:
                offshoreCounterplate = true;
                offshoreReply = "The intact duplicate shows a rescue bond, separate from toll law. With the tide-stave it translates the smudged archive entry.";
                break;
            case "offshore-proof" when active.Id == CounterplateSite && TidevaultProof && !offshoreLetter:
                offshoreLetter = true;
                offshoreReply = "Kes lifts the weather cover. The sworn slate names a rescue crew that moved the lamp, and a tally clerk who later counted their skiffs as evading tolls.";
                break;
            case "offshore-light" when active.Id == HearthSite && !offshoreHearth:
                if (!pack.Remove(2, 1)) return "Bring a bundle of dry reeds to start the refuge fire.";
                offshoreHearth = true;
                offshoreReply = "The reed takes under the windbreak. The old refuge still keeps a little light for a stranded crew.";
                Announce("Gullrest refuge lit. The windbreak is available for rest.");
                break;
            case "offshore-rest" when active.Id == HearthSite && offshoreHearth:
                time += 15;
                restedUntil = Math.Max(time, restedUntil) + 120;
                offshoreReply = "You rest beside the stone lamp and take bearings while the tide turns.";
                Announce("Rested at the Gullrest refuge.");
                break;
            default:
                return "There is no new result to take from this evidence.";
        }

        offshoreSnapshot = null;
        return "";
    }

    WildernessTownChoice[] OffshoreClerkChoices(string stop)
    {
        if (stop != "beaconfall" || !BeaconLit || OffshoreIslands.Length == 0) return [];
        if (!offshoreHeard)
            return [new("offshore-lead", "Ask about the other lantern", "Learn why the older marks point away from the harbor mouth.")];
        if (!CanReportOffshore) return [];
        return [
            new("offshore-report", "Post the full signed account", "Share the safe passage and the names of the people who kept it open."),
            new("offshore-report-private", "Post the chart and seal the names", "Make the safe passage public while leaving living families out of the new notice."),
        ];
    }

    string OffshoreClerkLine(string stop)
    {
        if (stop != "beaconfall" || !BeaconLit || !offshoreHeard) return null;
        if (offshoreVerdict == "public")
            return "The signed account is where the boat crews can read it. Nera has left space below for any witness who wants to add a name.";
        if (offshoreVerdict == "private")
            return "Nera points the next skiff crew to the public chart. She keeps the witnesses’ names under seal with the signed originals.";
        if (CanReportOffshore) return "Nera clears a dry square of counter for the marks and the witnesses’ account.";
        return GullrestProof
            ? "Kes keeps the duplicate seal outside Tidevault’s archive. Speak to her while she can still see the salt marks."
            : "Start at the lower mount on Gullrest. The tide-stave stands inland in case spray has worn the plate too smooth.";
    }

    string SpeakOffshoreToKeeper(string kind)
    {
        if (!BeaconLit) return "Finish lighting Beaconfall before asking the keeper about the old signals.";
        var keeper = Markets().FirstOrDefault(market => market.Stop.Id == "beaconfall");
        if (keeper == null || tradeSpeaker != keeper.Stop.Id || !TradeInReach(keeper))
            return "Take the evidence to the keeper at Beaconfall.";
        if (kind == "offshore-lead")
        {
            if (offshoreHeard) return "The island marks are already on your chart.";
            if (OffshoreIslands.Length == 0) return "No safe course is charted beyond Beaconfall on this map.";
            offshoreHeard = true;
            tradeLine = "Before the flood there were two lights. The low one vanished, then the tally office called its skiffs smugglers. Look at Gullrest’s mounting plate. Tidevault kept the second ledger.";
            Announce("Offshore chart marked · The False Lantern.");
        }
        else
        {
            if (!CanReportOffshore) return "Bring the Gullrest marks, rescue bond and witness account first.";
            offshoreVerdict = kind == "offshore-report" ? "public" : "private";
            tradeLine = offshoreVerdict == "public"
                ? "Nera pins the signed account beside the chart. “They gave the lost skiffs back their names. Take this lead and a clean rubbing. Tell the next crew what the low light meant.”"
                : "Nera seals the names in the register and posts the safe approach. “Their families can speak for themselves. Take this lead and a clean rubbing. No one else should lose a boat to our silence.”";
            RecordCrewMemory("offshore:false-lantern");
            Announce("Sounding lead fitted at the chart table · safer progress through shallows.");
        }
        tradeStamp = double.NaN;
        offshoreSnapshot = null;
        return "";
    }

    SavedResidentRoll RollOffshore(string action, string skill, int modifier, int dc)
    {
        offshoreDice ??= new(unchecked(Seed ^ 0x4293e2d));
        // Reject the excess values so every natural result has the same probability.
        ulong draw;
        ulong limit = ulong.MaxValue - ulong.MaxValue % 20;
        do draw = offshoreDice.Next(); while (draw >= limit);
        int d20 = (int)(draw % 20) + 1;
        return new(action, d20, null, modifier, d20 + modifier, dc, d20 + modifier >= dc, skill);
    }

    void OpenOffshoreSite(WildernessOffshoreSite site)
    {
        offshoreApproach = null;
        offshoreSpeaker = site.Id;
        offshoreReply = null;
        offshoreRoll = site.Id switch
        {
            SignalSite => offshoreInvestigation,
            ArchiveSite => offshoreInsight ?? offshoreHistory,
            _ => null,
        };
        offshoreVisited.Add(site.Id);
        offshoreSnapshot = null;
    }

    void CancelOffshoreApproach()
    {
        offshoreApproach = offshoreSpeaker = offshoreReply = null;
        offshoreRoll = null;
        offshoreSnapshot = null;
    }

    void TickOffshore()
    {
        if (!TownEnabled || offshoreApproach == null && offshoreSpeaker == null) return;
        if (IsAboard)
        {
            CancelOffshoreApproach();
            return;
        }
        if (offshoreApproach != null && route.Count == 0)
        {
            var reached = OffshoreSite(offshoreApproach);
            if (reached != null && StandingAt(reached.Hex)) OpenOffshoreSite(reached);
            else CancelOffshoreApproach();
        }
        if (offshoreSpeaker != null && OffshoreSite(offshoreSpeaker) is { } site && !StandingAt(site.Hex))
            CancelOffshoreApproach();
    }

    WildernessOffshoreDialogue OffshoreDialogue()
    {
        var site = OffshoreSite(offshoreSpeaker);
        if (site == null) return null;
        WildernessCrewChoice[] actions = site.Id switch
        {
            SignalSite when !GullrestProof && offshoreInvestigation == null =>
                [new("offshore-investigate", "Read the lantern mount", "Try to reconstruct how the lower light was moved.", "Investigation", 2, 13)],
            StaveSite when !offshoreStave => [new("offshore-study", "Read the half-ebb instructions", "Record the physical tide marks.")],
            ArchiveSite when GullrestProof && !TidevaultProof && offshoreHistory == null =>
                [new("offshore-history", "Match the plate to the ledger", "Identify which office made the marks.", "History", 1, 14)],
            ArchiveSite when TidevaultProof && !WitnessProof && offshoreInsight == null =>
                [new("offshore-insight", "Ask why Kes hesitates", "Read the keeper's reaction before pressing for an account.", "Insight", 2, 13)],
            CounterplateSite when !offshoreCounterplate =>
                [new("offshore-study", "Read the undamaged seal", "Copy the rescue bond into your notebook.")],
            CounterplateSite when !offshoreLetter && TidevaultProof =>
                [new("offshore-proof", "Compare the sworn slate", "Read the keeper's own ink alongside the seal.")],
            HearthSite when !offshoreHearth => [new("offshore-light", "Light the refuge", "Spend one bundle of reeds from your pack.")],
            HearthSite => [new("offshore-rest", "Rest inside the windbreak", "Wait out the spray beside the lit hearth.")],
            _ => [],
        };
        string line = site.Id switch
        {
            SignalSite when GullrestProof => "The old bracket puts the second lantern well below the regular harbor light. You know how it was moved.",
            SignalSite when offshoreInvestigation != null => "The old scoring does not tell the whole story. The tide-stave still stands along the island path.",
            SignalSite => "A bent iron plate still holds where a second chain once hung. Its marks run down the stone, away from the top lamp.",
            ArchiveSite when !GullrestProof => "Kes sets down her seal book. “Bring me whatever the low lantern at Gullrest actually said. Our old register missed something.”",
            ArchiveSite when WitnessProof => "Kes folds the tide entry around her sworn account. “Take both to Nera, if you mean to tell the whole story.”",
            ArchiveSite when offshoreInsight != null && !WitnessProof => "Kes says the sworn slate is legible by the counterplate outside.",
            ArchiveSite when TidevaultProof => "Kes taps the seal. “They marked the skiffs absent, but those boats were inshore picking people out of the breakers.”",
            ArchiveSite when offshoreHistory != null => "Kes points out the outer counterplate. Its seal has kept clearer than the register.",
            ArchiveSite => "Kes turns the copied Gullrest marks toward a rubbed seal. “One office counted fees. The other counted boats saved. See which one made this.”",
            CounterplateSite when offshoreLetter => "The two copies tell the same story. The names survived outside the official ledger.",
            CounterplateSite when offshoreCounterplate => "The rescue bond seal is clear here. There is a slate under the weather cover beside it.",
            CounterplateSite => "The outer wall kept a duplicate so tide-wet hands could check the seal without opening the archive.",
            StaveSite when offshoreStave => "The cuts mark the turn inside the bar at half ebb. You have the keeper’s own instructions.",
            StaveSite => "A split stave wears three cuts at the exact level of the lower lamp. Faint writing survives below them.",
            HearthSite when offshoreHearth => "The refuge lamp burns steadily behind the windbreak.",
            HearthSite => "A little stone wall guards a lamp cup. The recess is dry enough to take a wick.",
            _ => site.Detail,
        };
        return new(site.Id, site.Id == ArchiveSite ? "Kes Renn" : site.Name, site.Id == ArchiveSite ? "Keeper of Tidevault" : "The False Lantern",
            offshoreReply ?? line, offshoreRoll, actions);
    }

    WildernessOffshoreView OffshoreView()
    {
        if (!TownEnabled) return null;
        if (offshoreSnapshot != null) return offshoreSnapshot;
        string stage, detail, target;
        if (HasOffshoreSoundings)
        {
            stage = "complete"; target = "beaconfall";
            detail = offshoreVerdict == "public" ? "Nera posted the safe approach and its signed record."
                : "Nera posted the safe approach and kept the witnesses’ names in her sealed register.";
        }
        else if (!offshoreHeard)
        {
            stage = "available"; target = "beaconfall";
            detail = "Ask the keeper about Beaconfall’s older, missing lantern.";
        }
        else if (!GullrestProof)
        {
            stage = "gullrest"; target = offshoreInvestigation == null ? SignalSite : StaveSite;
            detail = offshoreInvestigation == null ? "Go ashore at Gullrest and examine the lower lantern mount."
                : "Follow the inland path to the tide-stave and copy the physical instructions.";
        }
        else if (!TidevaultProof || !WitnessProof)
        {
            stage = "tidevault";
            target = !TidevaultProof && offshoreHistory != null || !WitnessProof && offshoreInsight != null ? CounterplateSite : ArchiveSite;
            detail = target == CounterplateSite ? "Read the counterplate and sworn slate on the path outside the archive."
                : "Go ashore at Tidevault and compare Gullrest’s marks with Kes Renn.";
        }
        else
        {
            stage = "return"; target = "beaconfall";
            detail = "Take the tide marks, rescue bond and witness account back to Keeper Nera.";
        }

        var islands = OffshoreIslands.Select(island =>
        {
            var found = IslandDiscovered(island.Id);
            return new WildernessOffshoreIsland(island.Id, island.Name, island.Q, island.R, island.BerthQ, island.BerthR,
                island.WaterQ, island.WaterR, island.EvidenceQ, island.EvidenceR, island.Approach, offshoreHeard || found, found);
        }).ToArray();
        var sites = OffshoreFixtures().Select(site => site with
        {
            Known = offshoreHeard || IslandDiscovered(site.Island),
            Discovered = offshoreVisited.Contains(site.Id),
        }).ToArray();

        var clues = new List<WildernessOffshoreClue>(5);
        if (offshoreHeard) clues.Add(new("missing-light", "The missing lower light",
            "The tally office treated the skiffs as toll evaders when the second light went dark. Nera has marked the old stations."));
        if (GullrestProof) clues.Add(new("half-ebb", "The half-ebb lantern",
            offshoreStave ? "The tide-stave marks a low rescue signal and gives the turn inside the bar."
                : "A close look at the mounting plate reveals that the old light was deliberately lowered."));
        if (TidevaultProof) clues.Add(new("rescue-bond", "A separate rescue bond",
            offshoreCounterplate ? "The undamaged counterplate identifies an old rescue agreement that waived tolls."
                : "The archive seal belongs to the rescue bond, not the tally office."));
        if (WitnessProof) clues.Add(new("witness-copy", "The signed witness account",
            offshoreLetter ? "The sworn slate confirms that skiffs counted as absent were still bringing people ashore."
                : "Kes showed the original sworn order once the question turned to the missing crew."));
        if (HasOffshoreSoundings) clues.Add(new("sounding-lead", "Keeper’s sounding lead",
            "The lead hangs by your chart table. Its engraved marks and the new rubbing make the shoals easier to read."));
        return offshoreSnapshot = new(stage, "The False Lantern", detail, target, islands, sites, OffshoreDialogue(),
            clues.ToArray(), HasOffshoreSoundings, offshoreVerdict == "public", offshoreHearth);
    }

    WildernessOffshoreSave SaveOffshore()
    {
        if (!TownEnabled || !offshoreHeard && offshoreVisited.Count == 0) return null;
        return new(offshoreHeard, offshoreStave, offshoreCounterplate, offshoreLetter, offshoreHearth,
            offshoreVerdict, offshoreVisited.Order().ToArray(), offshoreInvestigation, offshoreHistory,
            offshoreInsight, offshoreDice?.x ?? 0, offshoreDice?.y ?? 0);
    }

    static SavedResidentRoll RestoreOffshoreRoll(SavedResidentRoll roll, string command, string skill, int modifier, int dc)
    {
        if (roll is not { Roll: >= 1 and <= 20 } || roll.Action != command) return null;
        return new(command, roll.Roll, null, modifier, roll.Roll + modifier, dc, roll.Roll + modifier >= dc, skill);
    }

    void RestoreOffshore(WildernessOffshoreSave data)
    {
        if (!TownEnabled || data == null) return;
        offshoreHeard = data.Heard;
        offshoreStave = data.Stave;
        offshoreCounterplate = data.Counterplate;
        offshoreLetter = data.SwornLetter;
        offshoreHearth = data.Hearth;
        foreach (var id in (data.Visited ?? []).Take(5))
            if (OffshoreSite(id) != null) offshoreVisited.Add(id);
        offshoreInvestigation = RestoreOffshoreRoll(data.Investigation, "offshore-investigate", "Investigation", 2, 13);
        offshoreHistory = RestoreOffshoreRoll(data.History, "offshore-history", "History", 1, 14);
        offshoreInsight = RestoreOffshoreRoll(data.Insight, "offshore-insight", "Insight", 2, 13);
        if (data.Verdict is "public" or "private" && BeaconLit && offshoreHeard && GullrestProof && TidevaultProof && WitnessProof)
            offshoreVerdict = data.Verdict;
        if (data.DiceX != 0 || data.DiceY != 0)
            offshoreDice = new(unchecked(Seed ^ 0x4293e2d)) { x = data.DiceX, y = data.DiceY };
        offshoreSnapshot = null;
    }
}
