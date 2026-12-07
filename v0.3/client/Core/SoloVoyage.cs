using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Tervain;

internal sealed record SoloDraftAnimal(string Id, string Name, string Breed, string Detail, int Price);
internal sealed record SoloVoyageView(float DeckX, float DeckZ, float DeckFacing, float DeckSpeed, bool CanLeave,
    bool HasPilot, bool RiverRigged, SoloDraftAnimal[] Stock, SoloLanding[] Landings, string NearLanding,
    string RefitMode, double RefitRemaining, SoloLanding Berth);
internal sealed record SoloRefit(string Mode, string Landing, double EndsAt);
internal sealed record SoloDeckSave(float X, float Z, float Facing, int ToX, int ToZ, int[] Route, string Fixture);

internal sealed partial class SoloJourney
{
    static readonly SoloDraftAnimal[] DraftStock =
    [
        new("yak-birch", "Birch", "Yak", "Slow and sure-footed. Follows Moss on steep roads.", 12),
        new("yak-moss", "Moss", "Yak", "An experienced lead yak from the hill mail service.", 12),
        new("horse-willow", "Willow", "Horse", "A patient harness horse trained on the commons road.", 18),
    ];

    SoloCaravan caravan = new(StackLimits);
    SoloCrew crew;
    SoloContracts contracts;
    SoloRefit refit;
    Vector2 deckOffset, deckDestination;
    Queue<Vector2> deckRoute = new();
    float deckFacing, deckSpeed;
    string pendingFixture;

    SoloCrewAccess CrewAccess() => new(OwnClaim() is { } claim && Complete(claim), caravan.IsBuilt, market.Crowns,
        pack.Count(SoloCatalog.Wheelset) > 0, pack.Count(SoloCatalog.CabinRafters) > 0,
        pack.Count(SoloCatalog.RiverFittings) > 0, DraftAnimals: DraftStock.Count(entry => caravan.OwnsAnimal(entry.Id)));

    SoloVoyageView VoyageView()
    {
        var berth = NearbyLanding();
        return new(deckOffset.X, deckOffset.Y, deckFacing, deckSpeed, DisembarkCell().HasValue && refit == null,
            crew.HasDriver, caravan.HasRiverRig, DraftStock, landings, berth?.Id,
            refit?.Mode, refit == null ? 0 : Math.Max(0, refit.EndsAt - clock), berth);
    }

    static string ResidentFor(SoloStarter site) => site?.Id switch
    {
        "steward" => "elin",
        "ida" or "fenn" or "sable" or "wren" => site.Id,
        _ => null,
    };

    bool IsVoyageAction(string kind) => kind?.StartsWith("caravan-", StringComparison.Ordinal) == true ||
        kind is "crew-choice" or "crew-talk" or "discover";

    string VoyageAction(string kind, int q, int r, string id, int amount)
    {
        if (kind == "crew-talk") return SpeakAboard(id);
        if (kind == "crew-choice") return ChooseDialogue(id);

        if (!ValidCoordinates(q, r)) return "That hex is outside the survey.";
        var target = new HexCoordinates(q, r);
        if (kind is "caravan-enter" or "caravan-inspect" or "discover")
        {
            if (caravan.Aboard || boat.Aboard) return "Step ashore first.";
            if (kind != "discover" && caravan.Cell != target) return "The caravan has moved.";
            if (!Nearby(target)) return Approach(new(kind, target, id));
            Interrupt();
            return StartVoyageOrder(new(kind, target, id));
        }
        if (kind == "caravan-purchase") return PurchaseAnimal(id);
        if (kind is "caravan-found" or "caravan-supply" or "caravan-build" or "caravan-hitch")
            return YardWork(kind, id);
        if (kind == "caravan-refit") return StartRefit(id);
        if (!caravan.Aboard) return "Board the caravan first.";
        return kind switch
        {
            "caravan-leave" => LeaveCaravan(),
            "caravan-route" => PlotCourse(target, id),
            "caravan-halt" => HaltCaravan(),
            "caravan-walk" when TryDeckCell(id, out var deck) => StartDeckWalk(deck),
            "caravan-use" => WalkToFixture(id),
            "caravan-transfer" => CargoTransfer(id, amount),
            "caravan-rest" => RestOnDeck(),
            "caravan-fish" => CastDeckLine(),
            _ => "Choose an action inside the caravan.",
        };
    }

