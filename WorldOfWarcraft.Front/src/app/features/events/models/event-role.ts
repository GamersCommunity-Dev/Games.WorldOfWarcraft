export type EventRole = "tank" | "heal" | "dps";

export interface EventRoleOption {
    value: EventRole;
    /** One player. */
    label: string;
    /** The group of players. */
    groupLabel: string;
}

export const EVENT_ROLES: readonly EventRoleOption[] = [
    {
        value: "tank",
        label: $localize`:@@wow.event.role.tank:Tank`,
        groupLabel: $localize`:@@wow.event.role.tanks:Tanks`,
    },
    {
        value: "heal",
        label: $localize`:@@wow.event.role.heal:Healer`,
        groupLabel: $localize`:@@wow.event.role.heals:Healers`,
    },
    {
        value: "dps",
        label: $localize`:@@wow.event.role.dps:DPS`,
        groupLabel: $localize`:@@wow.event.role.dpsGroup:DPS`,
    },
];

export function eventRoleLabel(role: string): string {
    return EVENT_ROLES.find((option) => option.value === role)?.label ?? role;
}
