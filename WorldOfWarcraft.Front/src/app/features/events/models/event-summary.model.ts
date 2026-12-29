import { EventSummaryDto } from "@features/events/dto/event-summary.dto";
import { EventKind, eventKind } from "./event-kind";
import { EVENT_ROLES, EventRole } from "./event-role";
import { EventRoleCount } from "./event-role-count.model";
import { EventViewerSignup } from "./event-viewer-signup.model";

export class EventSummary {
    public constructor(
        public publicId: string,
        public title: string,
        public kind: EventKind,
        public begin: Date,
        public end: Date,
        public guildOnly: boolean,
        public minimumIlvl: number,
        public unlimited: boolean,
        public places: number,
        public registeredCount: number,
        public roles: EventRoleCount[],
        public guildPublicId: string | null,
        public guildName: string | null,
        public organizerPseudo: string | null,
        public organizerPlayerPublicId: string | null,
        public viewerInGuild: boolean,
        public viewerSignup: EventViewerSignup | null,
    ) {}

    public static fromDto(dto: EventSummaryDto): EventSummary {
        return new EventSummary(
            dto.publicId,
            dto.title,
            eventKind(dto.kind),
            new Date(dto.begin),
            new Date(dto.end),
            dto.guildOnly,
            dto.minimumIlvl,
            dto.unlimited,
            dto.places,
            dto.registeredCount,
            roleCounts(dto),
            dto.guildPublicId ?? null,
            dto.guildName ?? null,
            dto.organizerPseudo ?? null,
            dto.organizerPlayerPublicId ?? null,
            dto.viewerInGuild,
            dto.viewerSignup ? EventViewerSignup.fromDto(dto.viewerSignup) : null,
        );
    }

    public audienceLabel(): string {
        return this.guildOnly
            ? $localize`:@@wow.event.audience.guild:Guild members only`
            : $localize`:@@wow.event.audience.open:Open to all`;
    }

    /** Players signed up, out of the places when there is a limit. */
    public attendanceLabel(): string {
        if (!this.unlimited) {
            return `${this.registeredCount} / ${this.places}`;
        }
        return this.registeredCount === 1
            ? $localize`:@@wow.event.attendance.one:1 signed up`
            : $localize`:@@wow.event.attendance.many:${this.registeredCount}:count: signed up`;
    }

    public hasStarted(): boolean {
        return this.begin.getTime() <= Date.now();
    }
}

/** The roles the event has places for, in the usual order. */
function roleCounts(dto: EventSummaryDto): EventRoleCount[] {
    const counts: Record<EventRole, { places: number; registered: number }> = {
        tank: { places: dto.tankPlaces, registered: dto.tankCount },
        heal: { places: dto.healPlaces, registered: dto.healCount },
        dps: { places: dto.dpsPlaces, registered: dto.dpsCount },
    };
    return EVENT_ROLES.map((role) => ({ ...role, ...counts[role.value] })).filter((role) => role.places > 0);
}
