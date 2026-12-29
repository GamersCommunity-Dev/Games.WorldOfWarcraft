namespace WorldOfWarcraft.Consumer.Models;

/// <summary>
/// Everything the form of an event holds: an update sends all of it again.
/// </summary>
public sealed class EventSaveRequest
{
    /// <summary>Event to update, ignored on creation.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Guild the event is published for. Null for an outing of the caller. Set on creation only.</summary>
    public Guid? GuildPublicId { get; init; }

    /// <summary>Character of the caller who organizes an outing without a guild. Set on creation only.</summary>
    public Guid? OrganizerCharacterPublicId { get; init; }

    public string? Title { get; init; }

    /// <summary>See <see cref="WorldOfWarcraft.Database.Models.EventKindCodes"/>.</summary>
    public string? Kind { get; init; }

    public string? Description { get; init; }
    public DateTime Begin { get; init; }
    public DateTime End { get; init; }
    public bool GuildOnly { get; init; }
    public int MinimumIlvl { get; init; }

    /// <summary>No role to pick and no limit of places: the places below are ignored.</summary>
    public bool Unlimited { get; init; }

    public int TankPlaces { get; init; }
    public int HealPlaces { get; init; }
    public int DpsPlaces { get; init; }
}
