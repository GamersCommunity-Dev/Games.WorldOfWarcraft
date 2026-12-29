import { classColor } from "@features/characters/models/class-colors";
import { EventParticipantDto } from "@features/events/dto/event-participant.dto";
import { SIGNUP_WAITLIST } from "./event-viewer-signup.model";

export class EventParticipant {
    public constructor(
        public characterPublicId: string,
        public pseudo: string,
        public ilvl: number,
        public className: string | null,
        public specializationName: string | null,
        public playerPublicId: string,
        public role: string | null,
        public status: string,
    ) {}

    public get color(): string {
        return classColor(this.className);
    }

    public static fromDto(dto: EventParticipantDto): EventParticipant {
        return new EventParticipant(
            dto.characterPublicId,
            dto.pseudo,
            dto.ilvl,
            dto.className ?? null,
            dto.specializationName ?? null,
            dto.playerPublicId,
            dto.role ?? null,
            dto.status,
        );
    }

    public isWaiting(): boolean {
        return this.status === SIGNUP_WAITLIST;
    }
}
