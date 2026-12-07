using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedEncounter(DndBattleSave Battle, float PlayerX, float PlayerZ, float GuardX, float GuardZ,
    int ResidentSite = -1, bool ResidentResolutionReported = false, bool OpeningGrapple = false, bool OpponentFleeing = false);
public sealed record SavedTalkCheck(int Site, int Roll);
internal sealed record TalkRoll(int Roll, int Modifier, int Dc, int Total, bool Success);
internal sealed record CombatActorView(string Name, int Hp, int MaxHp, int Ac, int Initiative, bool Action,
    bool Reaction, int RemainingHexes, bool Prone = false, bool Stable = false, bool Dead = false,
    int DeathSuccesses = 0, int DeathFailures = 0, bool Grappled = false, string Equipment = "", int Athletics = 0,
    int? InitiativeRoll = null, int? InitiativeModifier = null)
{
    public int RemainingFeet => RemainingHexes * DndEncounter.HexFeet;
}
internal sealed record CombatRoutePoint(float X, float Z);
internal sealed record CombatCellView(int Q, int R, float X, float Z, float Surface, int Hexes, bool Melee, bool Provokes, CombatRoutePoint[] Route)
{
    public int Feet => Hexes * DndEncounter.HexFeet;
}
internal sealed record CombatEffectView(int Id, string Kind, string Actor, string Target, bool Hit, bool Critical,
    float? OriginX, float? OriginZ, int? Roll, int? OtherRoll, int RollMode, int? Total, int? TargetArmor, int? SaveDc, int? OpposedTotal, int? Amount, int CoverBonus);
internal sealed record CombatSpellView(string Id, string Name, int Level, int RangeHexes, string Target, string Summary,
    bool Available, string Reason);
internal sealed record CombatView(string Phase, string Turn, int Round, string[] Order, CombatActorView Player,
    CombatActorView Enemy, bool CanAttack, bool Moving, string[] Log, string Hint, CombatCellView[] Cells,
    int SpellSlots, int MaxSpellSlots, bool CanSacredFlame, bool CanGuidingBolt, bool CanCureWounds, CombatEffectView[] Effects,
    int ResidentSite, bool CanGrapple, bool Holding, bool Grappled, bool CanEscape, bool CanSubdue,
    int StandHexes, int TargetRangeHexes, CombatSpellView[] Spells, int StrikeChance, bool CanWithdraw, string RecoverLabel, string AttackBlock, bool TargetVisible);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(CombatView))]
[JsonSerializable(typeof(TalkRoll))]
internal partial class CombatDisplayContext : JsonSerializerContext { }

public sealed partial class Journey
{
    readonly Queue<HexCoordinates> combatPath = new();
    readonly Dictionary<int, int> talkChecks = new();
    DndEncounter battle;
    HexCoordinates? combatStep;
    HexCoordinates? combatDragStep;
    float enemyDelay;
    uint combatSeed;
    int combatRevision;
    string combatHint = "";
    int combatResidentSite = -1;
    bool residentResolutionReported;
    bool openingGrapple;
    bool opponentFleeing;
    const float SentinelPatrolStart = 5.25f;
    static readonly Vector2 SentinelHome = new(9.4f, -2);

    public bool CombatLocked => battle != null && (battle.Outcome != DndOutcome.Victory || combatResidentSite >= 0);
    public int CombatRevision => combatRevision;
    public bool CombatMoving => combatStep.HasValue || combatPath.Count > 0;
    public Vector2 CombatDestination => combatPath.Count > 0 ? combatPath.Last().Center() : combatStep?.Center() ?? Player;
    public int CombatResidentSite => combatResidentSite;
    public Vector2 CombatOpponentPosition => combatResidentSite < 0 ? Guard : ResidentPosition(combatResidentSite);
    public int SharedSpellSlots { get; private set; } = DndEncounter.MaxSpellSlots;

    void LoadSpellSlots(int slots) => SharedSpellSlots = Math.Clamp(slots, 0, DndEncounter.MaxSpellSlots);

    public bool TrySpendSharedSpellSlot()
    {
        if (battle != null || SharedSpellSlots == 0) return false;
        SharedSpellSlots--;
        Changed();
        return true;
    }

    void SetCombatOpponentPosition(Vector2 at)
    {
        if (combatResidentSite < 0) Guard = at;
        else SetResidentCombatPosition(combatResidentSite, at);
    }

    bool InMelee(HexCoordinates from, HexCoordinates to) => from.DistanceTo(to) == 1 &&
        Vale.Segment(from.Center(), to.Center(), Built, Blocks);
    bool InMelee() => InMelee(HexCoordinates.FromPosition(Player), HexCoordinates.FromPosition(CombatOpponentPosition));

