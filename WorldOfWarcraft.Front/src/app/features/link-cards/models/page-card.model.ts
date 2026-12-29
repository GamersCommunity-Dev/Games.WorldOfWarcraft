import { LocalizedTextDto, PageCardDto } from "@features/link-cards/dto/page-card.dto";
import { LinkCard } from "@gamerscommunity-dev/gc-ui";

/** Card of a page as the server describes it, the same one Discord shows. */
export class PageCard {
    private constructor(private readonly dto: PageCardDto) {}

    public static fromDto(dto: PageCardDto): PageCard {
        return new PageCard(dto);
    }

    /** @param locale Language of the reader, e.g. `fr-FR`. */
    public toLinkCard(locale: string): Omit<LinkCard, "type" | "game"> {
        const { title, suffix, accent, imageUrl, line, facts } = this.dto;
        const language = locale.split("-")[0];
        const read = (text: LocalizedTextDto): string => text[language] ?? text["en"];

        return {
            title,
            suffix,
            accent,
            visual: { kind: "image", url: imageUrl ?? "", shape: "circle" },
            line: line && read(line),
            facts: facts.map(read),
        };
    }
}
