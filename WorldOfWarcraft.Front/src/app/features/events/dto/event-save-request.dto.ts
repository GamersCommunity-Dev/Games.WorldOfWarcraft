/** The guild and the organizer are only read on creation. */
export interface EventSaveRequestDto {
    publicId?: string;
    guildPublicId?: string;
    organizerCharacterPublicId?: string;
    title: string;
    kind: string;
    description: string;
    begin: string;
    end: string;
    guildOnly: boolean;
    minimumIlvl: number;
    /** No role to pick and no limit: the places below are ignored. */
    unlimited: boolean;
    tankPlaces: number;
    healPlaces: number;
    dpsPlaces: number;
}
