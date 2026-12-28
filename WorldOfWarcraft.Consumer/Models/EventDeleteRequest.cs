namespace WorldOfWarcraft.Consumer.Models;

public sealed class EventDeleteRequest
{
    public Guid PublicId { get; init; }

    /// <summary>Rule the event breaks, required from a moderator.</summary>
    public string? Rule { get; init; }

    public string? Explanation { get; init; }
}
