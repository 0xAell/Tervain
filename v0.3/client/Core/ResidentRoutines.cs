using System;
using System.Collections.Generic;
using System.Numerics;

namespace Tervain;

public sealed record SavedResidentLocation(int Site, float X, float Z, float Facing);
public sealed record SavedResidentClock(double Hours, double LastLongRest, SavedResidentLocation[] Locations, int? HitDice = null);

public sealed partial class Journey
{
    const double OpeningHour = 7.55;
    const double HoursPerSecond = 1d / 60d;
    const double ShortRestHours = 1, LongRestHours = 8;
    const int MaxRestHitDice = 1;
    const int RestDieSides = 8;
    const int RestConstitution = DndEncounter.PlayerMaxHp - RestDieSides;
    record ResidentStop(double Hour, Vector2 Position, string Activity, bool Working = false, Vector2? AfterBell = null);

    sealed class ResidentRoute(int site, float facing)
    {
        public int Site { get; } = site;
        public Vector2 Position { get; set; } = Vale.Sites[site].At;
        public float Facing { get; set; } = facing;
        public bool Moving { get; set; }
        public int Stop { get; set; } = -1;
        public int Plan { get; set; }
        public bool AfterBell { get; set; }
        public double RetryAt { get; set; }
        public double FlightUntil { get; set; }
        public Vector2 FlightDestination { get; set; }
        public Queue<Vector2> Path { get; } = new();
    }

    static readonly ResidentStop[] FerryDay =
    [
        new(0, new(-10.9f,-4.2f), "Keeping a light at the cottage"),
        new(6, Vale.Sites[5].At, "Watching the river level"),
        new(8.35, new(-7.35f,-3.7f), "Mending the ferry tackle", true),
        new(11.5, new(-4.8f, 3.5f), "Checking the mooring after the flood", true),
        new(14, Vale.Sites[5].At, "Taking stock of the landing", true),
        new(17.5, new(-10.9f,-4.2f), "Putting his tools away at the cottage", true),
        new(20, new(-10.9f,-4.2f), "Keeping a light at the cottage"),
    ];
    static readonly ResidentStop[] ReeveDay =
    [
        new(0, new(-10.35f,-3.4f), "Taking shelter by the ferryman’s cottage"),
        new(7, Vale.Sites[6].At, "Counting the waiting carts", true),
        new(8.8, new(-4.15f, 1.1f), "Checking the west abutment", true),
        new(11.5, Vale.Sites[6].At, "Making room for the grain delivery", true, new(9.6f, 1.9f)),
        new(15.5, new(-7.4f, 1.6f), "Checking in on the carters", false, new(11.15f, -1.7f)),
        new(19, new(-10.35f,-3.4f), "Closing the tally at the cottage", true),
        new(21, new(-10.35f,-3.4f), "Taking shelter by the ferryman’s cottage"),
    ];

    readonly ResidentRoute[] residents = [new(5, .75f), new(6, -.28f)];
    readonly Navigator residentNavigator = new();
    double lastLongRest = -100;
    double nextResidentUpdate;
    public int RestHitDice { get; private set; } = MaxRestHitDice;
    internal double ResidentTimeHours { get; private set; } = OpeningHour;

    static bool IsResident(int site) => site is 5 or 6;
    static ResidentStop[] Schedule(int site) => site == 5 ? FerryDay : ReeveDay;
    static int ScheduledStop(ResidentStop[] day, double hour)
    {
        for (int i = day.Length - 1; i > 0; i--)
            if (hour >= day[i].Hour) return i;
        return 0;
    }

