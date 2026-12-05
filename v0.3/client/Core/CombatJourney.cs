using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record SavedEncounter(DndBattleSave Battle, float PlayerX, float PlayerZ, float GuardX, float GuardZ);
public sealed record SavedTalkCheck(int Site, int Roll);
internal sealed record TalkRoll(int Roll, int Modifier, int Dc, int Total, bool Success);
internal sealed record CombatActorView(string Name, int Hp, int MaxHp, int Ac, int Initiative, bool Action,
    bool Reaction, int RemainingFeet, bool Prone = false, bool Stable = false, bool Dead = false,
    int DeathSuccesses = 0, int DeathFailures = 0);
internal sealed record CombatCellView(float X, float Z, float Surface, int Feet, bool Melee);
internal sealed record CombatEffectView(int Id, string Kind, string Actor, string Target, bool Hit, bool Critical);
internal sealed record CombatView(string Phase, string Turn, int Round, string[] Order, CombatActorView Player,
    CombatActorView Enemy, bool CanAttack, bool Moving, string[] Log, string Hint, CombatCellView[] Cells,
    int SpellSlots, int MaxSpellSlots, bool CanSacredFlame, bool CanGuidingBolt, bool CanCureWounds, CombatEffectView[] Effects);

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
    float enemyDelay;
    uint combatSeed;
    int combatRevision;
    string combatHint = "";
    static readonly Vector2 SentinelHome = new(9.4f, -2);

    public bool CombatLocked => battle is { Outcome: not DndOutcome.Victory };
    public int CombatRevision => combatRevision;
    public bool CombatMoving => combatStep.HasValue || combatPath.Count > 0;
    public Vector2 CombatDestination => combatPath.Count > 0 ? combatPath.Last().Center() : combatStep?.Center() ?? Player;

    bool InMelee(HexCoordinates from, HexCoordinates to) => from.DistanceTo(to) == 1 &&
        Vale.Segment(from.Center(), to.Center(), Built, Blocks);
    bool InMelee() => InMelee(HexCoordinates.FromPosition(Player), HexCoordinates.FromPosition(Guard));
    int TerrainFeet(HexCoordinates cell) => Vale.WaterDepth(cell.Center(), Built) > .027f ? 10 : 5;

    Vector2 CombatCenter(Vector2 point, Vector2 other)
    {
        var near = HexCoordinates.FromPosition(point);
        return near.ImmediateNeighbors().Append(near).Select(cell => cell.Center())
            .Where(p => p != other && Vale.CanStand(p, Built, Blocks) && Vale.Segment(point, p, Built, Blocks))
            .OrderBy(p => Vector2.DistanceSquared(p, point)).Select(p => (Vector2?)p).FirstOrDefault() ?? point;
    }

    bool StartEncounter()
    {
        if (battle != null || !Built || GuardHp <= 0 || Player.X <= 5.25f || Vector2.Distance(Player, Guard) >= 5.1f)
            return false;
        Cancel();
        roll = 0;
        Player = CombatCenter(Player, Guard);
        Guard = CombatCenter(Guard, Player);
        if (combatSeed == 0) combatSeed = (uint)Random.Shared.NextInt64(1, uint.MaxValue);
        battle = new DndEncounter(combatSeed, Hp);
        Facing = MathF.Atan2(Guard.X - Player.X, Guard.Y - Player.Y);
        enemyDelay = .58f;
        RefreshBattle();
        Say("warn", "");
        return true;
    }

    public bool CombatCommand(string command)
    {
        if (command == "attack" && battle == null && !StartEncounter()) return false;
        if (battle == null || CombatMoving) return false;
        if (command == "continue" && battle.Outcome == DndOutcome.Victory)
        {
            battle = null;
            combatRevision++;
            return true;
        }
        if (command == "retry" && battle.Outcome == DndOutcome.Defeat)
        {
            battle = null;
            combatSeed = unchecked(combatSeed + 0x9e3779b9u);
            Player = Vale.NearestStandable(Vale.Arrival, Built, Blocks);
            Guard = SentinelHome;
            Hp = DndEncounter.PlayerMaxHp;
            GuardHp = DndEncounter.SentinelMaxHp;
            enemyFlash = 0;
            strike = 0;
            RefreshBattle();
            Say("recover", "The retry begins beside the ferry road.");
            return true;
        }
        if (battle.Outcome != DndOutcome.Ongoing || battle.Turn != DndSide.Player) return false;
        if (command == "end")
        {
            EndCombatTurn(DndSide.Player);
            return true;
        }
        var spell = command switch
        {
            "sacred-flame" => DndSpell.SacredFlame,
            "guiding-bolt" => DndSpell.GuidingBolt,
            "cure-wounds" => DndSpell.CureWounds,
            _ => (DndSpell?)null,
        };
        if (spell.HasValue) return CastCombatSpell(spell.Value);
        var action = command switch
        {
            "attack" => DndAction.Attack,
            "dash" => DndAction.Dash,
            "disengage" => DndAction.Disengage,
            "dodge" => DndAction.Dodge,
            "stand" => DndAction.Stand,
            _ => (DndAction?)null,
        };
        if (action == null) return false;
        if (!battle.TryAction(DndSide.Player, action.Value, InMelee()))
        {
            if (action == DndAction.Attack && !InMelee()) SetCombatHint("Move next to the sentinel to attack.");
            return false;
        }
        if (action == DndAction.Attack)
        {
            strike = .46f;
            Facing = MathF.Atan2(Guard.X - Player.X, Guard.Y - Player.Y);
            Say(battle.SentinelHp < GuardHp ? "hit" : "swing", "");
        }
        RefreshBattle();
        return true;
    }

    (int Feet, bool Visible) SpellTarget()
    {
        int feet = HexCoordinates.FromPosition(Player).DistanceTo(HexCoordinates.FromPosition(Guard)) * DndEncounter.HexFeet;
        return (feet, Vale.CombatLineOfSight(Player, Guard, Built, Blocks,
            eyeHeight: battle.PlayerProne ? .35f : .90f));
    }

    bool CastCombatSpell(DndSpell spell)
    {
        var (feet, visible) = spell == DndSpell.CureWounds ? (0, true) : SpellTarget();
        if (!battle.TryCastSpell(spell, feet, visible))
        {
            if (battle.ActionAvailable && !visible) SetCombatHint("The sentinel is out of sight.");
            else if (battle.ActionAvailable && spell != DndSpell.SacredFlame && battle.SpellSlots == 0)
                SetCombatHint("No first-level spell slots remain.");
            else if (battle.ActionAvailable && spell != DndSpell.CureWounds)
                SetCombatHint("The sentinel is beyond the spell’s range.");
            return false;
        }
        if (spell != DndSpell.CureWounds)
            Facing = MathF.Atan2(Guard.X - Player.X, Guard.Y - Player.Y);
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
            bool won = GuardHp > 0 && battle.SentinelHp == 0;
            Hp = battle.PlayerHp;
            GuardHp = battle.SentinelHp;
            if (won) Say("defeat", "The sentinel falls. Ring the Rillford bell.");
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
        var (costs, cameFrom) = CombatReach(DndSide.Player, start, HexCoordinates.FromPosition(Guard));
        if (!costs.ContainsKey(goal))
        {
            SetCombatHint("That hex is blocked or beyond the movement you have left.");
            return false;
        }
        QueueCombatPath(start, goal, cameFrom);
        return true;
    }

    (Dictionary<HexCoordinates, int> Costs, Dictionary<HexCoordinates, HexCoordinates> Edges) CombatReach(
        DndSide actor, HexCoordinates start, HexCoordinates occupied)
    {
        var costs = new Dictionary<HexCoordinates, int> { [start] = 0 };
        var edges = new Dictionary<HexCoordinates, HexCoordinates>();
        var open = new PriorityQueue<HexCoordinates, int>();
        open.Enqueue(start, 0);
        while (open.TryDequeue(out var cell, out int distance))
        {
            if (distance != costs[cell]) continue;
            foreach (var nextCell in cell.ImmediateNeighbors())
            {
                if (nextCell == occupied) continue;
                int cost = distance + battle.StepCost(actor, TerrainFeet(nextCell));
                if (cost > battle.Movement || (costs.TryGetValue(nextCell, out int old) && old <= cost)) continue;
                if (!Vale.Segment(cell.Center(), nextCell.Center(), Built, Blocks)) continue;
                costs[nextCell] = cost;
                edges[nextCell] = cell;
                open.Enqueue(nextCell, cost);
            }
        }
        return (costs, edges);
    }

    void QueueCombatPath(HexCoordinates start, HexCoordinates goal, Dictionary<HexCoordinates, HexCoordinates> edges)
    {
        var way = new Stack<HexCoordinates>();
        for (var cell = goal; cell != start; cell = edges[cell]) way.Push(cell);
        foreach (var cell in way) combatPath.Enqueue(cell);
        RefreshBattle();
    }

    void EndCombatTurn(DndSide actor)
    {
        battle.EndTurn(actor);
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
            var from = actor == DndSide.Player ? Player : Guard;
            var to = nextCell.Center();
            var delta = to - from;
            float distance = delta.Length();
            float pace = TerrainFeet(nextCell) == 10 ? 2.6f : 4.6f;
            if (actor == DndSide.Player && battle.PlayerProne) pace = 1.8f;
            var moved = distance <= pace * dt ? to : from + delta * (pace * dt / distance);
            if (actor == DndSide.Player) { Player = moved; Speed = Vector2.Distance(from, moved) / dt; }
            else Guard = moved;
            if (moved == to)
            {
                combatStep = null;
                enemyDelay = .22f;
                RefreshBattle();
            }
            return;
        }
        if (combatPath.TryDequeue(out var step))
        {
            var from = HexCoordinates.FromPosition(actor == DndSide.Player ? Player : Guard);
            var enemy = HexCoordinates.FromPosition(actor == DndSide.Player ? Guard : Player);
            if (battle.TryStep(actor, TerrainFeet(step), InMelee(from, enemy), InMelee(step, enemy)))
            {
                if (actor == DndSide.Player)
                {
                    var heading = step.Center() - Player;
                    Facing = MathF.Atan2(heading.X, heading.Y);
                }
                combatStep = step;
            }
            else combatPath.Clear();
            if (battle.PlayerHp < Hp) { enemyFlash = .52f; Say("hurt", ""); }
            if (battle.SentinelHp < GuardHp) { strike = .46f; Say("hit", ""); }
            RefreshBattle();
            return;
        }
        enemyDelay -= dt;
        if (enemyDelay > 0) return;
        if (actor == DndSide.Sentinel) SentinelTurn();
        else if (Hp == 0) EndCombatTurn(DndSide.Player);
    }

    void SentinelTurn()
    {
        if (Hp == 0) { EndCombatTurn(DndSide.Sentinel); return; }
        var start = HexCoordinates.FromPosition(Guard);
        var enemy = HexCoordinates.FromPosition(Player);
        if (InMelee(start, enemy))
        {
            if (battle.ActionAvailable && battle.TryAction(DndSide.Sentinel, DndAction.Attack, true))
            {
                enemyFlash = .56f;
                Say(battle.PlayerHp < Hp ? "hurt" : "swing", "");
                enemyDelay = .58f;
                RefreshBattle();
            }
            else EndCombatTurn(DndSide.Sentinel);
            return;
        }
        var (costs, edges) = CombatReach(DndSide.Sentinel, start, enemy);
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

    public string ReadCombat()
    {
        if (battle == null) return "null";
        bool playerTurn = battle.Turn == DndSide.Player;
        var phase = battle.Outcome == DndOutcome.Ongoing ? "active" : battle.Outcome.ToString().ToLowerInvariant();
        bool canAct = phase == "active" && playerTurn && Hp > 0 && battle.ActionAvailable && !CombatMoving;
        var (spellFeet, visible) = canAct ? SpellTarget() : (0, false);
        var view = new CombatView(phase,
            playerTurn ? "player" : "enemy", battle.Round,
            battle.PlayerInitiative >= battle.SentinelInitiative ? ["player", "enemy"] : ["enemy", "player"],
            new("Traveler", Hp, DndEncounter.PlayerMaxHp, DndEncounter.PlayerArmor, battle.PlayerInitiative,
                playerTurn && battle.ActionAvailable && Hp > 0, battle.PlayerReaction, playerTurn ? battle.Movement : 0,
                battle.PlayerProne, battle.PlayerStable, battle.PlayerDead, battle.DeathSuccesses, battle.DeathFailures),
            new("Barrow sentinel", GuardHp, DndEncounter.SentinelMaxHp, DndEncounter.SentinelArmor, battle.SentinelInitiative,
                !playerTurn && battle.ActionAvailable, battle.SentinelReaction, playerTurn ? 0 : battle.Movement),
            playerTurn && Hp > 0 && battle.ActionAvailable && InMelee(), CombatMoving,
            battle.Events.Select(e => e.Message).ToArray(), combatHint, ReachableCombatCells(),
            battle.SpellSlots, DndEncounter.MaxSpellSlots,
            canAct && battle.CanCastSpell(DndSpell.SacredFlame, spellFeet, visible),
            canAct && battle.CanCastSpell(DndSpell.GuidingBolt, spellFeet, visible),
            canAct && battle.CanCastSpell(DndSpell.CureWounds, 0, true),
            battle.Events.Where(e => e.Target.HasValue && e.Hit.HasValue && IsCombatEffect(e.Kind))
                .Select(e => new CombatEffectView(e.Id, e.Kind, SideName(e.Actor), SideName(e.Target.Value), e.Hit.Value, e.Critical))
                .ToArray());
        return JsonSerializer.Serialize(view, CombatDisplayContext.Default.CombatView);
    }

    static bool IsCombatEffect(string kind) => kind is "attack" or "opportunity" or "sacred-flame" or "guiding-bolt" or "cure-wounds";
    static string SideName(DndSide side) => side == DndSide.Player ? "player" : "enemy";

    CombatCellView[] ReachableCombatCells()
    {
        if (CombatMoving || battle is not { Outcome: DndOutcome.Ongoing, Turn: DndSide.Player, PlayerHp: > 0 }) return [];
        var start = HexCoordinates.FromPosition(Player);
        var enemy = HexCoordinates.FromPosition(Guard);
        var (costs, _) = CombatReach(DndSide.Player, start, enemy);
        return costs.Where(entry => entry.Value > 0).Select(entry =>
        {
            var at = entry.Key.Center();
            var surface = Math.Max(0, Vale.Surface(at, Built));
            return new CombatCellView(at.X, at.Y, surface, entry.Value, InMelee(entry.Key, enemy));
        }).ToArray();
    }

    SavedEncounter SaveEncounter()
    {
        if (battle == null || battle.Outcome == DndOutcome.Victory) return null;
        // A paid-for step lands on its hex if a save happens between animation frames.
        Vector2 player = battle.Turn == DndSide.Player && combatStep.HasValue ? combatStep.Value.Center() : Player;
        Vector2 guard = battle.Turn == DndSide.Sentinel && combatStep.HasValue ? combatStep.Value.Center() : Guard;
        return new(battle.Capture(), player.X, player.Y, guard.X, guard.Y);
    }

    void LoadEncounter(SavedEncounter saved, int version)
    {
        if (saved?.Battle == null || !Built || GuardHp <= 0 || Bell) return;
        var player = new Vector2(saved.PlayerX, saved.PlayerZ);
        var guard = new Vector2(saved.GuardX, saved.GuardZ);
        if (!Vale.CanStand(player, Built, Blocks) || !Vale.CanStand(guard, Built, Blocks) || player == guard) return;
        var state = saved.Battle;
        if (version < 6) state = state with { SpellSlots = DndEncounter.MaxSpellSlots, GuidingBoltExpiresRound = 0 };
        battle = DndEncounter.Restore(state);
        if (battle == null) return;
        Player = player;
        Guard = guard;
        enemyDelay = .5f;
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
