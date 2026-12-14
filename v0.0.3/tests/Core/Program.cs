using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using System.Text.Json.Nodes;
using Tervain;
static void Check(bool condition,string message){if(!condition)throw new Exception(message); Console.WriteLine("PASS "+message);}
static void Travel(Journey j,int site){
    j.Visit(site);
    for(int i=0;i<2400;i++){j.Tick(1f/60,0,0,false);if(j.Planned==0 && j.Work<0)return;}
    throw new Exception("Could not reach "+Vale.Sites[site].Name);
}
static CombatView Encounter(Journey game) =>
    JsonSerializer.Deserialize(game.ReadCombat(), CombatDisplayContext.Default.CombatView);

static Save ReadSave(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);

static void VerifySpellJourney(Journey world, Action<bool, string> check)
{
    var initial = ReadSave(world);
    var battle = new DndEncounter(1, 8).Capture() with { RandomState = 3 };
    Journey At(Vector2 from, Vector2 target) => Journey.Load(JsonSerializer.Serialize(initial with
    {
        Combat = new SavedEncounter(battle, from.X, from.Y, target.X, target.Y)
    }, SaveContext.Default.Save));

    var blocked = At(new(7.2f, -8.9f), new(12.5f, -8.9f));
    check(Encounter(blocked) is { SpellSlots: 2, CanSacredFlame: false, CanGuidingBolt: false, CanCureWounds: true } &&
        !blocked.CombatCommand("sacred-flame") && Encounter(blocked).Hint.Contains("out of sight"),
        "the lodge blocks both ranged spells through the actual combat interface");
    check(blocked.CombatCommand("cure-wounds") && Encounter(blocked).Effects.Last() is
        { Kind: "cure-wounds", Actor: "player", Target: "player", Hit: true, Critical: false } && blocked.Hp == 12,
        "self healing works through the combat interface without a visible hostile target");

    var caster = At(new(6.4f, 0), new(9.4f, -2));
    using var view = JsonDocument.Parse(caster.ReadCombat());
    check(view.RootElement.GetProperty("maxSpellSlots").GetInt32() == 2 &&
        Encounter(caster) is { SpellSlots: 2, CanSacredFlame: true, CanGuidingBolt: true, CanCureWounds: true } &&
        caster.CombatCommand("guiding-bolt"), "the combat bridge publishes spell commands, slots, and enabled states for a visible target");
    var resolved = Encounter(caster);
    check(resolved is { SpellSlots: 1, CanSacredFlame: false, CanGuidingBolt: false, CanCureWounds: false } &&
        resolved.Effects.Last() is { Kind: "guiding-bolt", Actor: "player", Target: "enemy", Hit: false, Critical: false } &&
        !caster.CombatCommand("sacred-flame") && Math.Abs(caster.Facing - (float)Math.Atan2(3, -2)) < .001f,
        "a ranged miss still emits a directed effect, faces the sentinel, and prevents another action in the turn");

    string saved = caster.SaveGame();
    var loaded = Journey.Load(saved);
    check(Encounter(loaded).SpellSlots == 1 && Encounter(loaded).Effects.Last() == resolved.Effects.Last() &&
        !Encounter(loaded).Player.Action && ReadSave(loaded).Combat.Battle.RandomState == ReadSave(caster).Combat.Battle.RandomState,
        "a Journey save persists the spent slot, spent action, resolved effect, and dice state");
    var old = JsonNode.Parse(saved).AsObject();
    old["Version"] = 5;
    var oldBattle = old["Combat"]["Battle"].AsObject();
    oldBattle.Remove("SpellSlots");
    oldBattle.Remove("GuidingBoltExpiresRound");
    var migrated = Journey.Load(old.ToJsonString());
    check(Encounter(migrated) is { SpellSlots: 2, Player.Action: false } &&
        ReadSave(migrated).Combat.Battle.RandomState == ReadSave(caster).Combat.Battle.RandomState,
        "version 5 encounters gain the unspent spellbook without refreshing their action or changing the dice state");
}

