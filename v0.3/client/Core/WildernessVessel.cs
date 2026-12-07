using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using BitCraft;

namespace Tervain;

internal sealed record WildernessRoomView(float X, float Z, float Facing, float Speed, string Contact, float Progress);
internal sealed record WildernessVoyageView(string Form, bool Moving, string Pilot, int Animals, int Meals, int Fish, bool Rested,
    float? RefitProgress, int? DestinationQ, int? DestinationR, bool CanRefit, bool CanDisembark, int[] Route, int? LaunchQ, int? LaunchR, int RemainingHexes, string DestinationName);
internal sealed record WildernessVesselSave(bool Aboard, string Form, float X, float Z, float Facing, int Meals, int Fish,
    double RestedUntil, int? DestinationQ, int? DestinationR, int? RefitQ, int? RefitR, double RefitEndsAt,
    string Duty, double DutyEndsAt, int LegHexes = 0);

internal sealed partial class WildernessJourney
{
    const float CabinWallX = 1.49f, CabinWallZ = 3.08f;
    const double RefitDuration = 14;
    static readonly Dictionary<string, Vector2> CabinStands = new()
    {
        ["door"] = new(0, 2.75f),
        ["helm"] = new(0, -2.15f),
        ["galley"] = new(-.35f, -.9f),
        ["bunk"] = new(.34f, -.9f),
        ["chest"] = new(.33f, 1),
        ["bench"] = new(-.34f, 1),
        ["chart"] = new(.35f, -2.1f),
    };
    static readonly (Vector2 At, Vector2 Half)[] CabinFurniture =
    [
        (new(0, -2.65f), new(.28f, .26f)),
        (new(-.85f, -.9f), new(.34f, .56f)),
        (new(.85f, -.9f), new(.35f, .66f)),
        (new(.85f, 1), new(.36f, .30f)),
        (new(-.85f, 1), new(.36f, .50f)),
        (new(.85f, -2.1f), new(.28f, .28f)),
    ];

    readonly PathFinder<HexCoordinates>.PathFinderState vesselSearch = new();
    List<HexCoordinates> voyageRoute = [];
    List<Vector2> cabinRoute = [];
    HexCoordinates? shoreRefit, voyageDestination, pendingChart;
    int voyageLegLength;
    Vector2 cabinPosition;
    float cabinFacing, cabinSpeed;
    string cabinTask, interiorContact, cabinDuty;
    double refitEndsAt, cabinDutyEndsAt, restedUntil;
    int meals, fish;
    bool ship;
    HexCoordinates? firstLaunch;
    internal bool IsAboard { get; private set; }
    string VesselForm => ship ? "ship" : "caravan";
    bool LandVessel(HexCoordinates hex)
    {
        var cell = terrain.Get(hex);
        return cell.Walkable && !TownSolid(hex) && !RoadSolid(hex) && !placements.ContainsKey(hex) && !IsCrewHex(hex) &&
            Resource(hex, cell.Resource) is not (1 or 2);
    }
    bool WaterVessel(HexCoordinates hex)
    {
        var cell = terrain.Get(hex);
        return cell.Biome is WildernessTerrain.Shallows or WildernessTerrain.DeepWater && cell.Height < -.055f;
    }
    bool IsDryShore(HexCoordinates hex) => LandVessel(hex) && terrain.Get(hex).Buildable;
    static float CabinDistance(Vector2 a, Vector2 b) => Vector2.DistanceSquared(a, b);
    bool CanRefit => TownEnabled && HasTownCaravan && HasPilot && IsAboard && voyageRoute.Count == 0 &&
        !shoreRefit.HasValue && (ship || TownAnimals >= 2) && ShoreTarget().HasValue;

    HexCoordinates? ShoreTarget()
    {
        if (BerthCrossing() is { } berth && (ship ? IsDryShore(berth) : WaterVessel(berth))) return berth;
        return ShoreTarget(CartHex);
    }

