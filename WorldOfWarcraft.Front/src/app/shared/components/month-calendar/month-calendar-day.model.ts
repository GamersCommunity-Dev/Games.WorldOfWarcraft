import { MonthCalendarEntry } from "./month-calendar-entry.model";

export interface MonthCalendarDay {
    date: Date;
    /** Belongs to the previous or the next month. */
    outside: boolean;
    today: boolean;
    entries: MonthCalendarEntry[];
}