static Journey FightSentinel(Journey game, Action<bool, string> check)
{
    var crossing = ReadSave(game);
    var ready = crossing with
    {
        CombatSeed = 168,
        Training = new(Drilled: true, PaddedCoat: true),
        World = crossing.World with { Inventory = [.. crossing.World.Inventory, new("hatchet", 1)] }
    };
    game = Journey.Load(JsonSerializer.Serialize(ready, SaveContext.Default.Save));
    game.Visit(4);
    for (int i = 0; i < 2400 && Encounter(game) == null; i++)
        game.Tick(1f / 60f, 0, 0, false);
    var encounter = Encounter(game);
    check(encounter is { Phase: "active", Round: 1, Turn: "player" } && game.Player.X > 5.25f &&
        encounter.Player.Initiative >= encounter.Enemy.Initiative,
        "crossing into the sentinel’s patrol area starts the initiative encounter");

    bool savedTurn = false;
    bool moved = false;
    for (int i = 0; i < 9000; i++)
    {
        encounter = Encounter(game);
        if (encounter.Phase != "active") break;
        if (encounter is { Turn: "player", Moving: false } && encounter.Player.Hp > 0)
        {
            if (!savedTurn && encounter.CanGuidingBolt && !encounter.CanAttack)
            {
                if (!game.CombatCommand("guiding-bolt")) throw new Exception("An opening spell was rejected.");
                var after = Encounter(game);
                check(!after.Player.Action && !game.CombatCommand("attack") && !game.CombatCommand("dash"),
                    "a second action on the same turn is rejected");
                var snapshot = ReadSave(game);
                game = Journey.Load(JsonSerializer.Serialize(snapshot, SaveContext.Default.Save));
                var loaded = Encounter(game);
                var persisted = ReadSave(game);
                check(loaded is { Phase: "active", Turn: "player" } && loaded.Round == after.Round &&
                    loaded.Player.Hp == after.Player.Hp && loaded.Enemy.Hp == after.Enemy.Hp &&
                    !loaded.Player.Action && loaded.Player.RemainingFeet == after.Player.RemainingFeet &&
                    persisted.CombatSeed == snapshot.CombatSeed &&
                    persisted.Combat.Battle.RandomState == snapshot.Combat.Battle.RandomState,
                    "a live encounter keeps its turn, spent action, movement, health, and next roll on reload");
                savedTurn = true;
                var step = loaded.Cells.FirstOrDefault(cell => cell.Hexes == 1 && cell.X >= game.Player.X);
                moved = step != null && game.Go(step.X, step.Z);
            }
            else if (encounter.CanAttack)
            {
                if (!game.CombatCommand("attack")) throw new Exception("An adjacent attack was rejected.");
            }
            else if (encounter.Player.Prone && game.CombatCommand("stand")) { }
            else if (encounter.Player.Action && encounter.Player.RemainingFeet >= 5 &&
                HexCoordinates.FromPosition(game.Player).DistanceTo(HexCoordinates.FromPosition(game.Guard)) > 1)
            {
                var guardCell = HexCoordinates.FromPosition(game.Guard);
                if (guardCell.ImmediateNeighbors().OrderBy(cell => Vector2.DistanceSquared(cell.Center(), game.Player))
                    .Any(cell => game.Go(cell.Center().X, cell.Center().Y))) moved = true;
                else game.CombatCommand("end");
            }
            else game.CombatCommand("end");
        }
        game.Tick(1f / 60f, 0, 0, false);
    }

    check(savedTurn && moved && Encounter(game).Phase == "victory" && game.GuardHp == 0 && game.Hp > 0,
        "the trained and equipped traveler can beat the barrow sentinel with an opening spell and tactical movement");
    check(ReadSave(game).Fate.Acts.Any(act => act is { Kind: "killing", Site: 13 }),
        "killing Aldric leaves his name with the Last Witness and unsettles rest");
    var restoredVictory = Journey.Load(game.SaveGame());
    var slainGuard = ReadSave(restoredVictory).World.Loot.Single(body => body.Id == 4);
    check(restoredVictory.Guard == game.Guard && new Vector2(slainGuard.X, slainGuard.Z) == game.Guard && slainGuard.Items.Length == 2,
        "Aldric’s body and unclaimed loot stay at the actual combat position after reloading");
    check(game.CombatCommand("continue") && !game.CombatLocked, "victory returns the player to open-world controls");
    return game;
}
{
    var traveler = new Journey();
    var shore = new Vector2(-3.75f, 10.25f);
    Check(traveler.Go(shore.X, shore.Y), "atlas fixture starts with a real route");
    var steps = traveler.Planned;
    var start = traveler.Player;
    Check(!traveler.TryAtlasLanding(-10.8f, 2.2f) && !traveler.TryAtlasLanding(float.NaN, 1)
        && !traveler.TryAtlasLanding(0, 0) && traveler.Player == start && traveler.Planned == steps,
        "blocked, invalid and deep-water landings preserve the original position and path");
    foreach (var destination in new Vector2[] { new(-11.154407f, 2.52f), new(-2.55f, 11.15f),
        new(-6.45f, -10.3f), new(-8.5f, 1.5f), shore })
    {
        Check(traveler.TryAtlasLanding(destination.X, destination.Y) && traveler.Player == destination
            && traveler.Planned == 0 && traveler.Speed == 0, "atlas moves instantly to " + destination);
        traveler.Tick(.1f, 0, 0, false);
        Check(traveler.Player == destination && Journey.Load(traveler.SaveGame()).Player == destination,
            "landing survives a simulation tick and save restore");
    }
}