    string CrewPost(string resident) => resident switch
    {
        "ida" when crew.HasDriver => "helm",
        "fenn" when crew.HasQuartermaster => "galley",
        "sable" when crew.HasScout => "chart",
        _ => null,
    };

    string SpeakAboard(string resident)
    {
        var post = CrewPost(resident);
        if (post == null || station?.Kind != post || !AtFixture(post))
            return "Go to your companion’s station.";
        var response = crew.Talk(resident, CrewAccess());
        if (response.Length == 0)
        {
            string name = crew.View(CrewAccess()).Dialogue.Speaker;
            station = station with { Kind = "crew", Name = name };
        }
        return response;
    }

    string ChooseDialogue(string id)
    {
        int separator = id?.IndexOf('/') ?? -1;
        if (separator <= 0 || station == null) return "Speak to that person first.";
        var resident = id[..separator];
        bool nearby;
        if (caravan.Aboard)
        {
            var post = CrewPost(resident);
            nearby = station.Kind == "crew" && post != null && AtFixture(post);
        }
        else
        {
            var at = new HexCoordinates(station.Q, station.R);
            nearby = ResidentFor(Starter(at)) == resident && Nearby(at);
        }
        if (!nearby) return "Move closer to speak.";
        return crew.Choose(resident, id[(separator + 1)..], CrewAccess(), pack, market.PayCrowns);
    }

    string StartVoyageOrder(ActionOrder order)
    {
        if (order.Kind == "discover")
        {
            var landmark = Starter(order.Hex);
            if (landmark?.Kind is not ("landing" or "waymark" or "surveyor")) return "Find a surveyed landmark.";
            var clue = landmark.Id switch
            {
                "bellbarrow" when order.Id == "rubbing" => "bellbarrow-rubbing",
                "wren" => "stranded-surveyor",
                _ => landmark.Id,
            };
            string discovery = crew.Discover(clue);
            if (!string.IsNullOrEmpty(discovery)) return discovery;
            station = new("landmark", landmark.Name, landmark.Q, landmark.R);
            return "";
        }
        if (caravan.Cell != order.Hex) return "The caravan has moved.";
        if (order.Kind == "caravan-inspect")
        {
            station = new("yard", "Caravan", order.Hex.X, order.Hex.Z);
            return "";
        }
        if (!caravan.IsBuilt) return "Finish the cabin before boarding.";
        if (refit != null) return "The hull is on the slipway while the crew works.";
        string failure = caravan.Board();
        if (failure.Length != 0) return failure;
        position = order.Hex.Center();
        ResetDeck();
        Announce("You climb aboard.");
        return "";
    }

    string PurchaseAnimal(string id)
    {
        if (station is not { Kind: "stable" } || !Nearby(new(station.Q, station.R)))
            return "Visit the Rillbank stockyard to buy draft animals.";
        var animal = DraftStock.FirstOrDefault(entry => entry.Id == id);
        if (animal == null || !caravan.CanAcquireAnimal(id)) return "That animal is already in your care or unavailable.";
        if (!market.PayCrowns(animal.Price)) return $"{animal.Name} costs {animal.Price} crowns.";
        caravan.AcquireAnimal(id);
        Announce($"The stockyard keeper sets {animal.Name} aside for your team.");
        return "";
    }

