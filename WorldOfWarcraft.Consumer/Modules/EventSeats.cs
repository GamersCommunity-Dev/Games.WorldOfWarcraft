using WorldOfWarcraft.Database.Models;

namespace WorldOfWarcraft.Consumer.Modules;

/// <summary>
/// Places of an event, by role. Expects participants loaded with their status and role.
/// </summary>
public static class EventSeats
{
    public static int Capacity(Event ev, string role) => role switch
    {
        DirectionCodes.Tank => ev.TankPlaces,
        DirectionCodes.Heal => ev.HealPlaces,
        DirectionCodes.Dps => ev.DpsPlaces,
        _ => 0,
    };

    public static int Free(Event ev, IEnumerable<EventParticipant> participants, string role) =>
        Capacity(ev, role) - participants.Count(p =>
            p.IdDirectionNavigation.Entitled == role
            && p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Registered);

    /// <summary>
    /// Gives the free places to the first players waiting for each role.
    /// </summary>
    /// <returns>Those who got a place.</returns>
    public static List<EventParticipant> Fill(
        Event ev,
        IReadOnlyCollection<EventParticipant> participants,
        EventParticipantStatus registered,
        DateTime now)
    {
        var promoted = new List<EventParticipant>();
        foreach (var role in DirectionCodes.All)
        {
            promoted.AddRange(participants
                .Where(p => p.IdDirectionNavigation.Entitled == role
                            && p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Waitlist)
                .OrderBy(p => p.Id)
                .Take(Math.Max(0, Free(ev, participants, role))));
        }

        foreach (var participant in promoted)
        {
            participant.IdStatus = registered.Id;
            participant.IdStatusNavigation = registered;
            participant.ModificationDate = now;
        }

        return promoted;
    }
}
