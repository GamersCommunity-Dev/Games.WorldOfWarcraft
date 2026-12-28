namespace WorldOfWarcraft.Database.Models;

public static class EventKindCodes
{
    public const string Raid = "raid";
    public const string MythicPlus = "mythic_plus";
    public const string Pvp = "pvp";
    public const string Other = "other";

    public static readonly string[] All = [Raid, MythicPlus, Pvp, Other];
}