    HexCoordinates? BerthCrossing()
    {
        foreach (var stop in RoadStops)
        {
            if (stop.BerthQ is not int q || stop.BerthR is not int r ||
                stop.WaterQ is not int wq || stop.WaterR is not int wr) continue;
            var land = new HexCoordinates(q, r);
            var wet = new HexCoordinates(wq, wr);
            if (ship && CartHex == wet) return land;
            if (!ship && CartHex == land) return wet;
        }
        foreach (var island in OffshoreIslands)
        {
            var land = new HexCoordinates(island.BerthQ, island.BerthR);
            var wet = new HexCoordinates(island.WaterQ, island.WaterR);
            if (ship && CartHex == wet) return land;
            if (!ship && CartHex == land) return wet;
        }
        return null;
    }

    HexCoordinates? ShoreTarget(HexCoordinates from)
    {
        foreach (var cell in from.ImmediateNeighbors().OrderBy(cell => terrain.Get(cell).Height * (ship ? -1 : 1)))
        {
            if (ship ? IsDryShore(cell) : WaterVessel(cell)) return cell;
        }
        return null;
    }

    void AlignToBank(HexCoordinates land)
    {
        var shore = land.Center() - cart;
        var parallel = new Vector2(-shore.Y, shore.X);
        if (Vector2.Dot(parallel, CartForward) < 0) parallel = -parallel;
        if (parallel.LengthSquared() > .001f) cartFacing = MathF.Atan2(parallel.X, parallel.Y);
    }

    HexCoordinates? ExitTarget()
    {
        if (ship && BerthCrossing() is { } dock && IsDryShore(dock)) return dock;
        foreach (var cell in CartHex.ImmediateNeighbors().OrderBy(cell => Vector2.DistanceSquared(cell.Center(), cart - CartForward)))
        {
            if (IsDryShore(cell) && !CartPresent(cell)) return cell;
        }
        return null;
    }

    internal void ActivateTownCaravan(HexCoordinates yard)
    {
        var anchor = yard.ImmediateNeighbors().Append(yard).FirstOrDefault(IsDryShore, yard);
        cart = anchor.Center();
        cartFacing = MathF.PI;
        mode = "parked";
        trail.Clear();
        trailLength = 0;
        terrainRevision++;
    }

    WildernessRoomView InteriorState() => IsAboard
        ? new(cabinPosition.X, cabinPosition.Y, cabinFacing, cabinSpeed, interiorContact,
            cabinDuty == null ? 0 : Math.Clamp(1 - (float)((cabinDutyEndsAt - time) / DutyDuration(cabinDuty)), 0, 1))
        : null;

    HexCoordinates Launch()
    {
        if (firstLaunch is { } known) return known;
        if (RoadLaunch is { } slip) return (firstLaunch = slip).Value;
        var yard = new HexCoordinates(7, 1);
        for (int distance = 5; distance <= 32; distance++)
        for (int r = -distance; r <= distance; r++)
        for (int q = 0; q <= distance; q++)
        {
            var bank = new HexCoordinates(yard.X + q, yard.Z + r);
            if (yard.DistanceTo(bank) != distance || !IsDryShore(bank)) continue;
            if (bank.ImmediateNeighbors().Any(hex => terrain.Get(hex).Biome == WildernessTerrain.DeepWater) &&
                bank.ImmediateNeighbors().Count(IsDryShore) >= 2)
            {
                firstLaunch = bank;
                return bank;
            }
        }
        firstLaunch = new HexCoordinates(17, 5);
        return firstLaunch.Value;
    }

    WildernessVoyageView VoyageState() => TownEnabled && HasTownCaravan
        ? new(VesselForm, voyageRoute.Count > 0, PilotName, TownAnimals, meals, fish, restedUntil > time,
            shoreRefit.HasValue ? Math.Clamp(1 - (float)((refitEndsAt - time) / RefitDuration), 0, 1) : null,
            voyageDestination?.X, voyageDestination?.Z, CanRefit,
            IsAboard && voyageRoute.Count == 0 && !shoreRefit.HasValue && ExitTarget().HasValue,
            voyageRoute.Take(MaxRoute).SelectMany(cell => new[] { cell.X, cell.Z }).ToArray(), Launch().X, Launch().Z,
            voyageRoute.Count, voyageDestination is { } target ? HarborName(target) : null)
        : null;

