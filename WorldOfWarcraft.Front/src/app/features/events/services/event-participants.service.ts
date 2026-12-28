import { Injectable } from "@angular/core";
import { EventJoinRequestDto } from "@features/events/dto/event-join-request.dto";
import { EventLeaveRequestDto } from "@features/events/dto/event-leave-request.dto";
import { GameEvent } from "@features/events/models/event.model";
import { BaseService } from "@shared/services/base.service";
import { Observable } from "rxjs";

/** Sign-ups. Both calls answer with the event as it stands afterwards. */
@Injectable()
export class EventParticipantsService extends BaseService {
    public constructor() {
        super("/worldofwarcraft/EventParticipants");
    }

    public join(request: EventJoinRequestDto): Observable<GameEvent> {
        return this.post(GameEvent, "actions/Join", request);
    }

    public leave(request: EventLeaveRequestDto): Observable<GameEvent> {
        return this.post(GameEvent, "actions/Leave", request);
    }
}
