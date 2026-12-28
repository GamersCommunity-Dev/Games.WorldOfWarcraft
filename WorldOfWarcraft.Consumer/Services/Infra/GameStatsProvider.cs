using GamersCommunity.Core.Stats;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Services.Infra;

/// <summary>
/// Figures of World of Warcraft for the Platform's administration dashboard (Core <c>docs/GAME_STATS.md</c>).
/// </summary>
public sealed class GameStatsProvider(WorldOfWarcraftDbContext context) : IGameStatsProvider
{
    private static readonly TimeSpan Window = TimeSpan.FromDays(30);

    public async Task<IReadOnlyList<GameStat>> CollectAsync(DateTime now, CancellationToken ct = default)
    {
        var since = now - Window;

        var players = context.Players.AsNoTracking();
        var characters = context.Characters.AsNoTracking();
        var guilds = context.Guilds.AsNoTracking();
        var messages = context.LfgAds.AsNoTracking();
        var applications = context.GuildApplications.AsNoTracking();

        // A guild is active when something happened in it over the window: a change of its page, a new member,
        // an application, a recruitment message or a wall post.
        var activeGuilds = await guilds.CountAsync(
            g => g.ModificationDate >= since
                 || g.GuildMembers.Any(m => m.CreationDate >= since)
                 || g.GuildApplications.Any(a => a.CreationDate >= since)
                 || g.LfgAds.Any(a => a.CreationDate >= since)
                 || g.GamePosts.Any(p => p.CreationDate >= since),
            ct);

        // LFG posts are chat messages, reposted every few minutes while someone is looking: none is an ad of its own.
        // So the messages measure the traffic of the chats, and the need behind them is counted in players and guilds.
        var recentMessages = messages.Where(m => m.CreationDate >= since);
        var recruiting = recentMessages.Where(m => m.Kind == LfgAdKinds.Recruitment && m.IdGuild != null);
        var recruitingGuilds = await recruiting.Select(m => m.IdGuild).Distinct().CountAsync(ct);

        // A guild is answered when it received an application while one of its messages was in the chat, however
        // many times it repeated itself.
        var answeredGuilds = await recruiting
            .Where(m => applications.Any(app => app.IdGuild == m.IdGuild
                                                && app.CreationDate >= m.CreationDate
                                                && app.CreationDate <= m.ExpiresAt))
            .Select(m => m.IdGuild)
            .Distinct()
            .CountAsync(ct);

        var accepted = applications.Where(a => a.IdStatusNavigation.Entitled == GuildApplicationStatusCodes.Accepted);

        return
        [
            Count("players", "Profiles", "Fiches", await players.CountAsync(ct), await players.CountAsync(p => p.CreationDate >= since, ct)),
            Count("characters", "Characters", "Personnages", await characters.CountAsync(ct), await characters.CountAsync(c => c.CreationDate >= since, ct)),
            Count("guilds", "Guilds", "Guildes", await guilds.CountAsync(ct), await guilds.CountAsync(g => g.CreationDate >= since, ct)),
            Count("guilds.active", "Active guilds (30 days)", "Guildes actives (30 jours)", activeGuilds),
            Count("lfg.messages", "Messages in the LFG and recruitment chats (30 days)", "Messages dans les tchats LFG et recrutement (30 jours)", await recentMessages.CountAsync(ct)),
            Count("lfg.players", "Players who posted in the LFG chat (30 days)", "Joueurs ayant écrit dans le tchat LFG (30 jours)", await recentMessages.Where(m => m.Kind == LfgAdKinds.LookingForGroup).Select(m => m.IdPlayer).Distinct().CountAsync(ct)),
            Count("recruit.guilds", "Guilds recruiting in the chat (30 days)", "Guildes recrutant dans le tchat (30 jours)", recruitingGuilds),
            Percent("recruit.guilds.answered", "Recruiting guilds that received an application (30 days)", "Guildes qui recrutent ayant reçu une candidature (30 jours)", answeredGuilds, recruitingGuilds),
            Count("applications.accepted", "Accepted applications", "Candidatures acceptées", await accepted.CountAsync(ct), await accepted.CountAsync(a => a.ReviewedAt >= since, ct)),
        ];
    }

    private static GameStat Count(string key, string en, string fr, int value, int? last30Days = null) => new()
    {
        Key = key,
        Label = new Dictionary<string, string> { ["en"] = en, ["fr"] = fr },
        Value = value,
        Last30Days = last30Days,
    };

    private static GameStat Percent(string key, string en, string fr, int part, int total) => new()
    {
        Key = key,
        Label = new Dictionary<string, string> { ["en"] = en, ["fr"] = fr },
        Value = total == 0 ? 0 : Math.Round(100.0 * part / total, 1),
        Unit = GameStatUnit.Percent,
    };
}
