using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Tervain;

public sealed record Save(int Version, float X, float Z, int Timber, int Rush, bool Rope, bool Built, bool GuardDown, bool Bell, int Hp);
[JsonSerializable(typeof(Save))]
internal partial class SaveContext : JsonSerializerContext { }

public sealed class Journey
{
    readonly Navigator nav = new();
    List<Vector2> route = [];
    int next;
    string arrivalAction;
    int work = -1;
    float workTime, strike, roll, rollLock, enemyTimer;
    int enemyPhase; // Waiting, wind-up, recovery.
    Vector2 rollDirection;
    readonly Queue<string> notices = new();

    public Vector2 Player { get; private set; } = Vale.Arrival;
    public Vector2 Guard { get; private set; } = new(9.4f, -2);
    public float Facing { get; private set; } = 0.6f;
    public float Speed { get; private set; }
    public int Timber { get; private set; }
    public int Rush { get; private set; }
    public bool Rope { get; private set; }
    public bool Built { get; private set; }
    public bool Bell { get; private set; }
    public int Hp { get; private set; } = 3;
    public int GuardHp { get; private set; } = 3;
    public bool Dirty { get; private set; }
    public float WorkFraction => work < 0 ? 0 : workTime / WorkDuration(work);
    public int Work => work;
    public float Strike => strike;
    public float Roll => roll;
    public int GuardPhase => enemyPhase;
    public int Planned => route.Count - next;
    static float WorkDuration(int site) => site == 3 ? 1.2f : .65f;
    void Say(string kind, string message) => notices.Enqueue(kind + "|" + message);
    public string ReadNotice() => notices.TryDequeue(out string message) ? message : "";
    public string Objective => Bell ? "The crossing is open" : Built ? (GuardHp == 0 ? "Ring the Rillford bell" : "Drive the barrow guard from the bell") :
        Timber == 0 ? "Gather stormfall timber" : !Rope && Rush == 0 ? "Cut rushes from the riverbank" :
        !Rope ? "Braid a rope at the workbench" : "Repair the crossing";
    public int ObjectiveSite => Bell ? -1 : Built ? 4 : Timber == 0 ? 0 : !Rope && Rush == 0 ? 1 : !Rope ? 2 : 3;
    void CancelRoute() { route.Clear(); next = 0; arrivalAction = null; }
    public void Cancel() { CancelRoute(); work = -1; Speed = 0; }
    public bool Go(float x, float z)
    {
        Cancel();
        if (!float.IsFinite(x) || !float.IsFinite(z) || MathF.Abs(x) > 21 || MathF.Abs(z) > 14) return false;
        route = nav.Route(Player, new(x, z), Built);
        if (route.Count == 0) Say("hint", "The water is too deep here. Look for the crossing.");
        return route.Count > 0;
    }
    public int Nearest()
    {
        int best = -1; float closest = float.MaxValue;
        for (int i = 0; i < Vale.Sites.Length; i++)
        {
            var d = Vector2.Distance(Player, Vale.Sites[i].At);
            if (d <= Vale.Sites[i].Reach && d < closest) { best = i; closest = d; }
        }
        return best;
    }
    public void Visit(int i)
    {
        if (i < 0 || i >= Vale.Sites.Length) return;
        Cancel();
        var s = Vale.Sites[i];
        if (Vector2.Distance(Player, s.At) <= s.Reach) { Begin(i); return; }
        if (Go(s.Approach.X, s.Approach.Y)) arrivalAction = s.Id;
    }
    public void Interact()
    {
        int i = Nearest();
        if (i >= 0) Visit(i);
        else Say("hint", "Approach a landmark, or select it to walk there.");
    }
    void Begin(int i)
    {
        if (i is 5 or 6)
        {
            var toward = Vale.Sites[i].At - Player;
            Facing = MathF.Atan2(toward.X, toward.Y);
            if (i == 6)
            {
                var report = Bell ? "That’s the bell. I can send word to the carters. Three wagons of grain, and room for the miller’s boy." :
                    Built ? (GuardHp > 0 ? "The deck held. The carters are waiting for the bell, but that guard is still on the road." : "I can see the rope on the far belfry. Ring it and the carters will know it’s safe.") :
                    "Three grain carts on my ledger. All three stranded. Torren knows what the river left us for a new span.";
                Say("talk", "Mara Venn: " + report);
                return;
            }
            var line = Bell ? "Hear that? The grain carts can cross before sundown." :
                Built ? (GuardHp > 0 ? "Watch the sentinel’s shield. When it drops, strike." : "Give the bell a pull. They’re waiting for us upriver.") :
                Rope ? "Good rope. Lash the timbers to the posts on this bank." :
                Rush > 0 ? "My bench is by the house. Twist those rushes tight." :
                Timber > 0 ? "Cut the rushes south of my boat. The flood spared a good stand." :
                "The flood took our span. There’s sound timber on the track behind my house.";
            Say("talk", "Torren: " + line);
            return;
        }
        var text = i switch
        {
            0 when Timber > 0 || Built => "You have enough stormfall timber.",
            1 when Rush > 0 || Rope || Built => "You have enough river rushes.",
            2 when Rope || Built => "The rope is already braided.",
            2 when Rush == 0 => "The ferryman braids his rope from river rushes.",
            3 when Built => "The timbers hold. Rillford lies across the river.",
            3 when Timber == 0 || !Rope => "Fit the crossing with timber and braided rope.",
            4 when !Built => "Repair the crossing to reopen the road.",
            4 when GuardHp > 0 => "The barrow guard watches the bell. Strike from close range.",
            4 when Bell => "The bell carries across the Vale.",
            _ => ""
        };
        if (text.Length > 0) { Say("hint", text); return; }
        var look = Vale.Sites[i].At - Player;
        if (look.LengthSquared() > .001f) Facing = MathF.Atan2(look.X, look.Y);
        work = i; workTime = 0; Speed = 0;
    }
    void Complete()
    {
        switch (work)
        {
            case 0: Timber = 1; Say("wood", "Gathered stormfall timber."); break;
            case 1: Rush = 1; Say("rush", "Cut a bundle of river rushes."); break;
            case 2: Rush = 0; Rope = true; Say("craft", "Braided a length of ferry rope."); break;
            case 3: Timber = 0; Rope = false; Built = true; Say("build", "The planks settle. The road to Rillford is open."); break;
            case 4: Bell = true; Say("bell", "The bell answers. The grain carts can cross again."); break;
        }
        Dirty = true; work = -1;
    }
    public void Attack()
    {
        if (strike > 0 || roll > 0 || work >= 0) return;
        CancelRoute(); strike = .46f;
        if (Built && GuardHp > 0 && Vector2.Distance(Player, Guard) < 2.65f)
        {
            GuardHp--; var to = Guard - Player; Facing = MathF.Atan2(to.X, to.Y);
            if (GuardHp == 0) { enemyPhase = 0; Dirty = true; Say("defeat", "The guard falls. Ring the Rillford bell."); }
            else Say("hit", "Your blade catches the guard.");
        }
        else Say("swing", "");
    }
    public void Dodge()
    {
        if (rollLock > 0 || work >= 0) return;
        CancelRoute(); roll = .29f; rollLock = .95f; rollDirection = new(MathF.Sin(Facing), MathF.Cos(Facing)); Say("roll", "");
    }
    void Move(Vector2 delta)
    {
        var p = Player + delta;
        if (Vale.Segment(Player, p, Built)) Player = p;
        else
        {
            var x = Player + new Vector2(delta.X, 0);
            if (Vale.Segment(Player, x, Built)) Player = x;
            var z = Player + new Vector2(0, delta.Y);
            if (Vale.Segment(Player, z, Built)) Player = z;
        }
    }
    public void Tick(float elapsed, float x, float z, bool sprint)
    {
        if (!float.IsFinite(elapsed) || !float.IsFinite(x) || !float.IsFinite(z)) return;
        var dt = Math.Clamp(elapsed, 0, .18f);
        while (dt > 0) { var slice = Math.Min(dt, 1f / 60); TickOne(slice, new(x, z), sprint); dt -= slice; }
    }
    void TickOne(float dt, Vector2 keys, bool sprint)
    {
        var before = Player;
        strike = Math.Max(0, strike - dt); rollLock = Math.Max(0, rollLock - dt);
        if (roll > 0) { roll = Math.Max(0, roll - dt); Move(rollDirection * (7.1f * dt)); }
        else if (keys.LengthSquared() > .001f)
        {
            Cancel(); var d = Vector2.Normalize(keys); Facing = MathF.Atan2(d.X, d.Y);
            Move(d * ((sprint ? 5.2f : 3.35f) * dt));
        }
        else if (work >= 0)
        {
            workTime += dt; if (workTime >= WorkDuration(work)) Complete();
        }
        else if (next < route.Count)
        {
            var delta = route[next] - Player; var len = delta.Length();
            if (len > .001f) { var d = delta / len; Facing = MathF.Atan2(d.X, d.Y); Move(d * Math.Min(4.2f * dt, len)); }
            if (Vector2.DistanceSquared(Player, route[next]) < .0025f) next++;
            if (next >= route.Count)
            {
                var id = arrivalAction; CancelRoute();
                if (id != null) { var i = Array.FindIndex(Vale.Sites, s => s.Id == id); if (i >= 0 && Vector2.Distance(Player, Vale.Sites[i].At) <= Vale.Sites[i].Reach) Begin(i); }
            }
        }
        Speed = dt > 0 ? Vector2.Distance(before, Player) / dt : 0;
        if (Speed > 0.01f) Dirty = true;
        if (Built && GuardHp > 0) TickGuard(dt);
    }
    void TickGuard(float dt)
    {
        var delta = Player - Guard; var d = delta.Length();
        if (enemyPhase > 0)
        {
            enemyTimer -= dt;
            if (enemyTimer <= 0 && enemyPhase == 1)
            {
                if (d < 2.05f && roll <= 0)
                {
                    Hp--; Dirty = true; Say("hurt", "The guard strikes.");
                    if (Hp <= 0) { Player = Vale.Arrival; Hp = 3; GuardHp = 3; Guard = new(9.4f, -2); Cancel(); Say("recover", "You wake beside the ferryman’s road."); }
                }
                enemyPhase = 2; enemyTimer = 1.2f;
            }
            else if (enemyTimer <= 0) enemyPhase = 0;
        }
        else if (d < 1.8f) { enemyPhase = 1; enemyTimer = .82f; Say("warn", ""); }
        else if (d < 7 && Player.X > 5.25f)
        {
            var to = Guard + Vector2.Normalize(delta) * Math.Min(d, dt * 1.45f);
            if (Vale.Segment(Guard, to, true)) Guard = to;
        }
    }

