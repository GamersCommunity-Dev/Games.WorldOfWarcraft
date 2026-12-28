using System.Text.Json;

namespace WorldOfWarcraft.Tests.Integration;

/// <summary>
/// What a test needs before its own story starts: players, characters and guild members.
/// </summary>
public abstract class ConsumerScenario(ConsumerFixture consumer)
{
    protected const int Human = 1;
    protected const int Orc = 2;
    protected const int WarriorArms = 1;
    protected const int WarriorFury = 2;
    private static int _nextUser = 100;

    protected ConsumerFixture Consumer { get; } = consumer;

    protected async Task<(Guid Caller, Guid Player)> LoadPlayerAsync()
    {
        var caller = Guid.NewGuid();
        var sheet = await Consumer.SendAsync(
            "Players",
            "Load",
            new { platformUserId = Interlocked.Increment(ref _nextUser), platformUserPublicId = Guid.NewGuid() },
            caller);
        return (caller, Id(sheet));
    }

    protected async Task<Guid> CreateCharacterAsync(Guid caller, string pseudo) => Id(await Consumer.SendAsync("Characters", "Create", new
    {
        pseudo,
        level = 80,
        ilvl = 600,
        achievement = 1,
        idRace = Human,
        idServer = 1,
        idDirection = 1,
        idAlignment = 1,
        idMainSpecializationClass = WarriorArms,
        idSecondarySpecializationClass = WarriorFury,
    }, caller));

    protected async Task JoinAsync(Guid guild, Guid character, Guid candidate, Guid reviewer)
    {
        var application = Id(await Consumer.SendAsync("GuildApplications", "Create", new { guildPublicId = guild, characterPublicId = character, message = "Hi" }, candidate));
        await Consumer.SendAsync("GuildApplications", "Review", new { publicId = application, accept = true }, reviewer);
    }

    protected static Guid Id(JsonElement item) => item.GetProperty("publicId").GetGuid();

    protected static Guid[] Ids(JsonElement items) => [.. items.EnumerateArray().Select(Id)];
}