    Vector2 CombatCenter(Vector2 point, Vector2 other)
    {
        var near = HexCoordinates.FromPosition(point);
        return near.ImmediateNeighbors().Append(near).Select(cell => cell.Center())
            .Where(p => p != other && Vale.CanStand(p, Built, Blocks) && Vale.Segment(point, p, Built, Blocks))
            .OrderBy(p => Vector2.DistanceSquared(p, point)).Select(p => (Vector2?)p).FirstOrDefault() ?? point;
    }

    bool StartEncounter()
    {
        if (battle != null || !Built || !SentinelBlocksPassage || Player.X <= SentinelPatrolStart
            || Vector2.Distance(Player, Guard) >= 5.1f) return false;
        // The player has crossed into the patrol only once the chosen combat hex has crossed too.
        var playerCenter = CombatCenter(Player, Guard);
        if (playerCenter.X <= SentinelPatrolStart) return false;
        ReleaseResidentHold();
        Cancel();
        roll = 0;
        Player = playerCenter;
        Guard = CombatCenter(Guard, Player);
        if (combatSeed == 0) combatSeed = (uint)Random.Shared.NextInt64(1, uint.MaxValue);
        if (supporter != null)
        {
            supporter.Moving = false;
            if (supporter.Id == "torren") residents[0].Moving = false;
        }
        battle = new DndEncounter(combatSeed, Hp, spellSlots: SharedSpellSlots, readiness: TravelerReadiness);
        Facing = MathF.Atan2(Guard.X - Player.X, Guard.Y - Player.Y);
        enemyDelay = .58f;
        RefreshBattle();
        Say("warn", "");
        return true;
    }

    internal bool BeginResidentCombat(int site, bool grappling = false)
    {
        if (battle != null || site is not (5 or 6) || Hp <= 0) return false;
        var destination = ResidentPosition(site);
        var resident = CombatCenter(Vale.NearestStandable(destination, Built, Blocks), Player);
        var traveler = CombatCenter(Player, resident);
        if (HexCoordinates.FromPosition(traveler) == HexCoordinates.FromPosition(resident) ||
            !Vale.CanStand(traveler, Built, Blocks) || !Vale.CanStand(resident, Built, Blocks)) return false;

        ReleaseResidentHold();
        Cancel();
        roll = 0;
        Player = traveler;
        StandDownSupporter();
        combatResidentSite = site;
        SetCombatOpponentPosition(resident);
        uint seed = (uint)Random.Shared.NextInt64(1, uint.MaxValue);
        battle = new DndEncounter(seed, Hp, ResidentOpponent(site), SharedSpellSlots, TravelerReadiness);
        FaceCombatOpponent();
        enemyDelay = .58f;
        residentResolutionReported = false;
        openingGrapple = grappling;
        TryOpeningGrapple();
        RefreshBattle();
        Say("warn", "");
        return true;
    }

    static DndOpponent ResidentOpponent(int site) => site == 5 ? DndOpponent.Torren : DndOpponent.Mara;

    void TryOpeningGrapple()
    {
        if (!openingGrapple || !battle.TryGrapple(DndSide.Player, InMelee())) return;
        openingGrapple = false;
        combatPath.Clear();
        FaceCombatOpponent();
    }

    void FaceCombatOpponent()
    {
        var direction = CombatOpponentPosition - Player;
        Facing = MathF.Atan2(direction.X, direction.Y);
    }

