using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.LinkCards;
using GamersCommunity.Core.Players;
using GamersCommunity.Core.Rabbit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using WorldOfWarcraft.Consumer.Configuration;
using WorldOfWarcraft.Consumer.Integration;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// Cards of the pages of the game, for the chats of the site and for Discord and the like.
/// </summary>
public sealed class LinkCardProvider(WorldOfWarcraftDbContext context, IOptions<AppSettings> settings) : IGameLinkCardProvider
{
    public async Task<GameLinkCard?> FindAsync(string path, BusMessage message, CancellationToken ct = default) =>
        path.Split('/') is ["", var page, var id] && Guid.TryParse(id, out var publicId)
            ? page switch
            {
                "players" => await PlayerAsync(publicId, ct),
                "guilds" => await GuildAsync(publicId, ct),
                "events" => await EventAsync(publicId, await CallerAuth.FindPlayerIdAsync<Player>(context, message, ct), ct),
                _ => null,
            }
            : null;

    private async Task<GameLinkCard> PlayerAsync(Guid publicId, CancellationToken ct)
    {
        var player = await context.Players.AsNoTracking()
            .Where(p => p.PublicId == publicId)
            .Select(p => new
            {
                Identity = context.PlatformUserSnapshots
                    .Where(s => s.PlatformUserPublicId == p.PlatformUserPublicId)
                    .Select(s => new { s.Nickname, s.Discriminator, s.AvatarUrl })
                    .FirstOrDefault(),
                Main = p.Characters
                    .Where(c => c.Main)
                    .Select(c => new
                    {
                        c.Pseudo,
                        c.Ilvl,
                        Server = c.IdServerNavigation.Entitled,
                        Class = c.IdMainSpecializationClassNavigation != null
                            ? c.IdMainSpecializationClassNavigation.IdClassNavigation.Entitled
                            : null,
                    })
                    .FirstOrDefault(),
                // The guild whose crest the sheet wears.
                Guild = p.Characters
                    .OrderByDescending(c => c.Main)
                    .ThenByDescending(c => c.Level)
                    .SelectMany(c => c.GuildMembers)
                    .Select(m => m.IdGuildNavigation.Entitled)
                    .FirstOrDefault(),
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("NOT_FOUND", "Cannot find ressource");

        var facts = new List<IReadOnlyDictionary<string, string>>();
        if (player.Main is { } main)
            facts.Add(Text($"iLvl {main.Ilvl}"));
        if (player.Guild is { } guild)
            facts.Add(Text(guild));

        return new GameLinkCard
        {
            Kind = Text("Player sheet", "Fiche de joueur"),
            Title = player.Identity?.Nickname ?? "",
            Suffix = string.IsNullOrEmpty(player.Identity?.Discriminator) ? null : $"#{player.Identity.Discriminator}",
            Accent = player.Main is null ? null : ClassColors.Of(player.Main.Class),
            ImageUrl = string.IsNullOrEmpty(player.Identity?.AvatarUrl) ? null : player.Identity.AvatarUrl,
            Line = player.Main is null
                ? null
                : Text(string.Join(" · ", new[] { player.Main.Pseudo, Term(player.Main.Class), Term(player.Main.Server) }.Where(t => t.Length > 0))),
            Facts = facts,
        };
    }

    private async Task<GameLinkCard> GuildAsync(Guid publicId, CancellationToken ct)
    {
        var sheet = await context.Guilds.AsNoTracking()
            .Where(g => g.PublicId == publicId)
            .Select(g => new
            {
                Guild = g,
                Server = g.IdServerNavigation.Entitled,
                Orientation = g.IdOrientationNavigation.Entitled,
                Faction = g.IdLeaderNavigation.IdAlignmentNavigation != null ? g.IdLeaderNavigation.IdAlignmentNavigation.Entitled : null,
                Members = g.GuildMembers.Count,
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("GUILD_NOT_FOUND", "Guild not found");

        return new GameLinkCard
        {
            Kind = Text("Guild", "Guilde"),
            Title = sheet.Guild.Entitled,
            Suffix = $"#{sheet.Guild.Discriminator}",
            ImageUrl = GuildCrestImage.Url(sheet.Guild, settings.Value.PublicAssetsUrl, sheet.Faction, "png"),
            LineHtml = sheet.Guild.Sentence,
            Facts =
            [
                Text(Term(sheet.Server)),
                sheet.Orientation switch
                {
                    GuildOrientationCodes.Pvpe => Text("PvE and PvP", "PvE et PvP"),
                    GuildOrientationCodes.Pvp => Text("PvP"),
                    _ => Text("PvE"),
                },
                sheet.Members == 1 ? Text("1 member", "1 membre") : Text($"{sheet.Members} members", $"{sheet.Members} membres"),
            ],
        };
    }

    private async Task<GameLinkCard> EventAsync(Guid publicId, int? playerId, CancellationToken ct)
    {
        var ev = await EventViews.GetSummaryAsync(context, publicId, playerId, ct);
        var (kind, color) = ev.Kind switch
        {
            EventKindCodes.Raid => (Text("Raid"), "#6b3fc4"),
            EventKindCodes.MythicPlus => (Text("Mythic+", "Mythique +"), "#0f6480"),
            EventKindCodes.Pvp => (Text("PvP", "JcJ"), "#9c2f45"),
            _ => (Text("Other", "Autre"), "#454f6b"),
        };

        // The roles the event has places for, or everybody when there is no limit.
        var counts = new List<GameLinkCardCount>();
        if (ev.TankPlaces > 0)
            counts.Add(new("tank", Text("Tanks"), $"{ev.TankCount} / {ev.TankPlaces}"));
        if (ev.HealPlaces > 0)
            counts.Add(new("heal", Text("Healers", "Soigneurs"), $"{ev.HealCount} / {ev.HealPlaces}"));
        if (ev.DpsPlaces > 0)
            counts.Add(new("dps", Text("DPS"), $"{ev.DpsCount} / {ev.DpsPlaces}"));

        var facts = new List<IReadOnlyDictionary<string, string>>();
        if (counts.Count == 0)
            facts.Add(Text($"{ev.RegisteredCount} signed up", ev.RegisteredCount == 1 ? "1 inscrit" : $"{ev.RegisteredCount} inscrits"));
        facts.Add(kind);
        if (ev.GuildName is { } guild)
            facts.Add(Text(guild));

        return new GameLinkCard
        {
            Kind = Text("Event", "Événement"),
            Title = ev.Title,
            Date = new GameLinkCardDate(DateTime.SpecifyKind(ev.Begin, DateTimeKind.Utc), color),
            Counts = counts,
            Facts = facts,
        };
    }

    /// <summary>
    /// Name of a reference item, e.g. <c>death_knight</c> → Death Knight. Same as <c>gameTerm</c> in the front.
    /// </summary>
    private static string Term(string? value) =>
        string.Join(' ', (value ?? "").Split('_', StringSplitOptions.RemoveEmptyEntries).Select(w => char.ToUpperInvariant(w[0]) + w[1..]));

    private static Dictionary<string, string> Text(string en, string? fr = null) =>
        fr is null ? new() { ["en"] = en } : new() { ["en"] = en, ["fr"] = fr };
}
