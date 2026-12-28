import { Component, computed, inject, input, resource, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { SkeletonTextComponent } from "@gamerscommunity-dev/gc-ui";
import { WOW_GAME_URL } from "@core/constants/game.constants";
import { GameMembershipStore } from "@core/stores/game-membership.store";
import { CharactersService } from "@features/characters/services/characters.service";
import { EventFormComponent } from "@features/events/components/event-form/event-form.component";
import { EventSaveRequestDto } from "@features/events/dto/event-save-request.dto";
import { eventErrorCode, eventErrorMessage } from "@features/events/models/event-error";
import { EventsService } from "@features/events/services/events.service";
import { PostableGuildsService } from "@features/lfg/services/postable-guilds.service";
import { NbButtonModule, NbCardModule } from "@nebular/theme";
import { CreateSheetWallComponent } from "@shared/components/create-sheet-wall/create-sheet-wall.component";
import { ResourceUtils } from "@shared/utils/resource.utils";
import { firstValueFrom } from "rxjs";

/** Publishes an event, or changes the one of the address. */
@Component({
    standalone: true,
    selector: "wow-event-editor",
    imports: [
        RouterLink,
        NbButtonModule,
        NbCardModule,
        SkeletonTextComponent,
        CreateSheetWallComponent,
        EventFormComponent,
    ],
    templateUrl: "./event-editor.component.html",
    styleUrl: "./event-editor.component.scss",
})
export class EventEditorComponent {
    /** Of the route. Missing on creation. */
    public readonly publicId = input<string>();

    protected readonly membership = inject(GameMembershipStore);

    protected readonly sheetLink = `${WOW_GAME_URL}/sheet`;
    protected readonly eventsLink = `${WOW_GAME_URL}/events`;
    protected readonly sheetWallMessage = $localize`:@@wow.event.sheetWall:Create your player profile to sign up for events and organize your own.`;

    protected readonly saving = signal(false);
    protected readonly errorCode = signal<string | null>(null);

    /** What the form needs: the event, or who may organize a new one. */
    protected readonly context = resource({
        params: () => {
            const playerPublicId = this.membership.playerPublicId();
            return playerPublicId ? { playerPublicId, publicId: this.publicId() } : undefined;
        },
        loader: async ({ params }) => {
            if (params.publicId) {
                const event = await firstValueFrom(this.events.getByPublicId(params.publicId));
                return { event, characters: [], guilds: [] };
            }
            const [characters, guilds] = await Promise.all([
                firstValueFrom(this.characters.listByPlayer(params.playerPublicId)),
                firstValueFrom(this.guilds.listPostable()),
            ]);
            return { event: null, characters, guilds };
        },
    });

    protected readonly loading = computed(() => this.membership.loading() || ResourceUtils.isPending(this.context));

    /** Why the form cannot open, when it cannot. */
    protected readonly blocked = computed(() => {
        if (this.context.status() === "error") {
            return eventErrorMessage(eventErrorCode(this.context.error()));
        }
        const event = this.context.hasValue() ? this.context.value().event : null;
        if (event && !event.canManage) {
            return eventErrorMessage("FORBIDDEN");
        }
        return event?.summary.hasStarted() ? eventErrorMessage("EVENT_STARTED") : null;
    });

    private readonly characters = inject(CharactersService);
    private readonly events = inject(EventsService);
    private readonly guilds = inject(PostableGuildsService);
    private readonly router = inject(Router);

    protected async onSave(request: EventSaveRequestDto): Promise<void> {
        this.saving.set(true);
        this.errorCode.set(null);
        try {
            const event = await firstValueFrom(
                request.publicId ? this.events.update(request) : this.events.create(request),
            );
            // The form is done with: going back must not offer to publish the same event again.
            await this.router.navigate([this.eventsLink, event.summary.publicId], { replaceUrl: true });
        } catch (error: unknown) {
            this.errorCode.set(eventErrorCode(error));
        } finally {
            this.saving.set(false);
        }
    }

    protected onCancel(): void {
        const publicId = this.publicId();
        void this.router.navigate(publicId ? [this.eventsLink, publicId] : [this.eventsLink]);
    }
}
