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
            p.IdDirectionNavigation?.Entitled == role
            && p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Registered);

    /// <summary>
    /// Gives the free places to the first players waiting for each role, or a place to everyone when the event is unlimited.
    /// </summary>
    /// <returns>Those who got a place.</returns>
    public static List<EventParticipant> Fill(
        Event ev,
        IReadOnlyCollection<EventParticipant> participants,
        EventParticipantStatus registered,
        DateTime now)
    {
        var waiting = participants
            .Where(p => p.IdStatusNavigation.Entitled == EventParticipantStatusCodes.Waitlist)
            .OrderBy(p => p.Id)
            .ToList();
        var promoted = ev.Unlimited
            ? waiting
            : [.. DirectionCodes.All.SelectMany(role => waiting
                .Where(p => p.IdDirectionNavigation?.Entitled == role)
                .Take(Math.Max(0, Free(ev, participants, role))))];

        foreach (var participant in promoted)
        {
            participant.IdStatus = registered.Id;
            participant.IdStatusNavigation = registered;
            participant.ModificationDate = now;
        }

        return promoted;
    }
}
