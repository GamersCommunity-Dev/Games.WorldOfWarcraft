/** Something that starts on a day of the calendar. */
export interface MonthCalendarEntry {
    id: string;
    date: Date;
    title: string;
    /** Background, dark enough for white text. */
    color: string;
    link: unknown[];
    /** Short note under the title, such as the visitor's own answer. */
    tag?: string;
    /** Second line of the list shown on a phone. */
    detail?: string;
}