    public bool CombatCommand(string command)
    {
        if (command == "attack" && battle == null && !StartEncounter()) return false;
        if (battle == null) return false;
        if (command == "release" && battle.TryRelease(DndSide.Player))
        {
            combatPath.Clear();
            RefreshBattle();
            return true;
        }
        if (command is ("attack" or "subdue") && AttackBlock() is { Length: > 0 } attackBlock)
        {
            SetCombatHint(attackBlock);
            return false;
        }
        if (CombatMoving) return false;
        if (command == "continue" && battle.Outcome == DndOutcome.Victory)
        {
            battle = null;
            combatResidentSite = -1;
            residentResolutionReported = false;
            opponentFleeing = false;
            combatRevision++;
            return true;
        }
        if (command == "retry" && battle.Outcome == DndOutcome.Defeat)
        {
            ReturnFromDefeat();
            return true;
        }
        if (command == "withdraw" && battle is { Outcome: DndOutcome.Ongoing, Turn: DndSide.Player, PlayerHp: > 0 })
        {
            if (!CanWithdraw())
            {
                SetCombatHint(combatResidentSite < 0 ? "Fall back across the western end of the bridge first."
                    : "Break free and put at least four hexes between you and your opponent first.");
                return false;
            }
            ResetSentinelWatch();
            EndCombatAtCurrentPosition();
            Say("recover", "You get away. Your wounds and spent magic remain.");
            return true;
        }
        if (command == "grapple")
        {
            if (!battle.TryGrapple(DndSide.Player, InMelee())) return false;
            FaceCombatOpponent();
            RefreshBattle();
            return true;
        }
        if (command == "escape" && battle.TryEscape(DndSide.Player))
        {
            RefreshBattle();
            return true;
        }
        if (battle.Outcome != DndOutcome.Ongoing || battle.Turn != DndSide.Player) return false;
        if (command == "end")
        {
            EndCombatTurn(DndSide.Player);
            return true;
        }
        var spell = DndEncounter.Spells.FirstOrDefault(entry => entry.Id == command);
        if (spell != null) return CastCombatSpell(spell);
        var action = command switch
        {
            "attack" => DndAction.Attack,
            "subdue" => DndAction.Subdue,
            "dash" => DndAction.Dash,
            "disengage" => DndAction.Disengage,
            "dodge" => DndAction.Dodge,
            "stand" => DndAction.Stand,
            _ => (DndAction?)null,
        };
        if (action == null) return false;
        int previousHealth = battle.OpponentHp;
        if (!battle.TryAction(DndSide.Player, action.Value, InMelee())) return false;
        if (action is DndAction.Attack or DndAction.Subdue)
        {
            strike = .46f;
            FaceCombatOpponent();
            Say(battle.OpponentHp < previousHealth ? "hit" : "swing", "");
        }
        RefreshBattle();
        return true;
    }

    bool CanWithdraw() => battle is { LegacyRules: false, Outcome: DndOutcome.Ongoing,
        Turn: DndSide.Player, PlayerHp: > 0, OpponentHolding: false, PlayerHolding: false } && !CombatMoving &&
        (combatResidentSite < 0 ? Player.X <= SentinelPatrolStart
            : HexCoordinates.FromPosition(Player).DistanceTo(HexCoordinates.FromPosition(CombatOpponentPosition)) >= 4);

    void ResetSentinelWatch()
    {
        if (combatResidentSite >= 0) return;
        combatSeed = unchecked(combatSeed + 0x9e3779b9u);
        Guard = SentinelHome;
        GuardHp = DndEncounter.SentinelMaxHp;
    }

    void EndCombatAtCurrentPosition()
    {
        battle = null;
        combatResidentSite = -1;
        residentResolutionReported = false;
        openingGrapple = false;
        opponentFleeing = false;
        enemyFlash = 0;
        strike = 0;
        RefreshBattle();
    }

    void ReturnFromDefeat()
    {
        bool wasDead = battle.PlayerDead;
        bool legacy = battle.LegacyRules;
        ResetSentinelWatch();
        Player = Vale.NearestStandable(Vale.Arrival, Built, Blocks);
        Hp = legacy ? DndEncounter.PlayerMaxHp : wasDead ? 1 : 4;
        EndCombatAtCurrentPosition();
        if (!legacy) AdvanceWorldTime(wasDead ? 8 : 4);
        Say("recover", legacy ? "The retry begins beside the ferry road." : wasDead
            ? "The river lends back a breath. You return to the landing with 1 HP. Eight hours have passed."
            : "You come round at the landing four hours later, badly hurt. What happened in the fight still stands.");
    }

    (int Hexes, bool Visible) SpellTarget(bool checkSight)
    {
        var opponent = CombatOpponentPosition;
        int hexes = HexCoordinates.FromPosition(Player).DistanceTo(HexCoordinates.FromPosition(opponent));
        return (hexes, checkSight && Vale.CombatLineOfSight(Player, opponent, Built, Blocks,
            eyeHeight: CombatEyeHeight));
    }

    float CombatEyeHeight => battle.PlayerProne ? .35f : .90f;

    int SpellCoverBonus(Vector2 from) =>
        Vale.RangedCoverBonus(from, CombatOpponentPosition, Built, Blocks, eyeHeight: CombatEyeHeight);

