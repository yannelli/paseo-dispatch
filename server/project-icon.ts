import { crc32, inflateSync } from "node:zlib";
import { iconSize } from "../shared/visuals";

// Accept only the small, non-interlaced RGB(A) subset emitted by the picker.
export function checkPng(png: string): void {
  const bytes = Buffer.from(png, "base64");
  const invalid = new Error("Invalid project icon.");
  if (bytes.length < 57 || bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a" ||
      bytes.readUInt32BE(16) !== iconSize || bytes.readUInt32BE(20) !== iconSize ||
      bytes[24] !== 8 || ![2, 6].includes(bytes[25]) || bytes.readUIntBE(26, 3) !== 0) throw invalid;

  const data: Buffer[] = [];
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const end = offset + 8 + length;
    if (end + 4 > bytes.length || crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end)) throw invalid;
    const type = bytes.toString("latin1", offset + 4, offset + 8);
    if (offset === 8) {
      if (type !== "IHDR" || length !== 13) throw invalid;
    } else if (type === "IDAT") {
      data.push(bytes.subarray(offset + 8, end));
    } else if (type === "IEND") {
      if (length !== 0 || end + 4 !== bytes.length || !data.length) throw invalid;
      const stride = 1 + iconSize * (bytes[25] === 6 ? 4 : 3);
      const size = stride * iconSize;
      const pixels = inflateSync(Buffer.concat(data), { maxOutputLength: size });
      if (pixels.length !== size) throw invalid;
      for (let row = 0; row < size; row += stride) if (pixels[row] > 4) throw invalid;
      return;
    } else if (!["sRGB", "gAMA", "cHRM", "pHYs", "iCCP", "cICP"].includes(type)) throw invalid;
    offset = end + 4;
  }
  throw invalid;
}
