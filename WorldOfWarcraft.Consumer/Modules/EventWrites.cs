using GamersCommunity.Core.Exceptions;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// What the services of the event module share when they change an event.
/// </summary>
internal static class EventWrites
{
    private const int MaxAttempts = 5;

    /// <summary>
    /// Runs the change again on fresh data when somebody else changed the event, or signed the same character up, in the meantime.
    /// </summary>
    public static async Task<TResult> RetryAsync<TResult>(WorldOfWarcraftDbContext context, Func<Task<TResult>> change)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                return await change();
            }
            catch (DbUpdateException) when (attempt < MaxAttempts)
            {
                context.ChangeTracker.Clear();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new BadRequestException("EVENT_BUSY", "Many players are signing up, try again");
            }
        }
    }

    public static async Task<Event> LoadAsync(WorldOfWarcraftDbContext context, Guid publicId, CancellationToken ct) =>
        await context.Events
            .Include(e => e.EventParticipants).ThenInclude(p => p.IdStatusNavigation)
            .Include(e => e.EventParticipants).ThenInclude(p => p.IdDirectionNavigation)
            .Include(e => e.EventParticipants).ThenInclude(p => p.IdCharactersNavigation.IdPlayerNavigation)
            .FirstOrDefaultAsync(e => e.PublicId == publicId, ct)
        ?? throw new NotFoundException("EVENT_NOT_FOUND", "Event not found");

    public static Task<EventParticipantStatus> RequireStatusAsync(WorldOfWarcraftDbContext context, string code, CancellationToken ct) =>
        context.EventParticipantStatuses.FirstAsync(s => s.Entitled == code, ct);

    public static void EnsureNotStarted(Event ev, DateTime now)
    {
        if (ev.DateHourBegin <= now)
            throw new BadRequestException("EVENT_STARTED", "This event has already started");
    }

    public static List<Guid> PlatformUsers(IEnumerable<EventParticipant> participants) =>
        [.. participants
            .Select(p => p.IdCharactersNavigation.IdPlayerNavigation.PlatformUserPublicId)
            .OfType<Guid>()
            .Distinct()];
}