    int ResidentPlan(int site, double hour)
    {
        var social = SocialResident(site);
        if (social == null) return 0;
        if (ResidentWillReport(site)) return ReportToWestbankPlan;
        if (social.ViolenceMemory != null)
            return ResidentNeedsShelter(site) ? 1 : 0;
        if (social.Hostile) return 1;
        if (site == 5 && social.VerifyClaimAt > ResidentTimeHours) return 2;
        if (site == 5 && hour is >= 7 and < 11 && social.Rolls.TryGetValue("persuade", out var help) && help.Success)
            return 3;
        if (site == 5 && hour is >= 18 and < 20 && social.Trust >= 1 &&
            social.FlirtOutcome is "flirt-warm" or "flirt-visited")
            return 4;
        if (!Bell && hour is >= 7 and < 16)
        {
            if (site == 5 && town.LandingLit) return 5;
            if (site == 6 && town.WagonFreed) return 6;
        }
        return 0;
    }

    bool ResidentNeedsShelter(int site)
    {
        if (SocialResident(site).ViolenceMemory == null) return false;
        if (CombatLocked || !ResidentHasReturnedToWork(site)) return true;
        if (IsIndoors) return false;
        var stops = Schedule(site);
        var stop = stops[ScheduledStop(stops, ResidentTimeHours % 24)];
        var workplace = Bell && stop.AfterBell.HasValue ? stop.AfterBell.Value : stop.Position;
        return TravelerThreatens(ResidentPosition(site)) || TravelerThreatens(workplace);
    }

    bool TravelerThreatens(Vector2 place) => Vector2.DistanceSquared(Player, place) < 9f &&
        Vale.CombatLineOfSight(place, Player, Built, Blocks);

    static Vector2 PlanPosition(int plan, int site, Vector2 ordinary) => plan switch
    {
        1 => site == 5 ? new(-10.9f, -4.2f) : new(-10.35f, -3.4f),
        2 or 4 => new(-4.8f, 3.5f),
        3 => new(-4.8f, -.7f),
        5 => Vale.Sites[LampSite].Approach,
        6 => Vale.Sites[WagonSite].Approach,
        ReportToWestbankPlan => Vale.Sites[NoticeSite].Approach,
        _ => ordinary,
    };

    bool IsAtDuskMeeting(int site)
    {
        double hour = ResidentTimeHours % 24;
        Vector2 meeting = site == 5 ? PlanPosition(4, site, default) : ReeveDay[^2].Position;
        return hour >= (site == 5 ? 18 : 19) && hour < (site == 5 ? 20 : 21)
            && Vector2.DistanceSquared(ResidentPosition(site), meeting) < 1.44f;
    }

    internal Vector2 ResidentPosition(int site) => IsResident(site) ? residents[site - 5].Position : Vale.Sites[site].At;
    internal void SetResidentCombatPosition(int site, Vector2 position)
    {
        if (!IsResident(site)) return;
        var resident = residents[site - 5];
        resident.Position = position;
        resident.Moving = false;
        resident.Path.Clear();
        resident.Stop = -1;
        Dirty = true;
    }

    public double[] ResidentSnapshot()
    {
        var values = new double[7 * residents.Length];
        for (int i = 0; i < residents.Length; i++)
        {
            var resident = residents[i];
            var stops = Schedule(resident.Site);
            int active = resident.Stop >= 0 ? resident.Stop : ScheduledStop(stops, ResidentTimeHours % 24);
            var condition = ResidentCondition(resident.Site);
            int offset = i * 7;
            values[offset] = resident.Site;
            values[offset + 1] = resident.Position.X;
            values[offset + 2] = resident.Position.Y;
            values[offset + 3] = resident.Facing;
            values[offset + 4] = resident.Moving ? resident.FlightUntil > ResidentTimeHours ? 3 : 1
                : resident.Site == HeldResidentSite || resident.Site == 5 && supporter?.Id == "torren" ? 0
                : resident.Plan is 2 or 3 or 5 or 6 || resident.Plan == 0 && stops[active].Working ? 2 : 0;
            values[offset + 5] = condition == "dead" ? 2 : condition == "unconscious" ? 1 : 0;
            values[offset + 6] = Vale.Surface(resident.Position, Built);
        }
        return values;
    }