    public int PreviewEnemySpell(int q, int r, string id)
    {
        if (battle is not { Outcome: DndOutcome.Ongoing } ||
            DndEncounter.Spells.FirstOrDefault(spell => spell.Id == id && !spell.TargetsSelf) is not { } spell) return -1;
        var hex = new HexCoordinates(q, r);
        var from = hex.Center();
        var target = CombatOpponentPosition;
        if (!HexWorld.InPlayArea(from) || !Vale.CombatLineOfSight(from, target, Built, Blocks, CombatEyeHeight))
            return -1;
        int distance = hex.DistanceTo(HexCoordinates.FromPosition(target));
        if (distance == 0 || distance > spell.RangeHexes) return -2;
        return spell.Spell == DndSpell.GuidingBolt ? SpellCoverBonus(from) : 0;
    }

    bool CastCombatSpell(DndSpellDefinition spell)
    {
        var (hexes, visible) = spell.TargetsSelf ? (0, true) : SpellTarget(true);
        int cover = visible && spell.Spell == DndSpell.GuidingBolt ? SpellCoverBonus(Player) : 0;
        if (!battle.TryCastSpell(spell, hexes, visible, out string reason, cover))
        {
            SetCombatHint(reason);
            return false;
        }
        if (!spell.TargetsSelf) FaceCombatOpponent();
        if (SharedSpellSlots != battle.SpellSlots)
        {
            LoadSpellSlots(battle.SpellSlots);
            Changed();
        }
        RefreshBattle();
        return true;
    }

    void SetCombatHint(string hint)
    {
        if (combatHint == hint) return;
        combatHint = hint;
        combatRevision++;
    }

    void RefreshBattle()
    {
        if (battle != null)
        {
            Hp = battle.PlayerHp;
            if (battle.Turn == DndSide.Player && !battle.ActionAvailable) openingGrapple = false;
            if (combatResidentSite < 0)
            {
                bool won = GuardHp > 0 && battle.OpponentHp == 0;
                GuardHp = battle.OpponentHp;
                if (won)
                {
                    if (!battle.OpponentSubdued)
                    {
                        RecordFateDeed("killing", WatchwordSite);
                        RecordLoot(AldricLoot, Guard);
                    }
                    Say("defeat", battle.OpponentSubdued ? "Aldric is unconscious. The bell is within reach." :
                        "Aldric is dead. The bell is within reach.");
                }
            }
            else if (!residentResolutionReported && battle.Outcome != DndOutcome.Ongoing)
            {
                residentResolutionReported = true;
                bool defeated = battle.Outcome == DndOutcome.Victory;
                bool killed = defeated && !battle.OpponentSubdued;
                ResidentCombatResolved(combatResidentSite, defeated, killed);
                if (killed) RecordLoot(combatResidentSite, CombatOpponentPosition);
            }
            if (battle.Outcome != DndOutcome.Ongoing) combatPath.Clear();
        }
        combatHint = "";
        combatRevision++;
        Dirty = true;
    }

    bool PlanCombatMove(float x, float z)
    {
        if (!float.IsFinite(x) || !float.IsFinite(z) || MathF.Abs(x) > 21 || MathF.Abs(z) > 14 ||
            battle is not { Outcome: DndOutcome.Ongoing, Turn: DndSide.Player, PlayerHp: > 0 } || CombatMoving) return false;
        var start = HexCoordinates.FromPosition(Player);
        var goal = HexCoordinates.FromPosition(new(x, z));
        if (start == goal) return false;
        var opponent = HexCoordinates.FromPosition(CombatOpponentPosition);
        var center = goal.Center();
        var travel = battle.TravelHexes(DndSide.Player);
        string blocked = battle.OpponentHolding ? "You’re grappled. Break free before moving." :
            goal == opponent && !battle.PlayerHolding ? "Your foe occupies that hex." :
            supporter is { Returning: false } && goal == HexCoordinates.FromPosition(supporter.At) ? "Your ally occupies that hex." :
            Vale.WaterDepth(center, Built) > Vale.MaxWadeDepth ? "The water is too deep to cross here." :
            !Vale.CanStand(center, Built, Blocks) ? "You can’t stand on that hex." :
            travel == 0 ? "You have no movement left." :
            start.DistanceTo(goal) > travel ? $"That hex is out of reach with {travel} movement left." : null;
        if (blocked != null)
        {
            SetCombatHint(blocked);
            return false;
        }
        var (costs, cameFrom) = CombatReach(start, opponent);
        if (!costs.ContainsKey(goal))
        {
            SetCombatHint("No clear route reaches that hex with your remaining movement.");
            return false;
        }
        QueueCombatPath(start, goal, cameFrom);
        return true;
    }

    readonly PathFinder<HexCoordinates>.PathFinderState combatSearch = new();

