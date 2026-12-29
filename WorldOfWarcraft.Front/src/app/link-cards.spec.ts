import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { createEnvironmentInjector, EnvironmentInjector, runInInjectionContext } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { GameLinkCardMatch } from "@gamerscommunity-dev/gc-ui";
import { environment } from "environments/environment";
import { linkCards } from "./link-cards";

describe("linkCards", () => {
    const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const API = `${environment.apiUrl}/worldofwarcraft`;
    let http: HttpTestingController;

    beforeEach(() => {
        // Like in the shell: nothing but HTTP comes from the host.
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        http = TestBed.inject(HttpTestingController);
    });

    function answer(path: string, body: object, status = 200): void {
        const request = http.expectOne(`${API}/LinkCards/actions/Get`);
        expect(request.request.body).toEqual({ path });
        request.flush(body, { status, statusText: "Any" });
    }

    function load(path: string): ReturnType<GameLinkCardMatch["load"]> {
        const injector = createEnvironmentInjector(linkCards.providers, TestBed.inject(EnvironmentInjector));
        return runInInjectionContext(injector, () => linkCards.match(path)!.load());
    }

    it("knows the sheets, not the other pages", () => {
        expect(linkCards.match(`/guilds/${ID}`)?.type).toBe("Guild");
        expect(linkCards.match(`/players/${ID}`)?.type).toBe("Player sheet");
        expect(linkCards.match(`/events/${ID}`)?.type).toBe("Event");
        expect(linkCards.match("/guilds/new")).toBeNull();
        expect(linkCards.match(`/guilds/${ID}/other`)).toBeNull();
    });

    it("shows the card of a player as the server describes it", async () => {
        const card = load(`/players/${ID}`);
        answer(`/players/${ID}`, {
            kind: { en: "Player sheet", fr: "Fiche de joueur" },
            title: "Bari",
            suffix: "#0042",
            accent: "#c41e3a",
            line: { en: "Arthas · Death Knight", fr: "Arthas · Chevalier" },
            facts: [{ en: "iLvl 600" }],
        });

        expect(await card).toEqual({
            title: "Bari",
            suffix: "#0042",
            accent: "#c41e3a",
            visual: { kind: "image", url: "", shape: "circle" },
            line: "Arthas · Death Knight",
            facts: ["iLvl 600"],
        });
    });

    it("keeps the crest of a guild whole and the style of its presentation", async () => {
        const card = load(`/guilds/${ID}`);
        answer(`/guilds/${ID}`, {
            kind: { en: "Guild" },
            title: "Nightfall",
            suffix: "#1274",
            imageUrl: "https://wow.example/crest.png",
            lineHtml: "<p>Raids <strong>&amp;</strong> keys</p>",
            facts: [{ en: "12 members", fr: "12 membres" }],
        });

        const { line, facts, visual } = await card;
        expect(line).toEqual([{ text: "Raids " }, { text: "&", bold: true }, { text: " keys" }]);
        expect(facts).toEqual(["12 members"]);
        expect(visual).toEqual({ kind: "image", url: "https://wow.example/crest.png", shape: "plain" });
    });

    it("counts the players signed up for each role of an event", async () => {
        const card = load(`/events/${ID}`);
        answer(`/events/${ID}`, {
            kind: { en: "Event" },
            title: "Heroic raid",
            date: { at: "2027-01-06T19:30:00Z", color: "#6b3fc4" },
            counts: [{ icon: "tank", label: { en: "Tanks" }, text: "2 / 2" }],
            facts: [{ en: "Raid" }],
        });

        const { facts, visual } = await card;
        expect(visual).toEqual({ kind: "date", date: new Date("2027-01-06T19:30:00Z"), color: "#6b3fc4" });
        expect(facts?.[0]).toEqual({
            text: "2 / 2",
            label: "Tanks",
            iconUrl: jasmine.stringMatching(/^data:image\/svg/) as unknown as string,
        });
        expect(facts?.[1]).toBe("Raid");
    });

    it("tells nothing about an event reserved for its guild", async () => {
        const card = load(`/events/${ID}`);
        answer(`/events/${ID}`, {}, 403);

        expect((await card).state).toBe("locked");
    });

    it("lets the shell explain an event that no longer exists", async () => {
        const card = load(`/events/${ID}`);
        answer(`/events/${ID}`, {}, 404);

        await expectAsync(card).toBeRejected();
    });
});
