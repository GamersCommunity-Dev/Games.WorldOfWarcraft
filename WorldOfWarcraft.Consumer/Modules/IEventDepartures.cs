namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// What the event module does when a character, a player or a guild goes away. A <c>Stage</c> method only prepares the
/// change in the caller's unit of work; call <see cref="OnSavedAsync"/> once it is saved.
/// </summary>
public interface IEventDepartures
{
    /// <summary>
    /// Withdraws the characters from every event, and cancels the coming outings they organize without a guild.
    /// </summary>
    Task StageCharactersRemovalAsync(IReadOnlyCollection<int> characterIds, CancellationToken ct);

    /// <summary>
    /// Removes the events of a guild that ends.
    /// </summary>
    Task StageGuildRemovalAsync(int guildId, CancellationToken ct);

    /// <summary>
    /// Withdraws a character who leaves a guild from its coming events reserved to members.
    /// </summary>
    Task StageGuildDepartureAsync(int guildId, int characterId, CancellationToken ct);

    /// <summary>
    /// Tells the players about the cancelled events and the places they got.
    /// </summary>
    Task OnSavedAsync(CancellationToken ct);
}
