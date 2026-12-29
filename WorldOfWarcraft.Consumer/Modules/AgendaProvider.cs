using GamersCommunity.Core.Agenda;
using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.Players;
using GamersCommunity.Core.Rabbit;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Consumer.Models;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// Events the player signed up for, on their profile page. Nothing here waits for an answer: a sign-up is immediate.
/// </summary>
public sealed class AgendaProvider(WorldOfWarcraftDbContext context) : IGameAgendaProvider
{
    private const int MaxListed = 50;

    public async Task<GameAgenda> ListAsync(BusMessage message, CancellationToken ct = default)
    {
        if (await CallerAuth.FindPlayerIdAsync<Player>(context, message, ct) is not { } playerId)
            return new GameAgenda();

        var events = await EventViews.Summaries(
                EventViews.JoinedBy(context, playerId, DateTime.UtcNow)
                    .OrderBy(e => e.DateHourBegin)
                    .ThenBy(e => e.Id)
                    .Take(MaxListed),
                playerId)
            .ToListAsync(ct);

        // The line is kept per role, in sign-up order.
        var waited = events.Where(e => !IsRegistered(e)).Select(e => e.PublicId).ToList();
        var lines = await context.EventParticipants.AsNoTracking()
            .Where(p => waited.Contains(p.IdEventNavigation.PublicId)
                        && p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Waitlist)
            .OrderBy(p => p.Id)
            .Select(p => new
            {
                Event = p.IdEventNavigation.PublicId,
                Role = p.IdDirectionNavigation.Entitled,
                Character = p.IdCharactersNavigation.PublicId,
            })
            .ToListAsync(ct);

        return new GameAgenda
        {
            Outings =
            [
                .. events.Select(e => ToOuting(
                    e,
                    lines.Where(l => l.Event == e.PublicId && l.Role == e.ViewerSignup!.Role)
                        .TakeWhile(l => l.Character != e.ViewerSignup!.CharacterPublicId)
                        .Count() + 1)),
            ],
        };
    }

    public Task AnswerAsync(BusMessage message, GameAgendaAnswer answer, CancellationToken ct = default) =>
        throw new NotFoundException("REQUEST_NOT_FOUND", "This request no longer waits for an answer");

    private static bool IsRegistered(EventSummaryDto ev) => ev.ViewerSignup!.Status == EventParticipantStatusCodes.Registered;

    private static GameOuting ToOuting(EventSummaryDto ev, int rank)
    {
        var signup = ev.ViewerSignup!;
        var registered = IsRegistered(ev);
        var guild = ev.GuildName is null ? "" : $"{ev.GuildName}, ";
        var (en, fr) = signup.Role switch
        {
            DirectionCodes.Tank => (", tank", ", tank"),
            DirectionCodes.Heal => (", healer", ", soigneur"),
            DirectionCodes.Dps => (", DPS", ", DPS"),
            _ => ("", ""),
        };

        return new GameOuting
        {
            PublicId = ev.PublicId,
            Title = Text(ev.Title, ev.Title),
            Details = Text($"{guild}with {signup.CharacterPseudo}{en}", $"{guild}avec {signup.CharacterPseudo}{fr}"),
            Begin = DateTime.SpecifyKind(ev.Begin, DateTimeKind.Utc),
            End = DateTime.SpecifyKind(ev.End, DateTimeKind.Utc),
            Status = registered ? Text("Signed up", "Inscrit") : Text($"Waiting list, number {rank}", $"Liste d'attente, place {rank}"),
            Confirmed = registered,
            Path = $"/events/{ev.PublicId}",
        };
    }

    private static Dictionary<string, string> Text(string en, string fr) => new() { ["en"] = en, ["fr"] = fr };
}
