using System.Text.Json;
using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.Tests;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using WorldOfWarcraft.Database.Context;

namespace WorldOfWarcraft.Tests.Integration;

[Collection(ConsumerCollection.Name)]
public class EventLifecycleTests(ConsumerFixture consumer) : ConsumerScenario(consumer)
{
    [IntegrationFact]
    public async Task Outing_fills_up_and_the_first_in_line_takes_the_freed_place()
    {
        var (host, _) = await LoadPlayerAsync();
        var organizer = await CreateCharacterAsync(host, "Organizer");
        var created = await Consumer.SendAsync("Events", "Create", Form(organizer: organizer, dps: 1), host);
        var ev = EventId(created);
        Assert.True(created.GetProperty("canManage").GetBoolean());

        var players = new List<(Guid Caller, Guid Character)>();
        for (var i = 0; i < 3; i++)
        {
            var (caller, _) = await LoadPlayerAsync();
            players.Add((caller, await CreateCharacterAsync(caller, $"Player{i}")));
        }

        foreach (var (caller, character) in players)
            await SignUpAsync(ev, character, caller);
        Assert.Equal(["registered", "waitlist", "waitlist"], Statuses(await GetAsync(ev)));

        var visitor = await GetAsync(ev);
        Assert.False(visitor.GetProperty("canManage").GetBoolean());
        var summary = visitor.GetProperty("summary");
        Assert.Equal(1, summary.GetProperty("registeredCount").GetInt32());
        Assert.Equal((1, 1), (summary.GetProperty("dpsCount").GetInt32(), summary.GetProperty("dpsPlaces").GetInt32()));
        Assert.Equal((0, 0), (summary.GetProperty("tankCount").GetInt32(), summary.GetProperty("healCount").GetInt32()));
        var card = await CardAsync(ev);
        Assert.Equal("Tuesday raid", card.GetProperty("title").GetString());
        Assert.Equal(summary.GetProperty("begin").GetDateTime(), card.GetProperty("date").GetProperty("at").GetDateTime());
        var count = Assert.Single(card.GetProperty("counts").EnumerateArray());
        Assert.Equal(("dps", "1 / 1"), (count.GetProperty("icon").GetString(), count.GetProperty("text").GetString()));
        Assert.Equal([ev], Ids(await Consumer.SendAsync("Events", "ListMine", caller: players[1].Caller)));
        Assert.Equal(("Inscrit", true), await AgendaAsync(players[0].Caller));
        Assert.Equal(("Liste d'attente, place 1", false), await AgendaAsync(players[1].Caller));
        Assert.Equal(("Liste d'attente, place 2", false), await AgendaAsync(players[2].Caller));
        Assert.Empty((await Consumer.SendAsync("Agenda", "ListMine", caller: Guid.NewGuid())).GetProperty("outings").EnumerateArray());
        Assert.Equal("EVENT_ALREADY_JOINED", await CodeAsync(() => SignUpAsync(ev, players[1].Character, players[1].Caller)));

        await Consumer.SendAsync("EventParticipants", "Leave", new { eventPublicId = ev }, players[0].Caller);
        var after = await GetAsync(ev, players[1].Caller);
        Assert.Equal(["registered", "waitlist"], Statuses(after));
        Assert.Equal("registered", after.GetProperty("summary").GetProperty("viewerSignup").GetProperty("status").GetString());

        // One more place lets the last one in; none can be taken back from those who have one.
        await Consumer.SendAsync("Events", "Update", Form(ev, dps: 2), host);
        Assert.Equal(["registered", "registered"], Statuses(await GetAsync(ev)));
        Assert.Equal("EVENT_PLACES_TAKEN", await CodeAsync(() => Consumer.SendAsync("Events", "Update", Form(ev, dps: 1), host)));
        Assert.Equal("FORBIDDEN", await CodeAsync(() => Consumer.SendAsync("Events", "Update", Form(ev, dps: 3), players[1].Caller)));

        Assert.Equal("FORBIDDEN", await CodeAsync(() => Consumer.SendAsync("Events", "Delete", new { publicId = ev }, players[1].Caller)));
        await Consumer.SendAsync("Events", "Delete", new { publicId = ev }, host);
        Assert.Equal("EVENT_NOT_FOUND", await CodeAsync(() => GetAsync(ev)));
    }

