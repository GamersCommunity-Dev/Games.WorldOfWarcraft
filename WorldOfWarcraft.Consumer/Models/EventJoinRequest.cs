namespace WorldOfWarcraft.Consumer.Models;

public sealed class EventJoinRequest
{
    public Guid EventPublicId { get; init; }
    public Guid CharacterPublicId { get; init; }

    /// <summary>See <see cref="WorldOfWarcraft.Database.Models.DirectionCodes"/>. Ignored when the event is unlimited.</summary>
    public string? Role { get; init; }
}
