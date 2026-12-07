using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record Save(int Version, float X, float Z, int Timber, int Rush, bool Rope, bool Built, bool GuardDown, bool Bell,
    int Hp, SavedWorld World = null, SavedEncounter Combat = null, uint CombatSeed = 0, SavedTalkCheck[] TalkChecks = null,
    SavedResidents Residents = null, SavedResidentClock ResidentClock = null, int SharedSpellSlots = DndEncounter.MaxSpellSlots,
    SavedCraftJob[] CraftJobs = null, SavedOpeningTown Town = null, SavedSentinelParley Aldric = null, SavedCampaign Campaign = null,
    SavedValeLife ValeLife = null, SavedValeFate Fate = null, SavedCombatTraining Training = null, SavedLivingVale LivingVale = null,
    SavedRoom Room = null, SavedThreatSupport ThreatSupport = null);
[JsonSerializable(typeof(Save))]
internal partial class SaveContext : JsonSerializerContext { }

public sealed partial class Journey
{
    readonly Navigator nav = new();
    readonly BitCraft.WasdDirection wasd = new();
    readonly BitCraft.PlayerActionState<WorkTarget> workAction = new();
    List<Vector2> route = [];
    int next, residentApproachRetries;
    WorkTarget? arrivalAction;
    WorkTarget? activeWork => workAction.Current;
    double simulationTime;
    float strike, roll, rollLock, enemyFlash;
    const float ShinDepth = .22f;
    const float WadePace = 3.35f;
    const float RunPace = 4.6f;
    const float SprintPace = 5.2f;
    Vector2 rollDirection;
    readonly Queue<string> notices = new();