    [IntegrationFact]
    public async Task Sign_ups_at_the_same_time_never_exceed_the_places()
    {
        var (host, _) = await LoadPlayerAsync();
        var ev = EventId(await Consumer.SendAsync("Events", "Create", Form(organizer: await CreateCharacterAsync(host, "Host"), dps: 1), host));
        var signUps = new List<Func<Task>>();
        for (var i = 0; i < 4; i++)
        {
            var (caller, _) = await LoadPlayerAsync();
            var character = await CreateCharacterAsync(caller, $"Rush{i}");
            signUps.Add(() => SignUpAsync(ev, character, caller));
        }

        await Task.WhenAll(signUps.Select(signUp => signUp()));

        var statuses = Statuses(await GetAsync(ev));
        Assert.Equal(4, statuses.Length);
        Assert.Single(statuses, "registered");
    }

    [IntegrationFact]
    public async Task Refusals_name_their_reason()
    {
        var (host, _) = await LoadPlayerAsync();
        var (other, _) = await LoadPlayerAsync();
        var organizer = await CreateCharacterAsync(host, "Strict");
        var joiner = await CreateCharacterAsync(other, "Joiner");
        var ev = EventId(await Consumer.SendAsync("Events", "Create", Form(organizer: organizer, dps: 1, ilvl: 601), host));

        Assert.Equal("EVENT_ILVL_TOO_LOW", await CodeAsync(() => SignUpAsync(ev, joiner, other)));
        await Consumer.SendAsync("Events", "Update", Form(ev, dps: 1), host);
        Assert.Equal("EVENT_ROLE_CLOSED", await CodeAsync(() => SignUpAsync(ev, joiner, other, "tank")));
        Assert.Equal("EVENT_ROLE", await CodeAsync(() => SignUpAsync(ev, joiner, other, "bard")));
        Assert.NotNull(await CodeAsync(() => SignUpAsync(ev, joiner, host)));
        Assert.Equal("EVENT_NOT_JOINED", await CodeAsync(() => Consumer.SendAsync("EventParticipants", "Leave", new { eventPublicId = ev }, other)));

        Assert.Equal("EVENT_PLACES", await CodeAsync(() => Consumer.SendAsync("Events", "Create", Form(organizer: organizer, dps: 0), host)));
        Assert.Equal("EVENT_DATES", await CodeAsync(() => Consumer.SendAsync("Events", "Create", Form(organizer: organizer, begin: DateTime.UtcNow.AddHours(-1)), host)));
        Assert.Equal("EVENT_GUILD_REQUIRED", await CodeAsync(() => Consumer.SendAsync("Events", "Create", Form(organizer: organizer, guildOnly: true), host)));
        Assert.Equal("EVENT_PERIOD", await CodeAsync(() => Consumer.SendAsync("Events", "Search", new { from = DateTime.UtcNow, to = DateTime.UtcNow.AddDays(90) })));

        await StartAsync(ev);
        Assert.Equal("EVENT_STARTED", await CodeAsync(() => SignUpAsync(ev, joiner, other)));

        await Consumer.SendAsync("Events", "Report", new { publicId = ev }, other);
        Assert.Contains("Reports.Create", await Consumer.PlatformCallsAsync());
        await Consumer.SendAsync("Events", "Delete", new { publicId = ev, rule = "harassment", explanation = "Insults a player" }, PlatformStub.Moderator);
        Assert.Equal("EVENT_NOT_FOUND", await CodeAsync(() => GetAsync(ev)));
    }

