using GamersCommunity.Core.Enums;
using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.Players;
using GamersCommunity.Core.Rabbit;
using GamersCommunity.Core.Serialization;
using GamersCommunity.Core.Services;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Consumer.Integration;
using WorldOfWarcraft.Consumer.Models;
using WorldOfWarcraft.Consumer.Modules;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Services.Data;

/// <summary>
/// Sign-ups. A player brings one character per event; when the role is full, it waits for a place.
/// </summary>
public class EventParticipantsService(
    WorldOfWarcraftDbContext context,
    ICharacterDirectory characters,
    IEventNotifications notifications) : IBusService
{
    private readonly WorldOfWarcraftDbContext _context = context;

    BusServiceTypeEnum IBusService.Type => BusServiceTypeEnum.DATA;
    public string Resource => "EventParticipants";

    public async Task<string> HandleAsync(BusMessage message, CancellationToken ct = default)
    {
        switch (message.Action?.ToUpperInvariant())
        {
            case "JOIN":
                return JsonSafe.Serialize(await JoinAsync(message, ct));

            case "LEAVE":
                return JsonSafe.Serialize(await LeaveAsync(message, ct));
        }

        throw new InternalServerErrorException("ACTION_NOT_IMPLEMENTED", $"Action {message.Action} not implemented");
    }

    private async Task<EventDto> JoinAsync(BusMessage message, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(message.Data))
            throw new BadRequestException("DATA_MANDATORY", "Data mandatory");

        var request = ConsumerParamParser.ToObject<EventJoinRequest>(message.Data);
        var caller = await CallerAuth.RequirePlayerAsync<Player>(_context, message, ct);
        var character = await characters.RequireOwnedAsync(request.CharacterPublicId, caller.Id, ct);

        await EventWrites.RetryAsync(
            _context,
            async () =>
            {
                var now = DateTime.UtcNow;
                var ev = await EventWrites.LoadAsync(_context, request.EventPublicId, ct);
                var role = ev.Unlimited
                    ? null
                    : await _context.Directions.FirstOrDefaultAsync(d => d.Entitled == request.Role, ct)
                        ?? throw new BadRequestException("EVENT_ROLE", $"Unknown role '{request.Role}'");

                if (ev.GuildOnly && !await _context.GuildMembers.AsNoTracking()
                        .AnyAsync(m => m.IdGuild == ev.IdGuild && m.IdCharacter == character.Id, ct))
                    throw new ForbiddenException("EVENT_GUILD_ONLY", "This event is reserved to the members of the guild");
                EventWrites.EnsureNotStarted(ev, now);
                if (ev.EventParticipants.Any(p => p.IdCharactersNavigation.IdPlayer == caller.Id))
                    throw new BadRequestException("EVENT_ALREADY_JOINED", "You already signed up for this event");
                if (character.Ilvl < ev.MinimumIlvl)
                    throw new BadRequestException("EVENT_ILVL_TOO_LOW", $"This event needs item level {ev.MinimumIlvl}");
                if (role is not null && EventSeats.Capacity(ev, role.Entitled) == 0)
                    throw new BadRequestException("EVENT_ROLE_CLOSED", "This event has no place for this role");

                var status = await EventWrites.RequireStatusAsync(
                    _context,
                    role is null || EventSeats.Free(ev, ev.EventParticipants, role.Entitled) > 0
                        ? EventParticipantStatusCodes.Registered
                        : EventParticipantStatusCodes.Waitlist,
                    ct);
                _context.EventParticipants.Add(new EventParticipant
                {
                    PublicId = Guid.NewGuid(),
                    IdEvent = ev.Id,
                    IdCharacters = character.Id,
                    IdDirection = role?.Id,
                    IdStatus = status.Id,
                    CreationDate = now,
                    ModificationDate = now,
                });
                ev.ModificationDate = now;
                return await _context.SaveChangesAsync(ct);
            });

        return await EventViews.GetAsync(_context, request.EventPublicId, caller.Id, ct);
    }

    private async Task<EventDto> LeaveAsync(BusMessage message, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(message.Data))
            throw new BadRequestException("DATA_MANDATORY", "Data mandatory");

        var request = ConsumerParamParser.ToObject<EventLeaveRequest>(message.Data);
        var caller = await CallerAuth.RequirePlayerAsync<Player>(_context, message, ct);

        var (title, promoted) = await EventWrites.RetryAsync(
            _context,
            async () =>
            {
                var now = DateTime.UtcNow;
                var ev = await EventWrites.LoadAsync(_context, request.EventPublicId, ct);
                EventWrites.EnsureNotStarted(ev, now);
                var leaving = ev.EventParticipants.FirstOrDefault(p => p.IdCharactersNavigation.IdPlayer == caller.Id)
                    ?? throw new BadRequestException("EVENT_NOT_JOINED", "You are not signed up for this event");

                var staying = ev.EventParticipants.Where(p => p != leaving).ToList();
                var registered = await EventWrites.RequireStatusAsync(_context, EventParticipantStatusCodes.Registered, ct);
                _context.EventParticipants.Remove(leaving);
                var gotPlace = EventSeats.Fill(ev, staying, registered, now);
                ev.ModificationDate = now;
                await _context.SaveChangesAsync(ct);
                return (ev.Entitled, EventWrites.PlatformUsers(gotPlace));
            });

        await notifications.OnPlaceFreedAsync(request.EventPublicId, title, promoted, ct);
        return await EventViews.GetAsync(_context, request.EventPublicId, caller.Id, ct);
    }
}