    public Vector2 Player { get; private set; } = Vale.Arrival;
    public Vector2 Guard { get; private set; } = new(9.4f, -2);
    public float Facing { get; private set; } = 0.6f;
    public float Speed { get; private set; }
    public float WaterDepth => IsIndoors ? 0 : Vale.WaterDepth(Player, Built);
    public int Timber => Count(Item.Wood);
    public int Rush => Count(Item.Reeds);
    public bool Rope => Count(Item.Rope) > 0;
    public bool Built { get; private set; }
    public bool Bell { get; private set; }
    public int Hp { get; private set; } = DndEncounter.PlayerMaxHp;
    public int GuardHp { get; private set; } = DndEncounter.SentinelMaxHp;
    public bool Dirty { get; private set; }
    public float WorkFraction
    {
        get
        {
            float fraction = workAction.Progress(simulationTime);
            if (activeWork is { Kind: ActionKind.Build } build && GetPlacement(build.Id) is { } site)
                return (site.WorkDone + fraction) / site.Recipe.ConstructionActions;
            if (activeWork is { Kind: ActionKind.Craft } craft && CraftJobFor(craft.Id) is { } job)
                return (job.Progress + fraction) / job.Required(CraftSteps(Recipes[craft.Id]));
            return fraction;
        }
    }
    public int Work => activeWork is WorkTarget target ? target.Kind == ActionKind.Site ? target.Id : 6 + (int)target.Kind : -1;
    internal int WorkSubject => activeWork?.Id ?? -1;
    internal string WorkLabel => activeWork is WorkTarget target ? target.Kind switch
    {
        ActionKind.Gather => "Gathering " + ItemNames[(int)GetNode(target.Id).Output].ToLowerInvariant(),
        ActionKind.Craft => "Crafting " + ItemNames[(int)Recipes[target.Id].Output.Value].ToLowerInvariant(),
        ActionKind.Build => "Building " + GetPlacement(target.Id).Recipe.Name.ToLowerInvariant(),
        _ => "",
    } : "";
    public float Strike => strike;
    public float Roll => roll;
    public int GuardPhase => enemyFlash > 0 ? 2 : battle is { Outcome: DndOutcome.Ongoing, Turn: DndSide.Sentinel } && !CombatMoving ? 1 : 0;
    public int Planned => CombatLocked ? combatPath.Count + (combatStep.HasValue ? 1 : 0) : route.Count - next;
    public Vector2 Destination => CombatLocked ? CombatDestination : Planned > 0 ? route[^1] : Player;
    internal double[] TravelRoute()
    {
        if (CombatLocked || IsIndoors || next >= route.Count) return [];
        var points = new double[(route.Count - next) * 2];
        for (int i = next, j = 0; i < route.Count; i++)
        {
            points[j++] = route[i].X;
            points[j++] = route[i].Y;
        }
        return points;
    }
    float WorkDuration(WorkTarget target) => target.Kind switch
    {
        ActionKind.Site => target.Id is 3 or LampSite or WagonSite ? 1.2f : .65f,
        ActionKind.Gather => GatherDuration(GetNode(target.Id)),
        ActionKind.Uproot => Count(Item.Hatchet) > 0 ? .95f : 1.35f,
        ActionKind.Craft => .85f / CraftSteps(Recipes[target.Id]),
        ActionKind.Build => 2.35f / GetPlacement(target.Id).Recipe.ConstructionActions,
        _ => 1.5f,
    };
    void Say(string kind, string message) => notices.Enqueue(kind + "|" + message);
    public string ReadNotice() => notices.TryDequeue(out string message) ? message : "";
    public string Objective => !Bell && Built ? FordObjectiveTitle(ObjectiveSite) : ObjectiveSite switch
    {
        NoticeSite => "Read the Westbank notice",
        0 => "Gather stormfall timber",
        1 => "Cut rushes from the riverbank",
        2 when FerryRopeJobExists => "Resume braiding rope",
        2 => "Braid a rope by hand",
        3 => "Repair the crossing",
        WagonSite => "Trade work for the carters’ rope",
        4 when AwaitingCoda => "Attend Bell Night",
        4 => "Ring the Rillford bell",
        WaystationSite when CurrentRoom == WaystationRoom => "Record the crossing in the ledger",
        WaystationSite when IsIndoors => "Leave shelter for the waystation",
        WaystationSite => "Enter Rillford waystation",
        _ => town.WaystationReached ? CampaignObjectiveTitle(ObjectiveSite) : "The grain road is open",
    };
    public int ObjectiveSite => Bell ? (town.WaystationReached ? CampaignObjectiveSite : WaystationSite) : Built ? FordObjectiveSite :
        !town.Briefed && Timber == 0 && Rush == 0 && !Rope ? NoticeSite :
        Timber == 0 ? 0 : Rope ? 3 :
        Rush > 0 || FerryRopeJobExists ? 2 :
        WagonCanSupplyRope ? WagonSite : 1;
    void CancelRoute()
    {
        route.Clear();
        next = 0;
        if (arrivalAction is { Kind: ActionKind.Craft }) WorldRevision++;
        arrivalAction = null;
        volunteerApproach = null;
        freightRouteRetryAt = 0;
        freightRouteNotice = false;
    }
    public void Cancel()
    {
        CancelRoute();
        workAction.Cancel();
        repeatHarvest = false;
        requestedCrafts = 0;
        Speed = 0;
    }
    public bool Go(float x, float z)
    {
        if (CombatLocked) return PlanCombatMove(x, z);
        Cancel();
        if (!float.IsFinite(x) || !float.IsFinite(z) || MathF.Abs(x) > 21 || MathF.Abs(z) > 14) return false;
        var destination = new Vector2(x, z);
        if (IsIndoors)
        {
            route = InteriorRoute(destination);
            return route.Count > 0;
        }
        route = nav.Route(Player, destination, Built, TravelBlocks);
        if (route.Count == 0)
            Say("hint", Vale.WaterDepth(destination, Built) > Vale.MaxWadeDepth
                ? "The current is too deep here. Stay in the shallows or use the crossing."
                : "That hex is blocked. Choose open ground or try the crossing.");
        return route.Count > 0;
    }
    public int Nearest()
    {
        if (IsIndoors) return -1;
        int best = -1; float closest = float.MaxValue;
        for (int i = 0; i < Vale.Sites.Length; i++)
        {
            if (i >= NoticeSite && !CanUseTownSite(i)) continue;
            var at = ResidentPosition(i);
            var d = Vector2.Distance(Player, at);
            if (d < closest && Vale.InReach(Player, at, Vale.Sites[i].Reach, Built, Blocks)) { best = i; closest = d; }
        }
        return best;
    }
    public bool CanReachSite(int site) => !IsIndoors && site >= 0 && site < Vale.Sites.Length &&
        Vale.InReach(Player, ResidentPosition(site), Vale.Sites[site].Reach, Built, Blocks);
    public string BenchRestriction => PublicBenchOpen ? "" : WestbankBenchClosedReason;
    string CrossingRepairBlock() => (Timber > 0, Rope) switch
    {
        (false, false) => "Bring one timber and one braided rope to repair the crossing.",
        (true, false) => "Bring one braided rope to repair the crossing.",
        (false, true) => "Bring one timber to repair the crossing.",
        _ => null,
    };
    public void Visit(int i)
    {
        if (CombatLocked || i < 0 || i >= Vale.Sites.Length) return;
        if (HeldResidentSite >= 0) { Say("hint", "Release your hold first."); return; }
        if (i == 2 && !PublicBenchOpen)
        {
            Say("hint", BenchRestriction);
            return;
        }
        if (i == 3 && !Built && CrossingRepairBlock() is { } missing)
        {
            Say("hint", missing);
            return;
        }
        if (IsIndoors)
        {
            if (CurrentRoom == WaystationRoom && i == WaystationSite) UseRoomAction(LedgerRoomAction);
            else ApproachRoomAction(RoomStands.Length + i, 0);
            return;
        }
        var s = Vale.Sites[i];
        var target = new WorkTarget(ActionKind.Site, i);
        if (IsResident(i))
        {
            residentApproachRetries = 2;
            ApproachResident(target);
            return;
        }
        // Prefer the dressed approach at a landmark, then fall back to any open neighboring hex.
        if (!Vale.InReach(Player, s.At, s.Reach, Built, Blocks)
            && Vale.InReach(s.Approach, s.At, s.Reach, Built, Blocks)
            && RouteTo(target, nav.Route(Player, s.Approach, Built, Blocks))) return;
        Approach(target, s.At, s.Reach);
    }
    void ApproachResident(WorkTarget target)
    {
        var site = Vale.Sites[target.Id];
        var at = ResidentPosition(target.Id);
        var approach = at + (site.Approach - site.At);
        if (!Vale.InReach(Player, at, site.Reach, Built, Blocks)
            && Vale.InReach(approach, at, site.Reach, Built, Blocks)
            && RouteTo(target, nav.Route(Player, approach, Built, Blocks))) return;
        Approach(target, at, site.Reach);
    }
    bool RouteTo(WorkTarget target, List<Vector2> path)
    {
        if (path.Count == 0) return false;
        Cancel();
        route = path;
        arrivalAction = target;
        if (target.Kind == ActionKind.Craft) WorldRevision++;
        return true;
    }
    void Approach(WorkTarget target, Vector2 at, float reach)
    {
        if (HeldResidentSite >= 0)
        {
            Say("hint", "Release your hold first.");
            return;
        }
        Cancel();
        if (Vale.InReach(Player, at, reach, Built, Blocks)) { Begin(target); return; }
        if (!RouteTo(target, nav.Approach(Player, at, reach, Built, Blocks)))
            Say("hint", "You cannot reach that from here.");
    }
    public void Interact()
    {
        if (CombatLocked) return;
        if (IsIndoors)
        {
            int action = NearRoomAction();
            if (action >= 0) UseRoomAction(action);
            return;
        }
        var site = Nearest();
        var node = GetNode(NearNode());
        var placed = GetPlacement(NearPlacement());
        var nearest = site < 0 ? float.PositiveInfinity : Vector2.DistanceSquared(Player, ResidentPosition(site));
        if (node != null && Vector2.DistanceSquared(Player, node.At) < nearest
            && (placed == null || Vector2.DistanceSquared(Player, node.At) <= Vector2.DistanceSquared(Player, placed.At)))
            HarvestNode(node.Id);
        else if (placed != null && Vector2.DistanceSquared(Player, placed.At) < nearest)
            VisitPlacement(placed.Id);
        else if (site >= 0) Visit(site);
        else Say("hint", "Approach an object, or select it to walk there.");
    }
    void StartWork(WorkTarget target, Vector2 at, double? previousEnd = null)
    {
        var look = at - Player;
        if (look.LengthSquared() > .001f) Facing = MathF.Atan2(look.X, look.Y);
        workAction.Start(target, previousEnd ?? simulationTime, WorkDuration(target));
        craftContactStage = 0;
        Speed = 0;
    }
    void Begin(WorkTarget target)
    {
        switch (target.Kind)
        {
            case ActionKind.ResidentGrapple: CompleteResidentGrapple(target.Id); break;
            case ActionKind.Door: EnterDoor(target.Id); break;
            case ActionKind.Room: DoRoomAction(target.Id); break;
            case ActionKind.WestbankRestitution: SettleWestbankRestitution(target.Id); break;
            case ActionKind.Site:
                var s = Vale.Sites[target.Id];
                if (Vale.InReach(Player, ResidentPosition(target.Id), s.Reach + .02f, Built, Blocks)) BeginSite(target.Id);
                else if (IsResident(target.Id))
                {
                    if (residentApproachRetries > 0)
                    {
                        residentApproachRetries--;
                        ApproachResident(target);
                    }
                    else Say("hint", $"{s.Name} has moved on. Approach again when they stop.");
                }
                break;
            case ActionKind.Gather:
            case ActionKind.Uproot:
                var node = GetNode(target.Id);
                if (node != null && Vale.InReach(Player, node.At, node.Reach + .02f, Built, Blocks)) StartGather(node, target);
                break;
            case ActionKind.Craft:
                BeginCraft(target, requestedCrafts);
                break;
            case ActionKind.Placed:
            case ActionKind.ManagePlacement:
                var structure = GetPlacement(target.Id);
                if (CanUse(structure)) UseStructure(structure, target.Kind == ActionKind.ManagePlacement);
                break;
            case ActionKind.Loot:
                TakeLoot(target.Id);
                break;
        }
    }
    void BeginSite(int i)
    {
        if (i == LivingMarketSite)
        {
            Say("market", "");
            return;
        }
        if (BeginLifeSite(i) || BeginFateShrine(i) || BeginCombatTrainingSite(i)) return;
        if (i == 5 && ReturnOarRing(i)) return;
        if (i is FloodPostSite or WatchwordSite)
        {
            ReadFloodWatch(i);
            return;
        }
        if (i >= NoticeSite)
        {
            BeginTownSite(i);
            return;
        }
        if (i is 5 or 6)
        {
            var condition = ResidentCondition(i);
            if (condition != "well")
            {
                Say("hint", condition == "dead" ? $"{Vale.Sites[i].Name} is dead." : $"{Vale.Sites[i].Name} is unconscious.");
                return;
            }
            if (!SocialResident(i).Hostile) MarkTownBriefed();
            var toward = ResidentPosition(i) - Player;
            Facing = MathF.Atan2(toward.X, toward.Y);
            Speak(i, i == 5 ? "Torren" : "Mara Venn", ResidentCrossingAdvice(i), "");
            return;
        }
        if (i == 2 && (!PublicBenchOpen || ObjectiveSite != 2))
        {
            if (PublicBenchOpen) Say("recipes", "");
            else Say("hint", BenchRestriction);
            return;
        }
        var text = i switch
        {
            0 when Timber > 0 || Built => "There is more timber at the marked stands and driftwood piles.",
            1 when Rush > 0 || Rope || Built => "Look along the banks for more bundles of rushes.",
            2 when Rush == 0 && !FerryRopeJobExists => "The ferryman braids his rope from river rushes.",
            3 when Built => "The timbers hold. Rillford lies across the river.",
            3 => CrossingRepairBlock() ?? "",
            4 when !Built => "Repair the crossing to reopen the road.",
            4 when SentinelBlocksPassage => "Sir Aldric bars the road. The old flood post records the words that release him.",
            4 when Bell => "The bell carries across the Vale.",
            _ => ""
        };
        if (text.Length > 0) { Say("hint", text); return; }
        if (i == 2)
        {
            BeginCraft(new(ActionKind.Craft, RecipeId("rope")), 1);
            return;
        }
        StartWork(new(ActionKind.Site, i), Vale.Sites[i].At);
    }
    internal string ResidentCrossingAdvice(int site)
    {
        if (site == 6)
        {
            if (Bell) return "That’s the bell. I can send word to the carters. Three wagons of grain, and room for the miller’s boy.";
            if (Built) return SentinelBlocksPassage
                ? "The deck held. The carters are waiting for the bell, but that guard is still on the road."
                : "I can see the rope on the far belfry. Ring it and the carters will know it’s safe.";
            if (SocialResident(5).Dead)
                return "Torren can’t tend the ferry now. The span still needs timber and rope. Read the notice if you need to know where to start.";
            if (!PublicBenchOpen && !Rope)
                return "The bench stays closed while the complaint stands. You can braid rushes by hand, or earn the carters’ spare rope by freeing their wagon.";
            return "Three grain carts on my ledger. All three stranded. Torren knows what the river left us for a new span.";
        }
        if (site != 5) return "";
        if (Bell) return "Hear that? The grain carts can cross before sundown.";
        if (Built) return SentinelBlocksPassage
            ? "Aldric wore that mail on the old road. Read his oath at the flood post before you put a blade to it."
            : "Give the bell a pull. They’re waiting for us upriver.";
        if (Timber == 0) return "There’s sound timber on the track behind my house.";
        if (Rope) return "Good rope. Lash the timbers to the posts on this bank.";
        if (FerryRopeJobExists)
            return PublicBenchOpen ? "Your rope is started. Pick up where you left off at my bench." :
                "You already started that rope. Finish it by hand. My bench stays closed while the complaint stands.";
        if (Rush > 0) return PublicBenchOpen ? "My bench is by the house. Twist those rushes tight." :
            "The bench stays closed while the complaint stands. You can still twist those rushes by hand, away from my tools.";
        if (WagonCanSupplyRope)
            return "You’ve got two stones. The carters can use those for chocks, and they’ll give you a rope. Otherwise, cut rushes south of my boat.";
        return "Cut the rushes south of my boat. The flood spared a good stand.";
    }

