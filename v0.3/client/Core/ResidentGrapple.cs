using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Tervain;

public sealed record SavedResidentFlight(int Site, float X, float Z, double Until);
public sealed record SavedResidentGrapple(int HeldSite, double EscapeAt, double ReadyAt, SavedResidentFlight[] Flights);

public sealed partial class Journey
{
    const float ResidentGrappleReach = 1.08f;
    const double EscapeAttemptHours = 6 * HoursPerSecond;
    const double GrappleCooldownHours = 10 * HoursPerSecond;
    const double FlightHours = 16 * HoursPerSecond;
    static readonly Vector2[] WestShelters = [new(-11, 2.75f), new(-10.35f, -3.4f), new(-15.4f, 4.3f), new(-5.1f, 8.2f), new(-16.75f, -8.6f)];
    static readonly Vector2[] EastShelters = [new(14.75f, 4.80f), new(9.02f, -6.66f), new(17.85f, 5.8f)];
    double grappleEscapeAt, grappleReadyAt;

    public int HeldResidentSite { get; private set; } = -1;
    bool GripAvailable => HeldResidentSite < 0 && battle == null && !IsIndoors && Hp > 0 && ResidentTimeHours >= grappleReadyAt;
    int GripAthletics => (TravelerReadiness & DndReadiness.Drilled) != 0 ? 2 : 0;
    bool InResidentGrappleReach(int site) => Vale.InReach(Player, ResidentPosition(site), ResidentGrappleReach, Built, Blocks);

    ResidentSocialResult AttemptResidentGrapple(ResidentState resident)
    {
        int site = resident.Site;
        if (!GripAvailable) return new("not-available", ShowResidentSocial(resident));
        if (InResidentGrappleReach(site)) return ResolveResidentGrapple(resident);
        var target = new WorkTarget(ActionKind.ResidentGrapple, site);
        if (!RouteTo(target, nav.Approach(Player, ResidentPosition(site), ResidentGrappleReach, Built, Blocks)))
            return new("out-of-reach", ShowResidentSocial(resident));
        return new("grapple-approaching", ShowResidentSocial(resident), Close: true);
    }

    void CompleteResidentGrapple(int site)
    {
        if (!GripAvailable || SocialResident(site) is not { Condition: "well" } resident || !InResidentGrappleReach(site))
        {
            Say("grapple", "They’re out of reach.");
            return;
        }
        ResolveResidentGrapple(resident);
    }

    static string ResidentShortName(int site) => site == 5 ? "Torren" : "Mara";

    ResidentSocialResult ResolveResidentGrapple(ResidentState resident)
    {
        int site = resident.Site;
        var position = ResidentPosition(site);
        var defense = DndEncounter.ResidentGrappleDefense(ResidentOpponent(site));
        int attackBonus = GripAthletics;
        int attack = NextResidentDie(20), oppose = NextResidentDie(20);
        int total = attack + attackBonus, opposedTotal = oppose + defense.Bonus;
        var roll = new SavedResidentRoll("grapple", attack, null, attackBonus, total, opposedTotal,
            total > opposedTotal, "Athletics", oppose, defense.Bonus);
        grappleReadyAt = ResidentTimeHours + GrappleCooldownHours;
        Cancel();
        ReleaseMovement();
        rollLock = strike = this.roll = 0;

        EndResidentCharm(resident);
        var witness = RecordAssaultWitness(resident, position, Player);
        ScheduleWestbankReport(WestbankAssault, site, witness?.Site ?? site);
        RecordFateDeed("assault", site);
        resident.Assaulted = true;
        resident.Trust = Math.Min(resident.Trust, -3);
        Changed();

        string name = ResidentShortName(site);
        string check = $"Athletics {attack} + {attackBonus} = {total} · {name}’s {defense.Name} {oppose} + {defense.Bonus} = {opposedTotal}.";
        if (total > opposedTotal)
        {
            var route = residents[site - 5];
            route.Path.Clear();
            route.FlightUntil = 0;
            route.Moving = false;
            HeldResidentSite = site;
            grappleEscapeAt = ResidentTimeHours + EscapeAttemptHours;
            if (Vector2.DistanceSquared(Player, position) < .18f * .18f)
            {
                // Keep distinct standing positions if a walking villager was caught on the traveler's tile.
                var offsets = HexCoordinates.FromPosition(Player).ImmediateNeighbors().Select(cell => cell.Center() - Player);
                foreach (var offset in offsets)
                {
                    var separate = Player + Vector2.Normalize(offset) * .42f;
                    if (!Vale.Segment(position, separate, Built, Blocks)) continue;
                    route.Position = separate;
                    break;
                }
            }
            Say("grapple", $"{check} You hold {name}. Move to drag them at half speed, or release your grip.");
            return new("grapple-held", ShowResidentSocial(resident), roll, true);
        }
        if (total == opposedTotal)
        {
            Say("grapple", $"{check} A tie. {name} pulls back before you get a hold.");
            return new("grapple-tied", ShowResidentSocial(resident), roll, true);
        }
        ResolveGrappleDefense(site, check);
        return new("grapple-resisted", ShowResidentSocial(resident), roll, true);
    }