    string YardWork(string kind, string id)
    {
        if (caravan.Aboard || boat.Aboard) return "Work from the ground beside the caravan.";
        var yard = sites.FirstOrDefault(site => site.Id == "caravan-yard");
        if (kind == "caravan-found")
        {
            if (yard == null || station?.Kind != "yard" || !Nearby(SiteCell(yard)))
                return "Open Ida's wagon yard to lay a frame.";
            if (pack.Count(Mallet) == 0) return "Bring a wooden mallet to the yard.";
            var start = SiteCell(yard);
            var radii = new Dictionary<HexCoordinates, float>();
            var lot = (from cell in Around(start, 4)
                       where !LandOccupied(cell) && Tile(cell) is { Biome: >= 2 and <= 6, Resource: 0 }
                       from exit in cell.ImmediateNeighbors()
                       where VoyageEdge("land", cell, exit)
                       let cost = WagonClearance(cell, exit, radii) * 28 + cell.DistanceTo(start)
                       orderby cost
                       select (Cell: cell, Exit: exit)).FirstOrDefault();
            if (lot.Cell == lot.Exit) return "Clear an open wagon lot beside the yard.";
            var error = caravan.Found(lot.Cell, lot.Exit);
            if (error.Length != 0) return error;
            Announce("The layout stakes are ready. Bring timber for the frame.");
            if (Nearby(lot.Cell)) return StartVoyageOrder(new("caravan-inspect", lot.Cell, null));
            if (Approach(new("caravan-inspect", lot.Cell, null)).Length != 0)
                Announce("The layout is ready. Walk to the marked frame to start work.");
            return "";
        }
        if (caravan.Cell is not { } vehicle || !Nearby(vehicle) && (yard == null || !Nearby(SiteCell(yard)) ||
                SiteCell(yard).DistanceTo(vehicle) != 1)) return "Walk to the caravan first.";
        if (kind == "caravan-supply")
            return AnnounceSuccess(caravan.Supply(pack), "Delivered materials to the caravan.");
        if (kind == "caravan-build")
        {
            if (pack.Count(Mallet) == 0) return "Bring a wooden mallet to work on the caravan.";
            return AnnounceSuccess(caravan.Build(clock), "You start work on the caravan.");
        }

        var pair = id?.Split('/', 2) ?? [];
        return pair.Length == 2 ? AnnounceSuccess(caravan.Hitch(pair[0], pair[1]), "The team is harnessed to the wagon.") :
            "Choose two different animals.";
    }

    string AnnounceSuccess(string failure, string message)
    {
        if (failure.Length == 0) Announce(message);
        return failure;
    }

    bool VoyageEdge(string mode, HexCoordinates from, HexCoordinates to)
    {
        if (!SoloTerrain.Valid(to) || from != to && from.DistanceTo(to) != 1 || boat.Cell == to) return false;
        if (mode == "ship") return VoyageWater(to);
        if (Tile(to) is not { Biome: >= 2 and <= 6 }) return false;
        if (Math.Abs(Tile(from).Height - Tile(to).Height) > .58f && from != to) return false;
        if (Starter(to) is { Kind: not "landing" }) return false;
        if (projects.TryGetValue(to, out var plan) && plan.Kind != "trail") return false;
        return Resource(to, terrain.Get(to).Resource) is not (Timber or Stone or Copper);
    }

    // A wagon is wider than a pathfinding hex, and the team leads several
    // hexes ahead of its origin. Route the full assembly past fixed obstacles.
    static readonly HexCoordinates[] WagonFootprintOffsets =
        Around(default, 6).ToArray();