    public string ResidentActivity(int site)
    {
        if (!IsResident(site)) return "";
        var resident = residents[site - 5];
        var condition = ResidentCondition(site);
        if (condition == "dead") return "Dead";
        if (condition == "unconscious") return "Unconscious";
        if (site == HeldResidentSite) return "Held by the traveler";
        if (site == 5 && supporter?.Id == "torren") return "Watching the crossing with you";
        if (resident.FlightUntil > ResidentTimeHours) return resident.Moving ? "Running for shelter" : "Keeping clear of you";
        if (resident.Plan == ReportToWestbankPlan && ResidentWillReport(site))
            return resident.Moving ? "Carrying a complaint to the notice board" : "Putting a complaint in writing";
        if (ResidentNeedsShelter(site))
            return resident.Moving ? "Getting to shelter" : "Keeping away from you";
        var stops = Schedule(site);
        int active = resident.Stop >= 0 ? resident.Stop : ScheduledStop(stops, ResidentTimeHours % 24);
        string plan = resident.Plan switch
        {
            1 => resident.Moving ? "Keeping clear of the road" : "Taking shelter by the cottage",
            2 => resident.Moving ? "Hurrying to the landing" : "Rigging the ferry for the first load",
            3 => resident.Moving ? "Heading to the abutment" : "Marking sound boards for the carters",
            4 => resident.Moving ? "Walking down to the river" : "Taking a quiet moment by the water",
            5 => resident.Moving ? "Walking down to the relit marker" : "Checking the mooring light",
            6 => resident.Moving ? "Going over to the grain wagon" : "Checking the chocks and grain sacks",
            _ => "",
        };
        if (plan.Length > 0) return plan;
        if (resident.Moving) return active switch
        {
            1 => "On the way to the morning watch",
            2 when site == 5 => "On the way to the workbench",
            2 => "Walking to the west abutment",
            _ when Bell && stops[active].AfterBell.HasValue => "Crossing to Rillford",
            _ => "Walking the west bank",
        };
        if (Bell && stops[active].AfterBell.HasValue) return "Meeting the carters in Rillford";
        return stops[active].Activity;
    }

    public string ResidentClockLabel() => ClockLabel(ResidentTimeHours);

    static string ClockLabel(double hours)
    {
        int minutes = (int)(hours * 60);
        return $"Day {1 + minutes / 1440} · {minutes % 1440 / 60:00}:{minutes % 60:00}";
    }

    void UpdateResidentClock(double elapsedHours)
    {
        ResidentTimeHours += elapsedHours;
        if (ResidentTimeHours < nextResidentUpdate) return;
        nextResidentUpdate = ResidentTimeHours + 1d / 120d;
        Dirty = true;
        AdvanceResidentSocial();
    }

    internal void AdvanceResidentCombatClock() => UpdateResidentClock(6d / 3600d);

    public bool TickConversation(float dt, int site)
    {
        var resident = SocialResident(site);
        bool CanContinue() => resident != null && !IsIndoors && !CombatLocked &&
            resident.Condition == "well" && ResidentInReach(resident, "check");

        Tick(dt, 0, 0, false, CanContinue() ? site : -1);
        return CanContinue();
    }

