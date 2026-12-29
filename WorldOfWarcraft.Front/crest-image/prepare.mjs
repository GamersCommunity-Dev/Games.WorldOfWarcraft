// Decodes and resizes the crest artwork once, right after its download, so that nginx only has to colour it:
//   pixels/<folder>/<part>.rgba   four bytes per pixel, the size the layer has on the PNG
// Runs in Node only, see scripts/fetch-wow-crests.mjs.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import crestImage from "./crest-image.mjs";
import png from "./png.mjs";

export function prepare(parts) {
    for (const folder of ["frames", "borders", "emblems"]) {
        mkdirSync(join(parts, "pixels", folder), { recursive: true });
        for (const file of readdirSync(join(parts, folder)).filter((name) => name.endsWith(".png"))) {
            const part = file.slice(0, -".png".length);
            const pixels = resize(png.decode(readFileSync(join(parts, folder, file))), layerOf(folder, part));
            writeFileSync(join(parts, "pixels", folder, `${part}.rgba`), pixels);
        }
    }
}

/** The layer a part is drawn in: only the place matters, any crest that uses the part will do. */
function layerOf(folder, part) {
    const ring = part === "horde" ? "horde" : "alliance";
    const crest = ["", ring, folder === "emblems" ? part : "", "", folder === "borders" ? part : ""];
    return crestImage.layers(crest).find((layer) => layer.file === `${folder}/${part}`);
}

/** Average of the artwork under each pixel, weighted by its opacity. */
function resize(art, layer) {
    const box = crestImage.boxOf(layer);
    const pixels = Buffer.alloc(box.width * box.height * 4);
    const scaleX = art.width / crestImage.lengthOf(layer.width);
    const scaleY = art.height / crestImage.lengthOf(layer.height);
    for (let y = 0; y < box.height; y++) {
        for (let x = 0; x < box.width; x++) {
            const sum = average(art, x * scaleX, (x + 1) * scaleX, y * scaleY, (y + 1) * scaleY);
            pixels.set(sum, (y * box.width + x) * 4);
        }
    }
    return pixels;
}

function average(art, left, right, top, bottom) {
    const sum = [0, 0, 0];
    let opacity = 0;
    let surface = 0;
    for (let y = Math.floor(top); y < Math.min(art.height, bottom); y++) {
        for (let x = Math.floor(left); x < Math.min(art.width, right); x++) {
            const weight = (Math.min(right, x + 1) - Math.max(left, x)) * (Math.min(bottom, y + 1) - Math.max(top, y));
            const at = (y * art.width + x) * art.channels;
            const alpha = art.channels % 2 === 1 ? 1 : art.data[at + art.channels - 1] / 255;
            for (let c = 0; c < 3; c++) sum[c] += art.data[at + (art.channels < 3 ? 0 : c)] * alpha * weight;
            opacity += alpha * weight;
            surface += weight;
        }
    }
    if (opacity === 0) return [0, 0, 0, 0];
    return [...sum.map((value) => Math.round(value / opacity)), Math.round((opacity / surface) * 255)];
}
