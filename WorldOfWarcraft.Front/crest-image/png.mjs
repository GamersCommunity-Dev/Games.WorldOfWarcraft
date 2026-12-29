// Just enough PNG to stack the crest artwork without a library: 8 bits per channel, grey or colour, no interlacing.
// Runs in nginx (njs) and in Node, see crest-image.mjs.
import zlib from "zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const IDAT = 0x49444154;
/** Channels by PNG colour type: grey, colour, grey with alpha, colour with alpha. */
const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 };

const CRC = [];
for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC.push(c >>> 0);
}

function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/** Pixels of a PNG file: `width`, `height`, `channels` and one byte per channel in `data`. */
function decode(file) {
    const width = file.readUInt32BE(16);
    const height = file.readUInt32BE(20);
    const channels = CHANNELS[file[25]];
    if (file[24] !== 8 || !channels || file[28] !== 0) throw new Error("Unsupported PNG");

    const packed = [];
    for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
        if (file.readUInt32BE(at + 4) === IDAT) {
            packed.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
        }
    }

    const raw = zlib.inflateSync(Buffer.concat(packed));
    const stride = width * channels;
    const data = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        const from = y * (stride + 1) + 1;
        const to = y * stride;
        for (let x = 0; x < stride; x++) {
            const left = x < channels ? 0 : data[to + x - channels];
            const up = y === 0 ? 0 : data[to + x - stride];
            let guess = 0;
            if (filter === 1) guess = left;
            else if (filter === 2) guess = up;
            else if (filter === 3) guess = (left + up) >> 1;
            else if (filter === 4) {
                const corner = x < channels || y === 0 ? 0 : data[to + x - stride - channels];
                const byLeft = Math.abs(up - corner);
                const byUp = Math.abs(left - corner);
                const byCorner = Math.abs(left + up - 2 * corner);
                guess = byLeft <= byUp && byLeft <= byCorner ? left : byUp <= byCorner ? up : corner;
            }
            data[to + x] = (raw[from + x] + guess) & 255;
        }
    }
    return { width: width, height: height, channels: channels, data: data };
}

function chunk(type, body) {
    const typed = Buffer.concat([Buffer.from(type), body]);
    const size = Buffer.alloc(4);
    size.writeUInt32BE(body.length, 0);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typed), 0);
    return Buffer.concat([size, typed, crc]);
}

/** PNG file of `size` × `size` pixels, four bytes each. */
function encode(size, pixels) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0);
    header.writeUInt32BE(size, 4);
    header[8] = 8;
    header[9] = 6;

    const stride = size * 4;
    const raw = Buffer.alloc((stride + 1) * size);
    for (let y = 0; y < size; y++) raw.set(pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);

    return Buffer.concat([
        SIGNATURE,
        chunk("IHDR", header),
        chunk("IDAT", zlib.deflateSync(raw)),
        chunk("IEND", Buffer.alloc(0)),
    ]);
}

export default { decode, encode };
