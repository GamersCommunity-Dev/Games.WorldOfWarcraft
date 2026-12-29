namespace WorldOfWarcraft.Consumer.Models;

public sealed class EventParticipantDto
{
    public Guid CharacterPublicId { get; init; }
    public string Pseudo { get; init; } = "";
    public int Ilvl { get; init; }
    public string? ClassName { get; init; }
    public string? SpecializationName { get; init; }
    public Guid PlayerPublicId { get; init; }

    /// <summary>Null when the event is unlimited.</summary>
    public string? Role { get; init; }

    public string Status { get; init; } = "";
}
