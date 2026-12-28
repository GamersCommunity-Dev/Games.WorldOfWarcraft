import { Component, computed, inject, resource, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { SkeletonTextComponent } from "@gamerscommunity-dev/gc-ui";
import { WOW_GAME_URL } from "@core/constants/game.constants";
import { GameMembershipStore } from "@core/stores/game-membership.store";
import { EventListComponent } from "@features/events/components/event-list/event-list.component";
import { EVENT_FILTERS, EventFilterValue } from "@features/events/models/event-filter";
import { EVENT_KINDS } from "@features/events/models/event-kind";
import { EventSummary } from "@features/events/models/event-summary.model";
import { EventsService } from "@features/events/services/events.service";
import { NbButtonModule, NbCardModule, NbIconModule } from "@nebular/theme";
import { CreateSheetWallComponent } from "@shared/components/create-sheet-wall/create-sheet-wall.component";
import { addDays, monthDays, startOfMonth } from "@shared/components/month-calendar/calendar-month.util";
import { MonthCalendarEntry } from "@shared/components/month-calendar/month-calendar-entry.model";
import { MonthCalendarLabels } from "@shared/components/month-calendar/month-calendar-labels.model";
import { MonthCalendarComponent } from "@shared/components/month-calendar/month-calendar.component";
import { ResourceUtils } from "@shared/utils/resource.utils";
import { firstValueFrom } from "rxjs";

@Component({
    standalone: true,
    selector: "wow-event-calendar",
    imports: [
        RouterLink,
        NbButtonModule,
        NbCardModule,
        NbIconModule,
        SkeletonTextComponent,
        CreateSheetWallComponent,
        EventListComponent,
        MonthCalendarComponent,
    ],
    templateUrl: "./event-calendar.component.html",
    styleUrl: "./event-calendar.component.scss",
})
export class EventCalendarComponent {
    protected readonly membership = inject(GameMembershipStore);

    protected readonly createLink = `${WOW_GAME_URL}/events/new`;
    protected readonly kinds = EVENT_KINDS;
    protected readonly noneMine = $localize`:@@wow.event.mine.empty:You are not signed up for anything yet. Pick an event in the calendar.`;
    protected readonly sheetWallMessage = $localize`:@@wow.event.sheetWall:Create your player profile to sign up for events and organize your own.`;
    protected readonly calendarLabels: MonthCalendarLabels = {
        previous: $localize`:@@wow.event.calendar.previous:Previous month`,
        next: $localize`:@@wow.event.calendar.next:Next month`,
        today: $localize`:@@wow.event.calendar.today:Today`,
        empty: $localize`:@@wow.event.calendar.empty:No event this month.`,
    };

    protected readonly month = signal(startOfMonth(new Date()));
    protected readonly filter = signal<EventFilterValue>("all");
    protected readonly filters = computed(() =>
        EVENT_FILTERS.filter((filter) => !filter.personal || this.membership.hasSheet()),
    );

    /** Waits for the session: it decides which guild events come back. */
    protected readonly events = resource({
        params: () => (this.membership.loading() ? undefined : { month: this.month() }),
        loader: ({ params }) => {
            const days = monthDays(params.month);
            const from = days[0].toISOString();
            const to = addDays(days[days.length - 1], 1).toISOString();
            return firstValueFrom(this.service.search({ from, to }));
        },
    });

    protected readonly mine = resource({
        params: () => this.membership.playerPublicId() ?? undefined,
        loader: () => firstValueFrom(this.service.listMine()),
    });

    protected readonly busy = computed(() => this.membership.loading() || this.events.isLoading());
    protected readonly failed = computed(() => this.events.status() === "error");
    protected readonly minePending = computed(() => ResourceUtils.isPending(this.mine));

    protected readonly entries = computed<MonthCalendarEntry[]>(() => {
        const keeps = EVENT_FILTERS.find((filter) => filter.value === this.filter())?.keeps;
        const events = this.events.hasValue() ? this.events.value() : [];
        return events.filter((event) => !keeps || keeps(event)).map((event) => this.toEntry(event));
    });

    private readonly service = inject(EventsService);

    private toEntry(event: EventSummary): MonthCalendarEntry {
        return {
            id: event.publicId,
            date: event.begin,
            title: event.title,
            color: event.kind.color,
            link: [`${WOW_GAME_URL}/events`, event.publicId],
            tag: event.viewerSignup?.statusLabel(),
            detail: `${event.guildName ?? event.organizerPseudo ?? ""} · ${event.registeredCount} / ${event.places}`,
        };
    }
}
