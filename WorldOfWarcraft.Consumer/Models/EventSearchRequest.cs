namespace WorldOfWarcraft.Consumer.Models;

public sealed class EventSearchRequest
{
    /// <summary>Start of the period, now when missing.</summary>
    public DateTime? From { get; init; }

    /// <summary>End of the period, excluded. 31 days after its start when missing.</summary>
    public DateTime? To { get; init; }
}
