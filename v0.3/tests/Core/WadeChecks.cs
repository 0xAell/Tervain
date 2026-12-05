using System;
using System.Linq;
using System.Numerics;
using System.Text.Json;
using Tervain;

static class WadeChecks
{
    static Journey At(Vector2 p, bool built = false)
    {
        var save = new Save(4, p.X, p.Y, 0, 0, false, built, false, false, 3);
        return Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    }

    public static void Run(Action<bool, string> check)
    {
        var dry = new Vector2(-1.55f, 4.8f);
        var ankles = new Vector2(-.43f, 4.8f);
        var shins = new Vector2(-.05f, 4.8f);
        var deep = new Vector2(Vale.RiverX(4.8f), 4.8f);
        check(Vale.CanStand(ankles, false) && Vale.CanStand(shins, false) &&
            Vale.WaterDepth(dry, false) == 0 && Vale.WaterDepth(ankles, false) > .04f &&
            Vale.WaterDepth(shins, false) > Vale.WaterDepth(ankles, false),
            "depth grows continuously from the dry bank into the wadeable shallows");
        check(!Vale.CanStand(deep, false) && !Vale.Segment(shins, deep, false)
            && Enumerable.Range(-52, 105).All(i => !Vale.CanStand(new(Vale.RiverX(i / 4f), i / 4f), false))
            && !new Navigator().Route(dry, new(5.9f, dry.Y), false).Any(),
            "the deep channel still blocks walking without the bridge along the full river reach");
        check(Vale.CanStand(new(1.65f, 0), true) && Vale.WaterDepth(new(1.65f, 0), true) == 0
            && Vale.WaterDepth(new(1.65f, 0), false) > Vale.MaxWadeDepth,
            "a repaired deck stays dry above the deep channel");
        check(HexWorld.Cells.Any(tile => Vale.WaterDepth(tile.Center, false) > .10f
            && Vale.CanStand(tile.Center, false) && !HexWorld.CanPlace(tile.Cell, false)),
            "wading never makes a flooded hex buildable");

        var traveler = At(dry);
        bool routed = traveler.Go(shins.X, shins.Y);
        for (int i = 0; i < 600 && traveler.Planned > 0; i++) traveler.Tick(1f / 60, 0, 0, false);
        check(routed && traveler.Planned == 0 && Vector2.Distance(shins, traveler.Player) < .025f
            && traveler.WaterDepth > .20f, "click travel can enter and stop in the shallows");
        float entered = traveler.WaterDepth;
        var restored = Journey.Load(traveler.SaveGame());
        check(Vector2.Distance(shins, restored.Player) < .025f && MathF.Abs(restored.WaterDepth - entered) < .01f,
            "a saved traveler resumes at their wading depth");
        var before = traveler.Player;
        for (int i = 0; i < 90; i++) traveler.Tick(1f / 60, 0, 0, false);
        check(traveler.Player.Y > before.Y + .02f && traveler.Player.Y < before.Y + .25f
            && traveler.Speed == 0, "standing in the shallows creates a gentle downstream pull");

        var upstream = At(shins);
        var downstream = At(shins);
        var land = At(dry);
        upstream.Tick(.08f, 0, -1, false);
        downstream.Tick(.08f, 0, 1, false);
        land.Tick(.08f, 0, 1, false);
        check(shins.Y - upstream.Player.Y < downstream.Player.Y - shins.Y
            && downstream.Player.Y - shins.Y < land.Player.Y - dry.Y,
            "wading slows each step and the current opposes upstream walking");
        var wetRunner = At(shins);
        var wetWalker = At(shins);
        wetRunner.Tick(.08f, 0, 1, true);
        wetWalker.Tick(.08f, 0, 1, false);
        wetRunner.Dodge();
        check(Vector2.Distance(wetRunner.Player, wetWalker.Player) < .006f && wetRunner.Roll == 0,
            "deep shallows take away a full sprint and dodge");
    }
}
