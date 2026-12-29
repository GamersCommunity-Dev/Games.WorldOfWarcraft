/** Text by language code: `en` is always there. */
export type LocalizedTextDto = Record<string, string>;

export interface PageCardDto {
    kind: LocalizedTextDto;
    title: string;
    suffix?: string;
    accent?: string;
    imageUrl?: string;
    line?: LocalizedTextDto;
    facts: LocalizedTextDto[];
}