    (Dictionary<HexCoordinates, int> Costs, Dictionary<HexCoordinates, HexCoordinates> Edges) CombatReach(
        HexCoordinates start, HexCoordinates occupied)
    {
        bool dragging = battle.IsHolding(battle.Turn);
        int stepCost = battle.StepCost(battle.Turn);
        combatSearch.Reset();
        var nodes = PathFinder<HexCoordinates>.Walk(start, _ => 0, Edges, _ => true, -1, combatSearch);
        return (nodes.ToDictionary(pair => pair.Key, pair => (int)pair.Value.GScore),
            nodes.Where(pair => pair.Key != start).ToDictionary(pair => pair.Key, pair => pair.Value.ParentCoord));

        IEnumerable<PathFinder<HexCoordinates>.Edge> Edges(HexCoordinates cell)
        {
            if (combatSearch.ClosedDict[cell].GScore + stepCost > battle.Movement) yield break;
            foreach (var nextCell in cell.ImmediateNeighbors())
            {
                // Once the target has been dragged away from their original hex, that hex is open.
                if (nextCell == occupied && (!dragging || cell == start)) continue;
                if (supporter is { Returning: false } && nextCell == HexCoordinates.FromPosition(supporter.At)) continue;
                if (!Vale.Segment(cell.Center(), nextCell.Center(), Built, Blocks)) continue;
                yield return new() { Value = nextCell, Distance = stepCost };
            }
        }
    }

    static Stack<HexCoordinates> CombatRoute(HexCoordinates start, HexCoordinates goal,
        Dictionary<HexCoordinates, HexCoordinates> edges)
    {
        var route = new Stack<HexCoordinates>();
        for (var cell = goal; cell != start; cell = edges[cell]) route.Push(cell);
        return route;
    }

    void QueueCombatPath(HexCoordinates start, HexCoordinates goal, Dictionary<HexCoordinates, HexCoordinates> edges)
    {
        foreach (var cell in CombatRoute(start, goal, edges)) combatPath.Enqueue(cell);
        RefreshBattle();
    }

    void EndCombatTurn(DndSide actor)
    {
        if (actor == DndSide.Player) openingGrapple = false;
        int round = battle.Round;
        battle.EndTurn(actor);
        if (battle.Round != round) AdvanceResidentCombatClock();
        TryOpeningGrapple();
        enemyDelay = .48f;
        RefreshBattle();
    }

    void TickEncounter(float dt)
    {
        Speed = 0;
        if (battle == null || battle.Outcome != DndOutcome.Ongoing) return;
        var actor = battle.Turn;
        if (combatStep is HexCoordinates nextCell)
        {
            var from = actor == DndSide.Player ? Player : CombatOpponentPosition;
            var to = nextCell.Center();
            var delta = to - from;
            float distance = delta.Length();
            float pace = (Vale.WaterDepth(to, Built) > .027f ? 2.6f : 4.6f) *
                battle.BaseMovement(actor) / DndEncounter.SpeedHexes;
            if (actor == DndSide.Player && battle.PlayerProne) pace = 1.8f;
            if (combatDragStep.HasValue) pace *= .5f;
            float fraction = distance <= pace * dt ? 1 : pace * dt / distance;
            var moved = fraction >= 1 ? to : from + delta * fraction;
            if (actor == DndSide.Player) { Player = moved; Speed = Vector2.Distance(from, moved) / dt; }
            else SetCombatOpponentPosition(moved);
            if (combatDragStep is HexCoordinates dragged)
            {
                if (actor == DndSide.Player) SetCombatOpponentPosition(Vector2.Lerp(CombatOpponentPosition, dragged.Center(), fraction));
                else
                {
                    var origin = Player;
                    Player = Vector2.Lerp(origin, dragged.Center(), fraction);
                    Speed = Vector2.Distance(origin, Player) / dt;
                }
            }
            if (moved == to)
            {
                combatStep = null;
                combatDragStep = null;
                TryOpeningGrapple();
                enemyDelay = .22f;
                RefreshBattle();
            }
            return;
        }
        if (combatPath.TryDequeue(out var step))
        {
            var from = HexCoordinates.FromPosition(actor == DndSide.Player ? Player : CombatOpponentPosition);
            var enemy = HexCoordinates.FromPosition(actor == DndSide.Player ? CombatOpponentPosition : Player);
            bool dragging = battle.IsHolding(actor);
            bool inReach = InMelee(from, enemy);
            int previousHealth = battle.OpponentHp;
            bool defensiveFlight = actor == DndSide.Sentinel && opponentFleeing;
            if (step != enemy && (!dragging || inReach) && battle.TryStep(actor, inReach, InMelee(step, enemy), !defensiveFlight))
            {
                if (actor == DndSide.Player)
                {
                    var heading = step.Center() - Player;
                    Facing = MathF.Atan2(heading.X, heading.Y);
                }
                combatStep = step;
                if (dragging) combatDragStep = from;
            }
            else combatPath.Clear();
            if (battle.PlayerHp < Hp) { enemyFlash = .52f; Say("hurt", ""); }
            if (battle.OpponentHp < previousHealth) { strike = .46f; Say("hit", ""); }
            RefreshBattle();
            return;
        }
        enemyDelay -= dt;
        if (enemyDelay > 0) return;
        if (actor == DndSide.Sentinel) OpponentTurn();
        else if (Hp == 0) EndCombatTurn(DndSide.Player);
    }

