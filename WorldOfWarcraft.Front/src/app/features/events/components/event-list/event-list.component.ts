import { DatePipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { RouterLink } from "@angular/router";
import { WOW_GAME_URL } from "@core/constants/game.constants";
import { EventSummary } from "@features/events/models/event-summary.model";

/** Short list of events: the visitor's next ones, or the next ones of the community. */
@Component({
    standalone: true,
    selector: "wow-event-list",
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DatePipe, RouterLink],
    templateUrl: "./event-list.component.html",
    styleUrl: "./event-list.component.scss",
})
export class EventListComponent {
    public readonly events = input.required<EventSummary[]>();
    public readonly emptyMessage = input.required<string>();

    protected readonly eventsLink = `${WOW_GAME_URL}/events`;
}
