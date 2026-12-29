/// <reference types="@angular/localize" />

import { HttpErrorResponse } from "@angular/common/http";
import { inject, LOCALE_ID } from "@angular/core";
import { PageCardsService } from "@features/link-cards/services/page-cards.service";
import { GC_ENVIRONMENT } from "@gamerscommunity-dev/gc-sdk";
import { GameLinkCardMatch, GameLinkCards, PageCardLook } from "@gamerscommunity-dev/gc-ui";
import { roleGlyphUrl } from "@shared/components/wow-icon/role-glyph-url";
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
        PageCardsService,
    ],
    match: (path): GameLinkCardMatch | null => {
        const [, page] = PAGE.exec(path) ?? [];
        switch (page?.toLowerCase()) {
            case "players":
                return { type: $localize`:@@wow.card.player:Player sheet`, load: () => readCard(path) };
            case "guilds":
                return { type: $localize`:@@wow.card.guild:Guild`, load: () => readCard(path, { shape: "plain" }) };
            case "events":
                return { type: $localize`:@@wow.card.event:Event`, load: () => eventCard(path) };
            default:
                return null;
        }
    },
};

/** Described by the server, which gives the same cards to Discord. */
async function readCard(path: string, look?: PageCardLook): CardContent {
    const locale = inject(LOCALE_ID);
    return (await firstValueFrom(inject(PageCardsService).getByPath(path))).toLinkCard(locale, look);
}

async function eventCard(path: string): CardContent {
    try {
        return await readCard(path, {
            icons: { tank: roleGlyphUrl("tank"), heal: roleGlyphUrl("heal"), dps: roleGlyphUrl("dps") },
        });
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