    void TickResidents(float dt, int heldSite = -1, bool onlyRetreat = false, bool notifyReports = true)
    {
        if (!onlyRetreat) UpdateResidentClock(dt * HoursPerSecond);
        double hour = ResidentTimeHours % 24;
        foreach (var resident in residents)
        {
            if (resident.Site == 5 && supporter?.Id == "torren") continue;
            if (resident.Site == HeldResidentSite)
            {
                resident.Moving = Speed > .12f;
                continue;
            }
            if (!onlyRetreat) FileWestbankReports(resident.Site, notifyReports && heldSite < 0);
            resident.Moving = false;
            bool retreating = ResidentNeedsShelter(resident.Site);
            if (ResidentCondition(resident.Site) != "well" || onlyRetreat && (!retreating || resident.Site == heldSite)) continue;
            bool fleeing = ResolveFlight(resident);
            if (resident.Site == heldSite && (!retreating && !ResidentWillReport(resident.Site) || onlyRetreat) ||
                !fleeing && arrivalAction is WorkTarget { Kind: ActionKind.Site or ActionKind.ResidentGrapple } target && target.Id == resident.Site) continue;
            if (!fleeing)
            {
                var stops = Schedule(resident.Site);
                int stop = ScheduledStop(stops, hour);
                int plan = ResidentPlan(resident.Site, hour);
                bool afterBell = Bell && stops[stop].AfterBell.HasValue;
                Vector2 goal = afterBell ? stops[stop].AfterBell.Value : stops[stop].Position;
                goal = PlanPosition(plan, resident.Site, goal);
                if (resident.Stop != stop || resident.Plan != plan || resident.AfterBell != afterBell || ResidentTimeHours >= resident.RetryAt)
                {
                    resident.Stop = stop;
                    resident.Plan = plan;
                    resident.AfterBell = afterBell;
                    resident.Path.Clear();
                    var at = Vale.NearestStandable(goal, Built, Blocks);
                    if (Vector2.DistanceSquared(at, resident.Position) > .06f && Vale.WaterDepth(at, Built) <= .05f)
                        foreach (var waypoint in residentNavigator.Route(resident.Position, at, Built, Blocks)) resident.Path.Enqueue(waypoint);
                    resident.RetryAt = ResidentTimeHours + .15d;
                }
            }
            float pace = fleeing ? ResidentFlightPace(resident.Site) : retreating ? 2.6f : 1.6f;
            WalkResidentRoute(resident, pace * dt, urgent: fleeing || retreating);
        }
    }

    const float ResidentBodySpacing = .88f;
    const float ResidentPlayerSpacing = .72f;

    bool TryResidentBlocker(ResidentRoute mover, Vector2 current, Vector2 candidate, bool urgent, out Vector2 blocker)
    {
        blocker = default;
        if (urgent || battle != null || (Built && (Vale.Deck(current) || Vale.Deck(candidate)))) return false;
        foreach (var other in residents)
        {
            if (other == mover || ResidentCondition(other.Site) != "well") continue;
            float beforeSq = Vector2.DistanceSquared(current, other.Position);
            float afterSq = Vector2.DistanceSquared(candidate, other.Position);
            if (afterSq < ResidentBodySpacing * ResidentBodySpacing && afterSq < beforeSq - 1e-5f)
            {
                blocker = other.Position;
                return true;
            }
        }
        if (!IsIndoors)
        {
            float beforeSq = Vector2.DistanceSquared(current, Player);
            float afterSq = Vector2.DistanceSquared(candidate, Player);
            if (afterSq < ResidentPlayerSpacing * ResidentPlayerSpacing && afterSq < beforeSq - 1e-5f)
            {
                blocker = Player;
                return true;
            }
        }
        return false;
    }

    bool ResidentPointOccupied(ResidentRoute mover, Vector2 point, bool urgent)
    {
        if (urgent || battle != null || (Built && Vale.Deck(point))) return false;
        foreach (var other in residents)
            if (other != mover && ResidentCondition(other.Site) == "well"
                && Vector2.DistanceSquared(point, other.Position) < ResidentBodySpacing * ResidentBodySpacing)
                return true;
        return !IsIndoors && Vector2.DistanceSquared(point, Player) < ResidentPlayerSpacing * ResidentPlayerSpacing;
    }

