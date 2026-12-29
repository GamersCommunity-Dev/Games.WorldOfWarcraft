import { EventRole } from "./event-role";

export interface EventSignupDraft {
    characterPublicId: string;
    /** Null when the event is unlimited. */
    role: EventRole | null;
}
