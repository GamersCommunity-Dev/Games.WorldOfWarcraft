import { LinkCardLayer } from "@gamerscommunity-dev/gc-ui";
import { GuildCrest } from "@shared/models/guild-crest";
import { environment } from "environments/environment";

const PARTS = `${environment.assetsUrl}/wow-crests`;

const pad = (index: number): string => String(index).padStart(2, "0");

/**
 * The tabard of `wow-guild-crest` described as data, for the link cards: they are drawn outside this remote, on the
 * page and in the copied image. Same places and same lift as the stylesheet of the component.
 */
export function guildCrestLayers(crest: GuildCrest): LinkCardLayer[] {
    return [
        {
            url: `${PARTS}/frames/${crest.faction === "horde" ? "horde" : "alliance"}.png`,
            x: 0.068,
            y: 0.068,
            width: 0.864,
            height: 0.864,
        },
        {
            url: `${PARTS}/frames/flag.png`,
            x: 0.148,
            y: 0.188,
            width: 0.716,
            height: 0.84,
            color: crest.backgroundColor,
            brightness: 1.5,
        },
        { url: `${PARTS}/frames/hooks.png`, x: 0.148, y: 0.196, width: 0.716, height: 0.128 },
        {
            url: `${PARTS}/borders/${pad(crest.border)}.png`,
            x: 0.2,
            y: 0.24,
            width: 0.588,
            height: 0.636,
            color: crest.borderColor,
            brightness: 2,
        },
        {
            url: `${PARTS}/emblems/${pad(crest.emblem)}.png`,
            x: 0.22,
            y: 0.3,
            width: 0.5,
            height: 0.5,
            color: crest.emblemColor,
            brightness: 1.75,
        },
    ];
}