    void WalkResidentRoute(ResidentRoute resident, float availableDistance, bool urgent = false)
    {
        while (availableDistance > 0 && resident.Path.TryPeek(out var point))
        {
            if (resident.Path.Count > 1 && ResidentPointOccupied(resident, point, urgent))
            {
                resident.Path.Dequeue();
                continue;
            }
            Vector2 offset = point - resident.Position;
            float distance = offset.Length();
            float step = Math.Min(distance, availableDistance);
            Vector2 next = distance <= step ? point : resident.Position + offset * (step / distance);
            if (!Vale.Segment(resident.Position, next, Built, Blocks))
            {
                resident.Path.Clear();
                resident.RetryAt = ResidentTimeHours + .045d;
                return;
            }
            if (TryResidentBlocker(resident, resident.Position, next, urgent, out var blocker))
            {
                // Curve cleanly away from a standing neighbor or the traveler instead of clipping through them.
                Vector2 dir = distance > .001f ? offset / distance : Vector2.UnitX;
                Vector2 perp = new(-dir.Y, dir.X);
                float awaySign = Vector2.Dot(blocker - resident.Position, perp) > 0 ? -1f : 1f;
                bool stepped = false;
                foreach (float sign in new[] { awaySign, -awaySign })
                {
                    foreach (var (fwd, lat) in new[] { (.70f, .71f), (.26f, .96f), (-.20f, .98f) })
                    {
                        Vector2 shifted = resident.Position + Vector2.Normalize(dir * fwd + perp * (lat * sign)) * step;
                        if (!Vale.Segment(resident.Position, shifted, Built, Blocks)
                            || TryResidentBlocker(resident, resident.Position, shifted, urgent, out _)) continue;
                        next = shifted;
                        offset = shifted - resident.Position;
                        stepped = true;
                        break;
                    }
                    if (stepped) break;
                }
                if (!stepped) return;
                availableDistance -= step;
                resident.Position = next;
                if (offset.LengthSquared() > 1e-6f) resident.Facing = MathF.Atan2(offset.X, offset.Y);
                resident.Moving = true;
                return;
            }
            availableDistance -= step;
            if (distance <= step) resident.Path.Dequeue();
            if (distance < .001f) continue;
            resident.Position = next;
            resident.Facing = MathF.Atan2(offset.X, offset.Y);
            resident.Moving = true;
        }
    }

    void AdvanceWorldTime(double hours)
    {
        AdvanceLivingVale();
        // Residents still have to reach their destinations during the skipped hours.
        double until = ResidentTimeHours + hours;
        while (until - ResidentTimeHours > 1e-6)
        {
            float seconds = (float)Math.Min(1, (until - ResidentTimeHours) / HoursPerSecond);
            TickWorld(seconds);
            TickResidents(seconds, notifyReports: false);
        }
        ResidentTimeHours = until;
        AdvanceLivingVale(timeSkipped: true);
        if (marketArrivals != null) marketArrivals = [];
    }

    public bool HasRestShelter() => IsIndoors ||
        structures.Exists(s => !s.Project && s.Recipe.Id == "campfire" && CanUse(s));

    string ShelterRestBlock(bool shelterAvailable) => battle != null ? "End the encounter before resting." :
        HeldResidentSite >= 0 ? "Release your hold before resting." :
        Hp <= 0 ? "You are unable to rest." :
        !shelterAvailable ? "Find shelter or a campfire before resting." : LodgingRestBlock();

    string LodgingRestBlock()
    {
        int ownerSite = CurrentRoom switch { 0 => 5, 1 => 6, _ => -1 };
        if (ownerSite >= 0)
        {
            var owner = SocialResident(ownerSite);
            if (owner.Hostile && owner.Condition == "well")
                return $"{ResidentShortName(ownerSite)} will not offer you a place to rest.";
            if (owner.Condition != "well")
                return $"Nobody here can give you permission to rest in {ResidentShortName(ownerSite)}’s home.";
        }
        if (CurrentRoom == 2 && HasOpenViolenceComplaint)
            return "The waykeepers are withholding lodging while the violence complaint is open.";
        return "";
    }

    public string RestPreview(bool longRest)
    {
        int health = FateRestHealth();
        if (longRest)
        {
            string note = FateRestInterrupted ? " · Troubled rest" : "";
            return $"{LongRestHours} hours · Wake at {health} HP · Restore Hit Die and spell slots{note} · Ends {ClockLabel(ResidentTimeHours + LongRestHours)}";
        }
        int missing = Math.Max(0, health - Hp);
        int minimum = Math.Min(missing, 1 + RestConstitution);
        int maximum = Math.Min(missing, RestDieSides + RestConstitution);
        string healing = minimum == maximum ? minimum.ToString() : $"{minimum}–{maximum}";
        return $"{ShortRestHours} hour · Spend a Hit Die · Recover {healing} HP · Ends {ClockLabel(ResidentTimeHours + ShortRestHours)}";
    }

