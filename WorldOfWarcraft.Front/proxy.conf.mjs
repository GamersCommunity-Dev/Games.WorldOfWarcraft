// The dev server draws the guild crest images itself, as nginx does once deployed.
import { join } from "node:path";
import crestImage from "./crest-image/crest-image.mjs";

const PARTS = join(import.meta.dirname, "public/wow-crests");

export default {
    "/wow-crests/image/": {
        // Never reached: bypass answers every request.
        target: "http://localhost:4201",
        bypass: (request, response) => {
            const drawn = crestImage.draw(PARTS, request.url.split("?")[0].split("/").pop());
            if (drawn === null) return false;
            response.setHeader("Content-Type", drawn.type);
            response.end(drawn.body);
            return request.url;
        },
    },
};