    string VesselCommand(string kind, int q, int r)
    {
        if (kind is not ("board" or "vessel-go" or "vessel-plot" or "vessel-stop" or "refit" or "fish") &&
            !kind.StartsWith("interior-", StringComparison.Ordinal)) return null;
        if (!TownEnabled || !HasTownCaravan) return "Finish commissioning a travel home at the outfitting yard.";
        if (kind == "board")
        {
            if (IsAboard) return "";
            if (!AccessCargo) return "Walk within two hexes of the travel home to board.";
            if (mode == "hitched") return "Park the wagon before you step inside.";
            CancelTravelAndWork();
            IsAboard = true;
            player = cart;
            cabinPosition = new(0, 2.7f);
            cabinFacing = MathF.PI;
            interiorContact = null;
            Announce(ship ? "You step below deck." : "You step into your travel home.");
            return "";
        }

        if (!IsAboard) return "Board your travel home first.";
        if (kind == "vessel-stop")
        {
            voyageRoute.Clear();
            voyageDestination = null;
            Announce("The pilot brings the vessel to a halt.");
            return "";
        }

        if (kind is "vessel-go" or "vessel-plot")
        {
            if (!ValidAxes(q, r)) return "Choose a destination within the chart.";
            var target = new HexCoordinates(q, r);
            if (kind == "vessel-go" || interiorContact is "helm" or "chart") return SetVoyage(target);
            var block = VoyageBlock(target);
            if (block.Length > 0) return block;
            if (cabinDuty != null) return "Finish the current task first.";
            CancelCrewApproach();
            CancelTradeApproach();
            cabinTask = "chart";
            pendingChart = target;
            interiorContact = null;
            SetCabinPath(CabinStands["chart"]);
            if (cabinTask == null) pendingChart = null;
            return "";
        }

        if (kind == "refit")
        {
            if (!HasPilot) return "Ask a hired pilot to lead the refit.";
            if (voyageRoute.Count > 0 || shoreRefit.HasValue) return "Bring the vessel to a halt first.";
            if (!ship && TownAnimals < 2) return "Harness a pair of draft animals before taking the road rig out.";
            if (ShoreTarget() is not { } target) return ship ? "Moor beside a clear dry bank to return to the road." :
                "Bring the wagon alongside a stretch of water deep enough to launch.";
            if (mode == "camp") { mode = "parked"; campSide = -1; }
            shoreRefit = target;
            refitEndsAt = time + RefitDuration;
            Announce(ship ? "The crew secures the boat and starts reassembling the road gear." :
                "The crew loads the draft pair and lowers the hull panels into place.");
            return "";
        }

        if (kind == "fish")
        {
            if (!ship || voyageRoute.Count != 0 || shoreRefit.HasValue) return "Drop a line from the ship while moored.";
            return StartCabinDuty("fish");
        }

        string fixture = kind["interior-".Length..];
        if (!CabinStands.TryGetValue(fixture, out var spot)) return "There is nothing to use there.";
        if (cabinDuty != null) return "Finish the current task first.";
        CancelCrewApproach();
        CancelTradeApproach();
        cabinTask = fixture;
        pendingChart = null;
        interiorContact = null;
        SetCabinPath(spot);
        return "";
    }

    internal string InteriorWalk(float x, float z)
    {
        if (!IsAboard || !float.IsFinite(x) || !float.IsFinite(z)) return "Choose a place inside the cabin.";
        var point = new Vector2(x, z);
        if (!CabinClear(point)) return "The way is blocked by furniture.";
        CancelCabinAction();
        SetCabinPath(point);
        return "";
    }

    static bool CabinClear(Vector2 point)
    {
        if (MathF.Abs(point.X) > CabinWallX || MathF.Abs(point.Y) > CabinWallZ) return false;
        foreach (var fixture in CabinFurniture)
        {
            var delta = Vector2.Abs(point - fixture.At);
            if (delta.X < fixture.Half.X + .09f && delta.Y < fixture.Half.Y + .09f) return false;
        }
        return true;
    }

