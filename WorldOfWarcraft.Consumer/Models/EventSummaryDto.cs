namespace WorldOfWarcraft.Consumer.Models;

public class EventSummaryDto
{
    public Guid PublicId { get; init; }
    public string Title { get; init; } = "";
    public string Kind { get; init; } = "";
    public DateTime Begin { get; init; }
    public DateTime End { get; init; }
    public bool GuildOnly { get; init; }
    public int MinimumIlvl { get; init; }

    /// <summary>No role to pick and no limit of places: every count of places is 0.</summary>
    public bool Unlimited { get; init; }

    public int Places { get; init; }
    public int RegisteredCount { get; init; }

    public int TankPlaces { get; init; }
    public int TankCount { get; init; }
    public int HealPlaces { get; init; }
    public int HealCount { get; init; }
    public int DpsPlaces { get; init; }
    public int DpsCount { get; init; }

    public Guid? GuildPublicId { get; init; }
    public string? GuildName { get; init; }

    /// <summary>Character who organizes it, null when they left.</summary>
    public string? OrganizerPseudo { get; init; }
    public Guid? OrganizerPlayerPublicId { get; init; }

    /// <summary>The visitor has a character in the guild of the event.</summary>
    public bool ViewerInGuild { get; init; }

    public EventViewerSignupDto? ViewerSignup { get; init; }
}
