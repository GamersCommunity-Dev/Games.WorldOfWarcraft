export interface EventParticipantDto {
    characterPublicId: string;
    pseudo: string;
    ilvl: number;
    className?: string | null;
    specializationName?: string | null;
    playerPublicId: string;
    /** Missing when the event is unlimited. */
    role?: string | null;
    status: string;
}
