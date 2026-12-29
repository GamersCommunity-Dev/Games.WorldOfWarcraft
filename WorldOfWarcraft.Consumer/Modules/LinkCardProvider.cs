using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.LinkCards;
using GamersCommunity.Core.Rabbit;
using Microsoft.EntityFrameworkCore;
using WorldOfWarcraft.Database.Context;

namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// Cards of the pages of the game, for the chats of the site and for Discord and the like.
/// </summary>
public sealed class LinkCardProvider(WorldOfWarcraftDbContext context) : IGameLinkCardProvider
{
    public async Task<GameLinkCard?> FindAsync(string path, BusMessage message, CancellationToken ct = default) =>
        path.Split('/') is ["", var page, var id] && Guid.TryParse(id, out var publicId)
            ? page switch
            {
                "players" => await PlayerAsync(publicId, ct),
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
            Kind = Text("Player sheet", "Fiche joueur"),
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

    /// <summary>
    /// Name of a reference item, e.g. <c>death_knight</c> → Death Knight. Same as <c>gameTerm</c> in the front.
    /// </summary>
    private static string Term(string? value) =>
        string.Join(' ', (value ?? "").Split('_', StringSplitOptions.RemoveEmptyEntries).Select(w => char.ToUpperInvariant(w[0]) + w[1..]));

    private static Dictionary<string, string> Text(string en, string? fr = null) =>
        fr is null ? new() { ["en"] = en } : new() { ["en"] = en, ["fr"] = fr };
}
