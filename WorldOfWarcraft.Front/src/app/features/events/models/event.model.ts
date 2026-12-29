import { EventDto } from "@features/events/dto/event.dto";
import { EventParticipant } from "./event-participant.model";
import { EventRole } from "./event-role";
import { EventSummary } from "./event-summary.model";

export class GameEvent {
    public constructor(
        public summary: EventSummary,
        public description: string,
        public places: Record<EventRole, number>,
        public canManage: boolean,
        public participants: EventParticipant[],
    ) {}

    public static fromDto(dto: EventDto): GameEvent {
        return new GameEvent(
            EventSummary.fromDto(dto.summary),
            dto.description,
            { tank: dto.tankPlaces, heal: dto.healPlaces, dps: dto.dpsPlaces },
            dto.canManage,
            dto.participants.map((participant) => EventParticipant.fromDto(participant)),
        );
    }

    public registered(role: EventRole): EventParticipant[] {
        return this.attendees().filter((participant) => participant.role === role);
    }

    /** Everyone who has a place, in the order they signed up. */
    public attendees(): EventParticipant[] {
        return this.participants.filter((participant) => !participant.isWaiting());
    }

    public waiting(): EventParticipant[] {
        return this.participants.filter((participant) => participant.isWaiting());
    }

    public freePlaces(role: EventRole): number {
        return Math.max(0, this.places[role] - this.registered(role).length);
    }
}
