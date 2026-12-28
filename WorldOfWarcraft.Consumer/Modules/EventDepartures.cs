using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Consumer.Integration;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Modules;

public sealed class EventDepartures(WorldOfWarcraftDbContext context, IEventNotifications notifications) : IEventDepartures
{
    private readonly List<Func<CancellationToken, Task>> _notices = [];

    public async Task StageCharactersRemovalAsync(IReadOnlyCollection<int> characterIds, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var organized = await LoadAsync(
            context.Events.Where(e => e.IdOrganizer != null && characterIds.Contains(e.IdOrganizer.Value)), ct);
        foreach (var ev in organized)
        {
            if (ev.IdGuild is null && ev.DateHourEnd > now)
                StageCancellation(ev, characterIds, now);
            else
                ev.IdOrganizer = null;
        }

        await StageWithdrawalAsync(
            context.Events.Where(e => e.EventParticipants.Any(p => characterIds.Contains(p.IdCharacters))),
            characterIds,
            now,
            ct);
    }

    public async Task StageGuildRemovalAsync(int guildId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        foreach (var ev in await LoadAsync(context.Events.Where(e => e.IdGuild == guildId), ct))
            StageCancellation(ev, [], now);
    }

    public Task StageGuildDepartureAsync(int guildId, int characterId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return StageWithdrawalAsync(
            context.Events.Where(e => e.IdGuild == guildId
                                      && e.GuildOnly
                                      && e.DateHourBegin > now
                                      && e.EventParticipants.Any(p => p.IdCharacters == characterId)),
            [characterId],
            now,
            ct);
    }

    public async Task OnSavedAsync(CancellationToken ct)
    {
        foreach (var notice in _notices)
            await notice(ct);
        _notices.Clear();
    }

    private static Task<List<Event>> LoadAsync(IQueryable<Event> events, CancellationToken ct) =>
        events
            .Include(e => e.EventParticipants).ThenInclude(p => p.IdStatusNavigation)
            .Include(e => e.EventParticipants).ThenInclude(p => p.IdDirectionNavigation)
            .Include(e => e.EventParticipants).ThenInclude(p => p.IdCharactersNavigation.IdPlayerNavigation)
            .AsSplitQuery()
            .ToListAsync(ct);

    private void StageCancellation(Event ev, IReadOnlyCollection<int> leaving, DateTime now)
    {
        if (ev.DateHourEnd > now)
        {
            var recipients = ev.EventParticipants
                .Where(p => !leaving.Contains(p.IdCharacters))
                .Select(p => p.IdCharactersNavigation.IdPlayerNavigation.PlatformUserPublicId ?? Guid.Empty)
                .ToList();
            _notices.Add(ct => notifications.OnCancelledAsync(ev.Entitled, recipients, ct));
        }

        context.EventParticipants.RemoveRange(ev.EventParticipants);
        context.Events.Remove(ev);
    }

    private async Task StageWithdrawalAsync(
        IQueryable<Event> events,
        IReadOnlyCollection<int> characterIds,
        DateTime now,
        CancellationToken ct)
    {
        var registered = await context.EventParticipantStatuses
            .FirstAsync(s => s.Entitled == EventParticipantStatusCodes.Registered, ct);

        // An event cancelled earlier in this unit of work still comes out of the database.
        foreach (var ev in (await LoadAsync(events, ct)).Where(e => context.Entry(e).State != EntityState.Deleted))
        {
            var leaving = ev.EventParticipants.Where(p => characterIds.Contains(p.IdCharacters)).ToList();
            var staying = ev.EventParticipants.Except(leaving).ToList();
            context.EventParticipants.RemoveRange(leaving);
            if (ev.DateHourBegin <= now)
                continue;

            ev.ModificationDate = now;
            var recipients = EventSeats.Fill(ev, staying, registered, now)
                .Select(p => p.IdCharactersNavigation.IdPlayerNavigation.PlatformUserPublicId ?? Guid.Empty)
                .ToList();
            _notices.Add(ct => notifications.OnPlaceFreedAsync(ev.PublicId, ev.Entitled, recipients, ct));
        }
    }
}
