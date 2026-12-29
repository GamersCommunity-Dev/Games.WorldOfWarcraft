using GamersCommunity.Core.Database;

namespace WorldOfWarcraft.Database.Models;

public partial class EventParticipant : IKeyTable
{
    public int Id { get; set; }

    public Guid PublicId { get; set; }

    public DateTime CreationDate { get; set; }

    public DateTime ModificationDate { get; set; }

    public int IdStatus { get; set; }

    /// <summary>
    /// Role the character takes for this event, which may differ from its usual one. Null when the event is unlimited.
    /// </summary>
    public int? IdDirection { get; set; }

    public int IdCharacters { get; set; }

    public int IdEvent { get; set; }

    public virtual Character IdCharactersNavigation { get; set; } = null!;

    public virtual Event IdEventNavigation { get; set; } = null!;

    public virtual Direction? IdDirectionNavigation { get; set; }

    public virtual EventParticipantStatus IdStatusNavigation { get; set; } = null!;
}
