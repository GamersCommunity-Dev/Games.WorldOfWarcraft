namespace WorldOfWarcraft.Consumer.Models;

public sealed class EventReportRequest
{
    public Guid PublicId { get; init; }
    public string? Rule { get; init; }
    public string? Details { get; init; }
}
