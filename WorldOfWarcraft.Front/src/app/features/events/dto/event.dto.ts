import { EventParticipantDto } from "./event-participant.dto";
import { EventSummaryDto } from "./event-summary.dto";

export interface EventDto {
    summary: EventSummaryDto;
    description: string;
    tankPlaces: number;
    healPlaces: number;
    dpsPlaces: number;
    canManage: boolean;
    participants: EventParticipantDto[];
}