    float WagonClearance(HexCoordinates from, HexCoordinates to, Dictionary<HexCoordinates, float> radii)
    {
        var start = from.Center();
        var travel = to.Center() - start;
        float length = travel.Length();
        if (length == 0) return 0;
        var forward = travel / length;
        var right = new Vector2(forward.Y, -forward.X);
        float overlap = 0;
        foreach (var offset in WagonFootprintOffsets)
        {
            var at = new HexCoordinates(from.X + offset.X, from.Z + offset.Z);
            var relative = at.Center() - start;
            float ahead = Vector2.Dot(relative, forward);
            float lateral = Vector2.Dot(relative, right);
            float side = Math.Abs(lateral);
            if (ahead < -2.45f || ahead > length + 4.85f || side > 2.02f) continue;

            if (!radii.TryGetValue(at, out float extent))
            {
                extent = SolidRadius(at);
                radii.Add(at, extent);
            }
            if (extent == 0) continue;
            float cabin = Separation(ahead, side, -1.84f, length + 1.88f, lateral > 0 ? 1.48f : 1.32f);
            float team = Separation(ahead, side, 1.82f, length + 4.29f, .83f);
            overlap += Math.Max(0, extent + .06f - Math.Min(cabin, team));
        }
        return overlap;

        static float Separation(float ahead, float side, float back, float front, float width)
        {
            float lengthGap = Math.Max(back - ahead, ahead - front);
            float widthGap = side - width;
            if (lengthGap <= 0 && widthGap <= 0) return Math.Max(lengthGap, widthGap);
            lengthGap = Math.Max(lengthGap, 0);
            widthGap = Math.Max(widthGap, 0);
            return MathF.Sqrt(lengthGap * lengthGap + widthGap * widthGap);
        }
    }

    float SolidRadius(HexCoordinates hex)
    {
        if (Starter(hex) is { } site)
        {
            return site.Kind switch
            {
                "landing" => 0,
                "stakekeeper" or "cartwright" or "hearthkeeper" or "scout" or "surveyor" => .25f,
                _ => .47f,
            };
        }
        if (projects.TryGetValue(hex, out var structure))
            return structure.Kind is "claim" or "plot" or "trail" ? 0 : .47f;
        var tile = Tile(hex);
        if (tile is { Biome: < 2, Height: < -.22f }) return .29f;
        return Resource(hex, tile.Resource) switch
        {
            Timber => .39f,
            Stone or Copper => .36f,
            _ => 0,
        };
    }

    SoloLanding NearbyLanding()
    {
        if (caravan.Cell is not { } at) return null;
        bool afloat = caravan.Mode == "ship";
        var marked = landings.FirstOrDefault(landing => afloat ? landing.Water == at : landing.Land == at);
        if (marked != null || !caravan.HasRiverRig && landings.Length > 0) return marked;
        var bank = at.ImmediateNeighbors().Where(cell => afloat
            ? Tile(cell) is { Biome: >= 2 and <= 6, Height: <= .56f, Resource: 0 } && VoyageEdge("land", cell, cell)
            : Tile(at).Height <= .56f && VoyageEdge("ship", cell, cell))
            .OrderBy(cell => afloat ? Tile(cell).Height : Tile(cell).Height * -1)
            .Select(cell => (HexCoordinates?)cell).FirstOrDefault();
        if (bank is not { } other) return null;
        var landCell = afloat ? other : at;
        var waterCell = afloat ? at : other;
        return new("field-slip", landCell.X, landCell.Z, waterCell.X, waterCell.Z);
    }

    string StartRefit(string landingId)
    {
        if (!caravan.IsBuilt || caravan.Travelling || refit != null) return "Stop a completed caravan before refitting it.";
        if (caravan.Cell is not { } at || !caravan.Aboard && !Nearby(at)) return "Go to the caravan first.";
        if (!crew.HasDriver) return "Recruit Ida to supervise the refit.";
        var landing = NearbyLanding();
        if (landing == null || landing.Id != landingId) return "Bring the caravan to a surveyed slipway.";
        string mode = caravan.Mode == "land" ? "ship" : "land";
        if (mode == "ship" && !caravan.HasRiverRig && pack.Count(SoloCatalog.RiverFittings) == 0)
            return "Shape river fittings on the common workbench and bring them here.";
        refit = new(mode, landing.Id, clock + (crew.HasQuartermaster ? 5.5 : 8));
        Announce(mode == "ship" ? "The crew unhitches the team and swings the outriggers into place." :
            "The crew lowers the wheels and brings the team out of its stalls.");
        return "";
    }

