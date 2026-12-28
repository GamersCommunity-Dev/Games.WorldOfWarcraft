namespace WorldOfWarcraft.Consumer.Models;

public sealed class EventDto
{
    public EventSummaryDto Summary { get; init; } = new();
    public string Description { get; init; } = "";
    public int TankPlaces { get; init; }
    public int HealPlaces { get; init; }
    public int DpsPlaces { get; init; }

    /// <summary>The visitor may change or cancel the event.</summary>
    public bool CanManage { get; init; }

    /// <summary>In the order they signed up, which is also the order of the waiting list.</summary>
    public List<EventParticipantDto> Participants { get; init; } = [];
}
