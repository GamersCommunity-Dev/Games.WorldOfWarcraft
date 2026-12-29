using GamersCommunity.Core.Exceptions;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Consumer.Models;
using WorldOfWarcraft.Consumer.Security;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// What a visitor sees of the events.
/// </summary>
internal static class EventViews
{
    public static IQueryable<Event> VisibleTo(IQueryable<Event> events, int? playerId) =>
        events.Where(e => !e.GuildOnly
                          || e.IdGuildNavigation!.GuildMembers.Any(m => m.IdCharacterNavigation.IdPlayer == playerId));

    /// <summary>
    /// Events that are not over and that the player signed up for.
    /// </summary>
    public static IQueryable<Event> JoinedBy(WorldOfWarcraftDbContext context, int playerId, DateTime now) =>
        context.Events.AsNoTracking().Where(e =>
            e.DateHourEnd > now && e.EventParticipants.Any(p => p.IdCharactersNavigation.IdPlayer == playerId));

    public static IQueryable<EventSummaryDto> Summaries(IQueryable<Event> events, int? playerId) =>
        events.Select(e => new EventSummaryDto
        {
            PublicId = e.PublicId,
            Title = e.Entitled,
            Kind = e.Kind,
            Begin = e.DateHourBegin,
            End = e.DateHourEnd,
            GuildOnly = e.GuildOnly,
            MinimumIlvl = e.MinimumIlvl,
            Unlimited = e.Unlimited,
            Places = e.TankPlaces + e.HealPlaces + e.DpsPlaces,
            RegisteredCount = e.EventParticipants.Count(p => p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Registered),
            TankPlaces = e.TankPlaces,
            TankCount = e.EventParticipants.Count(p => p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Registered
                                                       && p.IdDirectionNavigation!.Entitled == DirectionCodes.Tank),
            HealPlaces = e.HealPlaces,
            HealCount = e.EventParticipants.Count(p => p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Registered
                                                       && p.IdDirectionNavigation!.Entitled == DirectionCodes.Heal),
            DpsPlaces = e.DpsPlaces,
            DpsCount = e.EventParticipants.Count(p => p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Registered
                                                       && p.IdDirectionNavigation!.Entitled == DirectionCodes.Dps),
            GuildPublicId = e.IdGuildNavigation != null ? e.IdGuildNavigation.PublicId : null,
            GuildName = e.IdGuildNavigation != null ? e.IdGuildNavigation.Entitled : null,
            OrganizerPseudo = e.IdOrganizerNavigation != null ? e.IdOrganizerNavigation.Pseudo : null,
            OrganizerPlayerPublicId = e.IdOrganizerNavigation != null ? e.IdOrganizerNavigation.IdPlayerNavigation.PublicId : null,
            ViewerInGuild = e.IdGuildNavigation != null
                            && e.IdGuildNavigation.GuildMembers.Any(m => m.IdCharacterNavigation.IdPlayer == playerId),
            ViewerSignup = e.EventParticipants
                .Where(p => p.IdCharactersNavigation.IdPlayer == playerId)
                .Select(p => new EventViewerSignupDto
                {
                    CharacterPublicId = p.IdCharactersNavigation.PublicId,
                    CharacterPseudo = p.IdCharactersNavigation.Pseudo,
                    Role = p.IdDirectionNavigation != null ? p.IdDirectionNavigation.Entitled : null,
                    Status = p.IdStatusNavigation.Entitled,
                })
                .FirstOrDefault(),
        });

    public static async Task<EventSummaryDto> GetSummaryAsync(WorldOfWarcraftDbContext context, Guid publicId, int? playerId, CancellationToken ct)
    {
        var one = context.Events.AsNoTracking().Where(e => e.PublicId == publicId);
        return await Summaries(VisibleTo(one, playerId), playerId).FirstOrDefaultAsync(ct)
            ?? (await one.AnyAsync(ct)
                ? throw new ForbiddenException("EVENT_GUILD_ONLY", "This event is reserved to the members of the guild")
                : throw new NotFoundException("EVENT_NOT_FOUND", "Event not found"));
    }

    public static async Task<EventDto> GetAsync(WorldOfWarcraftDbContext context, Guid publicId, int? playerId, CancellationToken ct)
    {
        var ev = await context.Events.AsNoTracking().FirstOrDefaultAsync(e => e.PublicId == publicId, ct)
            ?? throw new NotFoundException("EVENT_NOT_FOUND", "Event not found");
        var summary = await GetSummaryAsync(context, publicId, playerId, ct);

        return new EventDto
        {
            Summary = summary,
            Description = ev.Description,
            TankPlaces = ev.TankPlaces,
            HealPlaces = ev.HealPlaces,
            DpsPlaces = ev.DpsPlaces,
            CanManage = playerId is { } id && await CanManageAsync(context, ev, id, ct),
            Participants = await context.EventParticipants.AsNoTracking()
                .Where(p => p.IdEvent == ev.Id)
                .OrderBy(p => p.Id)
                .Select(p => new EventParticipantDto
                {
                    CharacterPublicId = p.IdCharactersNavigation.PublicId,
                    Pseudo = p.IdCharactersNavigation.Pseudo,
                    Ilvl = p.IdCharactersNavigation.Ilvl,
                    ClassName = p.IdCharactersNavigation.IdMainSpecializationClassNavigation != null
                        ? p.IdCharactersNavigation.IdMainSpecializationClassNavigation.IdClassNavigation.Entitled
                        : null,
                    SpecializationName = p.IdCharactersNavigation.IdMainSpecializationClassNavigation != null
                        ? p.IdCharactersNavigation.IdMainSpecializationClassNavigation.IdSpecializationNavigation.Entitled
                        : null,
                    PlayerPublicId = p.IdCharactersNavigation.IdPlayerNavigation.PublicId,
                    Role = p.IdDirectionNavigation != null ? p.IdDirectionNavigation.Entitled : null,
                    Status = p.IdStatusNavigation.Entitled,
                })
                .ToListAsync(ct),
        };
    }

    /// <summary>
    /// The leader and officers manage a guild event, the organizer any other one.
    /// </summary>
    public static async Task<bool> CanManageAsync(WorldOfWarcraftDbContext context, Event ev, int playerId, CancellationToken ct) =>
        ev.IdGuild is { } guildId
            ? GuildAuth.CanModerate((await GuildAuth.FindStandingAsync(context, guildId, playerId, ct))?.Rank)
            : await context.Characters.AsNoTracking().AnyAsync(c => c.Id == ev.IdOrganizer && c.IdPlayer == playerId, ct);
}