    void Speak(int site, string name, string line, string clip) => Say("talk", $"{name}: {line}|{site}|{clip}");
    void Complete(WorkTarget target, double scheduledEnd)
    {
        switch (target.Kind)
        {
            case ActionKind.Gather:
            case ActionKind.Uproot: CompleteHarvest(target, scheduledEnd); return;
            case ActionKind.Craft: CompleteCraft(target, scheduledEnd); return;
            case ActionKind.Build: CompleteConstruction(target.Id, scheduledEnd); return;
            case ActionKind.Placed:
                if (!ShortRest()) Say("hint", ShortRestBlock());
                return;
        }
        if (target.Id >= NoticeSite)
        {
            CompleteTownSite(target.Id);
            return;
        }
        MarkTownBriefed();
        switch (target.Id)
        {
            case 0: Add(Item.Wood, 1); Say("wood", "+1 Timber" + Award(Item.Wood, 1)); break;
            case 1: Add(Item.Reeds, 1); Say("rush", "+1 Rushes" + Award(Item.Reeds, 1)); break;
            case 3:
                if (Built) return;
                if (CrossingRepairBlock() is { } missing)
                {
                    Say("hint", missing);
                    return;
                }
                Add(Item.Wood, -1);
                Add(Item.Rope, -1);
                Built = true;
                RememberWriting("memory-first-knot");
                Say("build", "");
                Say("story", "reed-bridge-ready");
                break;
            case 4:
                Bell = true;
                Say("bell", "");
                Say("story", "reed-bell-rings");
                break;
        }
        Changed();
    }
    public void Attack() => CombatCommand("attack");
    public void Dodge()
    {
        if (CombatLocked) { CombatCommand("dodge"); return; }
        if (IsIndoors || HeldResidentSite >= 0 || rollLock > 0 || activeWork != null) return;
        if (WaterDepth >= ShinDepth) return;
        CancelRoute(); roll = .29f; rollLock = .95f; rollDirection = new(MathF.Sin(Facing), MathF.Cos(Facing)); Say("roll", "");
    }
    bool Move(Vector2 delta)
    {
        if (TryMove(Player + delta)) return true;
        bool moved = delta.X != 0 && TryMove(Player + new Vector2(delta.X, 0));
        if (delta.Y != 0 && TryMove(Player + new Vector2(0, delta.Y))) moved = true;
        return moved;
    }
    bool TryMove(Vector2 destination)
    {
        if (!Walkable(destination) || !CanMoveWithHold(destination)) return false;
        MoveHeldResident(destination - Player);
        Player = destination;
        return true;
    }
    bool Walkable(Vector2 p) => IsIndoors ? RoomSegment(Player, p) : Vale.Segment(Player, p, Built, TravelBlocks);
    public void ReleaseMovement() => wasd.Reset();

