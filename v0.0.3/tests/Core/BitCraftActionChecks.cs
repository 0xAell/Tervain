using System;
using System.Linq;
using System.Text.Json;
using BitCraft;
using Tervain;

internal static class BitCraftActionChecks
{
    public static void Run(Action<bool, string> check)
    {
        var action = new PlayerActionState<int>();
        action.Start(12, 10, 2);
        check(!action.TryConsume(13, 12) && !action.TryConsume(12, 11.8) && action.Progress(11) == .5f,
            "BitCraft timed action checks enforce the accepted target and timing");
        check(action.Due(12) && action.TryConsume(12, 12) && !action.TryConsume(12, 12),
            "BitCraft action completion consumes a work pulse once");
        action.Start(12, 20, 2);
        action.Cancel();
        check(!action.Due(30) && !action.TryConsume(12, 30), "cancelling a work pulse clears its claim");
        check(ProfessionWork.Hits(3, 2, 0, 2) == (3, 2) && ProfessionWork.Hits(1, 2, 0, 2) == (1, 1),
            "BitCraft extraction caps both progression and base experience at remaining work");
        var partial = new ProgressiveCraft(2, 3);
        check(partial.Completed(2) == 1 && partial.Refundable(2) == 0 && !partial.Finished(2),
            "the BitCraft cancellation rule credits completed crafts and refunds full unworked crafts");

        check(MathF.Abs(ProfessionWork.ExtractionDuration(1.8f, 1.2f, 1.3f) - 1.2f) < .0001f,
            "BitCraft extraction adds both speed bonuses before dividing the recipe duration");
        action.Start(12, 20, .7824);
        check(Math.Abs(action.ScheduledEnd - 20.782) < .000001 && action.Due(20.8),
            "BitCraft request timing rounds the queued window to milliseconds");
        action.Start(12, action.ScheduledEnd, .7824);
        check(Math.Abs(action.ScheduledEnd - 21.564) < .000001,
            "the next queued window begins at the previous scheduled end");

        var job = RopeBatch();
        job.CraftBatch("rope", 3);
        check(job.Rush == 2 && !job.Rope && Snapshot(job).CraftJobs.Single() == new SavedCraftJob("rope", 3, 0),
            "starting a batch reserves all materials before any output is granted");
        Advance(job, 1);
        check(Snapshot(job).CraftJobs.Single().Progress == 1 && !job.Rope && job.CancelAction(),
            "craft advances one stroke and suspending it does not grant partial output");
        var resumed = Journey.Load(job.SaveGame());
        Advance(resumed, 1);
        check(resumed.Rush == 2 && !resumed.Rope && Snapshot(resumed).CraftJobs.Single().Progress == 1,
            "the reserved materials and suspended job survive reloading");
        resumed.Craft("rope");
        Advance(resumed, 2);
        var done = Snapshot(resumed);
        check(done.CraftJobs.Length == 0 && done.World.Inventory.Single(item => item.Id == "rope").Count == 3
              && resumed.Rush == 2, "resuming keeps the original batch size and deposits its output exactly once");
        Advance(resumed, 2);
        check(Snapshot(resumed).World.Inventory.Single(item => item.Id == "rope").Count == 3,
            "completed craft output cannot be collected again by another clock tick");

        var cancel = RopeBatch();
        cancel.CraftBatch("rope", 3);
        Advance(cancel, 1);
        check(cancel.CancelCraft("rope") && !cancel.CancelCraft("rope") && cancel.Rush == 4 && cancel.Rope &&
            Snapshot(cancel).CraftJobs.Length == 0, "cancelling a batch collects completed items and refunds only unworked inputs");
    }

    static Journey RopeBatch()
    {
        var existing = Snapshot(new Journey());
        var save = existing with
        {
            Version = 7,
            World = existing.World with { Inventory = [new SavedStack("reeds", 5)] },
            CraftJobs = null,
        };
        return Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    }

    static Save Snapshot(Journey game) => JsonSerializer.Deserialize(game.SaveGame(), SaveContext.Default.Save);

    static void Advance(Journey game, int seconds)
    {
        for (int i = 0; i < seconds * 60; i++) game.Tick(1f / 60, 0, 0, false);
    }
}