    public string ShortRestBlock() => ShortRestBlock(HasRestShelter());

    internal string CampfireRestBlock(int id) =>
        IsIndoors || GetPlacement(id) is not { Project: false, Recipe.Id: "campfire" }
            ? "Find a finished campfire."
            : ShortRestBlock(shelterAvailable: true);

    string ShortRestBlock(bool shelterAvailable)
    {
        var shelter = ShelterRestBlock(shelterAvailable);
        if (shelter != "") return shelter;
        if (Hp >= FateRestHealth()) return "You have no health to recover with a short rest.";
        return RestHitDice > 0 ? "" : "No Hit Dice left. A long rest restores your Hit Die.";
    }

    public bool CanShortRest() => ShortRestBlock() == "";

    public bool ShortRest()
    {
        if (!CanShortRest()) return false;
        Cancel();
        // The level-one traveler spends one d8 Hit Die at the end of a short rest.
        int rolled = NextResidentDie(RestDieSides);
        int recovered = Math.Min(FateRestHealth() - Hp, rolled + RestConstitution);
        RestHitDice--;
        Hp += recovered;
        AdvanceWorldTime(ShortRestHours);
        Say("rest", $"Short rest · 1 hour. Hit Die {rolled} + {RestConstitution}. Recovered {recovered} HP. "
            + $"Rest ended {ClockLabel(ResidentTimeHours)}.");
        Changed();
        return true;
    }

    public string LongRestBlock()
    {
        var shelter = ShelterRestBlock(HasRestShelter());
        if (shelter != "") return shelter;
        double hours = lastLongRest + 24 - LongRestHours - ResidentTimeHours;
        if (hours <= 0) return "";
        int minutes = (int)Math.Ceiling(hours * 60);
        string remaining = minutes >= 60 ? $"{(minutes + 59) / 60} h" : $"{minutes} min";
        return $"You can begin another long rest in {remaining}. Available {ClockLabel(lastLongRest + 24 - LongRestHours)}.";
    }

    public bool CanLongRest() => LongRestBlock() == "";

    public bool LongRest()
    {
        if (!CanLongRest()) return false;
        Cancel();
        AdvanceWorldTime(LongRestHours);
        lastLongRest = ResidentTimeHours;
        RestHitDice = MaxRestHitDice;
        SharedSpellSlots = DndEncounter.MaxSpellSlots;
        Hp = FateRestHealth();
        string recovery = FateRestInterrupted ? $"The old hurt still weighs on you. Woke at {Hp} HP."
            : "Health, your Hit Die, and spells restored.";
        Say("rest", $"Long rest · 8 hours. {recovery} Rest ended {ClockLabel(ResidentTimeHours)}.");
        Changed();
        return true;
    }

    SavedResidentClock CaptureResidentClock() => new(ResidentTimeHours, lastLongRest,
        Array.ConvertAll(residents, resident => new SavedResidentLocation(resident.Site,
            resident.Position.X, resident.Position.Y, resident.Facing)), RestHitDice);

    void LoadResidentClock(SavedResidentClock clock)
    {
        if (clock == null) return;
        if (double.IsFinite(clock.Hours)) ResidentTimeHours = Math.Clamp(clock.Hours, OpeningHour, 20000);
        if (double.IsFinite(clock.LastLongRest)) lastLongRest = Math.Clamp(clock.LastLongRest, -100, ResidentTimeHours);
        RestHitDice = Math.Clamp(clock.HitDice ?? MaxRestHitDice, 0, MaxRestHitDice);
        foreach (var saved in clock.Locations ?? [])
        {
            if (saved == null || !IsResident(saved.Site)) continue;
            var point = new Vector2(saved.X, saved.Z);
            if (HexWorld.InPlayArea(point) && Vale.CanStand(point, Built, Blocks)) residents[saved.Site - 5].Position = point;
            if (float.IsFinite(saved.Facing)) residents[saved.Site - 5].Facing = saved.Facing;
        }
    }
}