    void ContinueRefit()
    {
        if (refit == null || refit.EndsAt > clock) return;
        var pendingRefit = refit;
        refit = null;
        var berth = NearbyLanding();
        if (berth == null || berth.Id != pendingRefit.Landing) return;
        var destination = pendingRefit.Mode == "ship" ? berth.Water : berth.Land;
        string failure = caravan.Fit(pendingRefit.Mode, destination, pack, (mode, at) => VoyageEdge(mode, at, at));
        if (failure.Length == 0)
        {
            if (caravan.Aboard) position = destination.Center();
            Announce(pendingRefit.Mode == "ship" ? "The caravan floats. Your cabin and cargo are aboard." :
                "The team is harnessed. Your cabin and cargo are ready for the road.");
        }
        else Announce(failure);
    }

    string PlotCourse(HexCoordinates target, string siteId)
    {
        if (refit != null) return "Wait for the slipway crew to finish.";
        if (!caravan.ReadyToMove) return "Hitch two draft animals before leaving the yard.";
        if (!crew.HasDriver && !AtFixture("helm")) return "Take the helm or ask Ida to drive.";
        if (caravan.Cell is not { } origin || origin.DistanceTo(target) > MaxRoute) return "Choose a nearer waypoint.";
        var berth = landings.FirstOrDefault(landing => landing.Id == siteId);
        var landmark = sites.FirstOrDefault(site => site.Id == siteId);
        var destinations = berth != null ? [caravan.Mode == "ship" ? berth.Water : berth.Land] :
            landmark != null ? SiteCell(landmark).ImmediateNeighbors().OrderBy(hex => hex.DistanceTo(origin)).ToArray() :
                new[] { target };
        var mode = caravan.Mode;
        var radii = new Dictionary<HexCoordinates, float>();
        HashSet<HexCoordinates> corridor = null;
        bool weighClearance = mode == "land";
        foreach (var goal in destinations)
        {
            if (goal == origin) return "The caravan is already there.";
            if (!VoyageEdge(mode, goal, goal)) continue;
            var path = FindCourse(goal, 9000);
            if (path == null && mode == "land")
            {
                // Very costly detours can exhaust the search in dense regions.
                // Find a connected centerline, then keep the same footprint
                // costs in a corridor broad enough to find a clearer approach.
                weighClearance = false;
                var centerline = FindCourse(goal, 9000);
                weighClearance = true;
                if (centerline != null)
                {
                    corridor = centerline.SelectMany(cell => WagonFootprintOffsets.Select(offset =>
                        new HexCoordinates(cell.X + offset.X, cell.Z + offset.Z))).ToHashSet();
                    path = FindCourse(goal, corridor.Count);
                    corridor = null;
                }
            }
            if (path == null) continue;
            var result = caravan.SetRoute(path.Where((hex, index) => index != 0 || hex != origin).ToArray(), clock, VoyageEdge);
            return AnnounceSuccess(result, crew.HasDriver ? "Ida takes the helm and follows the plotted course." :
                "You take the helm and follow the plotted course.");
        }
        return mode == "ship" ? "There is no connected channel to that waypoint." : "There is no safe wagon route to that waypoint.";

        List<HexCoordinates> FindCourse(HexCoordinates goal, int budget)
        {
            search.Reset();
            return PathFinder<HexCoordinates>.ShortestPathToTarget(origin, goal, hex => hex.DistanceTo(goal) * .75f,
                EdgesForCaravan, hex => hex != goal, search, budget, returnPathToClosestNode: false);
        }

        IEnumerable<PathFinder<HexCoordinates>.Edge> EdgesForCaravan(HexCoordinates from)
        {
            foreach (var next in from.ImmediateNeighbors())
                if ((corridor == null || corridor.Contains(next)) && VoyageEdge(mode, from, next))
                {
                    float walk = mode == "ship" ? 1 : (Paved(next) ? .76f : 1) +
                        Math.Abs(Tile(from).Height - Tile(next).Height) * 1.8f +
                        (weighClearance ? 35 * WagonClearance(from, next, radii) : 0);
                    yield return new() { Value = next, Distance = walk };
                }
        }
    }

