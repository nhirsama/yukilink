export interface StripResult {
  data: Uint8Array;
  stripped: boolean;
  removedBytes: number;
}

/**
 * Losslessly strips sensitive metadata (EXIF, GPS, XMP, IPTC, comments, timestamps)
 * from JPEG, PNG, and WebP images at the binary container level.
 * Non-image files or unsupported formats are returned untouched.
 */
export function stripImageMetadata(input: Uint8Array, contentType?: string): StripResult {
  if (input.byteLength < 12) {
    return { data: input, stripped: false, removedBytes: 0 };
  }

  try {
    if (isJpeg(input)) {
      return stripJpegMetadata(input);
    }
    if (isPng(input)) {
      return stripPngMetadata(input);
    }
    if (isWebp(input)) {
      return stripWebpMetadata(input);
    }
  } catch {
    // If the binary structure is malformed, safely fall back to original bytes
    return { data: input, stripped: false, removedBytes: 0 };
  }

  return { data: input, stripped: false, removedBytes: 0 };
}

function isJpeg(buf: Uint8Array): boolean {
  return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isPng(buf: Uint8Array): boolean {
  return (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isWebp(buf: Uint8Array): boolean {
  return (
    buf[0] === 0x52 && // 'R'
    buf[1] === 0x49 && // 'I'
    buf[2] === 0x46 && // 'F'
    buf[3] === 0x46 && // 'F'
    buf[8] === 0x57 && // 'W'
    buf[9] === 0x45 && // 'E'
    buf[10] === 0x42 && // 'B'
    buf[11] === 0x50 // 'P'
  );
}

/**
 * Extracts the EXIF Orientation tag (0x0112) from a JPEG APP1 segment if present.
 * Returns 1..8 if found, or null if not found.
 */
function extractJpegExifOrientation(segmentPayload: Uint8Array): number | null {
  // Minimum EXIF payload: "Exif\0\0" (6) + TIFF header (8) + IFD count (2) + 1 entry (12) = 28 bytes
  if (segmentPayload.byteLength < 28) return null;
  if (
    segmentPayload[0] !== 0x45 || // 'E'
    segmentPayload[1] !== 0x78 || // 'x'
    segmentPayload[2] !== 0x69 || // 'i'
    segmentPayload[3] !== 0x66 || // 'f'
    segmentPayload[4] !== 0x00 ||
    segmentPayload[5] !== 0x00
  ) {
    return null;
  }

  const tiff = segmentPayload.subarray(6);
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const byteOrder = view.getUint16(0, false);
  const littleEndian = byteOrder === 0x4949; // 'II'
  if (!littleEndian && byteOrder !== 0x4d4d) return null; // 'MM'

  if (view.getUint16(2, littleEndian) !== 0x002a) return null;
  const ifdOffset = view.getUint32(4, littleEndian);
  if (ifdOffset + 2 > tiff.byteLength) return null;

  const entryCount = view.getUint16(ifdOffset, littleEndian);
  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifdOffset + 2 + i * 12;
    if (entryOffset + 12 > tiff.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    if (tag === 0x0112) {
      const value = view.getUint16(entryOffset + 8, littleEndian);
      if (value >= 1 && value <= 8) {
        return value;
      }
    }
  }
  return null;
}

/**
 * Builds a minimal 36-byte JPEG APP1 EXIF segment containing ONLY the Orientation tag,
 * ensuring rotated portrait photos stay upright while stripping 100% of other EXIF/GPS data.
 */
function buildMinimalOrientationApp1(orientation: number): Uint8Array {
  // Marker (2) + Length (2, value=34) + "Exif\0\0" (6) + TIFF Header (8) + IFD0 (2 + 12 + 4 = 18) = 36 bytes
  const out = new Uint8Array(36);
  const view = new DataView(out.buffer);
  out[0] = 0xff;
  out[1] = 0xe1; // APP1
  view.setUint16(2, 34, false); // Segment length (excluding 0xFFE1)
  // "Exif\0\0"
  out.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 4);
  // TIFF Header (Big Endian 'MM')
  out[10] = 0x4d;
  out[11] = 0x4d;
  view.setUint16(12, 0x002a, false);
  view.setUint32(14, 8, false); // Offset to IFD0 = 8
  // IFD0: 1 entry
  view.setUint16(18, 1, false);
  // Entry 0: Tag 0x0112 (Orientation), Type 3 (SHORT), Count 1, Value
  view.setUint16(20, 0x0112, false);
  view.setUint16(22, 3, false);
  view.setUint32(24, 1, false);
  view.setUint16(28, orientation, false);
  view.setUint16(30, 0, false);
  // Next IFD offset = 0
  view.setUint32(32, 0, false);
  return out;
}

function stripJpegMetadata(input: Uint8Array): StripResult {
  const chunks: Uint8Array[] = [input.subarray(0, 2)]; // SOI (0xFFD8)
  let pos = 2;
  let stripped = false;
  let preservedOrientation: number | null = null;

  while (pos < input.byteLength) {
    if (input[pos] !== 0xff) {
      // Unexpected non-marker byte before SOS; abort stripping and return original
      return { data: input, stripped: false, removedBytes: 0 };
    }

    // Skip any fill 0xFF bytes
    while (pos < input.byteLength && input[pos] === 0xff) {
      pos++;
    }
    if (pos >= input.byteLength) break;

    const marker = input[pos];
    pos++;

    // EOI (0xD9) or SOS (0xDA): copy from marker start to end of file
    if (marker === 0xd9 || marker === 0xda) {
      chunks.push(input.subarray(pos - 2));
      break;
    }

    // Standalone markers without payload length
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(input.subarray(pos - 2, pos));
      continue;
    }

    if (pos + 2 > input.byteLength) {
      return { data: input, stripped: false, removedBytes: 0 };
    }

    const segLength = (input[pos] << 8) | input[pos + 1];
    if (segLength < 2 || pos + segLength > input.byteLength) {
      return { data: input, stripped: false, removedBytes: 0 };
    }

    const segmentStart = pos - 2;
    const segmentEnd = pos + segLength;

    // Metadata markers to strip:
    // - 0xE1 (APP1: EXIF, GPS, XMP)
    // - 0xED (APP13: Photoshop IPTC)
    // - 0xFE (COM: Comment)
    // - 0xE3..0xEC, 0xEF (APP3..APP12, APP15 vendor metadata)
    // Keep: 0xE0 (JFIF), 0xE2 (ICC_PROFILE), 0xEE (Adobe color transform)
    const isRemovableApp =
      marker === 0xe1 ||
      marker === 0xed ||
      marker === 0xfe ||
      (marker >= 0xe3 && marker <= 0xec) ||
      marker === 0xef;

    if (isRemovableApp) {
      stripped = true;
      if (marker === 0xe1 && preservedOrientation === null) {
        const payload = input.subarray(pos + 2, segmentEnd);
        const orientation = extractJpegExifOrientation(payload);
        if (orientation !== null && orientation > 1) {
          preservedOrientation = orientation;
          chunks.push(buildMinimalOrientationApp1(orientation));
        }
      }
    } else {
      chunks.push(input.subarray(segmentStart, segmentEnd));
    }

    pos = segmentEnd;
  }

  if (!stripped) {
    return { data: input, stripped: false, removedBytes: 0 };
  }

  const out = concatChunks(chunks);
  return {
    data: out,
    stripped: true,
    removedBytes: Math.max(0, input.byteLength - out.byteLength),
  };
}

const PNG_STRIP_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

function stripPngMetadata(input: Uint8Array): StripResult {
  const chunks: Uint8Array[] = [input.subarray(0, 8)]; // 8-byte PNG signature
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  let pos = 8;
  let stripped = false;

  while (pos + 12 <= input.byteLength) {
    const length = view.getUint32(pos, false);
    const totalChunkSize = 12 + length;
    if (pos + totalChunkSize > input.byteLength) {
      return { data: input, stripped: false, removedBytes: 0 };
    }

    const type = String.fromCharCode(
      input[pos + 4],
      input[pos + 5],
      input[pos + 6],
      input[pos + 7]
    );

    if (PNG_STRIP_CHUNKS.has(type)) {
      stripped = true;
    } else {
      chunks.push(input.subarray(pos, pos + totalChunkSize));
    }

    pos += totalChunkSize;
    if (type === 'IEND') break;
  }

  if (!stripped) {
    return { data: input, stripped: false, removedBytes: 0 };
  }

  const out = concatChunks(chunks);
  return {
    data: out,
    stripped: true,
    removedBytes: Math.max(0, input.byteLength - out.byteLength),
  };
}

function stripWebpMetadata(input: Uint8Array): StripResult {
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const chunks: Uint8Array[] = [new Uint8Array(input.subarray(0, 12))]; // Copy RIFF....WEBP header
  let pos = 12;
  let stripped = false;

  while (pos + 8 <= input.byteLength) {
    const fourCC = String.fromCharCode(
      input[pos],
      input[pos + 1],
      input[pos + 2],
      input[pos + 3]
    );
    const chunkSize = view.getUint32(pos + 4, true);
    const paddedSize = chunkSize + (chunkSize & 1);
    const totalChunkBytes = 8 + paddedSize;

    if (pos + totalChunkBytes > input.byteLength) {
      return { data: input, stripped: false, removedBytes: 0 };
    }

    if (fourCC === 'EXIF' || fourCC === 'XMP ') {
      stripped = true;
    } else if (fourCC === 'VP8X' && chunkSize >= 10) {
      const vp8xCopy = new Uint8Array(input.subarray(pos, pos + totalChunkBytes));
      // Clear EXIF (bit 3: 0x08) and XMP (bit 2: 0x04) flags in VP8X flags byte at offset 8
      vp8xCopy[8] &= ~0x0c;
      chunks.push(vp8xCopy);
    } else {
      chunks.push(input.subarray(pos, pos + totalChunkBytes));
    }

    pos += totalChunkBytes;
  }

  if (!stripped) {
    return { data: input, stripped: false, removedBytes: 0 };
  }

  const out = concatChunks(chunks);
  const outView = new DataView(out.buffer, out.byteOffset, out.byteLength);
  outView.setUint32(4, out.byteLength - 8, true);

  return {
    data: out,
    stripped: true,
    removedBytes: Math.max(0, input.byteLength - out.byteLength),
  };
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}
