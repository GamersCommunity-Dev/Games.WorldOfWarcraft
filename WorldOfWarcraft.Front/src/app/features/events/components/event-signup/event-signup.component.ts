import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { WOW_GAME_URL } from "@core/constants/game.constants";
import { Character } from "@features/characters/models/character.model";
import { eventErrorMessage } from "@features/events/models/event-error";
import { EVENT_ROLES, EventRole } from "@features/events/models/event-role";
import { EventSignupDraft } from "@features/events/models/event-signup-draft.model";
import { GameEvent } from "@features/events/models/event.model";
import { NbButtonModule, NbSelectModule } from "@nebular/theme";
import { WowIconComponent } from "@shared/components/wow-icon/wow-icon.component";
import { GameTermPipe } from "@shared/pipes/game-term.pipe";

/** Sign-up of a visitor who owns a player sheet: pick a character and a role, or leave. */
@Component({
    standalone: true,
    selector: "wow-event-signup",
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, RouterLink, NbButtonModule, NbSelectModule, GameTermPipe, WowIconComponent],
    templateUrl: "./event-signup.component.html",
    styleUrl: "./event-signup.component.scss",
})
export class EventSignupComponent {
    public readonly event = input.required<GameEvent>();

    /** Every character of the visitor. */
    public readonly characters = input.required<Character[]>();

    public readonly saving = input(false);
    public readonly errorCode = input<string | null>(null);

    public readonly join = output<EventSignupDraft>();
    public readonly leave = output<void>();

    protected readonly sheetLink = `${WOW_GAME_URL}/sheet`;
    protected readonly errorMessage = eventErrorMessage;

    protected readonly candidates = computed(() => {
        const { guildOnly, guildPublicId } = this.event().summary;
        return this.characters().filter((character) => !guildOnly || character.guildPublicId === guildPublicId);
    });

    protected readonly roles = computed(() => EVENT_ROLES.filter((role) => this.event().places[role.value] > 0));

    /** Starts on the main character when it may come, else on the first one that may. */
    protected readonly characterPublicId = linkedSignal(() => {
        const able = this.candidates().filter((character) => character.ilvl >= this.event().summary.minimumIlvl);
        return (able.find((character) => character.main) ?? able[0] ?? this.candidates()[0])?.publicId ?? null;
    });

    protected readonly character = computed(
        () => this.candidates().find((character) => character.publicId === this.characterPublicId()) ?? null,
    );

    /** Follows the character, whose usual role is preselected. */
    protected readonly role = linkedSignal<EventRole | null>(() => {
        const usual = this.character()?.directionName;
        return (this.roles().find((role) => role.value === usual) ?? this.roles()[0])?.value ?? null;
    });

    protected readonly tooLow = computed(() => (this.character()?.ilvl ?? 0) < this.event().summary.minimumIlvl);

    protected readonly full = computed(() => {
        const role = this.role();
        return role !== null && this.event().freePlaces(role) === 0;
    });

    protected submit(): void {
        const characterPublicId = this.characterPublicId();
        const role = this.role();
        if (characterPublicId && (role || this.event().summary.unlimited) && !this.tooLow() && !this.saving()) {
            this.join.emit({ characterPublicId, role });
        }
    }
}