HexChecks.Run(Check);
WorldChecks.Run(Check);
FieldWorkChecks.Run(Check);
BitCraftActionChecks.Run(Check);
BitCraftNavigationChecks.Run(Check);
BitCraftPathCornerChecks.Run(Check);
BitCraftMovementChecks.Run(Check);
BitCraftPocketChecks.Run(Check);
BitCraftProjectChecks.Run(Check);
SoloJourneyChecks.Run(Check);
SoloVoyageChecks.Run(Check);
DndEncounterChecks.Run(Check);
CombatReadinessChecks.Run(Check);
ThreatSupportChecks.Run(Check);
NpcCombatChecks.Run(Check);
ResidentSocialChecks.Run(Check);
ResidentRoutineChecks.Run(Check);
OpeningTownChecks.Run(Check);
SentinelParleyChecks.Run(Check);
NeonCampaignChecks.Run(Check);
ExpeditionLandmarkChecks.Run(Check);
ValeLifeChecks.Run(Check);
ValeFateChecks.Run(Check);
WestbankJusticeChecks.Run(Check);
LivingValeChecks.Run(Check);
SceneryChecks.Run(Check);
WadeChecks.Run(Check);
var g=new Journey();
var conversation=new Journey();
Travel(conversation,6);
Check(conversation.ReadNotice().StartsWith("talk|Mara Venn") && !conversation.Built && conversation.ObjectiveSite==0,"Mara explains the grain carts without advancing the quest");
Travel(conversation,5);
Check(conversation.ReadNotice().StartsWith("talk|Torren") && conversation.Timber==0 && conversation.Work<0,"Torren gives directions without consuming supplies");
Check(g.Player==Vale.Arrival && g.Hp==DndEncounter.PlayerMaxHp,"arrival on the west bank");
Check(!g.Go(Vale.Sites[4].Approach.X,Vale.Sites[4].Approach.Y),"unbuilt crossing blocks a route across the river");
Check(!g.Go(float.NaN,0),"invalid ray target rejected");
for(int x=-9;x<9;x++)for(int z=-9;z<9;z++){
    var h=new HexCoordinates(x,z);
    if(HexCoordinates.FromPosition(h.Center())!=h || h.ImmediateNeighbors().Any(n=>n.DistanceTo(h)!=1))throw new Exception("hex round trip");
}
Check(true,"clockwork axial centres and six neighbours");
var nav=new Navigator();var detour=nav.Route(new(-15,-7),new(-9,-7),false);
Check(detour.Count>1,"C5 pathfinder detours around the lodge");
var anchor=new Vector2(-15,-7);foreach(var p in detour){if(!Vale.Segment(anchor,p,false))throw new Exception("blocked edge");anchor=p;}
Check(Vector2.Distance(anchor,new(-9,-7))<.01f,"the detour lands at the requested point");
Travel(g,2);Check(!g.Rope,"loom cannot craft without rushes");
Travel(g,0);Travel(g,1);Check(g.Timber==1 && g.Rush==1,"both materials gathered by travelling");
Travel(g,2);Check(g.Rope && g.Rush==0,"rope recipe consumes rushes");
var saved=g.SaveGame();g=Journey.Load(saved);
Check(g.Rope&&g.Timber==1 && Vector2.Distance(g.Player,Vale.Sites[2].Approach)<.1f,"position and inventory restore");
Check(!Vale.CanStand(Vale.Sites[2].At,false) && !Vale.CanStand(Vale.Sites[0].At,false),"workbench and timber stop the traveler at their edges");
Travel(g,3);Check(g.Built && !g.Rope && g.Timber==0,"building consumes the recipe and opens the physical deck");
var route=nav.Route(g.Player,Vale.Sites[4].Approach,true);
Check(route.Count>0,"the restored crossing connects both banks");
VerifySpellJourney(g, Check);
g=FightSentinel(g,Check);
Travel(g,4);Check(g.Bell,"bell completes the crossing");
while(g.ReadNotice().Length>0){}
Travel(g,6);Check(g.ReadNotice().StartsWith("talk|Mara Venn: That’s the bell.") && g.Bell,"the reeve sends for the carters after the bell rings");
g=Journey.Load(g.SaveGame());Check(g.Bell && g.GuardHp==0&&g.Built,"completed world persists");
Check(Journey.Load("{oops").Player==Vale.Arrival,"damaged save returns to shore");
var random=new BitCraft.CommonRNG(12);var expected=random.Next();random.Reset();Check(random.Next()==expected,"upstream seeded generator replays");
