namespace WorldOfWarcraft.Database.Models;

/// <summary>
/// Values of <see cref="Direction.Entitled"/>.
/// </summary>
public static class DirectionCodes
{
    public const string Tank = "tank";
    public const string Heal = "heal";
    public const string Dps = "dps";

    public static readonly string[] All = [Tank, Heal, Dps];
}
