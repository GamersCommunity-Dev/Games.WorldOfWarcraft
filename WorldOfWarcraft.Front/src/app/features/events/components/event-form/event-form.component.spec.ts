import { importProvidersFrom } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Character } from "@features/characters/models/character.model";
import { EventSaveRequestDto } from "@features/events/dto/event-save-request.dto";
import { NbThemeModule } from "@nebular/theme";
import { EventFormComponent } from "./event-form.component";

describe("EventFormComponent", () => {
    it("publishes a gathering without roles nor limit of places", () => {
        TestBed.configureTestingModule({ providers: [importProvidersFrom(NbThemeModule.forRoot())] });
        const fixture = TestBed.createComponent(EventFormComponent);
        const organizer = { publicId: "dancer", pseudo: "Dancer", main: true };
        fixture.componentRef.setInput("characters", [
            Character.fromDto(organizer as Parameters<typeof Character.fromDto>[0]),
        ]);
        const saved: EventSaveRequestDto[] = [];
        fixture.componentInstance.save.subscribe((request) => saved.push(request));
        fixture.detectChanges();
        const element = fixture.nativeElement as HTMLElement;
        const type = (selector: string, value: string): void => {
            const field = element.querySelector<HTMLInputElement>(selector)!;
            field.value = value;
            field.dispatchEvent(new Event("input"));
        };

        expect(element.querySelector("#event-tanks")).not.toBeNull();
        type("#event-title", "Dance in Stormwind");
        type("#event-date", new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10));
        const kinds = element.querySelectorAll<HTMLInputElement>("input[name=event-kind]");
        kinds[kinds.length - 1].click();
        fixture.detectChanges();

        expect(element.querySelector("#event-tanks")).toBeNull();
        element.querySelector<HTMLButtonElement>("button[type=submit]")!.click();
        expect(saved.length).toBe(1);
        expect(saved[0]).toEqual(
            jasmine.objectContaining({ unlimited: true, tankPlaces: 0, healPlaces: 0, dpsPlaces: 0 }),
        );
    });
});
