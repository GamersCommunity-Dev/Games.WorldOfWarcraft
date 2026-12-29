namespace WorldOfWarcraft.Consumer.Models;

/// <summary>
/// How the visitor signed up for an event.
/// </summary>
public sealed class EventViewerSignupDto
{
    public Guid CharacterPublicId { get; init; }
    public string CharacterPseudo { get; init; } = "";

    /// <summary>Null when the event is unlimited.</summary>
    public string? Role { get; init; }

    public string Status { get; init; } = "";
}