    [IntegrationFact]
    public async Task Guild_event_is_run_by_its_officers_and_reserved_to_its_members()
    {
        var (leader, _) = await LoadPlayerAsync();
        var (member, _) = await LoadPlayerAsync();
        var (stranger, _) = await LoadPlayerAsync();
        var founder = await CreateCharacterAsync(leader, "Founder");
        var joiner = await CreateCharacterAsync(member, "Joiner");
        var outsider = await CreateCharacterAsync(stranger, "Outsider");
        var guild = Id(await Consumer.SendAsync("Guilds", "Create", new { entitled = "Raiders", founderCharacterPublicId = founder, orientation = "pve" }, leader));
        await JoinAsync(guild, joiner, member, leader);

        Assert.NotNull(await CodeAsync(() => Consumer.SendAsync("Events", "Create", Form(guild: guild), member)));
        var begin = DateTime.UtcNow.AddDays(40);
        var ev = EventId(await Consumer.SendAsync("Events", "Create", Form(guild: guild, guildOnly: true, begin: begin), leader));

        var period = new { from = begin.AddDays(-1), to = begin.AddDays(1) };
        Assert.Contains(ev, Ids(await Consumer.SendAsync("Events", "Search", period, member)));
        Assert.DoesNotContain(ev, Ids(await Consumer.SendAsync("Events", "Search", period, stranger)));
        Assert.DoesNotContain(ev, Ids(await Consumer.SendAsync("Events", "Search", period)));
        Assert.Equal("EVENT_GUILD_ONLY", await CodeAsync(() => GetAsync(ev)));
        Assert.Equal("EVENT_GUILD_ONLY", await CodeAsync(() => CardAsync(ev)));
        Assert.Equal("EVENT_GUILD_ONLY", await CodeAsync(() => CardAsync(ev, stranger)));
        Assert.Equal("Tuesday raid", (await CardAsync(ev, member)).GetProperty("title").GetString());
        Assert.Equal("EVENT_GUILD_ONLY", await CodeAsync(() => SignUpAsync(ev, outsider, stranger)));

        await SignUpAsync(ev, joiner, member);
        await Consumer.SendAsync("Guilds", "Leave", new { guildPublicId = guild, characterPublicId = joiner }, member);
        Assert.Empty(Statuses(await GetAsync(ev, leader)));

        await Consumer.SendAsync("Events", "Update", Form(ev), leader);
        await SignUpAsync(ev, outsider, stranger);
        Assert.Equal("EVENT_HAS_OUTSIDERS", await CodeAsync(() => Consumer.SendAsync("Events", "Update", Form(ev, guildOnly: true), leader)));

        var name = $"Raiders#{(await Consumer.SendAsync("Guilds", "Get", null, leader, guild)).GetProperty("discriminator").GetString()}";
        await Consumer.SendAsync("Guilds", "Disband", new { guildPublicId = guild, confirmation = name }, leader);
        Assert.Equal("EVENT_NOT_FOUND", await CodeAsync(() => GetAsync(ev)));
    }

    [IntegrationFact]
    public async Task Deleted_character_frees_its_place_and_cancels_its_outings()
    {
        var (host, _) = await LoadPlayerAsync();
        var (leaver, _) = await LoadPlayerAsync();
        var (waiter, _) = await LoadPlayerAsync();
        var leaving = await CreateCharacterAsync(leaver, "Leaving");
        var waiting = await CreateCharacterAsync(waiter, "Waiting");
        var kept = EventId(await Consumer.SendAsync("Events", "Create", Form(organizer: await CreateCharacterAsync(host, "Host"), dps: 1), host));
        var cancelled = EventId(await Consumer.SendAsync("Events", "Create", Form(organizer: leaving), leaver));
        var past = EventId(await Consumer.SendAsync("Events", "Create", Form(organizer: leaving), leaver));
        foreach (var ev in new[] { kept, cancelled, past })
        {
            await SignUpAsync(ev, leaving, leaver);
            await SignUpAsync(ev, waiting, waiter);
        }

        await StartAsync(past, over: true);
        await Consumer.SendAsync("Characters", "Delete", null, leaver, leaving);

        Assert.Equal(["registered"], Statuses(await GetAsync(kept)));
        Assert.Equal("EVENT_NOT_FOUND", await CodeAsync(() => GetAsync(cancelled)));
        Assert.False((await GetAsync(past)).GetProperty("summary").TryGetProperty("organizerPseudo", out _));
    }

