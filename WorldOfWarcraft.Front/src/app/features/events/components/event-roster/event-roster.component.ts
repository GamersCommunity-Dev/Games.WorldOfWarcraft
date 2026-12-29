import { NgTemplateOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";
import { WOW_GAME_URL } from "@core/constants/game.constants";
import { EVENT_ROLES, eventRoleLabel } from "@features/events/models/event-role";
import { GameEvent } from "@features/events/models/event.model";
import { WowIconComponent } from "@shared/components/wow-icon/wow-icon.component";
import { GameTermPipe } from "@shared/pipes/game-term.pipe";

/** Who comes, by role when the event has some, and who waits for a place. */
@Component({
    standalone: true,
    selector: "wow-event-roster",
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [NgTemplateOutlet, RouterLink, GameTermPipe, WowIconComponent],
    templateUrl: "./event-roster.component.html",
    styleUrl: "./event-roster.component.scss",
})
export class EventRosterComponent {
    public readonly event = input.required<GameEvent>();

    protected readonly playersLink = `${WOW_GAME_URL}/players`;
    protected readonly roleLabel = eventRoleLabel;
    protected readonly waiting = computed(() => this.event().waiting());
    protected readonly roles = computed(() =>
        EVENT_ROLES.filter((role) => this.event().places[role.value] > 0).map((role) => ({
            ...role,
            places: this.event().places[role.value],
            free: this.event().freePlaces(role.value),
            players: this.event().registered(role.value),
        })),
    );

    protected freeLabel(free: number): string {
        return free === 1
            ? $localize`:@@wow.event.freePlaces.one:1 free place`
            : $localize`:@@wow.event.freePlaces.many:${free}:count: free places`;
    }

    protected isViewer(characterPublicId: string): boolean {
        return this.event().summary.viewerSignup?.characterPublicId === characterPublicId;
    }
}
