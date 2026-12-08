/**
 * Minimal WOFF2 encoder: wraps a TrueType/OpenType font in a WOFF2 container using
 * Node's built-in Brotli. Every table keeps the "null" transform (WOFF2 spec section 5),
 * so no glyph data is rewritten; the gain comes from Brotli alone.
 *
 *   node scripts/woff2.ts input.ttf output.woff2
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

/** Known table tags and their one-byte index in the WOFF2 table directory. */
const KNOWN_TAGS = [
    'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep',
    'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE',
    'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt',
    'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar',
    'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
];

interface Table {
    tag: string;
    data: Buffer;
}

/** UIntBase128: 7 bits per byte, high bit set on every byte but the last. */
function base128(value: number): number[] {
    const bytes = [value & 0x7f];
    let rest = Math.floor(value / 128);
    while (rest > 0) {
        bytes.unshift((rest & 0x7f) | 0x80);
        rest = Math.floor(rest / 128);
    }
    return bytes;
}

function readTables(font: Buffer): { flavor: number; tables: Table[] } {
    const flavor = font.readUInt32BE(0);
    const count = font.readUInt16BE(4);
    const tables: Table[] = [];
    for (let i = 0; i < count; i++) {
        const record = 12 + i * 16;
        const tag = font.toString('latin1', record, record + 4);
        const offset = font.readUInt32BE(record + 8);
        const length = font.readUInt32BE(record + 12);
        if (tag === 'DSIG') continue;
        tables.push({ tag, data: font.subarray(offset, offset + length) });
    }
    tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
    // glyf and loca sit next to each other, the order decoders expect.
    const loca = tables.findIndex((t) => t.tag === 'loca');
    const glyf = tables.findIndex((t) => t.tag === 'glyf');
    if (loca >= 0 && glyf >= 0) {
        const [locaTable] = tables.splice(loca, 1);
        tables.splice(tables.findIndex((t) => t.tag === 'glyf') + 1, 0, locaTable!);
    }
    return { flavor, tables };
}

export function encodeWoff2(font: Buffer): Buffer {
    const { flavor, tables } = readTables(font);
    const directory: number[] = [];
    for (const { tag, data } of tables) {
        const index = KNOWN_TAGS.indexOf(tag);
        // Transform version 3 means "null" for glyf/loca; 0 means "null" for every other table.
        const version = tag === 'glyf' || tag === 'loca' ? 3 : 0;
        directory.push(((index < 0 ? 63 : index) | (version << 6)) & 0xff);
        if (index < 0) for (let i = 0; i < 4; i++) directory.push(tag.charCodeAt(i));
        directory.push(...base128(data.length));
    }
    const compressed = brotliCompressSync(Buffer.concat(tables.map((t) => t.data)), {
        params: {
            [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT,
            [constants.BROTLI_PARAM_QUALITY]: 11,
            [constants.BROTLI_PARAM_SIZE_HINT]: font.length,
        },
    });
    const sfntSize = 12 + 16 * tables.length + tables.reduce((sum, t) => sum + ((t.data.length + 3) & ~3), 0);
    const unpadded = 48 + directory.length + compressed.length;
    const total = (unpadded + 3) & ~3;
    const out = Buffer.alloc(total);
    out.write('wOF2', 0, 'latin1');
    out.writeUInt32BE(flavor, 4);
    out.writeUInt32BE(total, 8);
    out.writeUInt16BE(tables.length, 12);
    out.writeUInt16BE(0, 14);
    out.writeUInt32BE(sfntSize, 16);
    out.writeUInt32BE(compressed.length, 20);
    out.writeUInt16BE(1, 24); // major version
    out.writeUInt16BE(0, 26); // minor version
    // metadata and private blocks stay empty (offsets 28..47 are zero).
    Buffer.from(directory).copy(out, 48);
    compressed.copy(out, 48 + directory.length);
    return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const [input, output] = process.argv.slice(2);
    if (!input || !output) {
        console.error('usage: node scripts/woff2.ts input.ttf output.woff2');
        process.exit(1);
    }
    const source = readFileSync(input);
    const woff2 = encodeWoff2(source);
    writeFileSync(output, woff2);
    console.log(`${output}: ${source.length} → ${woff2.length} bytes`);
}