    public void Tick(float elapsed, float x, float z, bool sprint, int speakingTo = -1)
    {
        if (!float.IsFinite(elapsed) || !float.IsFinite(x) || !float.IsFinite(z)) return;
        var dt = Math.Clamp(elapsed, 0, .18f);
        while (dt > 0) { var slice = Math.Min(dt, 1f / 60); TickOne(slice, new(x, z), sprint, speakingTo); dt -= slice; }
    }
    void TickOne(float dt, Vector2 keys, bool sprint, int speakingTo)
    {
        simulationTime += dt;
        strike = Math.Max(0, strike - dt);
        enemyFlash = Math.Max(0, enemyFlash - dt);
        if (CombatLocked)
        {
            ReleaseMovement();
            TickEncounter(dt);
            TickWorld(dt);
            if (combatResidentSite >= 0) TickResidents(dt, combatResidentSite, onlyRetreat: true);
            return;
        }
        int originRoom = CurrentRoom;
        if (!IsIndoors) TickReleasedSentinel(dt);
        var before = Player;
        float depth = WaterDepth;
        var current = IsIndoors ? Vector2.Zero : Vale.WadingCurrent(Player, depth);
        bool walking = true;
        rollLock = Math.Max(0, rollLock - dt);
        if (roll > 0 && depth >= ShinDepth) roll = 0;
        bool manualIntent = keys.LengthSquared() > .001f;
        if (!manualIntent && roll <= 0) RefreshVolunteerApproach();
        if (!manualIntent || roll > 0) ReleaseMovement();
        if (roll > 0)
        {
            roll = Math.Max(0, roll - dt);
            var velocity = rollDirection * (7.1f * Vale.SpeedFactor(Player, rollDirection, Built) * TravelerMovementScale);
            Move((velocity + current) * dt);
        }
        else if (manualIntent)
        {
            // Manual intent takes over before we test whether the next step is walkable.
            if (!wasd.IsMoving || Planned > 0 || activeWork.HasValue) Cancel();
            var direction = wasd.Steer(Vector2.Normalize(keys), dt);
            float strength = direction.Length();
            var heading = strength > .001f ? direction / strength : Vector2.Zero;
            if (heading != Vector2.Zero) Facing = MathF.Atan2(heading.X, heading.Y);
            float speed = TravelSpeed(heading, depth, sprint);
            Move((direction * speed + current) * dt);
        }
        else if (activeWork is WorkTarget work)
        {
            walking = false;
            if (work.Kind == ActionKind.Craft) TickCraftContacts(work.Id);
            if (workAction.Due(simulationTime) && workAction.TryConsume(work, simulationTime)) Complete(work, workAction.ScheduledEnd);
        }
        else if (next < route.Count)
        {
            var delta = route[next] - Player; var len = delta.Length();
            if (len > .001f)
            {
                var d = delta / len;
                Facing = MathF.Atan2(d.X, d.Y);
                // Keep the chosen route, leaning against sideways flow and gaining pace downstream.
                float speed = TravelSpeed(d, depth, sprint) + Vector2.Dot(current, d);
                var step = d * Math.Min(speed * dt, len);
                if (Move(step)) freightRouteRetryAt = 0;
                else if (HeldResidentSite >= 0)
                {
                    CancelRoute();
                    Say("hint", "There isn’t room for both of you. Choose open ground or release your hold.");
                }
                else if (FreightAt(Player + step)) WaitForFreightRoute();
            }
            if (next < route.Count && Vector2.DistanceSquared(Player, route[next]) < .000004f) next++;
            if (next >= route.Count && volunteerApproach == null)
            {
                var target = arrivalAction; CancelRoute();
                if (target.HasValue) Begin(target.Value);
            }
        }
        else
        {
            walking = false;
            if (strike == 0 && current != Vector2.Zero) Move(current * (.3f * dt));
        }
        if (CurrentRoom != originRoom) return;
        float distance = Vector2.Distance(before, Player);
        Speed = walking ? distance / dt : 0;
        if (distance > .01f * dt) Dirty = true;
        TickWorld(dt);
        TickResidents(dt, speakingTo);
        TickResidentHold();
        TickSupporter(dt);
        if (!IsIndoors) StartEncounter();
    }
    float TravelSpeed(Vector2 heading, float depth, bool sprint)
    {
        if (IsIndoors) return 2.8f * TravelerMovementScale;
        var wet = Math.Clamp((depth - .05f) / (ShinDepth - .05f), 0, 1);
        bool holding = HeldResidentSite >= 0;
        float pace = float.Lerp(sprint && !holding ? SprintPace : RunPace, WadePace, wet * wet * (3 - 2 * wet));
        return pace * Vale.SpeedFactor(Player, heading, Built) * TravelerMovementScale * (holding ? .5f : 1);
    }
    public bool WaitAtLivingMarket(bool untilOpen = false)
    {
        if (!NearLivingMarket || CombatLocked || HeldResidentSite >= 0) return false;
        double hours = 1;
        if (untilOpen)
        {
            int minute = LivingMinute % MinutesPerDay;
            if (StallIsOpen(minute)) return false;
            double opening = MarketOpening / 60d + (minute >= MarketClosing ? 24 : 0);
            hours = opening - ResidentTimeHours % 24 + .00001;
        }
        Cancel();
        AdvanceWorldTime(hours);
        Changed();
        return true;
    }