    void ResolveGrappleDefense(int site, string check)
    {
        string name = ResidentShortName(site);
        if (site == 5 && InResidentGrappleReach(site) && BeginResidentCombat(site))
        {
            Say("grapple", $"{check} Torren breaks clear and takes a defensive stance.");
            return;
        }
        Say("grapple", BeginGrappleFlight(site) ? $"{check} {name} breaks clear and runs for shelter."
            : $"{check} {name} breaks clear and stays out of reach.");
    }

    void DropResidentHold()
    {
        HeldResidentSite = -1;
        grappleEscapeAt = 0;
        grappleReadyAt = ResidentTimeHours + GrappleCooldownHours;
        Changed();
    }

    public bool ReleaseResidentHold()
    {
        int site = HeldResidentSite;
        if (site < 0) return false;
        DropResidentHold();
        BeginGrappleFlight(site);
        Say("grapple", $"You let go. {ResidentShortName(site)} keeps a wary distance.");
        return true;
    }

    bool CanMoveWithHold(Vector2 destination)
    {
        if (HeldResidentSite < 0) return true;
        var at = ResidentPosition(HeldResidentSite);
        return Vale.Segment(at, at + destination - Player, Built, Blocks);
    }

    void MoveHeldResident(Vector2 displacement)
    {
        if (HeldResidentSite < 0 || displacement.LengthSquared() < .00000001f) return;
        var route = residents[HeldResidentSite - 5];
        route.Position += displacement;
        var toward = Player - route.Position;
        if (toward.LengthSquared() > .001f) route.Facing = MathF.Atan2(toward.X, toward.Y);
        route.Moving = true;
    }

    void TickResidentHold()
    {
        int site = HeldResidentSite;
        if (site < 0) return;
        if (Hp <= 0 || IsIndoors || battle != null || ResidentCondition(site) != "well" || !InResidentGrappleReach(site))
        { DropResidentHold(); return; }
        if (ResidentTimeHours < grappleEscapeAt) return;
        grappleEscapeAt = ResidentTimeHours + EscapeAttemptHours;
        var skill = DndEncounter.ResidentGrappleDefense(ResidentOpponent(site));
        int escape = NextResidentDie(20), grip = NextResidentDie(20);
        int attackTotal = escape + skill.Bonus, guardTotal = grip + GripAthletics;
        string name = ResidentShortName(site);
        string check = $"{name}’s {skill.Name} {escape} + {skill.Bonus} = {attackTotal} · Your Athletics {grip} + {GripAthletics} = {guardTotal}.";
        if (attackTotal > guardTotal)
        {
            DropResidentHold();
            ResolveGrappleDefense(site, check);
        }
        else
        {
            Say("grapple", $"{check} {name} is still held.");
            Dirty = true;
        }
    }

