using GamersCommunity.Core.Notifications;

namespace WorldOfWarcraft.Consumer.Integration;

/// <summary>
/// Kinds are declared in <c>game.json</c>.
/// </summary>
public sealed class EventNotifications(IGameNotifier notifier) : IEventNotifications
{
    public const string EventChanged = "event_changed";
    public const string EventPlace = "event_place";

    public Task OnChangedAsync(Guid eventPublicId, string title, IReadOnlyList<Guid> recipients, CancellationToken ct) =>
        SendAsync(
            EventChanged,
            recipients,
            ($"{title} was changed", $"{title} a été modifié"),
            ("Check the date and the details of the event.", "Vérifiez la date et les détails de l'événement."),
            $"/events/{eventPublicId}",
            ct);

    public Task OnCancelledAsync(string title, IReadOnlyList<Guid> recipients, CancellationToken ct) =>
        SendAsync(
            EventChanged,
            recipients,
            ($"{title} is cancelled", $"{title} est annulé"),
            ("The event you signed up for will not take place.", "L'événement auquel vous étiez inscrit n'aura pas lieu."),
            "/events",
            ct);

    public Task OnPlaceFreedAsync(Guid eventPublicId, string title, IReadOnlyList<Guid> recipients, CancellationToken ct) =>
        SendAsync(
            EventPlace,
            recipients,
            ($"You have a place in {title}", $"Vous avez une place pour {title}"),
            ("You leave the waiting list and are now signed up.", "Vous quittez la liste d'attente et êtes maintenant inscrit."),
            $"/events/{eventPublicId}",
            ct);

    private Task SendAsync(
        string kind,
        IReadOnlyList<Guid> recipients,
        (string En, string Fr) title,
        (string En, string Fr) body,
        string path,
        CancellationToken ct) =>
        recipients.Count == 0
            ? Task.CompletedTask
            : notifier.NotifyAsync(
                new GameNotification
                {
                    Kind = kind,
                    Recipients = recipients,
                    Title = new Dictionary<string, string> { ["en"] = title.En, ["fr"] = title.Fr },
                    Body = new Dictionary<string, string> { ["en"] = body.En, ["fr"] = body.Fr },
                    Path = path,
                },
                ct);
}
