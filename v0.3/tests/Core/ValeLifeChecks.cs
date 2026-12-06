using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Tervain;

internal static class ValeLifeChecks
{
    static void Visit(Journey game, int site)
    {
        game.Visit(site);
        for (int i = 0; i < 2400; i++)
        {
            game.Tick(1f / 60, 0, 0, false);
            if (game.Planned == 0 && game.Work < 0 && game.CanReachSite(site)) return;
        }
        throw new InvalidOperationException("Could not reach " + Vale.Sites[site].Name);
    }

    static string[] Notices(Journey game)
    {
        var notices = new List<string>();
        for (string notice = game.ReadNotice(); notice.Length > 0; notice = game.ReadNotice())
            notices.Add(notice);
        return notices.ToArray();
    }

    static TownView Town(Journey game) => JsonSerializer.Deserialize(game.ReadTown(), TownDisplayContext.Default.TownView);

    static Journey PostCrossing(SavedCampaign campaign = null, SavedValeLife life = null)
    {
        var save = new Save(9, 14.75f, 4.8f, 0, 0, false, true, true, true,
            DndEncounter.PlayerMaxHp,
            Town: new SavedOpeningTown(Briefed: true, WaystationReached: true),
            Campaign: campaign, ValeLife: life);
        return Journey.Load(JsonSerializer.Serialize(save, SaveContext.Default.Save));
    }

    static SavedCampaign Finished(string allocation, string ending) =>
        new(Evidence: 7, SluiceRoll: 12, Allocation: allocation, RoadOpen: true,
            Expeditions: NeonExpeditions.Regions.Select(region => new SavedExpedition(region.Stops.Length,
                ending == "still-water" ? "witness" : "hearth")).ToArray(), Ending: ending);

    internal static void Run(Action<bool, string> check)
    {
        var fresh = new Journey();
        check(Town(fresh).Life.Writings.Length == 0 && Town(fresh).Life.Coda == "",
            "a fresh traveler starts with a blank field-notes page");
        Visit(fresh, 12);
        check(Notices(fresh).Contains("story|aldric-flood-post") &&
            Town(fresh).Life.Writings.Contains("aldric-flood-post"),
            "the voiced flood-post discovery also records the exact inscription for later reading");
        check(Town(Journey.Load(fresh.SaveGame())).Life.Writings.Contains("aldric-flood-post"),
            "a restored traveler retains found writings");

        var crossing = PostCrossing(new SavedCampaign(Evidence: 7, SluiceRoll: 10));
        Visit(crossing, 17);
        var withoutMargin = JsonSerializer.Deserialize(crossing.ReadCampaignScene(17), CampaignSceneContext.Default.CampaignScene);
        check(withoutMargin.Evidence == "" && withoutMargin.Choices.All(choice => choice.Consequence.Length > 15),
            "the council presents material tradeoffs before the first draw is chosen");
        Visit(crossing, 10);
        check(Notices(crossing).Contains("reading|mara-ledger-margin") && crossing.ObjectiveSite == 17 &&
            Town(crossing).Life.Writings.Contains("mara-ledger-margin"),
            "reading Mara’s ledger is local and leaves the Dry Bell investigation intact");
        Visit(crossing, 17);
        var withMargin = JsonSerializer.Deserialize(crossing.ReadCampaignScene(17), CampaignSceneContext.Default.CampaignScene);
        check(withMargin.Evidence.Contains("each household") && withMargin.Choices.Length == withoutMargin.Choices.Length,
            "Mara’s earlier ledger supplies context for the council while preserving all three decisions");

        foreach (string allocation in new[] { "rillford", "quarry", "rotation" })
        {
            var campaign = Finished(allocation, allocation == "rotation" ? "still-water" : "open-ledger");
            var home = PostCrossing(campaign);
            check(home.ObjectiveSite == 4 && Town(home).Jobs.Any(job => job.Id == "north-camp" && job.Site == 27),
                $"a previous completed save gains Bell Night and the Spire farewell after {allocation}");
            Visit(home, 4);
            string[] endingNotices = Notices(home);
            string page = "coda-bell-" + allocation;
            check(endingNotices.Contains("reading|" + page) && endingNotices.Contains("bell|") &&
                endingNotices.Contains("life-bell-echo|") == (allocation == "rotation") &&
                Town(home).Life.Coda == "bell-night" && home.ObjectiveSite < 0,
                $"Bell Night records the {allocation} epilogue and rings the correct number of strokes");
            home = Journey.Load(home.SaveGame());
            Visit(home, 4);
            check(Town(home).Life.Writings.Contains(page) && !Notices(home).Contains("bell|") &&
                !Town(home).Jobs.Any(job => job.Id == "north-camp" && job.Status == "available"),
                $"the {allocation} farewell and its journal page persist without repeating the final bell");
        }

        var settled = PostCrossing(Finished("rotation", "open-ledger"));
        foreach (var (site, page) in new[] { (15, "wenna-margin"), (16, "caleb-drawing") })
        {
            Visit(settled, site);
            check(Notices(settled).Contains("reading|" + page) && Town(settled).Life.Writings.Contains(page),
                $"after the Dry Bell is settled, site {site} offers {page} once");
            Visit(settled, site);
            check(!Notices(settled).Contains("reading|" + page), $"{page} does not repeat");
        }
        var unsettled = PostCrossing(new SavedCampaign(Evidence: 7, SluiceRoll: 12));
        Visit(unsettled, 15);
        check(!Notices(unsettled).Any(n => n.StartsWith("reading|wenna")),
            "the keeper's note never interrupts the sluice work before the allocation");
        settled = Journey.Load(settled.SaveGame());
        check(Town(settled).Life.Writings.Contains("caleb-drawing"), "the new Bellwether pages survive a reload");

        var north = PostCrossing(Finished("rotation", "still-water"));
        Visit(north, 27);
        check(Notices(north).Contains("reading|bowline-letters") &&
            Town(north).Life.Writings.Contains("memory-bowline") && Town(north).Life.Coda == "",
            "reading Corvin’s letters opens a memory without committing the traveler to his camp");
        Visit(north, 27);
        north = Journey.Load(north.SaveGame());
        var coda = Town(north).Life;
        check(coda.Coda == "north-camp" && coda.Writings.Contains("memory-pine-tea") &&
            coda.Writings.Contains("coda-corvin") && north.ObjectiveSite < 0,
            "the quiet north-camp farewell and its memory survive a reload");
    }
}
