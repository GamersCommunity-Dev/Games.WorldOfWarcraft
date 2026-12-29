using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.LinkCards;
using GamersCommunity.Core.Platform;
using GamersCommunity.Core.Rabbit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using WorldOfWarcraft.Consumer.Configuration;
using WorldOfWarcraft.Consumer.Modules;
using WorldOfWarcraft.Database.Context;
using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Tests.Modules;

public class LinkCardProviderTests
{
    private static readonly Guid Sheet = Guid.NewGuid();
    private static readonly Guid Account = Guid.NewGuid();

    [Fact]
    public async Task Sums_up_a_player_with_the_main_character()
    {
        await using var context = CreateContext();
        context.Servers.Add(new Server { Id = 1, Entitled = "tarren_mill" });
        context.Classes.Add(new Class { Id = 1, Entitled = "death_knight" });
        context.SpecializationClasses.Add(new SpecializationClass { Id = 1, IdClass = 1, Entitled = "death_knight_frost" });
        context.Characters.AddRange(Character(1, "Second", main: false), Character(2, "Arthas", main: true));
        context.Guilds.Add(new Guild { Id = 1, Entitled = "Nightfall", Discriminator = "1274", CrestEmblemColor = "", CrestBorderColor = "", CrestBackgroundColor = "" });
        context.GuildMembers.Add(new GuildMember { Id = 1, IdGuild = 1, IdCharacter = 2 });
        await context.SaveChangesAsync();

        var card = await FindAsync(context, $"/players/{Sheet}");

        Assert.NotNull(card);
        Assert.Equal(("Bari", "#0042", "#c41e3a"), (card.Title, card.Suffix, card.Accent));
        Assert.Equal("https://host/1.png", card.ImageUrl);
        Assert.Equal("Arthas · Death Knight · Tarren Mill", card.Line?["en"]);
        Assert.Equal(["iLvl 600", "Nightfall"], card.Facts.Select(f => f["en"]));
        Assert.Equal("Fiche de joueur", card.Kind["fr"]);
    }

    [Fact]
    public async Task A_player_without_character_still_has_a_card()
    {
        await using var context = CreateContext();
        await context.SaveChangesAsync();

        var card = await FindAsync(context, $"/players/{Sheet}");

        Assert.Equal("Bari", card?.Title);
        Assert.Null(card?.Line);
        Assert.Null(card?.Accent);
        Assert.Empty(card!.Facts);
    }

    [Fact]
    public async Task Refuses_an_unknown_player_and_ignores_the_other_pages()
    {
        await using var context = CreateContext();

        await Assert.ThrowsAsync<NotFoundException>(() => FindAsync(context, $"/players/{Guid.NewGuid()}"));
        Assert.Null(await FindAsync(context, "/search"));
        Assert.Null(await FindAsync(context, "/players/42"));
        Assert.Null(await FindAsync(context, $"/players/{Sheet}/other"));
    }

    private static Task<GameLinkCard?> FindAsync(WorldOfWarcraftDbContext context, string path) =>
        new LinkCardProvider(context, Options.Create(new AppSettings { PublicAssetsUrl = "https://wow" })).FindAsync(path, new BusMessage { Resource = "LinkCards", Action = "Get" });

    private static WorldOfWarcraftDbContext CreateContext()
    {
        var context = new WorldOfWarcraftDbContext(
            new DbContextOptionsBuilder<WorldOfWarcraftDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        context.Players.Add(new Player { Id = 1, PublicId = Sheet, PlatformUserPublicId = Account });
        context.PlatformUserSnapshots.Add(new PlatformUserSnapshot
        {
            PlatformUserPublicId = Account,
            Nickname = "Bari",
            Discriminator = "0042",
            AvatarUrl = "https://host/1.png",
        });
        return context;
    }

    private static Character Character(int id, string pseudo, bool main) => new()
    {
        Id = id,
        PublicId = Guid.NewGuid(),
        IdPlayer = 1,
        IdServer = 1,
        IdMainSpecializationClass = 1,
        Pseudo = pseudo,
        Level = 80,
        Ilvl = 600,
        Main = main,
    };
}
