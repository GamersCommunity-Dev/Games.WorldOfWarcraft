import { DatePipe } from "@angular/common";
import { Component, computed, inject, input, resource, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import {
    ConductDialogComponent,
    ConductReason,
    DecisionPromptComponent,
    ShareButtonComponent,
    SkeletonTextComponent,
} from "@gamerscommunity-dev/gc-ui";
import { WOW_GAME_URL } from "@core/constants/game.constants";
import { GameMembershipStore } from "@core/stores/game-membership.store";
import { CharactersService } from "@features/characters/services/characters.service";
import { EventRosterComponent } from "@features/events/components/event-roster/event-roster.component";
import { EventSignupComponent } from "@features/events/components/event-signup/event-signup.component";
import { eventErrorCode, eventErrorMessage } from "@features/events/models/event-error";
import { EventSignupDraft } from "@features/events/models/event-signup-draft.model";
import { GameEvent } from "@features/events/models/event.model";
import { EventParticipantsService } from "@features/events/services/event-participants.service";
import { EventsService } from "@features/events/services/events.service";
import { NbButtonModule, NbCardModule, NbIconModule, NbToastrService } from "@nebular/theme";
import { CreateSheetWallComponent } from "@shared/components/create-sheet-wall/create-sheet-wall.component";
import { ResourceUtils } from "@shared/utils/resource.utils";
import { firstValueFrom, Observable } from "rxjs";

@Component({
    standalone: true,
    selector: "wow-event-sheet",
    imports: [
        DatePipe,
        RouterLink,
        NbButtonModule,
        NbCardModule,
        NbIconModule,
        ConductDialogComponent,
        DecisionPromptComponent,
        ShareButtonComponent,
        SkeletonTextComponent,
        CreateSheetWallComponent,
        EventRosterComponent,
        EventSignupComponent,
    ],
    templateUrl: "./event-sheet.component.html",
    styleUrl: "./event-sheet.component.scss",
})
export class EventSheetComponent {
    /** Of the route. */
    public readonly publicId = input.required<string>();

    protected readonly membership = inject(GameMembershipStore);

    protected readonly eventsLink = `${WOW_GAME_URL}/events`;
    protected readonly sharePath = computed(() => `${WOW_GAME_URL}/events/${this.publicId()}`);
    protected readonly guildsLink = `${WOW_GAME_URL}/guilds`;
    protected readonly playersLink = `${WOW_GAME_URL}/players`;
    protected readonly sheetWallMessage = $localize`:@@wow.event.sheetWall:Create your player profile to sign up for events and organize your own.`;
    protected readonly cancelHeading = $localize`:@@wow.event.cancel.heading:Cancel this event?`;
    protected readonly cancelMessage = $localize`:@@wow.event.cancel.message:It disappears from the calendar and everyone who signed up is told. This cannot be undone.`;
    protected readonly cancelConfirm = $localize`:@@wow.event.cancel.confirm:Cancel the event`;
    protected readonly cancelKeep = $localize`:@@wow.event.cancel.keep:Keep it`;

    protected readonly saving = signal(false);
    protected readonly errorCode = signal<string | null>(null);
    protected readonly cancelling = signal(false);
    protected readonly conduct = signal<"report" | "removal" | null>(null);

    /** Waits for the session: it decides what the visitor may see and do. */
    protected readonly event = resource({
        params: () => (this.membership.loading() ? undefined : { publicId: this.publicId() }),
        loader: ({ params }) => firstValueFrom(this.events.getByPublicId(params.publicId)),
    });

    protected readonly myCharacters = resource({
        params: () => this.membership.playerPublicId() ?? undefined,
        loader: ({ params }) => firstValueFrom(this.characters.listByPlayer(params)),
    });

    protected readonly loading = computed(() => this.membership.loading() || ResourceUtils.isPending(this.event));
    protected readonly charactersPending = computed(() => ResourceUtils.isPending(this.myCharacters));
    protected readonly failure = computed(() =>
        this.event.status() === "error" ? eventErrorMessage(eventErrorCode(this.event.error())) : null,
    );

    protected readonly canRemove = computed(
        () => this.membership.isModerator() && this.event.hasValue() && !this.event.value().canManage,
    );
    protected readonly canReport = computed(
        () => this.membership.isAuthenticated() && this.event.hasValue() && !this.event.value().canManage,
    );

    private readonly characters = inject(CharactersService);
    private readonly events = inject(EventsService);
    private readonly participants = inject(EventParticipantsService);
    private readonly router = inject(Router);
    private readonly toastr = inject(NbToastrService);

    protected async onJoin(draft: EventSignupDraft): Promise<void> {
        const event = await this.apply(this.participants.join({ eventPublicId: this.publicId(), ...draft }));
        if (event?.summary.viewerSignup?.isWaiting()) {
            this.toastr.success("", $localize`:@@wow.event.signup.waitingTitle:You are on the waiting list`);
        } else if (event) {
            this.toastr.success("", $localize`:@@wow.event.signup.registeredTitle:You are signed up`);
        }
    }

    protected async onLeave(): Promise<void> {
        if (await this.apply(this.participants.leave({ eventPublicId: this.publicId() }))) {
            this.toastr.success("", $localize`:@@wow.event.signup.left:You are no longer signed up`);
        }
    }

    protected async onCancelEvent(): Promise<void> {
        if (await this.run(this.events.remove({ publicId: this.publicId() }))) {
            await this.router.navigate([this.eventsLink], { replaceUrl: true });
        }
        this.cancelling.set(false);
    }

    protected async onConduct(reason: ConductReason): Promise<void> {
        const publicId = this.publicId();
        if (this.conduct() === "report") {
            await this.run(this.events.report({ publicId, rule: reason.rule, details: reason.text }));
        } else if (await this.run(this.events.remove({ publicId, rule: reason.rule, explanation: reason.text }))) {
            await this.router.navigate([this.eventsLink], { replaceUrl: true });
        }
        this.conduct.set(null);
    }

    /** Shows the event the server answers with. After a refusal, reads it again: the places may have changed. */
    private async apply(request: Observable<GameEvent>): Promise<GameEvent | null> {
        const event = await this.run(request);
        if (event) {
            this.event.set(event);
        } else {
            this.event.reload();
        }
        return event;
    }

    private async run<T>(request: Observable<T>): Promise<T | null> {
        this.saving.set(true);
        this.errorCode.set(null);
        try {
            return await firstValueFrom(request);
        } catch (error: unknown) {
            this.errorCode.set(eventErrorCode(error));
            return null;
        } finally {
            this.saving.set(false);
        }
    }
}
