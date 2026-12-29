using GamersCommunity.Core.Enums;
using GamersCommunity.Core.Events;
using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.Moderation;
using GamersCommunity.Core.Outbox;
using GamersCommunity.Core.Platform;
using GamersCommunity.Core.Players;
using GamersCommunity.Core.Rabbit;
using GamersCommunity.Core.Serialization;
using GamersCommunity.Core.Services;
using Microsoft.EntityFrameworkCore;
using Serilog;
using WorldOfWarcraft.Consumer.Integration;
using WorldOfWarcraft.Consumer.Models;
using WorldOfWarcraft.Consumer.Modules;
using WorldOfWarcraft.Consumer.Security;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Services.Data;

/// <summary>
/// Calendar of the in-game events. A guild event belongs to its leader and officers, another one to the player who
/// organizes it.
/// </summary>
public class EventsService(
    WorldOfWarcraftDbContext context,
    IPlatformSanctionsClient sanctions,
    IPlatformModeratorsClient moderators,
    IPlatformReportsClient reports,
    IMessageRules rules,
    ICharacterDirectory characters,
    IEventNotifications notifications,
    IOutbox outbox,
    ILogger logger) : IBusService
{
    private const int MaxTitleLength = 80;
    private const int MaxDescriptionLength = 2000;
    private const int MaxPlaces = 40;
    private const int MaxIlvl = 9999;
    private const int MaxComingPerPlayer = 10;
    private const int MaxListed = 500;
    private static readonly TimeSpan MaxPeriod = TimeSpan.FromDays(62);
    private static readonly TimeSpan MaxDuration = TimeSpan.FromHours(24);
    private static readonly TimeSpan MaxNotice = TimeSpan.FromDays(366);
    private readonly WorldOfWarcraftDbContext _context = context;

    BusServiceTypeEnum IBusService.Type => BusServiceTypeEnum.DATA;
    public string Resource => "Events";

    public async Task<string> HandleAsync(BusMessage message, CancellationToken ct = default)
    {
        switch (message.Action?.ToUpperInvariant())
        {
            case "SEARCH":
                return JsonSafe.Serialize(await SearchAsync(message, ct));

            case "LISTMINE":
                return JsonSafe.Serialize(await ListMineAsync(message, ct));

            case "GET":
                return JsonSafe.Serialize(await GetAsync(message, ct));

            case "CREATE":
                return JsonSafe.Serialize(await CreateAsync(message, ct));

            case "UPDATE":
                return JsonSafe.Serialize(await UpdateAsync(message, ct));

            case "DELETE":
                return JsonSafe.Serialize(await DeleteAsync(message, ct));

            case "REPORT":
                return JsonSafe.Serialize(await ReportAsync(message, ct));
        }

        throw new InternalServerErrorException("ACTION_NOT_IMPLEMENTED", $"Action {message.Action} not implemented");
    }

    /// <summary>
    /// Events of a period, without those reserved to a guild the visitor is not in.
    /// </summary>
    private async Task<List<EventSummaryDto>> SearchAsync(BusMessage message, CancellationToken ct)
    {
        var request = string.IsNullOrWhiteSpace(message.Data)
            ? new EventSearchRequest()
            : ConsumerParamParser.ToObject<EventSearchRequest>(message.Data);
        var from = request.From?.ToUniversalTime() ?? DateTime.UtcNow;
        var to = request.To?.ToUniversalTime() ?? from.AddDays(31);
        if (to <= from || to - from > MaxPeriod)
            throw new BadRequestException("EVENT_PERIOD", $"The period must be positive and under {MaxPeriod.TotalDays} days");

        var viewer = await CallerAuth.FindPlayerIdAsync<Player>(_context, message, ct);
        return await EventViews.Summaries(
                EventViews.VisibleTo(_context.Events.AsNoTracking(), viewer)
                    .Where(e => e.DateHourEnd > from && e.DateHourBegin < to)
                    .OrderBy(e => e.DateHourBegin)
                    .ThenBy(e => e.Id)
                    .Take(MaxListed),
                viewer)
            .ToListAsync(ct);
    }

    private async Task<List<EventSummaryDto>> ListMineAsync(BusMessage message, CancellationToken ct)
    {
        var caller = await CallerAuth.RequirePlayerAsync<Player>(_context, message, ct);
        return await EventViews.Summaries(
                EventViews.JoinedBy(_context, caller.Id, DateTime.UtcNow)
                    .OrderBy(e => e.DateHourBegin)
                    .ThenBy(e => e.Id)
                    .Take(MaxListed),
                caller.Id)
            .ToListAsync(ct);
    }

    private async Task<EventDto> GetAsync(BusMessage message, CancellationToken ct)
    {
        var viewer = await CallerAuth.FindPlayerIdAsync<Player>(_context, message, ct);
        return await EventViews.GetAsync(_context, message.PublicId ?? Guid.Empty, viewer, ct);
    }

    private async Task<EventDto> CreateAsync(BusMessage message, CancellationToken ct)
    {
        var request = Parse<EventSaveRequest>(message);
        var caller = await CallerAuth.RequirePlayerAsync<Player>(_context, message, ct);
        await sanctions.EnsureCanPublishAsync(message, ct);

        var now = DateTime.UtcNow;
        var ev = new Event { PublicId = Guid.NewGuid(), CreationDate = now };
        if (request.GuildPublicId is { } guildPublicId)
        {
            var guildId = await _context.Guilds.AsNoTracking()
                .Where(g => g.PublicId == guildPublicId)
                .Select(g => (int?)g.Id)
                .FirstOrDefaultAsync(ct)
                ?? throw new NotFoundException("GUILD_NOT_FOUND", "Guild not found");
            var standing = await GuildAuth.RequireStandingAsync(_context, guildId, caller.Id, GuildRankCodes.Officer, ct);
            ev.IdGuild = guildId;
            ev.IdOrganizer = standing.ActingCharacterId;
        }
        else
        {
            ev.IdOrganizer = (await characters.RequireOwnedAsync(request.OrganizerCharacterPublicId ?? Guid.Empty, caller.Id, ct)).Id;
            var coming = await _context.Events.AsNoTracking().CountAsync(
                e => e.IdGuild == null && e.IdOrganizerNavigation!.IdPlayer == caller.Id && e.DateHourEnd > now, ct);
            if (coming >= MaxComingPerPlayer)
                throw new BadRequestException("EVENT_LIMIT", $"A player organizes at most {MaxComingPerPlayer} coming events");
        }

        Apply(ev, request, now);
        _context.Events.Add(ev);
        await _context.SaveChangesAsync(ct);

        return await EventViews.GetAsync(_context, ev.PublicId, caller.Id, ct);
    }

    private async Task<EventDto> UpdateAsync(BusMessage message, CancellationToken ct)
    {
        var request = Parse<EventSaveRequest>(message);
        var caller = await CallerAuth.RequirePlayerAsync<Player>(_context, message, ct);
        await sanctions.EnsureCanPublishAsync(message, ct);

        var (title, changed, promoted) = await EventWrites.RetryAsync(
            _context,
            async () =>
            {
                var now = DateTime.UtcNow;
                var ev = await EventWrites.LoadAsync(_context, request.PublicId, ct);
                if (!await EventViews.CanManageAsync(_context, ev, caller.Id, ct))
                    throw new ForbiddenException("FORBIDDEN", "Only the organizers change this event");
                EventWrites.EnsureNotStarted(ev, now);

                Apply(ev, request, now);
                if (!ev.Unlimited && ev.EventParticipants.Any(p => p.IdDirection is null))
                    throw new BadRequestException("EVENT_ROLES_MISSING", "Players are already signed up without a role");
                foreach (var role in DirectionCodes.All.Where(_ => !ev.Unlimited))
                {
                    if (EventSeats.Free(ev, ev.EventParticipants, role) < 0)
                        throw new BadRequestException("EVENT_PLACES_TAKEN", $"More players are already signed up as {role}");
                }

                if (ev.GuildOnly)
                    await EnsureOnlyMembersAsync(ev, ct);

                foreach (var participant in ev.EventParticipants.Where(_ => ev.Unlimited))
                    (participant.IdDirection, participant.IdDirectionNavigation) = (null, null);

                var registered = await EventWrites.RequireStatusAsync(_context, EventParticipantStatusCodes.Registered, ct);
                var gotPlace = EventSeats.Fill(ev, [.. ev.EventParticipants], registered, now);
                var others = ev.EventParticipants.Except(gotPlace)
                    .Where(p => p.IdCharactersNavigation.IdPlayer != caller.Id);
                await _context.SaveChangesAsync(ct);
                return (ev.Entitled, EventWrites.PlatformUsers(others), EventWrites.PlatformUsers(gotPlace));
            });

        await notifications.OnChangedAsync(request.PublicId, title, changed, ct);
        await notifications.OnPlaceFreedAsync(request.PublicId, title, promoted, ct);
        return await EventViews.GetAsync(_context, request.PublicId, caller.Id, ct);
    }

    /// <summary>
    /// The organizers cancel their event. Moderators of the site or of the game remove any, and must say why.
    /// </summary>
    private async Task<EventTargetRequest> DeleteAsync(BusMessage message, CancellationToken ct)
    {
        var request = Parse<EventDeleteRequest>(message);
        var playerId = await CallerAuth.FindPlayerIdAsync<Player>(_context, message, ct);

        var (title, recipients) = await EventWrites.RetryAsync(
            _context,
            async () =>
            {
                var ev = await EventWrites.LoadAsync(_context, request.PublicId, ct);
                if (playerId is not { } id || !await EventViews.CanManageAsync(_context, ev, id, ct))
                {
                    await moderators.EnsureGameModeratorAsync(message, PlatformEventsSubscriber.MicroserviceId, ct);
                    await StageRemovalNoticeAsync(ev, RemovalReason.Require(request.Rule, request.Explanation), ct);
                    logger.Information("Moderator {Moderator} deletes event {Event}.", message.Caller?.Subject, ev.PublicId);
                }

                var users = ev.DateHourEnd > DateTime.UtcNow
                    ? EventWrites.PlatformUsers(ev.EventParticipants.Where(p => p.IdCharactersNavigation.IdPlayer != playerId))
                    : [];
                _context.EventParticipants.RemoveRange(ev.EventParticipants);
                _context.Events.Remove(ev);
                await _context.SaveChangesAsync(ct);
                return (ev.Entitled, users);
            });

        await notifications.OnCancelledAsync(title, recipients, ct);
        return new EventTargetRequest { PublicId = request.PublicId };
    }

    /// <summary>
    /// Sends an event to the moderators of the site. Any account who sees it may report it.
    /// </summary>
    private async Task<EventTargetRequest> ReportAsync(BusMessage message, CancellationToken ct)
    {
        var request = Parse<EventReportRequest>(message);
        var viewer = await CallerAuth.FindPlayerIdAsync<Player>(_context, message, ct);
        var ev = await EventViews.VisibleTo(_context.Events.AsNoTracking(), viewer)
            .Where(e => e.PublicId == request.PublicId)
            .Select(e => new
            {
                e.PublicId,
                e.Entitled,
                e.Description,
                Author = e.IdOrganizerNavigation != null ? e.IdOrganizerNavigation.IdPlayerNavigation.PlatformUserPublicId : null,
            })
            .FirstOrDefaultAsync(ct);
        if (ev?.Author is not { } author)
            throw new NotFoundException("EVENT_NOT_FOUND", "Event not found");

        await reports.ReportContentAsync(
            message,
            new ReportedContent
            {
                AuthorPlatformUserPublicId = author,
                Source = "World of Warcraft event",
                Body = $"{ev.Entitled}\n{ev.Description}",
                LinkUrl = $"/{PlatformEventsSubscriber.GameSlug}/events/{ev.PublicId}",
                Rule = request.Rule,
                Details = request.Details,
            },
            ct);
        return new EventTargetRequest { PublicId = ev.PublicId };
    }

    private static TRequest Parse<TRequest>(BusMessage message) =>
        string.IsNullOrWhiteSpace(message.Data)
            ? throw new BadRequestException("DATA_MANDATORY", "Data mandatory")
            : ConsumerParamParser.ToObject<TRequest>(message.Data);

    private void Apply(Event ev, EventSaveRequest request, DateTime now)
    {
        var title = (request.Title ?? "").Trim();
        var description = (request.Description ?? "").Trim();
        var (begin, end) = (request.Begin.ToUniversalTime(), request.End.ToUniversalTime());

        if (title.Length is 0 or > MaxTitleLength)
            throw new BadRequestException("EVENT_TITLE", $"A title of {MaxTitleLength} characters at most is required");
        if (description.Length > MaxDescriptionLength)
            throw new BadRequestException("EVENT_DESCRIPTION", $"A description cannot exceed {MaxDescriptionLength} characters");
        if (!EventKindCodes.All.Contains(request.Kind))
            throw new BadRequestException("EVENT_KIND", $"Unknown event kind '{request.Kind}'");
        if (begin <= now || begin > now + MaxNotice || end <= begin || end - begin > MaxDuration)
            throw new BadRequestException("EVENT_DATES", "An event starts within a year and lasts 24 hours at most");
        if (request.GuildOnly && ev.IdGuild is null)
            throw new BadRequestException("EVENT_GUILD_REQUIRED", "Only a guild event can be reserved to members");
        if (request.MinimumIlvl is < 0 or > MaxIlvl)
            throw new BadRequestException("EVENT_ILVL", "Invalid minimum item level");
        int[] places = [request.TankPlaces, request.HealPlaces, request.DpsPlaces];
        if (!request.Unlimited && (places.Any(p => p is < 0 or > MaxPlaces) || places.Sum() is < 1 or > MaxPlaces))
            throw new BadRequestException("EVENT_PLACES", $"An event has 1 to {MaxPlaces} places");
        rules.EnsureAllowed($"{title}\n{description}", []);

        ev.Entitled = title;
        ev.Description = description;
        ev.Kind = request.Kind!;
        ev.DateHourBegin = begin;
        ev.DateHourEnd = end;
        ev.GuildOnly = request.GuildOnly;
        ev.MinimumIlvl = request.MinimumIlvl;
        ev.Unlimited = request.Unlimited;
        ev.TankPlaces = request.Unlimited ? 0 : request.TankPlaces;
        ev.HealPlaces = request.Unlimited ? 0 : request.HealPlaces;
        ev.DpsPlaces = request.Unlimited ? 0 : request.DpsPlaces;
        ev.ModificationDate = now;
    }

    private async Task EnsureOnlyMembersAsync(Event ev, CancellationToken ct)
    {
        var signedUp = ev.EventParticipants.Select(p => p.IdCharacters).ToList();
        var members = await _context.GuildMembers.AsNoTracking()
            .CountAsync(m => m.IdGuild == ev.IdGuild && signedUp.Contains(m.IdCharacter), ct);
        if (members < signedUp.Count)
            throw new BadRequestException("EVENT_HAS_OUTSIDERS", "Players from outside the guild are already signed up");
    }

    /// <summary>
    /// The Platform tells the organizer which rule the event broke. Saved with the removal.
    /// </summary>
    private async Task StageRemovalNoticeAsync(Event ev, RemovalReason reason, CancellationToken ct)
    {
        var author = await _context.Characters.AsNoTracking()
            .Where(c => c.Id == ev.IdOrganizer)
            .Select(c => c.IdPlayerNavigation.PlatformUserPublicId)
            .FirstOrDefaultAsync(ct);
        if (author is not { } authorPublicId)
            return;

        outbox.Add(IntegrationExchanges.GameNotifications, new GameContentRemovedEvent
        {
            Game = PlatformEventsSubscriber.GameSlug,
            AuthorPlatformUserPublicId = authorPublicId,
            Excerpt = GameContentRemovedEvent.ExcerptOf(ev.Entitled),
            Rule = reason.Rule,
            Explanation = reason.Explanation,
        });
    }
}
