import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { EventSummaryDto } from "@features/events/dto/event-summary.dto";
import { EventSummary } from "@features/events/models/event-summary.model";
import { EventListComponent } from "./event-list.component";

describe("EventListComponent", () => {
    it("shows the players signed up in each role that has places", () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture = TestBed.createComponent(EventListComponent);
        const now = new Date().toISOString();
        const dto = { publicId: "raid", title: "Raid", kind: "raid", begin: now, end: now };
        const counts = { tankPlaces: 2, tankCount: 1, healPlaces: 0, healCount: 0, dpsPlaces: 14, dpsCount: 3 };
        fixture.componentRef.setInput("events", [EventSummary.fromDto({ ...dto, ...counts } as EventSummaryDto)]);
        fixture.componentRef.setInput("emptyMessage", "None");
        fixture.detectChanges();

        const roles = fixture.nativeElement.querySelectorAll(".event-list__role") as NodeListOf<HTMLElement>;
        expect([...roles].map((role) => role.textContent?.trim())).toEqual(["Tanks 1 / 2", "DPS 3 / 14"]);
    });
});
