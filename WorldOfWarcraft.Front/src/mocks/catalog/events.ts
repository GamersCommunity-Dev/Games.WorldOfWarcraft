import { CharacterDto } from "@features/characters/dto/character.dto";
import { EventJoinRequestDto } from "@features/events/dto/event-join-request.dto";
import { EventParticipantDto } from "@features/events/dto/event-participant.dto";
import { EventSaveRequestDto } from "@features/events/dto/event-save-request.dto";
import { EventSearchRequestDto } from "@features/events/dto/event-search-request.dto";
import { EventSummaryDto } from "@features/events/dto/event-summary.dto";
import { EventDto } from "@features/events/dto/event.dto";
import { EventRole } from "@features/events/models/event-role";
import { mockCharacters, PLAYER_PUBLIC_ID } from "./characters";
import { mockPostableGuilds } from "./home-feed";
import { mockUuid } from "./ids";

/** An event before it is told from the visitor's point of view. */
interface MockEvent {
    publicId: string;
    guild: boolean;
    /** Character who organizes it. */
    organizer: CharacterDto;
    form: EventSaveRequestDto;
    participants: EventParticipantDto[];
}

const guild = mockPostableGuilds[0];

function characterOf(pseudo: string): CharacterDto {
    return mockCharacters.find((character) => character.pseudo === pseudo) ?? mockCharacters[0];
}

function participant(character: CharacterDto, role: string | null, status = "registered"): EventParticipantDto {
    return {
        characterPublicId: character.publicId,
        pseudo: character.pseudo,
        ilvl: character.ilvl,
        className: character.className,
        specializationName: character.mainSpecializationName,
        playerPublicId: character.playerPublicId,
        role,
        status,
    };
}

function event(opts: {
    title: string;
    kind: string;
    /** Days from today. */
    inDays: number;
    hour: number;
    hours: number;
    organizer: string;
    guild?: boolean;
    guildOnly?: boolean;
    ilvl: number;
    /** Tanks, healers, damage dealers. None for an event without roles nor limit. */
    places?: [number, number, number];
    description: string;
    who: [string, EventRole | null][];
}): MockEvent {
    const begin = new Date();
    begin.setDate(begin.getDate() + opts.inDays);
    begin.setHours(opts.hour, 30, 0, 0);
    return {
        publicId: mockUuid(`wow:event:${opts.title}`),
        guild: opts.guild ?? false,
        organizer: characterOf(opts.organizer),
        form: {
            title: opts.title,
            kind: opts.kind,
            description: opts.description,
            begin: begin.toISOString(),
            end: new Date(begin.getTime() + opts.hours * 3_600_000).toISOString(),
            guildOnly: opts.guildOnly ?? false,
            minimumIlvl: opts.ilvl,
            unlimited: !opts.places,
            tankPlaces: opts.places?.[0] ?? 0,
            healPlaces: opts.places?.[1] ?? 0,
            dpsPlaces: opts.places?.[2] ?? 0,
        },
        participants: opts.who.map(([pseudo, role]) => participant(characterOf(pseudo), role)),
    };
}

let events: MockEvent[] = [
    event({
        title: "Keys +12 as a team",
        kind: "mythic_plus",
        inDays: 1,
        hour: 21,
        hours: 2,
        organizer: "Valdric",
        ilvl: 620,
        places: [1, 1, 3],
        description: "Two keys in the evening, relaxed pace.",
        who: [
            ["Valdric", "tank"],
            ["Nyxara", "heal"],
        ],
    }),
    event({
        title: "Heroic raid, progress night",
        kind: "raid",
        inDays: 3,
        hour: 20,
        hours: 3,
        organizer: "Relindra",
        guild: true,
        ilvl: 590,
        places: [2, 4, 14],
        description: "First pull at 20:45.\nBring flasks and food. Tell us before 18:00 if you cannot make it.",
        who: [
            ["Valdric", "tank"],
            ["Nyxara", "heal"],
            ["Scaleveil", "dps"],
            ["Nightsong", "dps"],
            ["Krogash", "dps"],
        ],
    }),
    event({
        title: "Rated battlegrounds",
        kind: "pvp",
        inDays: 6,
        hour: 15,
        hours: 2,
        organizer: "Nightsong",
        ilvl: 0,
        places: [1, 1, 1],
        description: "",
        who: [
            ["Nightsong", "dps"],
            ["Nyxara", "heal"],
        ],
    }),
    event({
        title: "Mount run",
        kind: "other",
        inDays: 10,
        hour: 14,
        hours: 3,
        organizer: "Relindra",
        guild: true,
        guildOnly: true,
        ilvl: 0,
        places: [1, 1, 18],
        description: "Old raids for their mounts.",
        who: [["Scaleveil", "dps"]],
    }),
    event({
        title: "New Year dance in Stormwind",
        kind: "other",
        inDays: 2,
        hour: 21,
        hours: 4,
        organizer: "Relindra",
        guild: true,
        ilvl: 0,
        description: "Meet at the fountain of the Trade District in your best outfit.",
        who: [
            ["Relindra", null],
            ["Nyxara", null],
            ["Scaleveil", null],
            ["Nightsong", null],
            ["Krogash", null],
        ],
    }),
];

