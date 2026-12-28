import { DatePipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, input, model } from "@angular/core";
import { RouterLink } from "@angular/router";
import { NbButtonModule, NbIconModule } from "@nebular/theme";
import { addMonths, monthDays, startOfDay, startOfMonth } from "./calendar-month.util";
import { MonthCalendarDay } from "./month-calendar-day.model";
import { MonthCalendarEntry } from "./month-calendar-entry.model";
import { MonthCalendarLabels } from "./month-calendar-labels.model";

/** Month grid on a wide screen, list of the month's entries on a phone. Knows nothing about what it shows. */
@Component({
    standalone: true,
    selector: "wow-month-calendar",
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DatePipe, RouterLink, NbButtonModule, NbIconModule],
    templateUrl: "./month-calendar.component.html",
    styleUrl: "./month-calendar.component.scss",
})
export class MonthCalendarComponent {
    /** Any day of the month shown. */
    public readonly month = model.required<Date>();

    public readonly entries = input.required<MonthCalendarEntry[]>();
    public readonly labels = input.required<MonthCalendarLabels>();
    public readonly busy = input(false);

    protected readonly days = computed<MonthCalendarDay[]>(() => {
        const month = this.month().getMonth();
        const today = startOfDay(new Date()).getTime();
        const byDay = new Map<number, MonthCalendarEntry[]>();
        for (const entry of this.sorted()) {
            const day = startOfDay(entry.date).getTime();
            byDay.set(day, [...(byDay.get(day) ?? []), entry]);
        }
        return monthDays(this.month()).map((date) => ({
            date,
            outside: date.getMonth() !== month,
            today: date.getTime() === today,
            entries: byDay.get(date.getTime()) ?? [],
        }));
    });

    protected readonly weekdays = computed(() => this.days().slice(0, 7));

    protected readonly listed = computed(() => {
        const month = startOfMonth(this.month()).getTime();
        return this.sorted().filter((entry) => startOfMonth(entry.date).getTime() === month);
    });

    private readonly sorted = computed(() =>
        [...this.entries()].sort((left, right) => left.date.getTime() - right.date.getTime()),
    );

    protected move(months: number): void {
        this.month.set(addMonths(this.month(), months));
    }

    protected backToToday(): void {
        this.month.set(startOfMonth(new Date()));
    }
}
