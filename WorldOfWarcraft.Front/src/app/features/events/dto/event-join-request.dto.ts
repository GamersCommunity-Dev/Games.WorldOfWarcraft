export interface EventJoinRequestDto {
    eventPublicId: string;
    characterPublicId: string;
    /** Null when the event is unlimited. */
    role: string | null;
}
