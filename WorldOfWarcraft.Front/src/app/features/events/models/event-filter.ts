import { EventSummary } from "./event-summary.model";

export type EventFilterValue = "all" | "guild" | "open" | "mine";

export interface EventFilter {
    value: EventFilterValue;
    label: string;
    /** Only means something to a visitor with a player sheet. */
    personal: boolean;
    keeps(event: EventSummary): boolean;
}

export const EVENT_FILTERS: readonly EventFilter[] = [
    { value: "all", label: $localize`:@@wow.event.filter.all:All`, personal: false, keeps: () => true },
    {
        value: "guild",
        label: $localize`:@@wow.event.filter.guild:My guild`,
        personal: true,
        keeps: (event) => event.viewerInGuild,
    },
    {
        value: "open",
        label: $localize`:@@wow.event.filter.open:Open to all`,
        personal: false,
        keeps: (event) => !event.guildOnly,
    },
    {
        value: "mine",
        label: $localize`:@@wow.event.filter.mine:My sign-ups`,
        personal: true,
        keeps: (event) => event.viewerSignup !== null,
    },
];