    string HaltCaravan()
    {
        caravan.Stop();
        return "";
    }

    HexCoordinates? DisembarkCell()
    {
        if (!caravan.Aboard || caravan.Travelling || caravan.Cell is not { } at) return null;
        if (caravan.Mode == "ship" && NearbyLanding() is { } berth && WalkableGround(berth.Land)) return berth.Land;
        return at.ImmediateNeighbors().Where(hex => WalkableGround(hex) && Tile(hex).Biome >= 2 &&
                (caravan.Mode == "land" || Tile(hex).Height <= .56f))
            .OrderBy(hex => Math.Abs(Tile(hex).Height - Math.Max(0, Tile(at).Height)))
            .Select(hex => (HexCoordinates?)hex).FirstOrDefault();
    }

    string LeaveCaravan()
    {
        if (refit != null || DisembarkCell() is not { } at) return "Stop beside an open bank or road before stepping off.";
        var failure = caravan.Leave();
        if (failure.Length != 0) return failure;
        Interrupt();
        ResetDeck();
        position = at.Center();
        return "";
    }

    void AdvanceVoyage(float dt, Vector2 input)
    {
        var beforeCell = caravan.Cell;
        bool travelling = caravan.Travelling;
        string update = caravan.Advance(clock, VoyageEdge);
        ContinueRefit();
        if (update.Length != 0) Announce(update);
        if (caravan.Aboard && caravan.Cell is { } at)
        {
            position = at.Center();
            if (travelling && !caravan.Travelling && update.Length == 0)
            {
                if (NearbyLanding() is { } berth) crew.Discover(berth.Id);
                Announce("The caravan has arrived.");
            }
            if (dt > 0) TickDeck(dt, input);
        }
        if (!caravan.Aboard && caravan.Cell is { } end && beforeCell != end && PlayerHex == end)
        {
            var clear = end.ImmediateNeighbors().Where(WalkableGround).Select(hex => (HexCoordinates?)hex).FirstOrDefault();
            if (clear is { } adjacent) position = adjacent.Center();
        }
    }

    static bool TryDeckCell(string id, out Vector2 cell)
    {
        cell = default;
        var parts = id?.Split('/', 2) ?? [];
        if (parts.Length != 2 || !int.TryParse(parts[0], out int x) || !int.TryParse(parts[1], out int z) ||
            x is < -1 or > 1 || z is < -2 or > 2) return false;
        cell = new(x, z);
        return true;
    }

    static bool DeckOpen(Vector2 cell) => cell.X is >= -1 and <= 1 && cell.Y is >= -2 and <= 2 &&
        SoloCaravan.Fixtures.All(fixture => fixture.Walkable || fixture.X != cell.X || fixture.Z != cell.Y);
    static IEnumerable<Vector2> DeckEdges(Vector2 cell)
    {
        foreach (var step in new Vector2[] { Vector2.UnitX, -Vector2.UnitX, Vector2.UnitY, -Vector2.UnitY })
            if (DeckOpen(cell + step)) yield return cell + step;
    }

    Vector2 DeckCell => new(caravan.DeckX, caravan.DeckZ);
    bool AtFixture(string kind) => caravan.AtFixture(kind);

    void ResetDeck()
    {
        deckOffset = deckDestination = DeckCell;
        pendingFixture = null;
        deckRoute.Clear();
        deckFacing = deckSpeed = 0;
    }

