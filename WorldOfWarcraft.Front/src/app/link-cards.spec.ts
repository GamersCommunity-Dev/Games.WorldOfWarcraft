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
        const request = http.expectOne(`${API}/LinkCards/actions/Get`);
        expect(request.request.body).toEqual({ path: `/players/${ID}` });
        request.flush({
            kind: { en: "Player sheet", fr: "Fiche joueur" },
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

    it("sums up a guild with its crest and the style of its presentation", async () => {
        const card = load(`/guilds/${ID}`);
        http.expectOne(`${API}/Guilds/${ID}`).flush({
            publicId: ID,
            entitled: "Nightfall",
            discriminator: "1274",
            sentence: "<p>Raids <strong>&amp;</strong> keys</p>",
            serverName: "tarren_mill",
            orientationName: "pve",
            crest: {
                faction: "horde",
                emblem: 5,
                border: 1,
                emblemColor: "#ffffff",
                borderColor: "#000000",
                backgroundColor: "#112233",
            },
            creationDate: "2026-12-01T00:00:00Z",
            memberCount: 12,
            members: [],
        });

        const { title, suffix, line, facts, visual } = await card;
        expect([title, suffix]).toEqual(["Nightfall", "#1274"]);
        expect(line).toEqual([{ text: "Raids " }, { text: "&", bold: true }, { text: " keys" }]);
        expect(facts).toEqual(["Tarren Mill", "PvE", "12 members"]);
        const urls = visual.kind === "layers" ? visual.layers.map((layer) => layer.url) : [];
        expect(urls[0]).toContain("/horde.png");
        expect(urls[4]).toContain("/emblems/05.png");
    });

    it("counts the players signed up for each role of an event", async () => {
        const card = load(`/events/${ID}`);
        http.expectOne(`${API}/Events/${ID}`).flush({
            summary: {
                publicId: ID,
                title: "Heroic raid",
                kind: "raid",
                begin: "2027-01-06T19:30:00Z",
                end: "2027-01-06T22:30:00Z",
                guildOnly: false,
                minimumIlvl: 0,
                unlimited: false,
                places: 18,
                registeredCount: 12,
                tankPlaces: 2,
                tankCount: 2,
                healPlaces: 4,
                healCount: 3,
                dpsPlaces: 12,
                dpsCount: 7,
                viewerInGuild: false,
            },
            description: "",
            participants: [],
        });

        const roles = ((await card).facts ?? []).filter((fact) => typeof fact !== "string");
        expect(roles.map(({ label, text }) => [label, text])).toEqual([
            ["Tanks", "2 / 2"],
            ["Healers", "3 / 4"],
            ["DPS", "7 / 12"],
        ]);
    });

    it("tells nothing about an event reserved for its guild", async () => {
        const card = load(`/events/${ID}`);
        http.expectOne(`${API}/Events/${ID}`).flush({}, { status: 403, statusText: "Forbidden" });

        expect((await card).state).toBe("locked");
    });

    it("lets the shell explain an event that no longer exists", async () => {
        const card = load(`/events/${ID}`);
        http.expectOne(`${API}/Events/${ID}`).flush({}, { status: 404, statusText: "Not Found" });

        await expectAsync(card).toBeRejected();
    });
});
