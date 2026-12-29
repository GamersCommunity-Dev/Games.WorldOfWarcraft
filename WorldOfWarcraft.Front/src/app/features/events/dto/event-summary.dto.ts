import { EventViewerSignupDto } from "./event-viewer-signup.dto";

export interface EventSummaryDto {
    publicId: string;
    title: string;
    kind: string;
    begin: string;
    end: string;
    guildOnly: boolean;
    minimumIlvl: number;
    /** No role to pick and no limit: every count of places is 0. */
    unlimited: boolean;
    places: number;
    registeredCount: number;
    tankPlaces: number;
    tankCount: number;
    healPlaces: number;
    healCount: number;
    dpsPlaces: number;
    dpsCount: number;
    guildPublicId?: string | null;
    guildName?: string | null;
    organizerPseudo?: string | null;
    organizerPlayerPublicId?: string | null;
    viewerInGuild: boolean;
    viewerSignup?: EventViewerSignupDto | null;
}
