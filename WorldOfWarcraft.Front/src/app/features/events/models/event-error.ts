import { HttpErrorResponse } from "@angular/common/http";

/** Refusal code of the microservice, read from the body. */
export function eventErrorCode(error: unknown): string {
    return ((error as HttpErrorResponse)?.error as { Code?: string } | null)?.Code ?? "UNKNOWN";
}

export function eventErrorMessage(code: string): string {
    switch (code) {
        case "EVENT_STARTED":
            return $localize`:@@wow.event.error.started:This event has already started.`;
        case "EVENT_ILVL_TOO_LOW":
            return $localize`:@@wow.event.error.ilvl:The item level of this character is too low for this event.`;
        case "EVENT_ALREADY_JOINED":
            return $localize`:@@wow.event.error.joined:You already signed up for this event.`;
        case "EVENT_GUILD_ONLY":
            return $localize`:@@wow.event.error.guildOnly:This event is reserved to the members of the guild.`;
        case "EVENT_NOT_FOUND":
            return $localize`:@@wow.event.error.notFound:This event no longer exists.`;
        case "EVENT_BUSY":
            return $localize`:@@wow.event.error.busy:Many players are signing up right now. Try again.`;
        case "EVENT_DATES":
            return $localize`:@@wow.event.error.dates:The event must start in the future, within a year, and last 24 hours at most.`;
        case "EVENT_PLACES":
            return $localize`:@@wow.event.error.places:An event has between 1 and 40 places in total.`;
        case "EVENT_PLACES_TAKEN":
            return $localize`:@@wow.event.error.placesTaken:More players are already signed up for one of the roles.`;
        case "EVENT_ROLES_MISSING":
            return $localize`:@@wow.event.error.rolesMissing:Players are already signed up without a role: this event keeps going without roles.`;
        case "EVENT_HAS_OUTSIDERS":
            return $localize`:@@wow.event.error.outsiders:Players from outside the guild are already signed up.`;
        case "EVENT_LIMIT":
            return $localize`:@@wow.event.error.limit:You already organize 10 coming events.`;
        case "FORBIDDEN":
            return $localize`:@@wow.event.error.forbidden:You are not allowed to do this.`;
        case "MESSAGE_LINK":
        case "MESSAGE_BLOCKED_WORD":
            return $localize`:@@wow.event.error.text:The title or the description contains a word or a link that is not allowed.`;
        case "MUTED":
            return $localize`:@@wow.event.error.muted:You are muted and cannot publish.`;
        default:
            return $localize`:@@wow.event.error.unknown:This did not work. Try again in a moment.`;
    }
}
