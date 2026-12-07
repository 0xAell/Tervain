using System;
using System.Numerics;
using System.Text.Json;
using BitCraft;
using Tervain;

internal static class BitCraftMovementChecks
{
    const float Frame = 1f / 60;

    internal static void Run(Action<bool, string> check)
    {
        var wasd = new WasdDirection();
        check(wasd.Steer(Vector2.UnitX, Frame) == new Vector2(.25f, 0)
            && wasd.Steer(Vector2.UnitY, Frame) == new Vector2(.1875f, .25f),
            "BitCraft WASD blends the previous direction toward the new input");
        wasd.Reset();
        check(!wasd.IsMoving && wasd.Steer(-Vector2.UnitX, Frame) == new Vector2(-.25f, 0),
            "releasing the keys clears the previous held direction");

        var journey = new Journey();
        journey.Visit(Array.FindIndex(Vale.Sites, site => site.Id == "dispatch-satchel"));
        var route = journey.TravelRoute();
        check(journey.Planned > 0 && route.Length == journey.Planned * 2 &&
            route[^2] == journey.Destination.X && route[^1] == journey.Destination.Y,
            "the minimap receives the same remaining corners the traveler follows to a town interaction");
        var start = journey.Player;
        journey.Tick(Frame, 1, 0, false);
        float firstStep = Vector2.Distance(start, journey.Player);
        check(journey.Planned == 0 && journey.TravelRoute().Length == 0 &&
            journey.Work < 0 && firstStep > 0 && firstStep < .02f,
            "the first manual step interrupts the approach while smoothly taking over movement");
        var beforeTurn = journey.Player;
        journey.Tick(Frame, 0, -1, false);
        check(journey.Player.X > beforeTurn.X && journey.Player.Y < beforeTurn.Y,
            "turning while holding movement carries the previous direction through the turn");
        var atRelease = journey.Player;
        journey.Tick(Frame, 0, 0, false);
        check(journey.Player == atRelease && journey.Speed == 0,
            "the traveler stops translating on dry ground when the keys are released");
        journey.Tick(Frame, 0, -1, false);
        check(journey.Player.X == atRelease.X && journey.Player.Y < atRelease.Y,
            "starting movement again does not carry the previous sideways direction");

        var startingPoint = new Vector2(-9.3f, .42f);
        var saved = new Save(4, startingPoint.X, startingPoint.Y, 0, 0, false, false, false, false, 12);
        var snapshot = JsonSerializer.Serialize(saved, SaveContext.Default.Save);
        var keyboard = Journey.Load(snapshot);
        var pointer = Journey.Load(snapshot);
        var quick = Journey.Load(snapshot);
        bool routed = pointer.Go(-5.2f, startingPoint.Y);
        for (int i = 0; i < 35; i++)
        {
            keyboard.Tick(Frame, 1, 0, false);
            pointer.Tick(Frame, 0, 0, false);
            quick.Tick(Frame, 1, 0, true);
        }
        check(routed && pointer.Planned > 0 && keyboard.Speed >= 4.5f
            && MathF.Abs(pointer.Speed - keyboard.Speed) < .13f && quick.Speed > keyboard.Speed + .35f,
            "point routes and held directions share a running pace, with a faster stride on Shift");
        var armoredKeyboard = RestoreWithCoat(saved);
        var armoredPointer = RestoreWithCoat(saved);
        bool armoredRoute = armoredPointer.Go(-5.2f, startingPoint.Y);
        for (int i = 0; i < 35; i++)
        {
            armoredKeyboard.Tick(Frame, 1, 0, true);
            armoredPointer.Tick(Frame, 0, 0, false);
        }
        check(armoredRoute && armoredPointer.Planned > 0 &&
            armoredPointer.Speed < pointer.Speed * .85f && armoredKeyboard.Speed < quick.Speed * .85f &&
            armoredKeyboard.Speed < Journey.ResidentFlightPace(5) && armoredKeyboard.Speed < Journey.ResidentFlightPace(6),
            "the coat slows both steering and click-to-walk, and villagers can outrun an armored sprint");

        float trackZ = .55f + .45f * MathF.Sin(-6 * .57f);
        check(Vale.SpeedFactor(new(-6, trackZ), Vector2.Zero, false) >
            Vale.SpeedFactor(new(-6, trackZ - 1.2f), Vector2.Zero, false) + .06f,
            "the center of a dry road carries a modest speed advantage over open meadow");
    }

    static Journey RestoreWithCoat(Save save) => Journey.Load(JsonSerializer.Serialize(
        save with { Training = new SavedCombatTraining(PaddedCoat: true) }, SaveContext.Default.Save));
}