    [IntegrationFact]
    public async Task Unlimited_event_takes_everyone_without_a_role()
    {
        var (host, _) = await LoadPlayerAsync();
        var organizer = await CreateCharacterAsync(host, "Dancer");
        var ev = EventId(await Consumer.SendAsync("Events", "Create", Form(organizer: organizer, dps: 1), host));
        var callers = new List<Guid>();
        for (var i = 0; i < 2; i++)
        {
            var (caller, _) = await LoadPlayerAsync();
            callers.Add(caller);
            await SignUpAsync(ev, await CreateCharacterAsync(caller, $"Guest{i}"), caller);
        }

        Assert.Equal(["registered", "waitlist"], Statuses(await GetAsync(ev)));

        // Without a limit, nobody waits and the roles are forgotten.
        await Consumer.SendAsync("Events", "Update", Form(ev, dps: 0, unlimited: true), host);
        await SignUpAsync(ev, organizer, host, role: null);
        var sheet = await GetAsync(ev);
        Assert.Equal(["registered", "registered", "registered"], Statuses(sheet));
        Assert.All(sheet.GetProperty("participants").EnumerateArray(), p => Assert.False(p.TryGetProperty("role", out _)));
        Assert.True(sheet.GetProperty("summary").GetProperty("unlimited").GetBoolean());
        Assert.Equal(0, sheet.GetProperty("summary").GetProperty("places").GetInt32());
        Assert.Equal(("Inscrit", true), await AgendaAsync(callers[1]));

        Assert.Equal("EVENT_ROLES_MISSING", await CodeAsync(() => Consumer.SendAsync("Events", "Update", Form(ev, dps: 5), host)));
    }

    private static object Form(
        Guid publicId = default,
        Guid? organizer = null,
        Guid? guild = null,
        int dps = 2,
        int ilvl = 0,
        bool guildOnly = false,
        DateTime? begin = null,
        bool unlimited = false)
    {
        var start = begin ?? DateTime.UtcNow.AddDays(2);
        return new
        {
            publicId,
            organizerCharacterPublicId = organizer,
            guildPublicId = guild,
            title = "Tuesday raid",
            kind = "raid",
            description = "Bring potions",
            begin = start,
            end = start.AddHours(3),
            guildOnly,
            minimumIlvl = ilvl,
            unlimited,
            tankPlaces = 0,
            healPlaces = 0,
            dpsPlaces = dps,
        };
    }

    private Task<JsonElement> GetAsync(Guid ev, Guid? caller = null) => Consumer.SendAsync("Events", "Get", null, caller, ev);

    private Task<JsonElement> CardAsync(Guid ev, Guid? caller = null) =>
        Consumer.SendAsync("LinkCards", "Get", new { path = $"/events/{ev}" }, caller);

    private Task<JsonElement> SignUpAsync(Guid ev, Guid character, Guid caller, string? role = "dps") =>
        Consumer.SendAsync("EventParticipants", "Join", new { eventPublicId = ev, characterPublicId = character, role }, caller);

    /// <summary>
    /// What the profile page says about the only outing of the player.
    /// </summary>
    private async Task<(string? Status, bool Confirmed)> AgendaAsync(Guid caller)
    {
        var agenda = await Consumer.SendAsync("Agenda", "ListMine", caller: caller);
        var outing = Assert.Single(agenda.GetProperty("outings").EnumerateArray());
        Assert.Equal("Tuesday raid", outing.GetProperty("title").GetProperty("fr").GetString());
        return (outing.GetProperty("status").GetProperty("fr").GetString(), outing.GetProperty("confirmed").GetBoolean());
    }

    /// <summary>
    /// Moves an event back in time, which no player can do.
    /// </summary>
    private async Task StartAsync(Guid ev, bool over = false)
    {
        await using var scope = Consumer.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<WorldOfWarcraftDbContext>().Events
            .Where(e => e.PublicId == ev)
            .ExecuteUpdateAsync(set => set
                .SetProperty(e => e.DateHourBegin, DateTime.UtcNow.AddHours(-2))
                .SetProperty(e => e.DateHourEnd, DateTime.UtcNow.AddHours(over ? -1 : 1)));
    }

    private static async Task<string?> CodeAsync(Func<Task> call) => (await Assert.ThrowsAsync<RpcException>(call)).Code;

    private static Guid EventId(JsonElement sheet) => Id(sheet.GetProperty("summary"));

    private static string?[] Statuses(JsonElement sheet) =>
        [.. sheet.GetProperty("participants").EnumerateArray().Select(p => p.GetProperty("status").GetString())];
}
