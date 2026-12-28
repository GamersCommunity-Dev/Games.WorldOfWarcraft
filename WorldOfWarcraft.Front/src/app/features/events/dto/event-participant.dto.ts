export interface EventParticipantDto {
    characterPublicId: string;
    pseudo: string;
    ilvl: number;
    className?: string | null;
    specializationName?: string | null;
    playerPublicId: string;
    role: string;
    status: string;
}
