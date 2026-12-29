export interface EventKind {
    value: string;
    label: string;
    /** Background of the event in the calendar, dark enough for white text. */
    color: string;
}

export const EVENT_KIND_RAID = "raid";

export const EVENT_KIND_OTHER = "other";

export const EVENT_KINDS: readonly EventKind[] = [
    { value: EVENT_KIND_RAID, label: $localize`:@@wow.event.kind.raid:Raid`, color: "#6b3fc4" },
    { value: "mythic_plus", label: $localize`:@@wow.event.kind.mythicPlus:Mythic+`, color: "#0f6480" },
    { value: "pvp", label: $localize`:@@wow.event.kind.pvp:PvP`, color: "#9c2f45" },
    { value: EVENT_KIND_OTHER, label: $localize`:@@wow.event.kind.other:Other`, color: "#454f6b" },
];

export function eventKind(value: string): EventKind {
    return EVENT_KINDS.find((kind) => kind.value === value) ?? EVENT_KINDS[EVENT_KINDS.length - 1];
}
