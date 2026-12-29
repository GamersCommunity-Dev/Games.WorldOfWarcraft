// The guild crest image other apps load (crest-image/crest-image.mjs), drawn from stand-in artwork.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import crestImage from "../crest-image/crest-image.mjs";
import png from "../crest-image/png.mjs";
import { prepare } from "../crest-image/prepare.mjs";

let parts;

before(async () => {
    parts = await mkdtemp(join(tmpdir(), "wow-crests-"));
    for (const file of ["frames/horde", "frames/flag", "frames/hooks", "borders/02", "emblems/195"]) {
        await mkdir(join(parts, file, ".."), { recursive: true });
        await writeFile(join(parts, `${file}.png`), file);
    }
});

after(() => rm(parts, { recursive: true }));

test("a crest holds its artwork and its colours", () => {
    const { type, body: svg } = crestImage.draw(parts, "horde-195-ff0000-02-00ff00-0000ff.svg");

    assert.equal(type, "image/svg+xml");

    for (const file of ["frames/horde", "frames/flag", "frames/hooks", "borders/02", "emblems/195"]) {
        assert.ok(svg.includes(Buffer.from(file).toString("base64")), file);
    }
    for (const colour of ["#ff0000", "#00ff00", "#0000ff"]) {
        assert.ok(svg.includes(colour), colour);
    }
});

test("an unknown part or a malformed name has no image", () => {
    for (const name of [
        "horde-99-ff0000-02-00ff00-0000ff.svg",
        "alliance-195-ff0000-02-00ff00-0000ff.svg",
        "horde-195-red-02-00ff00-0000ff.svg",
        "horde-99-ff0000-02-00ff00-0000ff.png",
        "..-195-ff0000-02-00ff00-0000ff.svg",
        "",
    ]) {
        assert.equal(crestImage.draw(parts, name), null, name);
    }
});

test("the PNG stacks the tinted artwork", async () => {
    const folder = await mkdtemp(join(tmpdir(), "wow-crests-png-"));
    // Half-grey artwork, opaque all over: the emblem hides the flag, which hides the frame.
    const art = png.encode(10, Buffer.from(Array(100).fill([128, 128, 128, 255]).flat()));
    for (const file of ["frames/horde", "frames/flag", "frames/hooks", "borders/02", "emblems/195"]) {
        await mkdir(join(folder, file, ".."), { recursive: true });
        await writeFile(join(folder, `${file}.png`), art);
    }

    prepare(folder);

    const { type, body } = crestImage.draw(folder, "horde-195-ff0000-02-00ff00-0000ff.png");
    const { width, height, data } = png.decode(body);
    const at = (x, y) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
    await rm(folder, { recursive: true });

    assert.equal(type, "image/png");
    assert.deepEqual([width, height], [160, 160]);
    assert.deepEqual(at(0, 0), [0, 0, 0, 0]);
    assert.deepEqual(at(13, 64), [128, 128, 128, 255]);
    assert.deepEqual(at(64, 154), [0, 0, 192, 255]);
    assert.deepEqual(at(33, 64), [0, 255, 0, 255]);
    assert.deepEqual(at(64, 64), [224, 0, 0, 255]);
});
