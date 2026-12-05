using System;
using System.Linq;
using System.Numerics;
using Tervain;
static void Check(bool condition,string message){if(!condition)throw new Exception(message); Console.WriteLine("PASS "+message);}
static void Travel(Journey j,int site){
    j.Visit(site);
    for(int i=0;i<2400;i++){j.Tick(1f/60,0,0,false);if(j.Planned==0 && j.Work<0)return;}
    throw new Exception("Could not reach "+Vale.Sites[site].Name);
}
HexChecks.Run(Check);
WorldChecks.Run(Check);
FieldWorkChecks.Run(Check);
SceneryChecks.Run(Check);
WadeChecks.Run(Check);
var g=new Journey();
var conversation=new Journey();
Travel(conversation,6);
Check(conversation.ReadNotice().StartsWith("talk|Mara Venn") && !conversation.Built && conversation.ObjectiveSite==0,"Mara explains the grain carts without advancing the quest");
Travel(conversation,5);
Check(conversation.ReadNotice().StartsWith("talk|Torren") && conversation.Timber==0 && conversation.Work<0,"Torren gives directions without consuming supplies");
Check(g.Player==Vale.Arrival && g.Hp==3,"arrival on the west bank");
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
g.Visit(4);
for(int i=0;i<2100 && g.GuardHp>0;i++){
    if(Vector2.Distance(g.Player,g.Guard)<2.4f)g.Attack();
    g.Tick(1f/60,0,0,false);
}
Check(g.GuardHp==0 && g.Hp>0,"the barrow guard can be defeated through ordinary combat");
Travel(g,4);Check(g.Bell,"bell completes the crossing");
while(g.ReadNotice().Length>0){}
Travel(g,6);Check(g.ReadNotice().StartsWith("talk|Mara Venn: That’s the bell.") && g.Bell,"the reeve sends for the carters after the bell rings");
g=Journey.Load(g.SaveGame());Check(g.Bell && g.GuardHp==0&&g.Built,"completed world persists");
Check(Journey.Load("{oops").Player==Vale.Arrival,"damaged save returns to shore");
var random=new BitCraft.CommonRNG(12);var expected=random.Next();random.Reset();Check(random.Next()==expected,"upstream seeded generator replays");
