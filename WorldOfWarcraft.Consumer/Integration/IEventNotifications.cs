namespace WorldOfWarcraft.Consumer.Integration;

/// <summary>
/// Tells the players who signed up for an event what happens to it, through the platform notification center. Never throws.
/// </summary>
public interface IEventNotifications
{
    Task OnChangedAsync(Guid eventPublicId, string title, IReadOnlyList<Guid> recipients, CancellationToken ct);

    Task OnCancelledAsync(string title, IReadOnlyList<Guid> recipients, CancellationToken ct);

    /// <summary>
    /// Tells players on the waiting list that they got a place.
    /// </summary>
    Task OnPlaceFreedAsync(Guid eventPublicId, string title, IReadOnlyList<Guid> recipients, CancellationToken ct);
}