    public string SaveGame()
    {
        Dirty = false;
        return JsonSerializer.Serialize(new Save(3, Player.X, Player.Y, Timber, Rush, Rope, Built, GuardHp == 0, Bell, Hp), SaveContext.Default.Save);
    }
    public static Journey Load(string json)
    {
        var game = new Journey();
        if (string.IsNullOrWhiteSpace(json)) return game;
        try
        {
            var s = JsonSerializer.Deserialize(json, SaveContext.Default.Save);
            if (s is null || s.Version != 3) return game;
            game.Built = s.Built; game.Bell = s.Built && s.Bell;
            game.GuardHp = s.Built && (s.GuardDown || game.Bell) ? 0 : 3;
            game.Timber = s.Built ? 0 : Math.Clamp(s.Timber, 0, 1);
            game.Rope = !s.Built && s.Rope;
            game.Rush = s.Built || game.Rope ? 0 : Math.Clamp(s.Rush, 0, 1);
            game.Hp = Math.Clamp(s.Hp, 1, 3);
            var pos = new Vector2(s.X, s.Z);
            if (Vale.CanStand(pos, s.Built) && (s.Built || pos.X < Vale.RiverX(pos.Y))) game.Player = pos;
        }
        catch (JsonException) { }
        return game;
    }
}
