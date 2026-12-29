// Draws a guild crest as one self-contained image, so another app shows it with a plain <img> and knows nothing of
// tabards. The address holds the whole crest: nothing is stored, and a changed crest gets another address.
//   /wow-crests/image/<faction>-<emblem>-<colour>-<border>-<colour>-<background>.svg
//   Same with .png, for Discord and the other sites that show no SVG.
//
// Runs in nginx (njs, see nginx.conf) and in the dev server (proxy.conf.mjs). njs has no destructuring nor spread.
// The consumer writes the addresses (GuildCrestImage.cs); the layers match guild-crest.component.scss.
import fs from "fs";
import png from "./png.mjs";

const NAME = /^(alliance|horde)-(\d{2,3})-([0-9a-f]{6})-(\d{2})-([0-9a-f]{6})-([0-9a-f]{6})\.(svg|png)$/;
const SIZE = 250;
/** Side of the PNG: chat apps show it small. */
const PNG_SIZE = 160;

function image(parts, file, box, filter) {
    const data = fs.readFileSync(`${parts}/${file}.png`).toString("base64");
    const attributes = filter ? ` filter="url(#${filter})"` : "";
    return `<image ${box} preserveAspectRatio="none"${attributes} href="data:image/png;base64,${data}"/>`;
}

// Same steps as the CSS: multiply the grey artwork with the colour, clip to the artwork, then brighten.
function tint(id, colour, brightness) {
    const lift = ["R", "G", "B"].map((c) => `<feFunc${c} type="linear" slope="${brightness}"/>`).join("");
    return (
        `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
        `<feFlood flood-color="#${colour}" result="colour"/>` +
        `<feBlend in="SourceGraphic" in2="colour" mode="multiply"/>` +
        `<feComposite in2="SourceAlpha" operator="in"/>` +
        `<feComponentTransfer>${lift}</feComponentTransfer>` +
        `</filter>`
    );
}

/** Artwork of the crest from back to front: where it goes, and the colour and the lift it takes. */
function layers(crest) {
    return [
        { file: `frames/${crest[1]}`, x: 17, y: 17, width: 216, height: 216 },
        { file: "frames/flag", x: 37, y: 47, width: 179, height: 210, id: "flag", colour: crest[6], brightness: 1.5 },
        { file: "frames/hooks", x: 37, y: 49, width: 179, height: 32 },
        {
            file: `borders/${crest[4]}`,
            x: 50,
            y: 60,
            width: 147,
            height: 159,
            id: "border",
            colour: crest[5],
            brightness: 2,
        },
        {
            file: `emblems/${crest[2]}`,
            x: 55,
            y: 75,
            width: 125,
            height: 125,
            id: "emblem",
            colour: crest[3],
            brightness: 1.75,
        },
    ];
}

function drawSvg(parts, crest) {
    const stack = layers(crest);
    const tints = stack.filter((layer) => layer.colour).map((layer) => tint(layer.id, layer.colour, layer.brightness));
    const images = stack.map((layer) =>
        image(
            parts,
            layer.file,
            `x="${layer.x}" y="${layer.y}" width="${layer.width}" height="${layer.height}"`,
            layer.id,
        ),
    );
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
        `<defs>${tints.join("")}</defs>${images.join("")}</svg>`
    );
}

/** A length of the drawing, on the PNG. */
function lengthOf(length) {
    return (length * PNG_SIZE) / SIZE;
}

/** Where a layer sits on the PNG, whole pixels only and cut to the canvas. */
function boxOf(layer) {
    const at = (position) => Math.min(PNG_SIZE, Math.round(lengthOf(position)));
    const x = at(layer.x);
    const y = at(layer.y);
    return { x: x, y: y, width: at(layer.x + layer.width) - x, height: at(layer.y + layer.height) - y };
}

/**
 * The same drawing, pixel by pixel. nginx runs this slowly, and a chat app gives up after a few seconds: the artwork was
 * decoded and resized beforehand (prepare.mjs), so only the colours are left to do here.
 */
function drawPng(parts, crest) {
    const canvas = new Uint8Array(PNG_SIZE * PNG_SIZE * 4);
    layers(crest).forEach((layer) => paint(canvas, layer, fs.readFileSync(`${parts}/pixels/${layer.file}.rgba`)));
    return png.encode(PNG_SIZE, canvas);
}

function paint(canvas, layer, art) {
    const box = boxOf(layer);
    const colour = parseInt(layer.colour || "ffffff", 16);
    const lift = layer.brightness || 1;
    const red = shades(colour >> 16, lift);
    const green = shades((colour >> 8) & 255, lift);
    const blue = shades(colour & 255, lift);

    let from = 0;
    for (let y = 0; y < box.height; y++) {
        let to = ((box.y + y) * PNG_SIZE + box.x) * 4;
        for (let x = 0; x < box.width; x++, from += 4, to += 4) {
            const alpha = art[from + 3];
            if (alpha === 0) continue;

            const below = canvas[to + 3];
            if (alpha === 255 || below === 0) {
                canvas[to] = red[art[from]];
                canvas[to + 1] = green[art[from + 1]];
                canvas[to + 2] = blue[art[from + 2]];
                canvas[to + 3] = alpha;
                continue;
            }
            const under = (below * (255 - alpha)) / 255;
            const total = alpha + under;
            canvas[to] = (red[art[from]] * alpha + canvas[to] * under) / total + 0.5;
            canvas[to + 1] = (green[art[from + 1]] * alpha + canvas[to + 1] * under) / total + 0.5;
            canvas[to + 2] = (blue[art[from + 2]] * alpha + canvas[to + 2] * under) / total + 0.5;
            canvas[to + 3] = total + 0.5;
        }
    }
}

/** What each of the 256 values of the artwork becomes once coloured. */
function shades(ink, lift) {
    const table = new Uint8Array(256);
    for (let value = 0; value < 256; value++) table[value] = Math.min(255, (value * ink * lift) / 255 + 0.5);
    return table;
}

/** Image of the crest named like the address, or null when there is no such crest. `parts` is the wow-crests folder. */
function draw(parts, name) {
    const crest = NAME.exec(name);
    if (!crest) return null;

    try {
        return crest[7] === "png"
            ? { type: "image/png", body: drawPng(parts, crest) }
            : { type: "image/svg+xml", body: drawSvg(parts, crest) };
    } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
    }
}

/** nginx handler (js_content). The PNGs already drawn are kept in memory (js_shared_dict_zone). */
function serve(request) {
    const name = request.uri.split("/").pop();
    const known = name.endsWith(".png") && ngx.shared.crests.get(name);
    const drawn = known
        ? { type: "image/png", body: Buffer.from(known, "base64") }
        : draw(request.variables.crest_parts, name);
    if (drawn === null) {
        request.return(404);
        return;
    }
    if (drawn.type === "image/png" && !known) ngx.shared.crests.set(name, drawn.body.toString("base64"));
    request.headersOut["Content-Type"] = drawn.type;
    request.return(200, drawn.body);
}

export default { boxOf, draw, layers, lengthOf, serve };