    void OpponentTurn()
    {
        if (Hp == 0) { EndCombatTurn(DndSide.Sentinel); return; }
        var start = HexCoordinates.FromPosition(CombatOpponentPosition);
        var enemy = HexCoordinates.FromPosition(Player);
        if (battle.TryEscape(DndSide.Sentinel))
        {
            bool escaped = !battle.IsGrappled(DndSide.Sentinel);
            if (escaped && combatResidentSite == 6) opponentFleeing = true;
            enemyDelay = .42f;
            RefreshBattle();
            if (escaped && combatResidentSite == 5) SetCombatHint("Torren breaks free and holds his ground.");
            return;
        }
        if (opponentFleeing)
        {
            OpponentFlight(start, enemy);
            return;
        }
        if (InMelee(start, enemy))
        {
            if (combatResidentSite == 5 && battle.Round == 1 && battle.TryGrapple(DndSide.Sentinel, true))
            {
                enemyDelay = .42f;
                RefreshBattle();
            }
            else if (battle.ActionAvailable && battle.TryAction(DndSide.Sentinel, DndAction.Attack, true))
            {
                enemyFlash = .56f;
                Say(battle.PlayerHp < Hp ? "hurt" : "swing", "");
                enemyDelay = .58f;
                RefreshBattle();
            }
            else EndCombatTurn(DndSide.Sentinel);
            return;
        }
        var (costs, edges) = CombatReach(start, enemy);
        var near = costs.Keys.Where(cell => InMelee(cell, enemy)).OrderBy(cell => costs[cell]).Select(cell => (HexCoordinates?)cell).FirstOrDefault();
        if (near is HexCoordinates attackCell) { QueueCombatPath(start, attackCell, edges); return; }
        if (battle.ActionAvailable && battle.TryAction(DndSide.Sentinel, DndAction.Dash, false))
        {
            RefreshBattle();
            return;
        }
        var goal = costs.Keys.OrderBy(cell => cell.DistanceTo(enemy)).ThenBy(cell => costs[cell]).First();
        if (goal != start) QueueCombatPath(start, goal, edges);
        else EndCombatTurn(DndSide.Sentinel);
    }

    void OpponentFlight(HexCoordinates start, HexCoordinates enemy)
    {
        int gap = start.DistanceTo(enemy);
        if (gap >= 4 && !battle.IsGrappled(DndSide.Sentinel))
        {
            int site = combatResidentSite;
            EndCombatAtCurrentPosition();
            Say("grapple", BeginGrappleFlight(site) ? "Mara runs for shelter."
                : "Mara breaks clear and keeps her distance.");
            return;
        }

        var (costs, edges) = CombatReach(start, enemy);
        var destination = costs.Keys.Where(cell => cell.DistanceTo(enemy) > gap)
            .OrderByDescending(cell => cell.DistanceTo(enemy)).ThenBy(cell => costs[cell])
            .Select(cell => (HexCoordinates?)cell).FirstOrDefault();
        if (destination is HexCoordinates away) QueueCombatPath(start, away, edges);
        else if (battle.TryAction(DndSide.Sentinel, DndAction.Dash, false)) RefreshBattle();
        else EndCombatTurn(DndSide.Sentinel);
    }

    string AttackBlock()
    {
        if (battle.Outcome != DndOutcome.Ongoing) return "";
        if (battle.Turn != DndSide.Player) return "Wait for your turn.";
        if (Hp <= 0) return "The Traveler is down.";
        if (CombatMoving) return "Finish moving first.";
        if (!battle.ActionAvailable) return "Your action is already spent.";
        if (InMelee()) return "";
        var (range, _) = SpellTarget(true);
        return range <= 1 ? "An obstacle blocks your weapon." :
            $"Your foe is {range} hexes away. Melee requires an adjacent hex.";
    }

