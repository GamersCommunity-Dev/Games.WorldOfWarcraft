import { Injectable } from "@angular/core";
import { PageCardDto } from "@features/link-cards/dto/page-card.dto";
import { PageCard } from "@features/link-cards/models/page-card.model";
import { BaseService } from "@shared/services/base.service";
import { Observable } from "rxjs";

@Injectable()
export class PageCardsService extends BaseService {
    public constructor() {
        super("/worldofwarcraft/LinkCards");
    }

    /** @param path Path inside the game: `/players/{id}`. */
    public getByPath(path: string): Observable<PageCard> {
        return this.post<PageCardDto, PageCard>(PageCard, "actions/Get", { path });
    }
}
