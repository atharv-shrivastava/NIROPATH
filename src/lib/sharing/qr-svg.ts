/**
 * Pure TypeScript ISO/IEC 18004 QR Code Model 2 SVG Generator (Offline, Zero Deps)
 * -------------------------------------------------------------------------------
 * Supports Byte Mode, Error Correction Level M, Versions 1–8 (up to 152 UTF-8 bytes)
 * — ideal for opaque temporary share URLs like `/shared-records/<token>`.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array<number>(data.length + ecLen).fill(0);
  for (let i = 0; i < data.length; i += 1) res[i] = data[i];
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number[]; // data codeword count per block
  alignment: number[];
}

// ISO/IEC 18004 Table 9 — ECC Level M (Versions 1..8)
const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, ecPerBlock: 10, blocks: [16], alignment: [] },
  { version: 2, size: 25, dataCodewords: 28, ecPerBlock: 16, blocks: [28], alignment: [6, 18] },
  { version: 3, size: 29, dataCodewords: 44, ecPerBlock: 26, blocks: [44], alignment: [6, 22] },
  { version: 4, size: 33, dataCodewords: 64, ecPerBlock: 18, blocks: [32, 32], alignment: [6, 26] },
  { version: 5, size: 37, dataCodewords: 86, ecPerBlock: 24, blocks: [43, 43], alignment: [6, 30] },
  { version: 6, size: 41, dataCodewords: 108, ecPerBlock: 16, blocks: [27, 27, 27, 27], alignment: [6, 34] },
  { version: 7, size: 45, dataCodewords: 124, ecPerBlock: 18, blocks: [31, 31, 31, 31], alignment: [6, 22, 38] },
  { version: 8, size: 49, dataCodewords: 154, ecPerBlock: 22, blocks: [38, 38, 39, 39], alignment: [6, 24, 42] },
];

function selectVersion(byteLen: number): VersionSpec {
  const neededBytes = Math.ceil((4 + 8 + byteLen * 8) / 8);
  const spec = VERSION_SPECS_M.find((s) => s.dataCodewords >= neededBytes);
  if (!spec) {
    throw new Error(`QR payload too long (${byteLen} bytes; max 152 bytes for V8-M).`);
  }
  return spec;
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  // Byte mode indicator = 0100, char count = 8 bits for versions 1–9
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  const pads = [0xec, 0x11];
  let p = 0;
  while (codewords.length < spec.dataCodewords) {
    codewords.push(pads[p % 2]);
    p += 1;
  }
  return codewords;
}

function interleaveBlocks(dataCodewords: number[], spec: VersionSpec): number[] {
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const len of spec.blocks) {
    const block = dataCodewords.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }
  const out: number[] = [];
  const maxDataLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const ec of ecBlocks) if (i < ec.length) out.push(ec[i]);
  }
  return out;
}

function formatBits(mask: number): number {
  // ECC Level M = 00
  const data = (0b00 << 3) | mask;
  let d = data << 10;
  const g = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((d >> i) & 1) d ^= g << (i - 10);
  }
  return ((data << 10) | d) ^ 0x5412;
}

function versionBits(version: number): number {
  let d = version << 12;
  const g = 0x1f25;
  for (let i = 17; i >= 12; i -= 1) {
    if ((d >> i) & 1) d ^= g << (i - 12);
  }
  return (version << 12) | d;
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersion(bytes.length);
  const size = spec.size;
  const dataCw = encodeDataCodewords(bytes, spec);
  const finalCw = interleaveBlocks(dataCw, spec);

  const grid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(-1));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setModule = (r: number, c: number, dark: boolean, isReserved = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = dark ? 1 : 0;
    if (isReserved) reserved[r][c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (tr: number, tc: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inside &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setModule(tr + dr, tc + dc, dark, true);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Alignment patterns
  for (const ar of spec.alignment) {
    for (const ac of spec.alignment) {
      if (
        (ar <= 8 && ac <= 8) ||
        (ar <= 8 && ac >= size - 9) ||
        (ar >= size - 9 && ac <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark =
            Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setModule(ar + dr, ac + dc, dark, true);
        }
      }
    }
  }

  // Dark module
  setModule(size - 8, 8, true, true);

  // Reserve format info cells
  for (let i = 0; i < 9; i += 1) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }

  // Reserve version info cells (V7+)
  if (spec.version >= 7) {
    const vb = versionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const dark = ((vb >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      setModule(a, size - 11 + b, dark, true);
      setModule(size - 11 + b, a, dark, true);
    }
  }

  // Place data bits in upward/downward zigzag
  const bitStream: number[] = [];
  for (const cw of finalCw) {
    for (let b = 7; b >= 0; b -= 1) bitStream.push((cw >> b) & 1);
  }
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (c < 0 || reserved[r][c]) continue;
        grid[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
        bitIdx += 1;
      }
    }
    upward = !upward;
  }

  // Apply Mask 0 (deterministic & clean) + write format info
  const chosenMask = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (!reserved[r][c] && maskBit(chosenMask, r, c)) {
        grid[r][c] ^= 1;
      }
    }
  }

  const fmt = formatBits(chosenMask);
  for (let i = 0; i < 15; i += 1) {
    const dark = ((fmt >> i) & 1) === 1;
    // Top-left horizontal & vertical
    if (i < 6) setModule(i, 8, dark, true);
    else if (i < 8) setModule(i + 1, 8, dark, true);
    else setModule(size - 15 + i, 8, dark, true);

    if (i < 8) setModule(8, size - 1 - i, dark, true);
    else if (i < 9) setModule(8, 15 - i, dark, true);
    else setModule(8, 14 - i, dark, true);
  }

  return grid.map((row) => row.map((cell) => cell === 1));
}

export function generateQrSvg(text: string, options?: { sizePx?: number; quietZone?: number }): string {
  const matrix = generateQrMatrix(text);
  const quiet = options?.quietZone ?? 4;
  const dim = matrix.length + quiet * 2;
  const sizePx = options?.sizePx ?? 240;

  let path = "";
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r][c]) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="Temporary Medical History QR Code"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${path}" fill="#082f35"/></svg>`;
}
