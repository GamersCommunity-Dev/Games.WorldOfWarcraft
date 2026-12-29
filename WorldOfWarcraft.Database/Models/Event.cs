using GamersCommunity.Core.Database;

namespace WorldOfWarcraft.Database.Models;

/// <summary>
/// Outing in the game that characters sign up for. Run by a guild, or by the character who organizes it.
/// </summary>
public partial class Event : IKeyTable
{
    public int Id { get; set; }

    public Guid PublicId { get; set; }

    public DateTime CreationDate { get; set; }

    public DateTime ModificationDate { get; set; }

    public string Entitled { get; set; } = null!;

    /// <summary>
    /// One of <see cref="EventKindCodes"/>.
    /// </summary>
    public string Kind { get; set; } = null!;

    public DateTime DateHourBegin { get; set; }

    public DateTime DateHourEnd { get; set; }

    public string Description { get; set; } = null!;

    /// <summary>
    /// Item level a character needs to sign up, 0 when anyone may.
    /// </summary>
    public int MinimumIlvl { get; set; }

    /// <summary>
    /// Anyone may come: no role to pick and no limit of places. The places by role are then 0.
    /// </summary>
    public bool Unlimited { get; set; }

    public int TankPlaces { get; set; }

    public int HealPlaces { get; set; }

    public int DpsPlaces { get; set; }

    /// <summary>
    /// Only the characters of the guild see the event and sign up.
    /// </summary>
    public bool GuildOnly { get; set; }

    /// <summary>
    /// Guild the event is published for. Its leader and officers manage it, whoever created it.
    /// </summary>
    public int? IdGuild { get; set; }

    /// <summary>
    /// Null once the organizer of a guild event deleted their character.
    /// </summary>
    public int? IdOrganizer { get; set; }

    /// <summary>
    /// Changes with each sign-up, so that two players cannot take the last place at once.
    /// </summary>
    public byte[]? RowVersion { get; set; }

    public virtual ICollection<EventParticipant> EventParticipants { get; set; } = new List<EventParticipant>();

    public virtual Guild? IdGuildNavigation { get; set; }

    public virtual Character? IdOrganizerNavigation { get; set; }
}
