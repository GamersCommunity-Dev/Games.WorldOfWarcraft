import { Injectable } from "@angular/core";
import { EventDeleteRequestDto } from "@features/events/dto/event-delete-request.dto";
import { EventReportRequestDto } from "@features/events/dto/event-report-request.dto";
import { EventSaveRequestDto } from "@features/events/dto/event-save-request.dto";
import { EventSearchRequestDto } from "@features/events/dto/event-search-request.dto";
import { EventSummary } from "@features/events/models/event-summary.model";
import { EventTarget } from "@features/events/models/event-target.model";
import { GameEvent } from "@features/events/models/event.model";
import { BaseService } from "@shared/services/base.service";
import { Observable } from "rxjs";

@Injectable()
export class EventsService extends BaseService {
    public constructor() {
        super("/worldofwarcraft/Events");
    }

    /** Events of a period the visitor may see. */
    public search(request: EventSearchRequestDto): Observable<EventSummary[]> {
        return this.postList(EventSummary, "actions/Search", request);
    }

    /** Coming events the current player signed up for. */
    public listMine(): Observable<EventSummary[]> {
        return this.postList(EventSummary, "actions/ListMine", {});
    }

    public getByPublicId(publicId: string): Observable<GameEvent> {
        return this.getOne(GameEvent, publicId);
    }

    public create(request: EventSaveRequestDto): Observable<GameEvent> {
        return this.post(GameEvent, "actions/Create", request);
    }

    public update(request: EventSaveRequestDto): Observable<GameEvent> {
        return this.post(GameEvent, "actions/Update", request);
    }

    public remove(request: EventDeleteRequestDto): Observable<EventTarget> {
        return this.post(EventTarget, "actions/Delete", request);
    }

    public report(request: EventReportRequestDto): Observable<EventTarget> {
        return this.post(EventTarget, "actions/Report", request);
    }
}
