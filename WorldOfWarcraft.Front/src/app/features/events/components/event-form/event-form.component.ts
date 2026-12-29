import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Character } from "@features/characters/models/character.model";
import { EventSaveRequestDto } from "@features/events/dto/event-save-request.dto";
import { eventErrorMessage } from "@features/events/models/event-error";
import { EVENT_KIND_OTHER, EVENT_KIND_RAID, EVENT_KINDS } from "@features/events/models/event-kind";
import { EventRole } from "@features/events/models/event-role";
import { GameEvent } from "@features/events/models/event.model";
import { PostableGuild } from "@features/lfg/models/postable-guild.model";
import { NbButtonModule, NbInputModule, NbSelectModule } from "@nebular/theme";
import { eventPeriod, toDateField, toTimeField } from "./event-period.util";

/** Same bounds as the microservice. */
const TITLE_MAX_LENGTH = 80;
const DESCRIPTION_MAX_LENGTH = 2000;
const MAX_PLACES = 40;

const GUILD_PREFIX = "guild:";
const CHARACTER_PREFIX = "character:";

@Component({
    standalone: true,
    selector: "wow-event-form",
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, NbButtonModule, NbInputModule, NbSelectModule],
    templateUrl: "./event-form.component.html",
    styleUrl: "./event-form.component.scss",
})
export class EventFormComponent {
    /** Event to change. Null to publish a new one. */
    public readonly event = input<GameEvent | null>(null);

    /** Guilds the visitor may publish for. */
    public readonly guilds = input<PostableGuild[]>([]);

    /** Characters who may organize an outing without a guild. */
    public readonly characters = input<Character[]>([]);

    public readonly saving = input(false);
    public readonly errorCode = input<string | null>(null);

    public readonly save = output<EventSaveRequestDto>();
    public readonly cancel = output<void>();

    protected readonly kinds = EVENT_KINDS;
    protected readonly titleMaxLength = TITLE_MAX_LENGTH;
    protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH;
    protected readonly maxPlaces = MAX_PLACES;
    protected readonly guildPrefix = GUILD_PREFIX;
    protected readonly characterPrefix = CHARACTER_PREFIX;
    protected readonly errorMessage = eventErrorMessage;

    protected readonly title = linkedSignal(() => this.event()?.summary.title ?? "");
    protected readonly kind = linkedSignal(() => this.event()?.summary.kind.value ?? EVENT_KIND_RAID);
    /** Neither a raid, nor keys, nor PvP: most likely a gathering that needs no roles. */
    protected readonly casual = computed(() => this.kind() === EVENT_KIND_OTHER);

    protected readonly date = linkedSignal(() => toDateField(this.event()?.summary.begin));
    protected readonly beginTime = linkedSignal(() => toTimeField(this.event()?.summary.begin) || "20:30");
    protected readonly endTime = linkedSignal(() => toTimeField(this.event()?.summary.end) || "23:30");
    protected readonly description = linkedSignal(() => this.event()?.description ?? "");
    protected readonly guildOnly = linkedSignal(() => this.event()?.summary.guildOnly ?? false);
    protected readonly minimumIlvl = linkedSignal(() => this.event()?.summary.minimumIlvl ?? 0);
    protected readonly unlimited = linkedSignal(() => this.event()?.summary.unlimited ?? this.casual());
    protected readonly tankPlaces = linkedSignal(() => this.placesOf("tank", 2));
    protected readonly healPlaces = linkedSignal(() => this.placesOf("heal", 4));
    protected readonly dpsPlaces = linkedSignal(() => this.placesOf("dps", 14));

    /** `guild:` or `character:` followed by a public id. A guild officer most likely publishes for the guild. */
    protected readonly organizer = linkedSignal(() => {
        const guild = this.guilds()[0];
        if (guild) {
            return GUILD_PREFIX + guild.publicId;
        }
        const character = this.characters().find((candidate) => candidate.main) ?? this.characters()[0];
        return character ? CHARACTER_PREFIX + character.publicId : "";
    });

    protected readonly forGuild = computed(() => {
        const event = this.event();
        return event ? event.summary.guildPublicId !== null : this.organizer().startsWith(GUILD_PREFIX);
    });

    protected readonly period = computed(() => eventPeriod(this.date(), this.beginTime(), this.endTime()));
    protected readonly totalPlaces = computed(() => +this.tankPlaces() + +this.healPlaces() + +this.dpsPlaces());
    protected readonly inPast = computed(() => (this.period()?.begin.getTime() ?? Infinity) <= Date.now());

    protected readonly canSave = computed(
        () =>
            !this.saving() &&
            this.title().trim().length > 0 &&
            this.period() !== null &&
            !this.inPast() &&
            (this.unlimited() || (this.totalPlaces() >= 1 && this.totalPlaces() <= MAX_PLACES)) &&
            (this.event() !== null || this.organizer() !== ""),
    );

    protected submit(): void {
        const period = this.period();
        if (!this.canSave() || !period) {
            return;
        }

        this.save.emit({
            ...this.identity(),
            title: this.title().trim(),
            kind: this.kind(),
            description: this.description().trim(),
            begin: period.begin.toISOString(),
            end: period.end.toISOString(),
            guildOnly: this.forGuild() && this.guildOnly(),
            minimumIlvl: +this.minimumIlvl(),
            unlimited: this.unlimited(),
            tankPlaces: this.unlimited() ? 0 : +this.tankPlaces(),
            healPlaces: this.unlimited() ? 0 : +this.healPlaces(),
            dpsPlaces: this.unlimited() ? 0 : +this.dpsPlaces(),
        });
    }

    /** An event without a limit has no places to start from. */
    private placesOf(role: EventRole, usual: number): number {
        const event = this.event();
        return event && !event.summary.unlimited ? event.places[role] : usual;
    }

    private identity(): Pick<EventSaveRequestDto, "publicId" | "guildPublicId" | "organizerCharacterPublicId"> {
        const event = this.event();
        if (event) {
            return { publicId: event.summary.publicId };
        }
        const organizer = this.organizer();
        return organizer.startsWith(GUILD_PREFIX)
            ? { guildPublicId: organizer.slice(GUILD_PREFIX.length) }
            : { organizerCharacterPublicId: organizer.slice(CHARACTER_PREFIX.length) };
    }
}
