import { importProvidersFrom } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { Character } from "@features/characters/models/character.model";
import { EventDto } from "@features/events/dto/event.dto";
import { EventSummaryDto } from "@features/events/dto/event-summary.dto";
import { EventSignupDraft } from "@features/events/models/event-signup-draft.model";
import { GameEvent } from "@features/events/models/event.model";
import { NbThemeModule } from "@nebular/theme";
import { EventSignupComponent } from "./event-signup.component";

const IN_A_DAY = new Date(Date.now() + 86_400_000).toISOString();

function character(publicId: string, ilvl: number, directionName: string, main = false): Character {
    return Character.fromDto({ publicId, pseudo: publicId, ilvl, directionName, main } as Parameters<
        typeof Character.fromDto
    >[0]);
}

function event(summary: Partial<EventSummaryDto> = {}, dto: Partial<EventDto> = {}): GameEvent {
    return GameEvent.fromDto({
        summary: { kind: "raid", begin: IN_A_DAY, end: IN_A_DAY, minimumIlvl: 600, ...summary } as EventSummaryDto,
        description: "",
        tankPlaces: 0,
        healPlaces: 1,
        dpsPlaces: 1,
        canManage: false,
        participants: [],
        ...dto,
    });
}

describe("EventSignupComponent", () => {
    let fixture: ComponentFixture<EventSignupComponent>;
    let joined: EventSignupDraft[];

    function render(shown: GameEvent, characters: Character[]): HTMLElement {
        TestBed.configureTestingModule({
            providers: [provideRouter([]), importProvidersFrom(NbThemeModule.forRoot())],
        });
        fixture = TestBed.createComponent(EventSignupComponent);
        fixture.componentRef.setInput("event", shown);
        fixture.componentRef.setInput("characters", characters);
        joined = [];
        fixture.componentInstance.join.subscribe((draft) => joined.push(draft));
        fixture.detectChanges();
        return fixture.nativeElement;
    }

    function submitButton(element: HTMLElement): HTMLButtonElement {
        return element.querySelector<HTMLButtonElement>("button[type=submit]")!;
    }

    it("proposes a character geared enough, in its usual role", () => {
        const element = render(event(), [character("main", 580, "dps", true), character("alt", 610, "heal")]);
        submitButton(element).click();

        expect(joined).toEqual([{ characterPublicId: "alt", role: "heal" }]);
    });

    it("refuses a character under the minimum item level", () => {
        const element = render(event(), [character("main", 580, "dps", true)]);

        expect(submitButton(element).disabled).toBeTrue();
        expect(element.textContent).toContain("600");
    });

    it("announces the waiting list when the role is full", () => {
        const taken = { characterPublicId: "x", pseudo: "x", ilvl: 1, playerPublicId: "x", role: "dps" };
        const full = event({}, { participants: [{ ...taken, status: "registered" }] });

        expect(submitButton(render(full, [character("main", 610, "dps", true)])).textContent).toContain("waiting list");
    });

    it("asks for no role when the event is unlimited", () => {
        const element = render(event({ unlimited: true }, { healPlaces: 0, dpsPlaces: 0 }), [
            character("main", 610, "dps", true),
        ]);
        submitButton(element).click();

        expect(element.querySelector("input[type=radio]")).toBeNull();
        expect(joined).toEqual([{ characterPublicId: "main", role: null }]);
    });

    it("only proposes the characters of the guild for an event reserved to it", () => {
        const element = render(event({ guildOnly: true, guildPublicId: "guild" }), [character("main", 610, "dps")]);

        expect(submitButton(element)).toBeNull();
    });
});
