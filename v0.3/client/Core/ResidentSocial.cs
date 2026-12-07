using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedResidentRoll(string Action, int Roll, int? OtherRoll, int Modifier, int Total, int Dc,
    bool Success, string Skill, int? OpposedRoll = null, int? OpposedModifier = null, bool TargetRoll = false);

public sealed record SavedResidentSocial(int Site, int Trust, double CharmUntil, bool KnowsCharmed, bool HasProperty,
    bool Apologized, bool Assaulted, double RecoverAt, bool Dead, string FlirtOutcome, SavedResidentRoll[] Rolls,
    double VerifyClaimAt = 0, bool ClaimExposed = false, bool WitnessedAssault = false, string WitnessedOutcome = null);

public sealed record SavedResidents(uint RandomState = 0, SavedResidentSocial[] Entries = null, SavedWestbankReport[] Reports = null,
    SavedResidentGrapple Grapple = null);

internal sealed record ResidentSocialView(int Site, string Disposition, int Trust, bool Charmed, string Status,
    bool HasProperty, string Property, string[] Actions, bool KnowsCharmed, int SpellSlots,
    double CharmExpiresInHours, double RecoveryInHours, bool Assaulted, bool ClaimExposed, double ClaimVerifyInHours,
    bool WitnessedAssault, bool CrossingOpen, string ViolenceMemory, bool WitnessedKilling, bool TheftUnsettled,
    ResidentCheckPreview[] Checks);

internal sealed record ResidentCheckPreview(string Action, string Skill, int? Modifier, bool Advantage = false, int SpellSlots = 0);