    static bool CabinSegment(Vector2 a, Vector2 b)
    {
        int steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) / .06f));
        for (int i = 1; i <= steps; i++)
            if (!CabinClear(Vector2.Lerp(a, b, (float)i / steps))) return false;
        return true;
    }

    void SetCabinPath(Vector2 target)
    {
        cabinRoute.Clear();
        if (!CabinSegment(cabinPosition, target))
        {
            var aisle = new Vector2(0, Math.Clamp(cabinPosition.Y, -2.28f, 2.75f));
            var turn = new Vector2(0, Math.Clamp(target.Y, -2.28f, 2.75f));
            if (CabinSegment(cabinPosition, aisle) && CabinSegment(aisle, turn) && CabinSegment(turn, target))
            {
                cabinRoute.Add(aisle);
                cabinRoute.Add(turn);
            }
            else
            {
                cabinTask = null;
                Announce("Walk into the central aisle and try again.");
                return;
            }
        }
        cabinRoute.Add(target);
    }

    void CancelCabinAction()
    {
        CancelCrewApproach();
        CancelTradeApproach();
        cabinRoute.Clear();
        pendingChart = null;
        cabinTask = interiorContact = cabinDuty = null;
    }

    void UseCabinFixture(string fixture)
    {
        interiorContact = fixture;
        switch (fixture)
        {
            case "door":
                if (voyageRoute.Count != 0 || shoreRefit.HasValue) Announce("Wait until the vessel is moored.");
                else if (ExitTarget() is { } exit)
                {
                    IsAboard = false;
                    interiorContact = null;
                    player = exit.Center();
                    Announce("You step down onto the bank.");
                }
                else Announce("Moor next to a clear bank before stepping off.");
                break;
            case "bunk": SendDuty("sleep"); break;
            case "chart" when pendingChart is { } target:
                pendingChart = null;
                var reason = SetVoyage(target);
                if (reason.Length > 0) Announce(reason);
                break;
        }
    }

    string StartCabinDuty(string duty)
    {
        if (cabinDuty != null) return "You are already working at a station.";
        if (duty == "cook" && (fish == 0 || pack.Count(2) == 0))
            return "Cooking needs a fish and one bundle of reeds for tinder.";
        if (duty == "refit-tools" && (pack.Count(0) < 2 || pack.Count(1) < 2))
            return "Keep two timber and two stone in your pack for the tool refit.";
        if (duty == "refit-tools" && toolLevel >= 2) return "Your field tools are already refitted.";
        cabinDuty = duty;
        cabinDutyEndsAt = time + DutyDuration(duty);
        return "";
    }

    void SendDuty(string duty)
    {
        string error = StartCabinDuty(duty);
        if (error.Length != 0) Announce(error);
    }

    string CabinStationCommand(string kind)
    {
        if (!IsAboard) return "Step inside to use the station.";
        return kind switch
        {
            "cabin-cook" when interiorContact == "galley" => StartCabinDuty("cook"),
            "cabin-tools" when interiorContact == "bench" => StartCabinDuty("refit-tools"),
            "cabin-eat" when meals > 0 => EatCabinMeal(),
            "cabin-cancel" => CancelCabinDuty(),
            _ => "Walk to the station first.",
        };
    }

    string CancelCabinDuty()
    {
        CancelCabinAction();
        return "";
    }

    string EatCabinMeal()
    {
        meals--;
        crewView = null;
        restedUntil = Math.Max(time, restedUntil) + 150;
        Announce("A hot meal puts some strength back into your hands.");
        return "";
    }

    double DutyDuration(string duty) => duty switch
    {
        "sleep" => 4, "cook" => BankedGalley ? 2.45 : 3.6, "fish" => 4.4, _ => 4.2,
    };

    void FinishCabinDuty()
    {
        crewView = null;
        switch (cabinDuty)
        {
            case "fish":
                fish = Math.Min(24, fish + 1);
                Announce("You land a river fish. The galley can cook it.");
                break;
            case "cook" when fish > 0 && pack.Count(2) > 0:
                fish--;
                pack.Remove(2, 1);
                meals = Math.Min(24, meals + 1);
                Announce("A hot fish supper is ready.");
                break;
            case "refit-tools" when pack.Count(0) >= 2 && pack.Count(1) >= 2:
                pack.Remove(0, 2);
                pack.Remove(1, 2);
                toolLevel = 2;
                Announce("Field tools refitted. You can gather faster.");
                break;
            case "sleep":
                restedUntil = time + 240;
                Announce("You wake rested in your own bunk.");
                break;
        }
        cabinDuty = null;
    }

    string VoyageBlock(HexCoordinates target)
    {
        if (!HasPilot) return "You need a hired pilot before you can set a course.";
        if (shoreRefit.HasValue) return "Wait for the crew to finish the refit.";
        if (CartHex.DistanceTo(target) > MaxRoute && (!ship || HarborName(target) == null))
            return "Choose a charted harbor or plot a nearer leg.";
        if (ship ? !WaterVessel(target) : !LandVessel(target))
            return ship ? "Choose a water hex on the chart." : "Choose a clear land hex for the draft team.";
        if (!ship && TownAnimals < 2) return "This home needs its pair of draft animals.";
        return "";
    }

    string SetVoyage(HexCoordinates target)
    {
        var reason = VoyageBlock(target);
        if (reason.Length > 0) return reason;
        if (interiorContact is not ("helm" or "chart")) return "Walk to the helm or chart table to set a course.";
        if (!ship && mode == "camp") mode = "parked";
        if (!RouteVessel(target)) return ship ? "There is no continuous water route there." : "No clear road leads to that hex.";
        CancelTradeApproach();
        Announce(ship && HarborName(target) is { } harbor ? $"The pilot sets a course for {harbor}." :
            ship ? "The pilot takes the tiller." : "The pilot calls to the draft team.");
        return "";
    }

    string HarborName(HexCoordinates target) =>
        RoadStops.FirstOrDefault(stop => stop.WaterQ == target.X && stop.WaterR == target.Z)?.Name ??
        OffshoreIslands.FirstOrDefault(island => island.WaterQ == target.X && island.WaterR == target.Z)?.Name;

    bool RouteVessel(HexCoordinates target)
    {
        var start = CartHex;
        bool longLeg = start.DistanceTo(target) > MaxRoute;
        if (longLeg && (!ship || HarborName(target) == null)) return false;
        if (ship ? !WaterVessel(target) : !LandVessel(target)) return false;
        var nextRoute = longLeg
            ? StitchSeaCourse(start, target) ?? FindVesselPath(start, target, maxNodes: 24000)
            : FindVesselPath(start, target, maxNodes: 6500);
        if (nextRoute == null) return false;
        voyageRoute = nextRoute;
        if (voyageRoute.Count != 0 && Vector2.DistanceSquared(cart, start.Center()) < .005f) voyageRoute.RemoveAt(0);
        voyageDestination = voyageRoute.Count > 0 ? target : null;
        voyageLegLength = start.DistanceTo(target);
        return true;
    }

    List<HexCoordinates> FindVesselPath(HexCoordinates start, HexCoordinates target, int maxNodes)
    {
        vesselSearch.Reset();
        return PathFinder<HexCoordinates>.ShortestPathToTarget(start, target, cell => cell.DistanceTo(target), Edges,
            cell => cell != target, vesselSearch, maxNodes, returnPathToClosestNode: false);

        IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates from)
        {
            foreach (var hex in from.ImmediateNeighbors())
            {
                if (ship ? WaterVessel(hex) : LandVessel(hex))
                    yield return new() { Value = hex, Distance = ship ? 1 : terrain.Get(hex).Biome == 1 ? 2.8f : 1 };
            }
        }
    }

    List<HexCoordinates> StitchSeaCourse(HexCoordinates from, HexCoordinates to)
    {
        var course = RoadWaterCourse;
        if (course.Length == 0) return null;
        var (outbound, first) = Link(from);
        var (inbound, last) = Link(to);
        if (outbound == null || inbound == null) return null;

        var result = new List<HexCoordinates>();
        var visited = new Dictionary<HexCoordinates, int>();
        foreach (var cell in outbound) Append(cell);
        int direction = first <= last ? 1 : -1;
        for (int i = first; i != last; i += direction) Append(course[i]);
        Append(course[last]);
        for (int i = inbound.Count - 2; i >= 0; i--) Append(inbound[i]);
        return result;

        (List<HexCoordinates> Path, int Index) Link(HexCoordinates point)
        {
            var candidates = Enumerable.Range(0, course.Length)
                .Select(index => (Index: index, Distance: point.DistanceTo(course[index])))
                .Where(item => item.Distance < 40)
                .OrderBy(item => item.Distance)
                .Take(6);
            foreach (var candidate in candidates)
            {
                if (candidate.Distance == 0) return ([point], candidate.Index);
                var path = FindVesselPath(point, course[candidate.Index], maxNodes: 1200);
                if (path != null) return (path, candidate.Index);
            }
            return (null, -1);
        }

        void Append(HexCoordinates cell)
        {
            if (!visited.TryGetValue(cell, out int previous))
            {
                visited.Add(cell, result.Count);
                result.Add(cell);
                return;
            }
            // At a junction the local link may touch the main course before its final waypoint.
            // Remove only the enclosed loop so every remaining step is still an adjacent water hex.
            for (int index = result.Count - 1; index > previous; index--)
            {
                visited.Remove(result[index]);
                result.RemoveAt(index);
            }
        }
    }

    void RecoverOlderIslandVessel(WildernessSave saved)
    {
        if (saved.Offshore != null || saved.Vessel?.Form != "ship" || WaterVessel(CartHex)) return;
        var oldHex = CartHex;
        if (!OffshoreIslands.Any(island => oldHex.DistanceTo(new(island.Q, island.R)) <= 14)) return;
        foreach (var water in WithinHexRadius(oldHex, 16))
        {
            if (!WaterVessel(water)) continue;
            cart = water.Center();
            if (saved.Vessel.Aboard) player = cart;
            return;
        }
    }

    float SailPace(HexCoordinates next)
    {
        bool cautious = !HasOffshoreSoundings && terrain.Get(next).Biome == WildernessTerrain.Shallows &&
            OffshoreIslands.Any(island => next.DistanceTo(new(island.BerthQ, island.BerthR)) <= 12);
        return 3.2f * PilotPace * (cautious ? .80f : 1);
    }

    void CabinTick(float dt, Vector2 input)
    {
        if (shoreRefit is { } shore && time >= refitEndsAt)
        {
            bool destinationValid = ship ? IsDryShore(shore) : WaterVessel(shore);
            if (destinationValid && HasPilot)
            {
                var delta = shore.Center() - cart;
                if (delta.LengthSquared() > .001f) cartFacing = MathF.Atan2(delta.X, delta.Y);
                var dryBank = CartHex;
                cart = shore.Center();
                ship = !ship;
                if (ship) AlignToBank(dryBank);
                Announce(ship ? "Hull afloat. The animals are secured below and your cargo is still stowed." :
                    "Road gear fitted. The draft pair is back in harness.");
            }
            else Announce("The crew stopped the refit. Check your pilot and mooring.");
            shoreRefit = null;
        }
        if (voyageRoute.Count != 0)
        {
            var next = voyageRoute[0];
            if (!HasPilot || (ship ? !WaterVessel(next) : !LandVessel(next)))
            {
                voyageDestination = null;
                voyageRoute.Clear();
                Announce("The crew halted before an obstruction.");
            }
            else
            {
                var destination = next.Center();
                var delta = destination - cart;
                if (delta.LengthSquared() > .001f) cartFacing = MathF.Atan2(delta.X, delta.Y);
                float pace = ship ? SailPace(next) :
                    (terrain.Get(CartHex).Biome == WildernessTerrain.Shallows ? 1.05f : 2.15f) * TeamsterPace;
                cart += Toward(cart, destination, dt * pace);
                if (Vector2.DistanceSquared(cart, destination) < .000001f)
                {
                    voyageRoute.RemoveAt(0);
                    if (voyageRoute.Count == 0)
                    {
                        voyageDestination = null;
                        NoteCrewLeg(ship, voyageLegLength);
                        if (ship && BerthCrossing() is { } bank) AlignToBank(bank);
                        Announce(ship ? "The pilot brings the ship to rest." : "The draft team comes to a stop.");
                    }
                }
            }
        }
        player = cart;
        speed = 0;
        var before = cabinPosition;
        if (input.LengthSquared() > .01f)
        {
            CancelCabinAction();
            Vector2 move = input * (2.3f * dt);
            if (CabinClear(cabinPosition + move)) cabinPosition += move;
            else if (CabinClear(cabinPosition + new Vector2(move.X, 0))) cabinPosition.X += move.X;
            else if (CabinClear(cabinPosition + new Vector2(0, move.Y))) cabinPosition.Y += move.Y;
        }
        else if (cabinRoute.Count != 0)
        {
            var target = cabinRoute[0];
            cabinPosition += Toward(cabinPosition, target, dt * 2.35f);
            if (CabinDistance(cabinPosition, target) < .000001f)
            {
                cabinRoute.RemoveAt(0);
                if (cabinRoute.Count == 0 && cabinTask is { } fixture)
                {
                    cabinTask = null;
                    UseCabinFixture(fixture);
                }
            }
        }
        cabinSpeed = Vector2.Distance(before, cabinPosition) / dt;
        if (cabinSpeed > .01f) cabinFacing = MathF.Atan2(cabinPosition.X - before.X, cabinPosition.Y - before.Y);
        if (cabinDuty != null && time >= cabinDutyEndsAt) FinishCabinDuty();
    }

    WildernessVesselSave SaveVessel() => TownEnabled && HasTownCaravan
        ? new(IsAboard, VesselForm, cabinPosition.X, cabinPosition.Y, cabinFacing, meals, fish, restedUntil,
            voyageDestination?.X, voyageDestination?.Z, shoreRefit?.X, shoreRefit?.Z, refitEndsAt, cabinDuty, cabinDutyEndsAt, voyageLegLength)
        : null;

    void RestoreVessel(WildernessVesselSave saved)
    {
        if (saved is null || !TownEnabled || !HasTownCaravan) return;
        ship = saved.Form == "ship" && WaterVessel(CartHex);
        IsAboard = saved.Aboard || ship && !terrain.Get(PlayerHex).Walkable;
        if (IsAboard) player = cart;
        var position = new Vector2(saved.X, saved.Z);
        cabinPosition = float.IsFinite(saved.X) && float.IsFinite(saved.Z) && CabinClear(position) ? position : CabinStands["door"];
        cabinFacing = float.IsFinite(saved.Facing) ? saved.Facing : MathF.PI;
        fish = Math.Clamp(saved.Fish, 0, 24);
        meals = Math.Clamp(saved.Meals, 0, 24);
        restedUntil = double.IsFinite(saved.RestedUntil) ? Math.Clamp(saved.RestedUntil, 0, time + 2000) : 0;
        if (ship && saved.DestinationQ == null && BerthCrossing() is { } bank) AlignToBank(bank);
        if (!IsAboard) return;
        if (saved.DestinationQ is int q && saved.DestinationR is int r && ValidAxes(q, r) && HasPilot && RouteVessel(new(q, r)))
            voyageLegLength = Math.Max(voyageLegLength, Math.Clamp(saved.LegHexes, 0, WildernessTerrain.Radius * 2));
        if (saved.RefitQ is int refitQ && saved.RefitR is int refitR && ValidAxes(refitQ, refitR) &&
            CartHex.DistanceTo(new(refitQ, refitR)) == 1 && double.IsFinite(saved.RefitEndsAt))
        {
            shoreRefit = new(refitQ, refitR);
            refitEndsAt = Math.Clamp(saved.RefitEndsAt, time, time + RefitDuration);
        }
        if (saved.Duty is "fish" or "cook" or "refit-tools" or "sleep" && double.IsFinite(saved.DutyEndsAt))
        {
            cabinDuty = saved.Duty;
            cabinDutyEndsAt = Math.Clamp(saved.DutyEndsAt, time, time + DutyDuration(saved.Duty));
        }
    }
}
