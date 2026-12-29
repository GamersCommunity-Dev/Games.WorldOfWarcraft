import { EventViewerSignupDto } from "@features/events/dto/event-viewer-signup.dto";
import { eventRoleLabel } from "./event-role";

export const SIGNUP_WAITLIST = "waitlist";

export class EventViewerSignup {
    public constructor(
        public characterPublicId: string,
        public characterPseudo: string,
        public role: string | null,
        public status: string,
    ) {}

    public static fromDto(dto: EventViewerSignupDto): EventViewerSignup {
        return new EventViewerSignup(dto.characterPublicId, dto.characterPseudo, dto.role ?? null, dto.status);
    }

    public isWaiting(): boolean {
        return this.status === SIGNUP_WAITLIST;
    }

    public statusLabel(): string {
        return this.isWaiting()
            ? $localize`:@@wow.event.signup.waiting:Waiting list`
            : $localize`:@@wow.event.signup.registered:Signed up`;
    }

    public asLabel(): string {
        return this.role ? `${this.characterPseudo}, ${eventRoleLabel(this.role)}` : this.characterPseudo;
    }
}