internal sealed record ResidentSocialResult(string Code, ResidentSocialView State, SavedResidentRoll Roll = null, bool Close = false);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(ResidentSocialView))]
[JsonSerializable(typeof(ResidentSocialResult))]
[JsonSerializable(typeof(SavedResidentRoll))]
internal partial class ResidentSocialDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    const int SocialPersuasion = 2;
    const int SocialDeception = 0;
    const int SocialSleightOfHand = 2;
    const int CharmPersonRangeFeet = 30;
    const double VerifyClaimHours = .45;
    const float AssaultWitnessDistance = 5.5f;
    const string KillingWitnessed = "killing-witnessed";
    const string KillingSuspected = "killing-suspected";
    const string KnockoutWitnessed = "knockout-witnessed";

    sealed class ResidentState(int site, string propertyId, string property, int wisdom, int insight, int perception, int persuasionDc)
    {
        public int Site { get; } = site;
        public string PropertyId { get; } = propertyId;
        public string Property { get; } = property;
        public int Wisdom { get; } = wisdom;
        public int Insight { get; } = insight;
        public int Perception { get; } = perception;
        public int PersuasionDc { get; } = persuasionDc;
        public Dictionary<string, SavedResidentRoll> Rolls { get; } = new(StringComparer.Ordinal);
        public int Trust;
        public double CharmUntil;
        public bool KnowsCharmed;
        public bool HasProperty;
        public bool Apologized;
        public bool Assaulted;
        public bool WitnessedAssault;
        public string WitnessedOutcome;
        public double RecoverAt;
        public double VerifyClaimAt;
        public bool ClaimExposed;
        public bool Dead;
        public string FlirtOutcome;
        public string Condition => Dead ? "dead" : RecoverAt > 0 ? "unconscious" : "well";
        public bool Charmed => CharmUntil > 0;
        public string ViolenceMemory => WitnessedOutcome ?? (Assaulted ? "assaulted" : WitnessedAssault ? "assault-witnessed" : null);
        public bool Hostile => ViolenceMemory != null || Trust <= -2 && !Charmed;
    }

    readonly ResidentState[] socialResidents =
    [
        new(5, "ferry-tally-token", "Ferry tally token", wisdom: 1, insight: 2, perception: 1, persuasionDc: 12),
        new(6, "brass-ledger-clasp", "Brass ledger clasp", wisdom: 2, insight: 3, perception: 3, persuasionDc: 13),
    ];
    uint residentRandom;

    ResidentState SocialResident(int site) => IsResident(site) ? socialResidents[site - 5] : null;

    public string ResidentCondition(int site)
    {
        var resident = SocialResident(site);
        if (resident == null) return "well";
        RefreshResidentSocial(resident);
        return resident.Condition;
    }

    internal void AdvanceResidentSocial()
    {
        foreach (var resident in socialResidents)
        {
            RefreshResidentSocial(resident);
            DiscoverWestbankKilling(resident);
        }
        AdvanceWestbankRumors();
    }

    void RefreshResidentSocial(ResidentState resident)
    {
        if (resident.Charmed && ResidentTimeHours >= resident.CharmUntil) EndResidentCharm(resident);
        if (resident.RecoverAt > 0 && ResidentTimeHours >= resident.RecoverAt)
        {
            resident.RecoverAt = 0;
            Dirty = true;
        }
        if (resident.Condition == "well" && resident.VerifyClaimAt > 0 && ResidentTimeHours >= resident.VerifyClaimAt)
        {
            resident.VerifyClaimAt = 0;
            resident.ClaimExposed = true;
            ChangeResidentTrust(resident, -2);
        }
    }

    void EndResidentCharm(ResidentState resident)
    {
        if (!resident.Charmed) return;
        resident.CharmUntil = 0;
        resident.KnowsCharmed = true;
        ChangeResidentTrust(resident, -2);
    }

    void ChangeResidentTrust(ResidentState resident, int amount)
    {
        resident.Trust = Math.Clamp(resident.Trust + amount, -4, 4);
        Dirty = true;
    }

    void RepairTrustAfterTheft(ResidentState resident)
    {
        if (resident.Apologized && resident.ViolenceMemory == null && TheftComplaint(resident.Site) is { Settled: true })
            ChangeResidentTrust(resident, 1);
    }

    static bool IsResidentRoll(string action) => action is "check" or "persuade" or "deceive" or "flirt" or "charm" or "steal";

    IEnumerable<string> ResidentOptions(ResidentState resident)
    {
        if (CombatLocked || resident.Condition != "well" || HeldResidentSite >= 0) yield break;
        if (resident.ViolenceMemory != null)
        {
            if (resident.HasProperty) yield return "return-property";
            yield break;
        }
        if (!resident.Hostile)
        {
            if (!Bell)
            {
                yield return "check";
                if (!resident.Rolls.ContainsKey("persuade")) yield return "persuade";
                if (!resident.Rolls.ContainsKey("deceive")) yield return "deceive";
            }
            if (!resident.Charmed && resident.FlirtOutcome == null && (resident.Trust >= 1 || Bell)) yield return "flirt";
            if (!resident.Charmed && resident.Trust >= 1 && resident.FlirtOutcome == "flirt-warm" && IsAtDuskMeeting(resident.Site))
                yield return "company";
            if (!resident.Rolls.ContainsKey("steal")) yield return "steal";
        }
        if (SharedSpellSlots > 0 && !resident.Rolls.ContainsKey("charm")) yield return "charm";
        if (resident.HasProperty) yield return "return-property";
        if (!resident.Apologized && resident.Trust < 0) yield return "apologize";
        if (GripAvailable) yield return "grapple";
        yield return "fight";
    }

    ResidentSocialView ShowResidentSocial(ResidentState resident)
    {
        if (resident == null) return null;
        string disposition = resident.Hostile ? "hostile" : resident.Charmed || resident.Trust >= 2 ? "friendly" :
            resident.Trust < 0 ? "wary" : "neutral";
        var actions = ResidentOptions(resident).ToArray();
        var checks = actions.Select(action => PreviewResidentCheck(resident, action)).Where(check => check != null).ToArray();
        return new(resident.Site, disposition, resident.Trust, resident.Charmed, resident.Condition, resident.HasProperty,
            resident.Property, actions, resident.KnowsCharmed, SharedSpellSlots,
            Math.Max(0, resident.CharmUntil - ResidentTimeHours), Math.Max(0, resident.RecoverAt - ResidentTimeHours),
            resident.Assaulted, resident.ClaimExposed, Math.Max(0, resident.VerifyClaimAt - ResidentTimeHours),
            resident.WitnessedAssault, Bell, resident.ViolenceMemory, resident.WitnessedOutcome == KillingWitnessed,
            TheftComplaint(resident.Site) is { Settled: false }, checks);
    }

    ResidentCheckPreview PreviewResidentCheck(ResidentState resident, string action) => action switch
    {
        "check" when resident.Rolls.TryGetValue(action, out var prior) => new(action, prior.Skill, prior.Modifier, prior.OtherRoll.HasValue),
        "check" when resident.Site == 6 => new(action, "Insight", talkChecks.ContainsKey(resident.Site) ? 1 : 2),
        "check" or "persuade" => new(action, "Persuasion", SocialPersuasion, resident.Charmed),
        "deceive" => new(action, "Deception", SocialDeception, resident.Charmed),
        "flirt" when resident.Trust is 0 or 1 => new(action, "Persuasion", SocialPersuasion),
        "steal" => new(action, "Sleight of Hand", SocialSleightOfHand),
        "grapple" => new(action, "Athletics", GripAthletics),
        "charm" => new(action, "Wisdom save", null, SpellSlots: 1),
        _ => null,
    };

    public string ReadResidentSocial(int site)
    {
        var resident = SocialResident(site);
        if (resident == null) return "null";
        RefreshResidentSocial(resident);
        return JsonSerializer.Serialize(ShowResidentSocial(resident), ResidentSocialDisplayContext.Default.ResidentSocialView);
    }

    public string ChooseResidentAction(int site, string action) => JsonSerializer.Serialize(ResolveResidentAction(site, action),
        ResidentSocialDisplayContext.Default.ResidentSocialResult);

    public string RollResidentCheck(int site)
    {
        var check = ResolveResidentAction(site, "check").Roll;
        return JsonSerializer.Serialize(check, ResidentSocialDisplayContext.Default.SavedResidentRoll);
    }

    bool ResidentInReach(ResidentState resident, string action)
    {
        Vector2 position = ResidentPosition(resident.Site);
        if (action == "charm")
        {
            int feet = HexCoordinates.FromPosition(Player).DistanceTo(HexCoordinates.FromPosition(position)) * DndEncounter.HexFeet;
            return feet <= CharmPersonRangeFeet && Vale.CombatLineOfSight(Player, position, Built, Blocks);
        }
        float reach = Vale.Sites[resident.Site].Reach + .02f;
        return Vale.InReach(Player, position, reach, Built, Blocks);
    }

    ResidentSocialResult ResolveResidentAction(int site, string action)
    {
        var resident = SocialResident(site);
        ResidentSocialResult Reply(string code, SavedResidentRoll roll = null, bool close = false) =>
            new(code, ShowResidentSocial(resident), roll, close);

        if (resident == null) return Reply("not-available");
        RefreshResidentSocial(resident);
        if (CombatLocked) return Reply("combat-active");
        if (HeldResidentSite >= 0) return Reply("not-available");
        if (resident.Condition != "well") return Reply(resident.Condition);
        if (!ResidentInReach(resident, action)) return Reply("out-of-reach");
        if (resident.ViolenceMemory != null && action != "return-property")
            return Reply(action == "apologize" ? "apology-refused" : "not-available");
        if (action == "check" && !Bell && !resident.Hostile) return Reply("checked", CheckResidentHint(resident));
        if ((action != null && resident.Rolls.ContainsKey(action)) || (action == "flirt" && resident.FlirtOutcome != null))
            return Reply("already-resolved");
        if (action == "charm" && SharedSpellSlots == 0) return Reply("no-spell-slots");
        if (!ResidentOptions(resident).Contains(action)) return Reply("not-available");

        switch (action)
        {
            case "persuade":
                var persuasion = MakeResidentRoll(resident, action, "Persuasion", SocialPersuasion,
                    resident.PersuasionDc + (resident.Trust < 0 && !resident.Charmed ? 2 : 0), resident.Charmed);
                if (persuasion.Success) ChangeResidentTrust(resident, 1);
                return Reply(persuasion.Success ? "persuasion-succeeded" : "persuasion-failed", persuasion);
            case "deceive":
                int insightRoll = NextResidentDie(20);
                var deception = MakeResidentRoll(resident, action, "Deception", SocialDeception,
                    insightRoll + resident.Insight, resident.Charmed, insightRoll, resident.Insight);
                if (deception.Success) resident.VerifyClaimAt = ResidentTimeHours + VerifyClaimHours;
                else if (deception.Total < deception.Dc) ChangeResidentTrust(resident, -1);
                return Reply(deception.Success ? "deception-succeeded" : "deception-failed", deception);
            case "flirt":
                // A welcome or refusal can be clear before a die is needed. Magic never opens this choice.
                var flirt = resident.Trust is 0 or 1
                    ? MakeResidentRoll(resident, action, "Persuasion", SocialPersuasion, 13 - resident.Trust)
                    : null;
                bool welcomes = resident.Trust >= 2 || flirt?.Success == true;
                resident.FlirtOutcome = welcomes ? "flirt-warm" : "flirt-declined";
                ChangeResidentTrust(resident, welcomes ? 1 : 0);
                return Reply(resident.FlirtOutcome, flirt);
            case "company":
                resident.FlirtOutcome = "flirt-visited";
                ChangeResidentTrust(resident, 1);
                return Reply("company-shared");
            case "charm":
                if (!TrySpendSharedSpellSlot()) return Reply("no-spell-slots");
                var save = MakeResidentRoll(resident, action, "Wisdom save", resident.Wisdom, DndEncounter.SpellSaveDc,
                    targetRoll: true);
                if (!save.Success)
                {
                    resident.CharmUntil = ResidentTimeHours + 1;
                    RecordFateDeed("coercion", site);
                }
                return Reply(save.Success ? "charm-resisted" : "charm-applied", save);
            case "steal":
                // A wary resident is watching the traveler's hands. Passive Advantage adds five.
                int passive = 10 + resident.Perception + (resident.Trust < 0 && !resident.Charmed ? 5 : 0);
                var steal = MakeResidentRoll(resident, action, "Sleight of Hand", SocialSleightOfHand, passive);
                EndResidentCharm(resident);
                if (!steal.Success)
                {
                    resident.Apologized = false;
                    resident.Trust = Math.Max(-4, Math.Min(-2, resident.Trust - 2));
                    ScheduleWestbankReport(WestbankTheft, site, site);
                    return Reply("theft-caught", steal);
                }
                resident.HasProperty = true;
                RecordFateDeed("theft", site);
                Changed();
                return Reply("property-taken", steal);
            case "return-property":
                resident.HasProperty = false;
                RecordFateDeed("return-property", site);
                bool underThreat = resident.ViolenceMemory != null;
                if (!underThreat) ChangeResidentTrust(resident, 1);
                Changed();
                return Reply(underThreat ? "property-returned-under-threat" : "property-returned");
            case "apologize":
                resident.Apologized = true;
                if (TheftComplaint(site) is { Settled: false })
                {
                    Changed();
                    return Reply("apology-heard");
                }
                if (TheftComplaint(site) != null) RepairTrustAfterTheft(resident);
                else ChangeResidentTrust(resident, 1);
                Dirty = true;
                return Reply("apology-accepted");
            case "grapple":
                return AttemptResidentGrapple(resident);
            case "fight":
                Vector2 assaultAt = ResidentPosition(site);
                Vector2 attackerAt = Player;
                if (!BeginResidentCombat(site)) return Reply("not-available");
                RecordResidentAssault(resident, assaultAt, attackerAt);
                return Reply("combat-started", close: true);
            default:
                return Reply("not-available");
        }
    }

    void RecordResidentAssault(ResidentState resident, Vector2 attackAt, Vector2 attackerAt)
    {
        EndResidentCharm(resident);
        var witness = RecordAssaultWitness(resident, attackAt, attackerAt);
        ScheduleWestbankReport(WestbankAssault, resident.Site, witness?.Site ?? resident.Site);
        RecordFateDeed("assault", resident.Site);
        resident.Assaulted = true;
        resident.Trust = Math.Min(resident.Trust, -3);
        Changed();
    }

    ResidentState RecordAssaultWitness(ResidentState attacked, Vector2 attackAt, Vector2 attackerAt)
    {
        var witness = FindViolenceWitness(attacked, attackAt, attackerAt);
        if (witness == null || witness.WitnessedAssault) return witness;
        witness.WitnessedAssault = true;
        witness.Trust = Math.Clamp(witness.Trust - 2, -4, -2);
        Dirty = true;
        return witness;
    }

    ResidentState FindViolenceWitness(ResidentState attacked, Vector2 attackAt, Vector2 attackerAt)
    {
        var witness = SocialResident(attacked.Site == 5 ? 6 : 5);
        RefreshResidentSocial(witness);
        var seenFrom = ResidentPosition(witness.Site);
        float reachSquared = AssaultWitnessDistance * AssaultWitnessDistance;
        return witness.Condition == "well" && Vector2.DistanceSquared(seenFrom, attackAt) <= reachSquared &&
            Vector2.DistanceSquared(seenFrom, attackerAt) <= reachSquared &&
            Vale.CombatLineOfSight(seenFrom, attackAt, Built, Blocks) &&
            Vale.CombatLineOfSight(seenFrom, attackerAt, Built, Blocks) ? witness : null;
    }

    SavedResidentRoll CheckResidentHint(ResidentState resident)
    {
        if (resident.Rolls.TryGetValue("check", out var prior)) return prior;
        bool insight = resident.Site == 6;
        int modifier = insight ? 2 : SocialPersuasion;
        string skill = insight ? "Insight" : "Persuasion";
        if (!talkChecks.TryGetValue(resident.Site, out int legacy))
            return MakeResidentRoll(resident, "check", skill, modifier, 12, !insight && resident.Charmed);

        int oldModifier = insight ? 1 : SocialPersuasion;
        var migrated = new SavedResidentRoll("check", legacy, null, oldModifier, legacy + oldModifier, 12, legacy + oldModifier >= 12, skill);
        resident.Rolls.Add("check", migrated);
        Dirty = true;
        return migrated;
    }

    SavedResidentRoll MakeResidentRoll(ResidentState resident, string action, string skill, int modifier, int dc,
        bool advantage = false, int? opposedRoll = null, int? opposedModifier = null, bool targetRoll = false)
    {
        int first = NextResidentDie(20);
        int? other = advantage ? NextResidentDie(20) : null;
        int total = Math.Max(first, other ?? first) + modifier;
        bool success = opposedRoll.HasValue ? total > dc : total >= dc;
        var roll = new SavedResidentRoll(action, first, other, modifier, total, dc, success, skill, opposedRoll, opposedModifier, targetRoll);
        resident.Rolls.Add(action, roll);
        Dirty = true;
        return roll;
    }

    int NextResidentDie(int sides)
    {
        if (residentRandom == 0) residentRandom = (uint)Random.Shared.NextInt64(1, (long)uint.MaxValue + 1);
        // Xorshift32 uses the nonzero states. Rejection samples each die face evenly.
        uint limit = uint.MaxValue - uint.MaxValue % (uint)sides;
        do
        {
            residentRandom ^= residentRandom << 13;
            residentRandom ^= residentRandom >> 17;
            residentRandom ^= residentRandom << 5;
        } while (residentRandom > limit);
        return (int)((residentRandom - 1) % (uint)sides) + 1;
    }

    internal void ResidentCombatResolved(int site, bool defeated, bool killed)
    {
        var resident = SocialResident(site);
        if (resident == null || resident.Dead || !defeated) return;
        EndResidentCharm(resident);
        resident.Assaulted = true;
        resident.Trust = Math.Min(resident.Trust, -4);
        resident.Dead = killed;
        if (killed)
        {
            resident.VerifyClaimAt = 0;
            KeepOutstandingComplaints(site);
            RecordFateDeed("killing", site);
        }
        resident.RecoverAt = killed ? 0 : ResidentTimeHours + NextResidentDie(4);
        var witness = FindViolenceWitness(resident, ResidentPosition(site), Player);
        if (witness != null && (killed || witness.WitnessedOutcome == null))
        {
            witness.WitnessedAssault = true;
            witness.WitnessedOutcome = killed ? KillingWitnessed : KnockoutWitnessed;
            witness.Trust = Math.Min(witness.Trust, killed ? -4 : -3);
            if (killed) ScheduleWestbankReport(WestbankKilling, site, witness.Site);
        }
        Dirty = true;
    }

    IEnumerable<ItemAmount> ResidentPropertyInventory() => socialResidents.Where(resident => resident.HasProperty)
        .Select(resident => new ItemAmount(resident.PropertyId, resident.Property, 1, true));

    SavedResidents CaptureResidents() => new(residentRandom,
        socialResidents.Select(resident => new SavedResidentSocial(
            resident.Site, resident.Trust, resident.CharmUntil, resident.KnowsCharmed, resident.HasProperty, resident.Apologized,
            resident.Assaulted, resident.RecoverAt, resident.Dead, resident.FlirtOutcome, resident.Rolls.Values.ToArray(),
            resident.VerifyClaimAt, resident.ClaimExposed, resident.WitnessedAssault, resident.WitnessedOutcome ?? "none")).ToArray(),
        westbankReports.ToArray(), CaptureGrapple());

    void LoadResidents(SavedResidents saved)
    {
        if (saved == null) return;
        residentRandom = saved.RandomState;
        var loaded = new HashSet<int>();
        foreach (var entry in saved.Entries ?? [])
        {
            var resident = SocialResident(entry?.Site ?? 0);
            if (resident == null || !loaded.Add(entry.Site)) continue;
            resident.Trust = Math.Clamp(entry.Trust, -4, 4);
            resident.KnowsCharmed = entry.KnowsCharmed;
            resident.HasProperty = entry.HasProperty;
            resident.Apologized = entry.Apologized;
            resident.Assaulted = entry.Assaulted;
            resident.WitnessedAssault = entry.WitnessedAssault;
            resident.Dead = entry.Dead;
            resident.WitnessedOutcome = entry.WitnessedOutcome is KillingWitnessed or KillingSuspected or KnockoutWitnessed
                ? entry.WitnessedOutcome : null;
            resident.WitnessedAssault |= resident.WitnessedOutcome != null;
            if (entry.WitnessedOutcome == null && resident.WitnessedAssault &&
                (saved.Entries?.Any(other => other != null && other.Site == (resident.Site == 5 ? 6 : 5) && other.Dead) ?? false))
            {
                // Old saves recorded the opening attack only. Preserve that knowledge without claiming the witness saw the death.
                resident.WitnessedOutcome = KillingSuspected;
            }
            if (resident.ViolenceMemory != null)
                resident.Trust = Math.Min(resident.Trust, resident.WitnessedOutcome is KillingWitnessed or KillingSuspected ? -4 : -2);
            resident.CharmUntil = !resident.Dead && double.IsFinite(entry.CharmUntil) ? Math.Max(0, entry.CharmUntil) : 0;
            resident.RecoverAt = !resident.Dead && double.IsFinite(entry.RecoverAt) ? Math.Max(0, entry.RecoverAt) : 0;
            resident.ClaimExposed = entry.ClaimExposed;
            resident.VerifyClaimAt = !resident.Dead && !resident.ClaimExposed && double.IsFinite(entry.VerifyClaimAt)
                ? Math.Max(0, entry.VerifyClaimAt) : 0;
            resident.FlirtOutcome = entry.FlirtOutcome is "flirt-warm" or "flirt-declined" or "flirt-visited" ? entry.FlirtOutcome : null;
            foreach (var roll in entry.Rolls ?? [])
                if (roll != null && IsResidentRoll(roll.Action) && roll.Roll is >= 1 and <= 20 &&
                    roll.OtherRoll is null or (>= 1 and <= 20) && roll.OpposedRoll is null or (>= 1 and <= 20))
                    resident.Rolls.TryAdd(roll.Action, roll);
        }
        LoadWestbankReports(saved.Reports);
        AdvanceResidentSocial();
        LoadGrapple(saved.Grapple);
    }
}
