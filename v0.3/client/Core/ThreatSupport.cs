using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedThreatCheck(string Target, string Helper, int Die, int Dc, int Day);
public sealed record SavedSupporter(string Id, float X, float Z, float Facing, bool Returning);
public sealed record SavedThreatSupport(SavedThreatCheck[] Checks, SavedSupporter Ally, string ShotText);
internal sealed record AllyView(string Id, string Name, float X, float Z, string Stage);
internal sealed record HelperOffer(string Id, string Name, string Role, int Dc, bool Available, string Reason, TalkRoll Roll,
    bool Present, int? DistanceHexes, string Location, bool Willing, bool CanApproach);
internal sealed record EnemySupportView(string Target, string Name, bool CanInsight, string InsightReason, int InsightDc,
    TalkRoll Insight, string Clue, HelperOffer[] Helpers, AllyView Ally, bool CanSignal, string SignalReason, string ShotText, string ShotPreview);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(EnemySupportView))]
internal partial class ThreatDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    const int InsightBonus = 2, ScoutHexes = 12, VoiceHexes = 6;
    sealed record Volunteer(string Id, string Name, string Role, int Dc, Local? Local);
    static readonly Volunteer[] Volunteers = [
        new("guard", "Ossa Fen", "Watch patrol · sling", 12, Local.Guard),
        new("hunter", "Sorel Ash", "Hunter · shortbow", 13, Local.Hunter),
        new("torren", "Torren", "Ferryman · sling", 12, null),
    ];
    sealed class Supporter(string id, Vector2 at, float facing)
    {
        public readonly string Id = id;
        public Vector2 At = at;
        public float Facing = facing;
        public bool Returning, Moving;
        public readonly Queue<Vector2> Route = new();
        public double ReplanAt;
        public Vector2 Goal = new(float.NaN, float.NaN);
    }
    readonly Dictionary<(string Target, string Helper), SavedThreatCheck> threatChecks = new();
    Supporter supporter;
    string allyShot = "";
    (string Target, Volunteer Person, Vector2 Destination)? volunteerApproach;
    double volunteerRouteCheckAt;
    readonly Navigator escortNavigator = new();

    static int HexGap(Vector2 from, Vector2 to) => HexCoordinates.FromPosition(from).DistanceTo(HexCoordinates.FromPosition(to));
    static Volunteer VolunteerById(string id) => Volunteers.FirstOrDefault(person => person.Id == id);
    static TalkRoll CheckView(SavedThreatCheck check) => check == null ? null :
        new(check.Die, check.Helper == "" ? InsightBonus : SocialPersuasion, check.Dc,
            check.Die + (check.Helper == "" ? InsightBonus : SocialPersuasion),
            check.Die + (check.Helper == "" ? InsightBonus : SocialPersuasion) >= check.Dc);
    int ThreatDay => (int)(ResidentTimeHours / 24);

    TalkRoll CurrentCheck(string target, string helper)
    {
        var check = threatChecks.GetValueOrDefault((target, helper));
        var roll = CheckView(check);
        return roll == null || roll.Success || check.Day == ThreatDay || battle != null ? roll : null;
    }

    AllyView CurrentAllyView() => supporter == null ? null :
        new(supporter.Id, VolunteerById(supporter.Id).Name, supporter.At.X, supporter.At.Y,
            supporter.Returning ? "returning" : "following");

    ValeLivingActor ScheduledVolunteer(Local local)
    {
        PrepareLivingRoutes();
        return LivingActor(local, LivingMinute / MinutesPerDay, ResidentTimeHours * 60 % MinutesPerDay);
    }

    ValeLivingActor DisplaySupporter(ValeLivingActor scheduled) => supporter?.Id != scheduled.Id ? scheduled :
        scheduled with { X = supporter.At.X, Z = supporter.At.Y, Yaw = supporter.Facing, Moving = supporter.Moving,
            Visible = true, Activity = supporter.Returning ? "Returning from the crossing" : "Covering the crossing with you",
            Carry = "", CarryCount = 0, SupportStage = supporter.Returning ? "returning" : "following" };

    bool Threat(string target, out Vector2 at, out string name, out int dc)
    {
        int site = target switch { "torren" => 5, "mara" => 6, _ => -1 };
        at = site < 0 ? Guard : ResidentPosition(site);
        name = site < 0 ? "Sir Aldric Fen" : site == 5 ? "Torren" : "Mara Venn";
        dc = site == 6 ? 13 : 12;
        if (IsIndoors || Hp <= 0 || target != "sentinel" && site < 0) return false;
        if (battle != null) return battle.Outcome == DndOutcome.Ongoing && site == combatResidentSite;
        return site < 0 ? Built && SentinelBlocksPassage && !Bell :
            ResidentCondition(site) == "well" && SocialResident(site).Hostile;
    }

    string ActionBlock()
    {
        if (HeldResidentSite >= 0) return "Release your hold first.";
        if (battle == null) return null;
        if (CombatMoving || battle.Turn != DndSide.Player) return "Wait for your turn to act.";
        return battle.ActionAvailable ? null : "This check costs an action. You have spent yours this turn.";
    }

    string ScoutBlock(Vector2 at)
    {
        int distance = HexGap(Player, at);
        if (distance > ScoutHexes) return $"They’re {distance} hexes away. Move within {ScoutHexes} hexes to read their intentions.";
        if (!Vale.CombatLineOfSight(Player, at, Built, Blocks)) return "Find a clear view of your opponent.";
        return ActionBlock();
    }

    string InsightClue(string target) => target switch
    {
        "torren" => "He squares his feet and guards his hands. He means to take hold and end the fight.",
        "mara" => "She keeps an eye on the road past you. She wants an opening to escape.",
        _ => "Aldric is watching the crossing. He commits to the traveler in front of him. Ask a local to cover you from the bank.",
    };

    string Willingness(string target, Volunteer person)
    {
        if (target != "sentinel") return "They refuse to take arms against a neighbor.";
        if (person.Id == "torren")
        {
            if (HeldResidentSite == 5 || residents[0].FlightUntil > ResidentTimeHours) return "Torren is trying to get away.";
            var resident = SocialResident(5);
            if (resident.Condition != "well") return "Torren cannot answer.";
            if (ResidentWillReport(5)) return "Torren has a complaint to take to the watch.";
            if (resident.Hostile || resident.KnowsCharmed || resident.Charmed || resident.ClaimExposed)
                return "Torren will not put his life in your hands.";
        }
        if (HasOpenViolenceComplaint)
            return "The watch has an open violence complaint against you.";
        return null;
    }

    (Vector2 At, bool Present) VolunteerPlace(Volunteer person)
    {
        if (supporter?.Id == person.Id) return (supporter.At, true);
        if (person.Local is not Local local) return (ResidentPosition(5), ResidentCondition(5) == "well");
        var actor = ScheduledVolunteer(local);
        return (new(actor.X, actor.Z), actor.Visible);
    }

    // Public landmarks are useful directions even before the player has discovered the story sites.
    static readonly int[] RallyLandmarks = [2, 3, 4, 7, 9, 10, 11, 33, LivingMarketSite];
    static string VolunteerLocation(Vector2 at)
    {
        var place = RallyLandmarks.MinBy(site => Vector2.DistanceSquared(at, Vale.Sites[site].At));
        return Vector2.DistanceSquared(at, Vale.Sites[place].At) <= 25 ? (place == 3 ? "Ferry bridge" : Vale.Sites[place].Name)
            : at.X < 0 ? "Westbank road" : "East road";
    }

    int RallyDc(Volunteer person) => person.Id == "torren" ? Math.Clamp(person.Dc - SocialResident(5).Trust, 10, 16) : person.Dc;

    string RallyReadiness(string target, Volunteer person, TalkRoll insight, TalkRoll tried, bool present)
    {
        if (insight?.Success != true) return "First read the enemy with Insight.";
        string unwilling = Willingness(target, person);
        if (unwilling != null) return unwilling;
        if (tried != null) return tried.Success ? "They have already pledged their help." : "They declined. Ask another volunteer or try tomorrow.";
        if (supporter != null || allyShot != "") return "You have already called on a volunteer for this crossing.";
        return present ? null : "They are away from the village.";
    }

    bool CanSpeakTo(Vector2 at) =>
        HexGap(Player, at) <= VoiceHexes && Vale.CombatLineOfSight(Player, at, Built, Blocks);

    string RallyBlock(string target, Volunteer person, TalkRoll insight, TalkRoll tried, (Vector2 At, bool Present) place) =>
        RallyReadiness(target, person, insight, tried, place.Present) ??
        (CanSpeakTo(place.At) ? ActionBlock() : "Speak to them within six hexes and clear sight.");

    public bool ApproachVolunteer(string target, string id)
    {
        var person = VolunteerById(id);
        if (person == null || !Threat(target, out _, out _, out _) || battle != null || HeldResidentSite >= 0)
            return false;
        var place = VolunteerPlace(person);
        if (RallyReadiness(target, person, CurrentCheck(target, ""), CurrentCheck(target, id), place.Present) != null ||
            CanSpeakTo(place.At)) return false;
        var path = nav.Approach(Player, place.At, 1.7f, Built, TravelBlocks);
        if (path.Count == 0)
        {
            Say("hint", "There is no clear path to " + person.Name + " from here.");
            return false;
        }
        Cancel();
        route = path;
        volunteerApproach = (target, person, place.At);
        volunteerRouteCheckAt = simulationTime + .3;
        return true;
    }

    void RefreshVolunteerApproach()
    {
        if (volunteerApproach is not { } pursuit || simulationTime < volunteerRouteCheckAt) return;
        volunteerRouteCheckAt = simulationTime + .3;
        var place = VolunteerPlace(pursuit.Person);
        if (!Threat(pursuit.Target, out _, out _, out _) ||
            RallyReadiness(pursuit.Target, pursuit.Person, CurrentCheck(pursuit.Target, ""),
                CurrentCheck(pursuit.Target, pursuit.Person.Id), place.Present) != null)
        {
            CancelRoute();
            return;
        }
        if (Planned == 0 && CanSpeakTo(place.At))
        {
            CancelRoute();
            return;
        }
        if (Planned > 0 && Vector2.DistanceSquared(place.At, pursuit.Destination) < .85f * .85f) return;
        var path = nav.Approach(Player, place.At, 1.7f, Built, TravelBlocks);
        if (path.Count == 0)
        {
            if (Planned > 0) return;
            CancelRoute();
            Say("hint", "There is no clear path to " + pursuit.Person.Name + " from here.");
            return;
        }
        route = path;
        next = 0;
        volunteerApproach = (pursuit.Target, pursuit.Person, place.At);
    }

    int SupportNormalRange => supporter.Id == "hunter" ? 16 : 6;
    int SupportMaxRange => supporter.Id == "hunter" ? 64 : 24;
    bool SupportDisadvantage(int range) => range <= 1 || range > SupportNormalRange;

    int SupportCoverBonus() => Vale.RangedCoverBonus(supporter.At, Guard, Built, Blocks);

    string SupportShotPreview(int range, int cover)
    {
        string condition = range <= 1 ? " · Close range gives disadvantage"
            : SupportDisadvantage(range) ? " · Long range gives disadvantage" : "";
        string shielding = cover > 0 ? $" · Target has {(cover == 5 ? "three-quarters" : "half")} cover (+{cover} AC)" : "";
        return $"{range} {(range == 1 ? "hex" : "hexes")} from your volunteer to Aldric{condition}{shielding}. Keeps your action.";
    }

    string SignalBlock(string target)
    {
        if (target != "sentinel" || supporter is not { Returning: false }) return "Recruit a volunteer first.";
        if (battle is not { Outcome: DndOutcome.Ongoing, Opponent: DndOpponent.Sentinel })
            return "Your volunteer will cover you when the fight begins.";
        if (battle.Turn != DndSide.Player || battle.PlayerHp <= 0)
            return "Wait for your turn to signal.";
        if (CombatMoving) return "Finish moving before you signal.";
        if (Willingness(target, VolunteerById(supporter.Id)) is { } refusal) return refusal;
        int range = HexGap(supporter.At, Guard);
        if (range > SupportMaxRange) return $"Aldric is {range} hexes from your volunteer. Maximum range is {SupportMaxRange}.";
        if (!Vale.CombatLineOfSight(supporter.At, Guard, Built, Blocks))
            return "Your volunteer’s line of fire is blocked. Draw Aldric into the open.";
        return null;
    }

    public string EnemySupport(string target)
    {
        if (!Threat(target, out var at, out var name, out int dc)) return "null";
        var insight = CurrentCheck(target, "");
        string block = insight == null ? ScoutBlock(at) : insight.Success ? "You have already read this opponent." : "You could not read them. Try again tomorrow.";
        var helpers = insight?.Success != true ? [] : Volunteers.Select(person => {
            var roll = CurrentCheck(target, person.Id);
            var place = VolunteerPlace(person);
            string reason = RallyBlock(target, person, insight, roll, place);
            return new HelperOffer(person.Id, person.Name, person.Role, roll?.Dc ?? RallyDc(person), reason == null, reason ?? "", roll,
                place.Present, place.Present ? HexGap(Player, place.At) : null, place.Present ? VolunteerLocation(place.At) : "",
                Willingness(target, person) == null && roll?.Success != false,
                battle == null && HeldResidentSite < 0 && !CanSpeakTo(place.At) &&
                RallyReadiness(target, person, insight, roll, place.Present) == null);
        }).ToArray();
        string signal = SignalBlock(target);
        return JsonSerializer.Serialize(new EnemySupportView(target, name, block == null, block ?? "", dc, insight,
            insight?.Success == true ? InsightClue(target) : "", helpers, target == "sentinel" ? CurrentAllyView() : null,
            signal == null, signal ?? "", target == "sentinel" ? allyShot : "",
            signal == null ? SupportShotPreview(HexGap(supporter.At, Guard), SupportCoverBonus()) : ""), ThreatDisplayContext.Default.EnemySupportView);
    }

    TalkRoll ThreatRoll(string target, string helper, int dc)
    {
        var check = new SavedThreatCheck(target, helper, NextResidentDie(20), dc, ThreatDay);
        threatChecks[(target, helper)] = check;
        Dirty = true;
        return CheckView(check);
    }

    public bool TryEnemyInsight(string target)
    {
        if (!Threat(target, out var at, out var name, out int dc) || CurrentCheck(target, "") != null || ScoutBlock(at) != null) return false;
        var roll = ThreatRoll(target, "", dc);
        battle?.SpendSocialAction($"Insight into {name}: {roll.Roll} + {roll.Modifier} = {roll.Total} vs DC {dc}. {(roll.Success ? InsightClue(target) : "You cannot read their intent.")}");
        RefreshBattle();
        return true;
    }

    public bool TryRallyHelper(string target, string id)
    {
        var person = VolunteerById(id);
        if (person == null || !Threat(target, out _, out _, out _) ||
            RallyBlock(target, person, CurrentCheck(target, ""), CurrentCheck(target, id), VolunteerPlace(person)) != null) return false;
        var roll = ThreatRoll(target, id, RallyDc(person));
        battle?.SpendSocialAction($"Persuasion: {roll.Roll} + {roll.Modifier} = {roll.Total} vs DC {roll.Dc}. {person.Name} {(roll.Success ? "agrees to cover you." : "declines.")}");
        if (roll.Success)
        {
            var (at, _) = VolunteerPlace(person);
            AdvanceLivingVale();
            supporter = new(id, at, MathF.Atan2(Player.X - at.X, Player.Y - at.Y));
            if (id == "torren") SetResidentCombatPosition(5, at);
        }
        RefreshBattle();
        return true;
    }

    public bool SignalHelper(string target)
    {
        if (!Threat(target, out _, out _, out _) || SignalBlock(target) != null) return false;
        var person = VolunteerById(supporter.Id);
        int range = HexGap(supporter.At, Guard);
        var shot = battle.CoveringShot(person.Id, person.Name, supporter.At.X, supporter.At.Y,
            SupportDisadvantage(range), SupportCoverBonus());
        if (shot == null) return false;
        supporter.Facing = MathF.Atan2(Guard.X - supporter.At.X, Guard.Y - supporter.At.Y);
        allyShot = shot.Message;
        StandDownSupporter();
        RefreshBattle();
        return true;
    }

    void StandDownSupporter()
    {
        if (supporter is not { Returning: false }) return;
        supporter.Returning = true;
        supporter.Moving = false;
        supporter.Route.Clear();
        supporter.ReplanAt = 0;
        if (supporter.Id == "torren")
        {
            SetResidentCombatPosition(5, supporter.At);
            supporter = null;
        }
        Dirty = true;
    }

    void TickSupporter(float dt)
    {
        if (supporter == null || IsIndoors) return;
        if ((!SentinelBlocksPassage || Bell || Willingness("sentinel", VolunteerById(supporter.Id)) != null) && !supporter.Returning)
            StandDownSupporter();
        if (supporter == null) return;
        var ally = supporter;
        Vector2 goal = Player;
        if (ally.Returning)
        {
            var duty = ScheduledVolunteer(VolunteerById(ally.Id).Local.Value);
            goal = new(duty.X, duty.Z);
        }
        ally.Moving = false;
        float clearance = ally.Returning ? .25f : 1.35f;
        float distance = Vector2.Distance(ally.At, goal);
        if (distance <= clearance && (ally.Returning || Vale.Segment(ally.At, goal, Built, Blocks)))
        {
            ally.Route.Clear();
            ally.ReplanAt = 0;
            if (ally.Returning)
            {
                AdvanceLivingVale();
                supporter = null;
                Dirty = true;
            }
        }
        else
        {
            if (simulationTime >= ally.ReplanAt &&
                (ally.Route.Count == 0 || Vector2.DistanceSquared(goal, ally.Goal) > .45f * .45f))
            {
                ally.Route.Clear();
                foreach (var point in escortNavigator.Route(ally.At, goal, Built, Blocks)) ally.Route.Enqueue(point);
                ally.Goal = goal;
                ally.ReplanAt = simulationTime + .38;
            }
            float budget = 4.8f * dt;
            while (budget > 0 && ally.Route.TryPeek(out var point))
            {
                var delta = point - ally.At;
                float length = delta.Length();
                if (length < .001f) { ally.Route.Dequeue(); continue; }
                float room = ally.Route.Count == 1 ? MathF.Max(0, length - clearance + (ally.Returning ? .01f : 0)) : length;
                float step = Math.Min(budget, room);
                if (step <= .0001f) { ally.Route.Dequeue(); ally.ReplanAt = 0; break; }
                var next = ally.At + delta * (step / length);
                if (!Vale.Segment(ally.At, next, Built, Blocks)) { ally.Route.Clear(); break; }
                ally.At = next;
                ally.Facing = MathF.Atan2(delta.X, delta.Y);
                ally.Moving = true;
                Dirty = true;
                budget -= step;
                if (length - step < .001f) ally.Route.Dequeue();
                else break;
            }
        }
        if (ally.Id == "torren")
        {
            var torren = residents[0];
            torren.Position = ally.At;
            torren.Facing = ally.Facing;
            torren.Moving = ally.Moving;
        }
    }

    SavedThreatSupport CaptureThreatSupport() => threatChecks.Count == 0 ? null : new(threatChecks.Values.ToArray(),
        supporter == null ? null : new(supporter.Id, supporter.At.X, supporter.At.Y, supporter.Facing, supporter.Returning), allyShot);

    void LoadThreatSupport(SavedThreatSupport saved)
    {
        if (saved == null) return;
        foreach (var check in saved.Checks ?? [])
            if (check is { Target: "sentinel" or "torren" or "mara", Die: >= 1 and <= 20, Dc: >= 10 and <= 16, Day: >= 0 }
                && check.Day <= ThreatDay && (check.Helper == "" || check.Target == "sentinel" && VolunteerById(check.Helper) != null))
                threatChecks.TryAdd((check.Target, check.Helper), check);
        allyShot = saved.ShotText is { Length: <= 250 } ? saved.ShotText : "";
        var ally = saved.Ally;
        if (ally == null || VolunteerById(ally.Id) == null || CurrentCheck("sentinel", "")?.Success != true ||
            CurrentCheck("sentinel", ally.Id)?.Success != true || !float.IsFinite(ally.Facing)) return;
        var at = new Vector2(ally.X, ally.Z);
        if (!Vale.CanStand(at, Built, Blocks)) return;
        supporter = new(ally.Id, at, ally.Facing) { Returning = ally.Returning || allyShot != "" };
        if (ally.Id == "torren")
        {
            SetResidentCombatPosition(5, at);
            if (supporter.Returning) supporter = null;
        }
    }
}