    SoloDeckSave SaveDeck() => !caravan.Aboard ? null : new(deckOffset.X, deckOffset.Y, deckFacing,
        (int)deckDestination.X, (int)deckDestination.Y,
        deckRoute.SelectMany(cell => new[] { (int)cell.X, (int)cell.Y }).ToArray(), pendingFixture);

    void RestoreDeck(SoloDeckSave saved)
    {
        ResetDeck();
        if (!caravan.Aboard || saved == null || !float.IsFinite(saved.X) || !float.IsFinite(saved.Z) ||
            !float.IsFinite(saved.Facing) || saved.Route == null || saved.Route.Length > 30 || saved.Route.Length % 2 != 0) return;
        var destination = new Vector2(saved.ToX, saved.ToZ);
        var start = DeckCell;
        var offset = new Vector2(saved.X, saved.Z);
        if (!DeckOpen(destination) || Math.Abs(destination.X - start.X) + Math.Abs(destination.Y - start.Y) > 1 ||
            Vector2.Clamp(offset, Vector2.Min(start, destination), Vector2.Max(start, destination)) != offset) return;
        var next = destination;
        var remaining = new Queue<Vector2>();
        for (int i = 0; i < saved.Route.Length; i += 2)
        {
            var cell = new Vector2(saved.Route[i], saved.Route[i + 1]);
            if (!DeckEdges(next).Contains(cell)) return;
            next = cell;
            remaining.Enqueue(cell);
        }
        deckOffset = offset;
        deckDestination = destination;
        deckFacing = Math.Clamp(saved.Facing, -MathF.PI, MathF.PI);
        deckRoute = remaining;
        if (SoloCaravan.Fixtures.Any(fixture => fixture.Kind == saved.Fixture &&
            Math.Abs(next.X - fixture.X) + Math.Abs(next.Y - fixture.Z) <= 1)) pendingFixture = saved.Fixture;
    }

    string StartDeckWalk(Vector2 destination, string fixture = null)
    {
        if (!DeckOpen(destination)) return "That space is occupied.";
        var from = deckDestination;
        var trail = new Dictionary<Vector2, Vector2> { [from] = from };
        var queue = new Queue<Vector2>();
        queue.Enqueue(from);
        while (queue.TryDequeue(out var next) && !trail.ContainsKey(destination))
        {
            foreach (var adjacent in DeckEdges(next))
            {
                if (!trail.TryAdd(adjacent, next)) continue;
                queue.Enqueue(adjacent);
            }
        }
        if (!trail.ContainsKey(destination)) return "That part of the cabin is out of reach.";
        var routeInside = new Stack<Vector2>();
        for (var cell = destination; cell != from; cell = trail[cell]) routeInside.Push(cell);
        deckRoute = new(routeInside);
        pendingFixture = fixture;
        if (routeInside.Count > 0 || deckOffset != deckDestination)
        {
            if (caravan.Travelling && !crew.HasDriver) caravan.Stop();
            station = null;
            work.Cancel();
        }
        else OpenFixture();
        return "";
    }

    string WalkToFixture(string id)
    {
        var fixture = SoloCaravan.Fixtures.FirstOrDefault(fixture => fixture.Kind == id);
        if (fixture == null) return "Choose a fixture in the cabin.";
        var position = new Vector2(fixture.X, fixture.Z);
        var nearest = fixture.Walkable ? position : DeckEdges(position)
            .OrderBy(cell => Vector2.DistanceSquared(cell, DeckCell)).First();
        return StartDeckWalk(nearest, id);
    }

    void OpenFixture()
    {
        if (pendingFixture == null) return;
        crew.Close();
        string fixture = pendingFixture;
        pendingFixture = null;
        if (!AtFixture(fixture) || caravan.Cell is not { } at) return;
        string title = fixture switch
        {
            "bed" => "Sleeping berth", "storage" => "Cargo chests", "galley" => "Galley",
            "chart" => "Chart table", _ => "Helm",
        };
        station = new(fixture, title, at.X, at.Z);
    }

