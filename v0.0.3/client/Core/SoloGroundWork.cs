namespace Tervain;

internal sealed partial class SoloJourney
{
    bool InsideClaim(HexCoordinates hex) => OwnClaim() is { } claim && Complete(claim) &&
        hex.DistanceTo(new(claim.Q, claim.R)) <= ClaimRadius;

    bool LandOccupied(HexCoordinates hex) => hex == PlayerHex || caravan.Cell == hex || Starter(hex) != null || projects.ContainsKey(hex);

    static int GradeDirection(string id) => id switch
    {
        "raise" => 1, "lower" => -1, "level" => 0, _ => int.MinValue,
    };

    internal string Preview(string kind, int q, int r, string id)
    {
        if (!ValidCoordinates(q, r)) return "That hex is outside the survey.";
        var hex = new HexCoordinates(q, r);
        return kind switch
        {
            "launch" => LaunchBlock(hex),
            "grade" => GradeBlock(hex, id),
            _ => PlaceBlock(hex, Plan(id)),
        };
    }

    string GradeBlock(HexCoordinates hex, string id)
    {
        int direction = GradeDirection(id);
        if (direction == int.MinValue) return "Choose how to work the ground.";
        if (!InsideClaim(hex)) return "Work the ground within your completed claim.";
        if (PlayerHex.DistanceTo(hex) > 10) return "Walk nearer before surveying that ground.";
        if (pack.Count(SoloCatalog.WoodenSpade) == 0) return "Bring a wooden spade from a workbench.";
        if (stamina < 4) return "Rest or eat before working the ground.";
        return land.Check(hex, direction, terrain.Get, pack, LandOccupied);
    }

    string StartGrade(ActionOrder order)
    {
        string failure = GradeBlock(order.Hex, order.Id);
        if (failure.Length > 0) return failure;
        work.Start(order, clock, 1.12);
        return "";
    }

    void FinishGrade(ActionOrder order)
    {
        string failure = land.MoveSoil(order.Hex, GradeDirection(order.Id), terrain.Get, pack, LandOccupied);
        if (failure.Length > 0) { Announce(failure); return; }
        revision++;
        stamina = System.Math.Max(0, stamina - 3.3f);
        Award("masonry", 22);
        Announce(order.Id switch
        {
            "raise" => "Raised the ground with one soil.", "lower" => "Removed and stowed one soil.",
            _ => "The worked hex is closer to the surrounding grade.",
        });
    }
}