    public string ReadCombat()
    {
        if (battle == null) return "null";
        bool playerTurn = battle.Turn == DndSide.Player;
        var phase = battle.Outcome == DndOutcome.Ongoing ? "active" : battle.Outcome.ToString().ToLowerInvariant();
        bool canAct = phase == "active" && playerTurn && Hp > 0 && battle.ActionAvailable && !CombatMoving;
        bool melee = canAct && InMelee();
        var (targetRangeHexes, visible) = SpellTarget(phase == "active");
        string attackBlock = AttackBlock();
        int cover = visible ? SpellCoverBonus(Player) : 0;
        var spells = DndEncounter.Spells.Select(spell =>
        {
            string reason = CombatMoving ? "Finish moving first." : battle.SpellBlock(spell, targetRangeHexes, visible);
            string summary = spell.Summary;
            if (cover > 0 && spell.Spell == DndSpell.GuidingBolt)
                summary += $" Target has {(cover == 5 ? "three-quarters" : "half")} cover (+{cover} AC).";
            if (reason == null) summary += " " + battle.SpellOutcomePreview(spell.Spell, targetRangeHexes, cover);
            return new CombatSpellView(spell.Id, spell.Name, spell.Level, spell.RangeHexes,
                spell.TargetsSelf ? "self" : "enemy", summary, reason == null, reason);
        }).ToArray();
        int playerInitiativeBonus = battle.InitiativeBonus(DndSide.Player);
        int enemyInitiativeBonus = battle.InitiativeBonus(DndSide.Sentinel);
        var view = new CombatView(phase,
            playerTurn ? "player" : "enemy", battle.Round,
            battle.First == DndSide.Player ? ["player", "enemy"] : ["enemy", "player"],
            new("Traveler", Hp, DndEncounter.PlayerMaxHp, battle.TravelerArmor, battle.PlayerInitiative,
                playerTurn && battle.ActionAvailable && Hp > 0, battle.PlayerReaction, playerTurn ? battle.TravelHexes(DndSide.Player) : 0,
                battle.PlayerProne, battle.PlayerStable, battle.PlayerDead, battle.DeathSuccesses, battle.DeathFailures,
                battle.OpponentHolding, battle.TravelerEquipment, battle.TravelerAthletics,
                battle.PlayerInitiative - playerInitiativeBonus, playerInitiativeBonus),
            new(battle.OpponentName, battle.OpponentHp, battle.OpponentMaxHp, battle.OpponentArmor, battle.SentinelInitiative,
                !playerTurn && battle.ActionAvailable, battle.SentinelReaction, playerTurn ? 0 : battle.TravelHexes(DndSide.Sentinel),
                Prone: battle.OpponentSubdued, Stable: battle.OpponentSubdued, Dead: battle.OpponentHp == 0 && !battle.OpponentSubdued,
                Grappled: battle.PlayerHolding, Equipment: battle.OpponentEquipment, Athletics: battle.OpponentAthletics,
                InitiativeRoll: battle.SentinelInitiative - enemyInitiativeBonus, InitiativeModifier: enemyInitiativeBonus),
            melee, CombatMoving,
            battle.Events.Select(e => e.Message).ToArray(), combatHint, ReachableCombatCells(),
            battle.SpellSlots, DndEncounter.MaxSpellSlots,
            spells.First(spell => spell.Id == "sacred-flame").Available,
            spells.First(spell => spell.Id == "guiding-bolt").Available,
            spells.First(spell => spell.Id == "cure-wounds").Available,
            battle.Events.Where(e => e.Target.HasValue && e.Hit.HasValue && IsCombatEffect(e.Kind))
                .Select(e => new CombatEffectView(e.Id, e.Kind, e.AllyId ?? SideName(e.Actor), SideName(e.Target.Value), e.Hit.Value, e.Critical, e.OriginX, e.OriginZ,
                    e.Roll, e.OtherRoll, e.RollMode, e.Total, e.TargetArmor, e.SaveDc, e.OpposedTotal, e.Healing ?? e.HpLost ?? e.Damage, e.CoverBonus))
                .ToArray(), combatResidentSite, canAct && battle.CanGrapple(DndSide.Player, melee),
            battle.PlayerHolding, battle.OpponentHolding, canAct && battle.CanEscape(DndSide.Player), melee,
            battle.TravelerStandHexes, targetRangeHexes, spells, battle.StrikeChance, CanWithdraw(),
            battle.LegacyRules ? "Retry encounter" : battle.PlayerDead ? "Return with the tide" : "Wake at the landing", attackBlock, visible);
        return JsonSerializer.Serialize(view, CombatDisplayContext.Default.CombatView);
    }