function visible(item: MockEvent): boolean {
    return !item.form.guildOnly || viewerInGuild(item);
}

function viewerInGuild(item: MockEvent): boolean {
    return item.guild && mine().some((character) => character.guildPublicId === guild.publicId);
}

function mine(): CharacterDto[] {
    return mockCharacters.filter((character) => character.playerPublicId === PLAYER_PUBLIC_ID);
}

function toSummary(item: MockEvent): EventSummaryDto {
    const { form } = item;
    const own = item.participants.find((entry) => entry.playerPublicId === PLAYER_PUBLIC_ID);
    return {
        publicId: item.publicId,
        title: form.title,
        kind: form.kind,
        begin: form.begin,
        end: form.end,
        guildOnly: form.guildOnly,
        minimumIlvl: form.minimumIlvl,
        unlimited: form.unlimited,
        places: form.tankPlaces + form.healPlaces + form.dpsPlaces,
        registeredCount: item.participants.filter((entry) => entry.status === "registered").length,
        tankPlaces: form.tankPlaces,
        tankCount: registeredAs(item, "tank"),
        healPlaces: form.healPlaces,
        healCount: registeredAs(item, "heal"),
        dpsPlaces: form.dpsPlaces,
        dpsCount: registeredAs(item, "dps"),
        guildPublicId: item.guild ? guild.publicId : undefined,
        guildName: item.guild ? guild.entitled : undefined,
        organizerPseudo: item.organizer.pseudo,
        organizerPlayerPublicId: item.organizer.playerPublicId,
        viewerInGuild: viewerInGuild(item),
        viewerSignup: own && {
            characterPublicId: own.characterPublicId,
            characterPseudo: own.pseudo,
            role: own.role,
            status: own.status,
        },
    };
}

function toDto(item: MockEvent): EventDto {
    return {
        summary: toSummary(item),
        description: item.form.description,
        tankPlaces: item.form.tankPlaces,
        healPlaces: item.form.healPlaces,
        dpsPlaces: item.form.dpsPlaces,
        canManage: item.organizer.playerPublicId === PLAYER_PUBLIC_ID,
        participants: item.participants,
    };
}

function placesOf(item: MockEvent, role: string): number {
    return { tank: item.form.tankPlaces, heal: item.form.healPlaces, dps: item.form.dpsPlaces }[role] ?? 0;
}

function hasFreePlace(item: MockEvent, role: string | null | undefined): boolean {
    return item.form.unlimited || (!!role && registeredAs(item, role) < placesOf(item, role));
}

function registeredAs(item: MockEvent, role: string): number {
    return item.participants.filter((entry) => entry.role === role && entry.status === "registered").length;
}

/** Gives the free places to the first players waiting, as the microservice does. */
function promote(item: MockEvent): void {
    for (const entry of item.participants) {
        if (entry.status === "waitlist" && hasFreePlace(item, entry.role)) {
            entry.status = "registered";
        }
    }
}

export function searchMockEvents(request: EventSearchRequestDto): EventSummaryDto[] {
    return events
        .filter((item) => visible(item) && item.form.end > request.from && item.form.begin < request.to)
        .map(toSummary)
        .sort((left, right) => left.begin.localeCompare(right.begin));
}

export function mySignedUpEvents(): EventSummaryDto[] {
    return events
        .map(toSummary)
        .filter((summary) => summary.viewerSignup)
        .sort((left, right) => left.begin.localeCompare(right.begin));
}

export function mockEventByPublicId(publicId: string): EventDto | null {
    const item = events.find((candidate) => candidate.publicId === publicId);
    return item ? toDto(item) : null;
}

export function saveMockEvent(request: EventSaveRequestDto): EventDto {
    const existing = events.find((item) => item.publicId === request.publicId);
    if (existing) {
        existing.form = request;
        if (request.unlimited) {
            existing.participants.forEach((entry) => (entry.role = null));
        }
        promote(existing);
        return toDto(existing);
    }

    const created: MockEvent = {
        publicId: crypto.randomUUID(),
        guild: !!request.guildPublicId,
        organizer: mine().find((character) => character.publicId === request.organizerCharacterPublicId) ?? mine()[0],
        form: request,
        participants: [],
    };
    events = [...events, created];
    return toDto(created);
}

export function deleteMockEvent(publicId: string): void {
    events = events.filter((item) => item.publicId !== publicId);
}

export function joinMockEvent(request: EventJoinRequestDto): EventDto | null {
    const item = events.find((candidate) => candidate.publicId === request.eventPublicId);
    const character = mine().find((candidate) => candidate.publicId === request.characterPublicId);
    if (!item || !character) {
        return null;
    }
    const status = hasFreePlace(item, request.role) ? "registered" : "waitlist";
    item.participants = [
        ...item.participants,
        participant(character, item.form.unlimited ? null : request.role, status),
    ];
    return toDto(item);
}

export function leaveMockEvent(publicId: string): EventDto | null {
    const item = events.find((candidate) => candidate.publicId === publicId);
    if (!item) {
        return null;
    }
    item.participants = item.participants.filter((entry) => entry.playerPublicId !== PLAYER_PUBLIC_ID);
    promote(item);
    return toDto(item);
}
