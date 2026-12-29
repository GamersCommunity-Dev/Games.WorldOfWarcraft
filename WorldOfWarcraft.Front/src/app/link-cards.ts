/// <reference types="@angular/localize" />

import { formatDate } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { inject, LOCALE_ID } from "@angular/core";
import { CharactersService } from "@features/characters/services/characters.service";
import { EventsService } from "@features/events/services/events.service";
import { guildOrientationLabel } from "@features/guilds/models/guild-orientation";
import { GuildsService } from "@features/guilds/services/guilds.service";
import { PlayersService } from "@features/players/services/players.service";
import { GC_ENVIRONMENT } from "@gamerscommunity-dev/gc-sdk";
import { GameLinkCardMatch, GameLinkCards, richHtmlToParts } from "@gamerscommunity-dev/gc-ui";
import { guildCrestLayers } from "@shared/components/guild-crest/guild-crest-layers";
import { roleGlyphUrl } from "@shared/components/wow-icon/role-glyph-url";
import { gameTerm } from "@shared/pipes/game-term.pipe";
import { environment } from "environments/environment";
import { firstValueFrom } from "rxjs";

type CardContent = ReturnType<GameLinkCardMatch["load"]>;

const PAGE = /^\/(players|guilds|events)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/**
 * Pages of the game shown as cards in every chat of the site. The shell loads this module by its name without opening
 * the game, so it brings the services it needs.
 */
export const linkCards: GameLinkCards = {
    providers: [
        // gc-sdk is not shared with the shell: its own token would not be found here.
        {
            provide: GC_ENVIRONMENT,
            useValue: { apiUrl: environment.apiUrl, assetsBaseUrl: environment.assetsBaseUrl },
        },
        PlayersService,
        CharactersService,
        GuildsService,
        EventsService,
    ],
    match: (path): GameLinkCardMatch | null => {
        const [, page, publicId] = PAGE.exec(path) ?? [];
        switch (page?.toLowerCase()) {
            case "players":
                return { type: $localize`:@@wow.card.player:Player sheet`, load: () => playerCard(publicId) };
            case "guilds":
                return { type: $localize`:@@wow.card.guild:Guild`, load: () => guildCard(publicId) };
            case "events":
                return { type: $localize`:@@wow.card.event:Event`, load: () => eventCard(publicId) };
            default:
                return null;
        }
    },
};

async function playerCard(publicId: string): CardContent {
    // The characters only decorate the card.
    const characters = firstValueFrom(inject(CharactersService).listByPlayer(publicId)).catch(() => []);
    const sheet = await firstValueFrom(inject(PlayersService).getByPublicId(publicId));
    const main = (await characters).find((character) => character.main);

    return {
        title: sheet.nickname,
        suffix: sheet.discriminator ? `#${sheet.discriminator}` : undefined,
        accent: main?.color,
        visual: { kind: "image", url: sheet.avatarUrl, shape: "circle" },
        line: main
            ? [main.pseudo, gameTerm(main.className), gameTerm(main.serverName)].filter(Boolean).join(" · ")
            : undefined,
        facts: [
            ...(main ? [$localize`:@@wow.card.ilvl:iLvl ${main.ilvl}:ilvl:`] : []),
            ...(sheet.guild ? [sheet.guild.entitled] : []),
        ],
    };
}

async function guildCard(publicId: string): CardContent {
    const guild = await firstValueFrom(inject(GuildsService).getByPublicId(publicId));

    return {
        title: guild.entitled,
        suffix: `#${guild.discriminator}`,
        visual: { kind: "layers", layers: guildCrestLayers(guild.crest) },
        line: richHtmlToParts(guild.sentence),
        facts: [
            gameTerm(guild.serverName),
            guildOrientationLabel(guild.orientationName),
            guild.memberCount === 1
                ? $localize`:@@wow.card.members.one:1 member`
                : $localize`:@@wow.card.members.many:${guild.memberCount}:count: members`,
        ],
    };
}

async function eventCard(publicId: string): CardContent {
    const locale = inject(LOCALE_ID);
    try {
        const { summary } = await firstValueFrom(inject(EventsService).getByPublicId(publicId));
        const when = `${formatDate(summary.begin, "EEEE d MMMM", locale)}, ${formatDate(summary.begin, "shortTime", locale)}`;

        return {
            title: summary.title,
            visual: { kind: "date", date: summary.begin, color: summary.kind.color },
            line: when,
            facts: [
                ...summary.roles.map((role) => ({
                    text: `${role.registered} / ${role.places}`,
                    iconUrl: roleGlyphUrl(role.value),
                    label: role.groupLabel,
                })),
                ...(summary.roles.length === 0 ? [summary.attendanceLabel()] : []),
                summary.kind.label,
                ...(summary.guildName ? [summary.guildName] : []),
            ],
        };
    } catch (error) {
        // Nothing of the event may show, not even its title.
        if (error instanceof HttpErrorResponse && error.status === 403) {
            return {
                title: $localize`:@@wow.card.guildOnly:Guild event`,
                line: $localize`:@@wow.card.guildOnlyLine:Reserved for the members of the guild.`,
                visual: { kind: "icon", icon: "lock" },
                state: "locked",
            };
        }
        throw error;
    }
}