    bool BeginGrappleFlight(int site)
    {
        if (!IsResident(site) || ResidentCondition(site) != "well") return false;
        return ChooseFlightShelter(residents[site - 5], ResidentTimeHours + FlightHours);
    }

    bool ChooseFlightShelter(ResidentRoute resident, double until)
    {
        var at = resident.Position;
        var away = at - Player;
        var shelters = at.X < Vale.RiverX(at.Y) ? WestShelters : EastShelters;
        foreach (var goal in shelters.OrderBy(point => Vector2.DistanceSquared(point, at)))
        {
            var destination = Vale.NearestStandable(goal, Built, Blocks);
            if (Vector2.DistanceSquared(destination, at) < 2 || Vale.WaterDepth(destination, Built) > .04f ||
                Vector2.Dot(destination - at, away) < 0) continue;
            var path = residentNavigator.Route(at, destination, Built, Blocks);
            if (path.Count == 0 || Vector2.Dot(path[0] - at, away) < -.18f) continue;
            resident.FlightUntil = until;
            resident.FlightDestination = destination;
            resident.Path.Clear();
            foreach (var step in path) resident.Path.Enqueue(step);
            resident.Stop = -1;
            resident.RetryAt = ResidentTimeHours + .045;
            Changed();
            return true;
        }
        return false;
    }

    bool ResolveFlight(ResidentRoute resident)
    {
        if (resident.FlightUntil <= 0) return false;
        if (ResidentTimeHours >= resident.FlightUntil)
        {
            resident.FlightUntil = 0;
            resident.Path.Clear();
            resident.Stop = -1;
            return false;
        }
        if (resident.Path.Count == 0 && ResidentTimeHours >= resident.RetryAt)
        {
            resident.RetryAt = ResidentTimeHours + .05;
            if (Vector2.DistanceSquared(resident.Position, resident.FlightDestination) > .01f)
            {
                foreach (var step in residentNavigator.Route(resident.Position, resident.FlightDestination, Built, Blocks))
                    resident.Path.Enqueue(step);
            }
            else if (!IsIndoors && Vector2.DistanceSquared(Player, resident.Position) < 2.6f * 2.6f)
                ChooseFlightShelter(resident, resident.FlightUntil);
        }
        return true;
    }

    SavedResidentGrapple CaptureGrapple() => new(HeldResidentSite, grappleEscapeAt, grappleReadyAt,
        residents.Where(route => route.FlightUntil > ResidentTimeHours).Select(route => new SavedResidentFlight(
            route.Site, route.FlightDestination.X, route.FlightDestination.Y, route.FlightUntil)).ToArray());

    void LoadGrapple(SavedResidentGrapple saved)
    {
        if (saved == null) return;
        if (double.IsFinite(saved.ReadyAt)) grappleReadyAt = Math.Clamp(saved.ReadyAt, 0, ResidentTimeHours + GrappleCooldownHours);
        if (IsResident(saved.HeldSite) && ResidentCondition(saved.HeldSite) == "well" &&
            InResidentGrappleReach(saved.HeldSite) && double.IsFinite(saved.EscapeAt))
        {
            HeldResidentSite = saved.HeldSite;
            grappleEscapeAt = Math.Clamp(saved.EscapeAt, ResidentTimeHours, ResidentTimeHours + EscapeAttemptHours);
        }
        foreach (var flight in saved.Flights ?? [])
        {
            if (flight == null || flight.Site == HeldResidentSite || !IsResident(flight.Site) ||
                !double.IsFinite(flight.Until) || flight.Until <= ResidentTimeHours || ResidentCondition(flight.Site) != "well") continue;
            var destination = new Vector2(flight.X, flight.Z);
            if (!Vale.CanStand(destination, Built, Blocks)) continue;
            var resident = residents[flight.Site - 5];
            resident.FlightDestination = destination;
            resident.FlightUntil = Math.Min(flight.Until, ResidentTimeHours + FlightHours);
        }
    }
}
