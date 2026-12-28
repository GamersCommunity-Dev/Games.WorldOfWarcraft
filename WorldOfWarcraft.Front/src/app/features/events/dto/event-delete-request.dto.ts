/** The rule and the explanation are asked from a moderator, and read by the organizer. */
export interface EventDeleteRequestDto {
    publicId: string;
    rule?: string;
    explanation?: string;
}