    void TickDeck(float dt, Vector2 input)
    {
        if (input.LengthSquared() > .002f)
        {
            deckRoute.Clear();
            pendingFixture = null;
            if (station != null || work.Current.HasValue) { station = null; work.Cancel(); }
            if (!crew.HasDriver && caravan.Travelling) caravan.Stop();
            if (deckDestination == deckOffset)
            {
                float angle = caravan.Facing;
                float x = input.X * MathF.Cos(angle) - input.Y * MathF.Sin(angle);
                float z = input.X * MathF.Sin(angle) + input.Y * MathF.Cos(angle);
                var step = Math.Abs(x) > Math.Abs(z) ? new Vector2(Math.Sign(x), 0) : new(0, Math.Sign(z));
                if (DeckOpen(DeckCell + step)) deckDestination = DeckCell + step;
            }
        }
        else if (deckDestination == deckOffset && deckRoute.TryDequeue(out var step))
            deckDestination = step;

        var delta = deckDestination - deckOffset;
        deckSpeed = 0;
        if (delta != Vector2.Zero)
        {
            float distance = delta.Length();
            float travel = dt * 2.5f;
            deckFacing = MathF.Atan2(delta.X, delta.Y);
            deckSpeed = Math.Min(distance, travel) / dt;
            deckOffset = distance <= travel ? deckDestination : deckOffset + delta * (travel / distance);
            if (deckOffset == deckDestination && !caravan.SetDeck((int)deckDestination.X, (int)deckDestination.Y)) ResetDeck();
        }
        if (deckOffset == deckDestination && deckRoute.Count == 0) OpenFixture();
    }

    string CargoTransfer(string id, int amount)
    {
        if (station?.Kind != "storage" || !AtFixture("storage")) return "Open the cargo chests.";
        var fields = id?.Split('/', 2) ?? [];
        if (fields.Length != 2 || fields[0] is not ("in" or "out") || !int.TryParse(fields[1], out int item))
            return "Choose a stack and quantity.";
        return caravan.Transfer(pack, item, amount, fields[0] == "in");
    }

    string RestOnDeck()
    {
        if (station?.Kind != "bed" || !AtFixture("bed")) return "Use the sleeping berth.";
        if (work.Current.HasValue) return "Finish your current activity first.";
        work.Start(new("caravan-rest", PlayerHex, null), clock, 5.5);
        return "";
    }

    string CastDeckLine()
    {
        if (caravan.Mode != "ship" || caravan.Travelling || refit != null || !AtFixture("helm"))
            return "Stop the ship and reach the stern rail before fishing.";
        if (work.Current.HasValue) return "Finish your current activity first.";
        if (Tile(PlayerHex).Height > -.18f || pack.Count(Reeds) == 0 || pack.RoomFor(SoloCatalog.RiverFish) == 0)
            return "Bring reeds and a spare pocket to a deeper reach.";
        work.Start(new("caravan-fish", PlayerHex, null), clock, 3.1);
        return "";
    }

    bool FinishVoyageWork(ActionOrder order)
    {
        switch (order.Kind)
        {
            case "caravan-rest":
                if (AtFixture("bed")) { stamina = MaxStamina; Announce("You wake rested in your own berth."); }
                return true;
            case "caravan-fish":
                if (caravan.Aboard && caravan.Mode == "ship" && !caravan.Travelling && AtFixture("helm") &&
                    pack.RoomFor(SoloCatalog.RiverFish) > 0 && pack.Remove(Reeds, 1))
                {
                    pack.AddPartial(SoloCatalog.RiverFish, 1);
                    Award("foraging", 26);
                    Announce("You bring a river fish aboard.");
                }
                return true;
            default: return false;
        }
    }
}