    public string SaveGame()
    {
        Dirty = false;
        var outdoor = SavePosition;
        return JsonSerializer.Serialize(new Save(9, outdoor.X, outdoor.Y, Timber, Rush, Rope, Built, GuardHp == 0, Bell, Hp, SaveWorld(),
            SaveEncounter(), combatSeed, talkChecks.Select(pair => new SavedTalkCheck(pair.Key, pair.Value)).ToArray(),
            CaptureResidents(), CaptureResidentClock(), SharedSpellSlots, SaveCrafts(), town, aldric, campaign, CaptureValeLife(), CaptureValeFate(), CaptureCombatTraining(), CaptureLivingVale(), CaptureRoom(), CaptureThreatSupport()), SaveContext.Default.Save);
    }
    public static Journey Load(string json)
    {
        var game = new Journey();
        if (string.IsNullOrWhiteSpace(json)) return game;
        try
        {
            var s = JsonSerializer.Deserialize(json, SaveContext.Default.Save);
            if (s is null || s.Version is not (3 or 4 or 5 or 6 or 7 or 8 or 9)) return game;
            game.Built = s.Built; game.Bell = s.Built && s.Bell;
            game.LoadOpeningTown(s.Town);
            game.LoadCombatTraining(s.Training);
            game.LoadCampaign(s.Campaign);
            if (s.World != null) game.LoadWorld(s.World);
            else
            {
                game.Add(Item.Wood, s.Built ? 0 : Math.Clamp(s.Timber, 0, 1));
                game.Add(Item.Rope, !s.Built && s.Rope ? 1 : 0);
                game.Add(Item.Reeds, s.Built || game.Rope ? 0 : Math.Clamp(s.Rush, 0, 1));
            }
            game.LoadSentinelParley(s.Aldric);
            game.GuardHp = game.Built && !game.SentinelReleased && (s.GuardDown || game.Bell) ? 0 : DndEncounter.SentinelMaxHp;
            game.Hp = s.Version >= 5 ? Math.Clamp(s.Hp, 1, DndEncounter.PlayerMaxHp) : Math.Clamp(s.Hp, 1, 3) * (DndEncounter.PlayerMaxHp / 3);
            var pos = new Vector2(s.X, s.Z);
            if (s.Built || pos.X < Vale.RiverX(pos.Y))
                game.Player = Vale.NearestStandable(pos, s.Built, game.Blocks);
            game.combatSeed = s.CombatSeed;
            foreach (var check in s.TalkChecks ?? [])
                if (check != null && check.Site is (5 or 6) && check.Roll is >= 1 and <= 20)
                    game.talkChecks.TryAdd(check.Site, check.Roll);
            game.LoadResidentClock(s.ResidentClock);
            game.LoadValeLife(s.ValeLife);
            game.LoadLivingVale(s.LivingVale);
            game.LoadResidents(s.Residents);
            game.LoadValeFate(s.Fate);
            game.LoadSpellSlots(s.Version >= 7 ? s.SharedSpellSlots : DndEncounter.MaxSpellSlots);
            game.LoadCrafts(s.CraftJobs);
            if (s.Combat == null) game.LoadRoom(s.Room);
            game.LoadEncounter(s.Combat, s.Version);
            game.LoadThreatSupport(s.ThreatSupport);
            game.LoadLoot(s.World?.Loot);
        }
        catch (JsonException) { }
        return game;
    }
}