    static bool IsCombatEffect(string kind) => kind is "attack" or "opportunity" or "sacred-flame" or "guiding-bolt" or "cure-wounds"
        or "grapple" or "escape" or "release" or "ally-sling" or "ally-bow";
    static string SideName(DndSide side) => side == DndSide.Player ? "player" : "enemy";

    CombatCellView[] ReachableCombatCells()
    {
        if (CombatMoving || battle is not { Outcome: DndOutcome.Ongoing, Turn: DndSide.Player, PlayerHp: > 0, OpponentHolding: false }) return [];
        var start = HexCoordinates.FromPosition(Player);
        var enemy = HexCoordinates.FromPosition(CombatOpponentPosition);
        var (costs, parents) = CombatReach(start, enemy);
        return costs.Where(entry => entry.Value > 0).Select(entry =>
        {
            var at = entry.Key.Center();
            var surface = Math.Max(0, Vale.Surface(at, Built));
            var route = CombatRoute(start, entry.Key, parents);
            bool provokes = false;
            var points = new CombatRoutePoint[route.Count];
            var previous = start;
            int index = 0;
            foreach (var cell in route)
            {
                var point = cell.Center();
                points[index++] = new(point.X, point.Y);
                if (!provokes && battle.WouldProvoke(DndSide.Player, InMelee(previous, enemy), InMelee(cell, enemy)))
                    provokes = true;
                previous = cell;
            }
            return new CombatCellView(entry.Key.X, entry.Key.Z, at.X, at.Y, surface,
                entry.Value / battle.StepCost(DndSide.Player), InMelee(entry.Key, enemy), provokes, points);
        }).ToArray();
    }

    SavedEncounter SaveEncounter()
    {
        if (battle == null || (combatResidentSite < 0 && battle.Outcome == DndOutcome.Victory)) return null;
        // A paid-for step lands on its hex if a save happens between animation frames.
        bool playerMoving = battle.Turn == DndSide.Player;
        var player = (playerMoving ? combatStep : combatDragStep)?.Center() ?? Player;
        var opponent = (playerMoving ? combatDragStep : combatStep)?.Center() ?? CombatOpponentPosition;
        return new(battle.Capture(), player.X, player.Y, opponent.X, opponent.Y, combatResidentSite,
            residentResolutionReported, openingGrapple, opponentFleeing);
    }

    void LoadEncounter(SavedEncounter saved, int version)
    {
        if (saved?.Battle == null) return;
        int site = version >= 7 ? saved.ResidentSite : -1;
        if (site is not (-1 or 5 or 6)) return;
        if (site < 0 && (!Built || !SentinelBlocksPassage || Bell)) return;
        var player = new Vector2(saved.PlayerX, saved.PlayerZ);
        var guard = new Vector2(saved.GuardX, saved.GuardZ);
        if (!Vale.CanStand(player, Built, Blocks) || !Vale.CanStand(guard, Built, Blocks) || player == guard) return;
        var state = saved.Battle with { Opponent = site < 0 ? DndOpponent.Sentinel : ResidentOpponent(site) };
        if (version < 6) state = state with { SpellSlots = DndEncounter.MaxSpellSlots, GuidingBoltExpiresRound = 0 };
        if (!InMelee(HexCoordinates.FromPosition(player), HexCoordinates.FromPosition(guard)))
            state = state with { PlayerHolding = false, OpponentHolding = false };
        battle = DndEncounter.Restore(state);
        if (battle == null) return;
        LoadSpellSlots(battle.SpellSlots);
        Player = player;
        combatResidentSite = site;
        SetCombatOpponentPosition(guard);
        residentResolutionReported = site >= 0 && saved.ResidentResolutionReported;
        openingGrapple = site >= 0 && saved.OpeningGrapple;
        opponentFleeing = site == 6 && saved.OpponentFleeing && battle.Outcome == DndOutcome.Ongoing;
        enemyDelay = .5f;
        TryOpeningGrapple();
        RefreshBattle();
    }

    public string RollDialogue(int site)
    {
        if (CombatLocked || site is not (5 or 6)) return "null";
        var contact = Vale.Sites[site];
        if (!Vale.InReach(Player, contact.At, contact.Reach + .02f, Built, Blocks)) return "null";
        if (!talkChecks.TryGetValue(site, out int roll))
        {
            talkChecks.Add(site, roll = Random.Shared.Next(1, 21));
            Dirty = true;
        }
        int modifier = site == 6 ? 1 : 2;
        const int dc = 12;
        return JsonSerializer.Serialize(new TalkRoll(roll, modifier, dc, roll + modifier, roll + modifier >= dc),
            CombatDisplayContext.Default.TalkRoll);
    }
}
