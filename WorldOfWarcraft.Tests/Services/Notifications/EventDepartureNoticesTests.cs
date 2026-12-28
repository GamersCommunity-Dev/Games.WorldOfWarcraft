using GamersCommunity.Core.Notifications;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Consumer.Integration;
using WorldOfWarcraft.Consumer.Modules;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Tests.Services.Notifications;

/// <summary>
/// Who hears about the events a deleted character was in.
/// </summary>
public sealed class EventDepartureNoticesTests : IGameNotifier, IDisposable
{
    private const int LeavingCharacter = 1;
    private const int WaitingCharacter = 2;

    private readonly WorldOfWarcraftDbContext _context = new(
        new DbContextOptionsBuilder<WorldOfWarcraftDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    private readonly List<GameNotification> _sent = [];
    private readonly Guid _waiter = Guid.NewGuid();

    public EventDepartureNoticesTests()
    {
        _context.Directions.Add(new Direction { Id = 1, Entitled = DirectionCodes.Dps });
        _context.EventParticipantStatuses.AddRange(
            new EventParticipantStatus { Id = 1, Entitled = EventParticipantStatusCodes.Registered },
            new EventParticipantStatus { Id = 2, Entitled = EventParticipantStatusCodes.Waitlist });
        AddCharacter(LeavingCharacter, Guid.NewGuid());
        AddCharacter(WaitingCharacter, _waiter);
        _context.SaveChanges();
    }

    public void Dispose() => _context.Dispose();

    Task IGameNotifier.NotifyAsync(GameNotification notification, CancellationToken ct)
    {
        _sent.Add(notification);
        return Task.CompletedTask;
    }

    [Fact]
    public async Task Next_in_line_hears_about_the_freed_place()
    {
        AddEvent(organizer: WaitingCharacter);

        await RemoveLeavingCharacterAsync();

        var sent = Assert.Single(_sent);
        Assert.Equal(EventNotifications.EventPlace, sent.Kind);
        Assert.Equal([_waiter], sent.Recipients);
    }

    [Fact]
    public async Task Others_hear_about_the_cancelled_outing()
    {
        AddEvent(organizer: LeavingCharacter);

        await RemoveLeavingCharacterAsync();

        var sent = Assert.Single(_sent);
        Assert.Equal(EventNotifications.EventChanged, sent.Kind);
        Assert.Equal([_waiter], sent.Recipients);
        Assert.Equal("/events", sent.Path);
        Assert.Empty(_context.Events);
    }

    private async Task RemoveLeavingCharacterAsync()
    {
        var departures = new EventDepartures(_context, new EventNotifications(this));
        await departures.StageCharactersRemovalAsync([LeavingCharacter], default);
        Assert.Empty(_sent);
        await _context.SaveChangesAsync();
        await departures.OnSavedAsync(default);
    }

    private void AddCharacter(int id, Guid platformUser) => _context.Characters.Add(new Character
    {
        Id = id,
        Pseudo = $"Character{id}",
        IdPlayerNavigation = new Player { Id = id, PlatformUserPublicId = platformUser },
    });

    private void AddEvent(int organizer)
    {
        _context.Events.Add(new Event
        {
            Id = 1,
            PublicId = Guid.NewGuid(),
            Entitled = "Raid",
            Description = "",
            Kind = EventKindCodes.Raid,
            DpsPlaces = 1,
            IdOrganizer = organizer,
            DateHourBegin = DateTime.UtcNow.AddDays(1),
            DateHourEnd = DateTime.UtcNow.AddDays(1).AddHours(3),
            EventParticipants =
            [
                new EventParticipant { Id = 1, IdCharacters = LeavingCharacter, IdDirection = 1, IdStatus = 1 },
                new EventParticipant { Id = 2, IdCharacters = WaitingCharacter, IdDirection = 1, IdStatus = 2 },
            ],
        });
        _context.SaveChanges();
        _context.ChangeTracker.Clear();
    }
}
