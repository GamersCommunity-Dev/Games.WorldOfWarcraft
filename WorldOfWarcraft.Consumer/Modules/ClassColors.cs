namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// Color of each class, as in <c>class-colors.ts</c> of the front.
/// </summary>
internal static class ClassColors
{
    private const string Neutral = "#8f9bb3";

    private static readonly Dictionary<string, string> Colors = new()
    {
        ["warrior"] = "#c69b6d",
        ["paladin"] = "#f48cba",
        ["hunter"] = "#aad372",
        ["rogue"] = "#fff468",
        ["priest"] = "#ffffff",
        ["shaman"] = "#0070dd",
        ["mage"] = "#3fc7eb",
        ["warlock"] = "#8788ee",
        ["monk"] = "#00ff98",
        ["druid"] = "#ff7c0a",
        ["demon_hunter"] = "#a330c9",
        ["death_knight"] = "#c41e3a",
        ["evoker"] = "#33937f",
    };

    public static string Of(string? className) => className is null ? Neutral : Colors.GetValueOrDefault(className, Neutral);
}
