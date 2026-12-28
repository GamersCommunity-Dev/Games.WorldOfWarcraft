import { EventTargetDto } from "@features/events/dto/event-target.dto";

export class EventTarget {
    public constructor(public publicId: string) {}

    public static fromDto(dto: EventTargetDto): EventTarget {
        return new EventTarget(dto.publicId);
    }
}
