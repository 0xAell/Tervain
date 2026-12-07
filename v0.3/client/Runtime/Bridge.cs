using System;
using System.Collections.Generic;
using System.Numerics;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;

namespace Tervain;

[SupportedOSPlatform("browser")]
public static partial class Bridge
{
    static Journey game = new();
    public static void Main() { }
    [JSExport] public static string Version() => "0.3.31";
    [JSExport] public static double RiverCenter(double z) => Vale.RiverX((float)z);
    [JSExport] public static void Start(string save) => game = Journey.Load(save);
    [JSExport] public static void Tick(double dt, double x, double z, bool sprint) => game.Tick((float)dt, (float)x, (float)z, sprint);
    [JSExport] public static void ReleaseMovement() => game.ReleaseMovement();
    [JSExport] public static bool Go(double x, double z) => game.Go((float)x, (float)z);
    [JSExport] public static double[] TravelRoute() => game.TravelRoute();
    [JSExport] public static void Visit(int i) => game.Visit(i);
    [JSExport] public static void MakeWestbankRestitution(int quote) => game.MakeWestbankRestitution(quote);
    [JSExport] public static void Act() => game.Interact();
    [JSExport] public static void Attack() => game.Attack();
    [JSExport] public static void Dodge() => game.Dodge();
    [JSExport] public static bool CombatAction(string action) => game.CombatCommand(action);
    [JSExport] public static string EnemySupport(string target) => game.EnemySupport(target);
    [JSExport] public static bool TryEnemyInsight(string target) => game.TryEnemyInsight(target);
    [JSExport] public static bool ApproachVolunteer(string target, string id) => game.ApproachVolunteer(target, id);
    [JSExport] public static bool TryRallyHelper(string target, string id) => game.TryRallyHelper(target, id);
    [JSExport] public static bool SignalHelper(string target) => game.SignalHelper(target);
    [JSExport] public static int PreviewEnemySpell(int q, int r, string id) => game.PreviewEnemySpell(q, r, id);
    [JSExport] public static string Encounter() => game.ReadCombat();
    [JSExport] public static string ResidentCrossingAdvice(int site) => game.ResidentCrossingAdvice(site);
    [JSExport] public static string RollDialogue(int site) => game.RollResidentCheck(site);
    [JSExport] public static string ReadResidentSocial(int site) => game.ReadResidentSocial(site);
    [JSExport] public static string ChooseResidentAction(int site, string action) => game.ChooseResidentAction(site, action);
    [JSExport] public static bool ReleaseResidentHold() => game.ReleaseResidentHold();
    [JSExport] public static bool SetPaddedCoat(bool equipped) => game.SetPaddedCoat(equipped);
    [JSExport] public static double[] Residents() => game.ResidentSnapshot();
    [JSExport] public static string ResidentActivity(int site) => game.ResidentActivity(site);
    [JSExport] public static string ResidentClock() => game.ResidentClockLabel();
    [JSExport] public static void TalkTime(double dt, int site) => game.TickConversation((float)dt, site);
    [JSExport] public static bool HasRestShelter() => game.HasRestShelter();
    [JSExport] public static string ShortRestBlock() => game.ShortRestBlock();
    [JSExport] public static string LongRestBlock() => game.LongRestBlock();
    [JSExport] public static string CampfireRestBlock(int id) => game.CampfireRestBlock(id);
    [JSExport] public static string RestPreview(bool longRest) => game.RestPreview(longRest);
    [JSExport] public static bool CanLongRest() => game.CanLongRest();
    [JSExport] public static bool LongRest() => game.LongRest();
    [JSExport] public static bool CanShortRest() => game.CanShortRest();
    [JSExport] public static bool ShortRest() => game.ShortRest();
    [JSExport] public static int RestHitDice() => game.RestHitDice;
    [JSExport] public static string Doors() => Journey.ReadDoors();
    [JSExport] public static int NearDoor() => game.NearDoor();
    [JSExport] public static int[] NearbyRoomActions() => game.NearbyRoomActions();
    [JSExport] public static bool VisitDoor(int id) => game.VisitDoor(id);
    [JSExport] public static bool UseRoomAction(int action) => game.UseRoomAction(action);
    [JSExport] public static string Loot() => game.ReadLoot();
    [JSExport] public static int NearLoot() => game.NearLoot();
    [JSExport] public static bool VisitLoot(int id) => game.VisitLoot(id);
    [JSExport] public static string Save() => game.SaveGame();
    [JSExport] public static string Notice() => game.ReadNotice();
    [JSExport] public static string Objective() => game.Objective;
    [JSExport] public static string SiteName(int i) => Vale.Sites[i].Name;
    [JSExport] public static double[] Site(int i) => [Vale.Sites[i].X, Vale.Sites[i].Z];
    [JSExport] public static double[] Nearby() => game.NearbyInteractions();
    [JSExport] public static double[] MapBounds() => [HexWorld.PlayWidth, HexWorld.PlayDepth];
    [JSExport] public static string Town() => game.ReadTown();
    [JSExport] public static string CampaignScene(int site) => game.ReadCampaignScene(site);
    [JSExport] public static bool CampaignChoice(int site, string choice) => game.ChooseCampaign(site, choice);
    [JSExport] public static int SiteCount() => Vale.Sites.Length;
    [JSExport] public static double Height(double x, double z) => Vale.Ground((float)x, (float)z);
    [JSExport] public static double Bank(double x, double z) => Vale.Bank((float)x, (float)z);
    [JSExport] public static bool DeckAt(double x, double z) => Vale.Deck(new((float)x, (float)z));
    [JSExport] public static double WaterDepth(double x, double z, bool built) =>
        Vale.WaterDepth(new((float)x, (float)z), built);
    [JSExport] public static string World() => game.ReadWorld();
    [JSExport] public static string BenchRestriction() => game.BenchRestriction;
    [JSExport] public static string LivingVale() => game.ReadLivingVale();
    [JSExport] public static void ObserveMarketArrivals(string arrived) => game.ObserveMarketArrivals(arrived);
    [JSExport] public static void FreightFootprint(double x, double z, double yaw, bool present) =>
        game.SetFreightFootprint(new((float)x, (float)z), (float)yaw, present);
    [JSExport] public static bool FreightAt(double x, double z) => game.FreightAt(new((float)x, (float)z));
    [JSExport] public static double LivingSurface(double x, double z) => game.LivingSurface(new((float)x, (float)z));
    [JSExport] public static bool CanTalkToNeighbor(double x, double z) => game.CanTalkToNeighbor(new((float)x, (float)z));
    [JSExport] public static bool ApproachNeighbor(double x, double z, bool retarget) =>
        game.ApproachNeighbor(new((float)x, (float)z), retarget);
    [JSExport] public static bool WildlifeClear(double x, double z) => game.WildlifeClear(new((float)x, (float)z));
    [JSExport] public static double LivingStep(double x, double z, double toX, double toZ) =>
        game.LivingStep(new((float)x, (float)z), new((float)toX, (float)toZ));
    [JSExport] public static double[] LivingDetour(double x, double z, double toX, double toZ) =>
        game.LivingDetour(new((float)x, (float)z), new((float)toX, (float)toZ));
    [JSExport] public static bool OfferRuthLoaf() => game.OfferRuthLoaf();
    [JSExport] public static bool Barter(string good) => game.BarterLivingVale(good);
    [JSExport] public static bool UseProvision(string item) => game.UseProvision(item);
    [JSExport] public static void GuideWestbankRecord() => game.GuideWestbankRecord();
    [JSExport] public static bool WaitAtMarket(bool untilOpen) => game.WaitAtLivingMarket(untilOpen);
    [JSExport] public static string Scenery() => ValeScenery.Read();
    [JSExport]
    public static double[] PaddockFence()
    {
        var points = new List<double>();
        foreach (var post in ValeScenery.PaddockPosts)
            points.AddRange([post.X, post.Y]);
        return points.ToArray();
    }
    [JSExport] public static void VisitNode(int id) => game.VisitNode(id);
    [JSExport] public static void HarvestNode(int id) => game.HarvestNode(id);
    [JSExport] public static void VisitPlacement(int id) => game.VisitPlacement(id);
    [JSExport] public static void ManagePlacement(int id) => game.VisitPlacement(id, manage: true);
    [JSExport] public static bool CanUsePlacement(int id) => game.CanUsePlacement(id);
    [JSExport] public static string PlacementRemovalBlock(int id) => game.PlacementRemovalBlock(id);
    [JSExport] public static void Craft(string id) => game.Craft(id);
    [JSExport] public static void CookAtCampfire(int id) => game.CookAtCampfire(id);
    [JSExport] public static void CraftBatch(string id, int quantity) => game.CraftBatch(id, quantity);
    [JSExport] public static bool CancelCraft(string id) => game.CancelCraft(id);
    [JSExport] public static bool CancelAction() => game.CancelAction();
    [JSExport] public static string CheckPlacement(string id, double x, double z, int rotation) => game.PreviewPlacement(id, (float)x, (float)z, rotation);
    [JSExport] public static bool Place(string id, double x, double z, int rotation) => game.Place(id, (float)x, (float)z, rotation);
    [JSExport] public static bool Remove(int id) => game.Remove(id);
    [JSExport] public static int TransferSpace(int id, string item, bool toCrate) => game.TransferSpace(id, item, toCrate);
    [JSExport] public static bool Transfer(int id, string item, int count) => game.Transfer(id, item, count);
    [JSExport] public static double HexRadius() => HexCoordinates.OuterRadius;
    [JSExport]
    public static double[] Tiles()
    {
        var data = new List<double>();
        foreach (var tile in HexWorld.Patch(92))
        {
            data.AddRange([tile.Cell.X, tile.Cell.Z, tile.Center.X, tile.Center.Y, tile.Elevation, (int)tile.Kind]);
            for (int corner = 0; corner < 6; corner++) data.Add(tile.CornerElevation(corner));
        }
        return data.ToArray();
    }
    [JSExport]
    public static double[] Landscape(int cells, double span)
    {
        cells = Math.Clamp(cells, 1, 260);
        var data = new double[(cells + 1) * (cells + 1) * 2]; int i = 0;
        for (int z = 0; z <= cells; z++) for (int x = 0; x <= cells; x++)
        {
            float px = (float)((x / (double)cells - .5) * span), pz = (float)((z / (double)cells - .5) * span);
            data[i++] = Vale.Ground(px, pz); data[i++] = Vale.Bank(px, pz);
        }
        return data;
    }
    [JSExport]
    public static double[] Dressing(int seed, int count)
    {
        var rng = new BitCraft.CommonRNG(seed); var result = new List<double>();
        for (var i = 0; i < Math.Clamp(count, 0, 24000); i++) result.Add(rng.NextDouble01());
        return result.ToArray();
    }
    [JSExport] public static string WorkLabel() => game.WorkLabel;
    [JSExport]
    public static double[] State() => [game.Player.X,game.Player.Y,game.Facing,game.Speed,
        game.Timber,game.Rush,game.Rope?1:0,game.Built?1:0,game.Bell?1:0,game.Hp,
        game.Guard.X,game.Guard.Y,game.GuardHp,game.GuardPhase,game.Strike,game.Roll,
        game.Work,game.WorkFraction,game.Nearest(),game.ObjectiveSite,game.Dirty?1:0,game.Planned,
        game.PlayerSurface,game.WorldRevision,game.IsIndoors?-1:game.NearNode(),game.IsIndoors?-1:game.NearPlacement(),
        game.WaterDepth,game.Destination.X,game.Destination.Y,game.DestinationSurface,game.CombatRevision,
        game.GatherTool,game.CurrentRoom,game.HeldResidentSite,game.OwnsPaddedCoat?1:0,game.PaddedCoatEquipped?1:0,game.WorkSubject,game.CookingFire];
}
