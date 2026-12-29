export interface EventViewerSignupDto {
    characterPublicId: string;
    characterPseudo: string;
    /** Missing when the event is unlimited. */
    role?: string | null;
    status: string;
}
