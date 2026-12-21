import sharp from "sharp";

export async function preprocessMedicalImage(bytes: Uint8Array) {
  const metadata = await sharp(bytes).metadata();
  const image = sharp(bytes)
    .rotate()
    .resize({ width: 2400, withoutEnlargement: true })
    .greyscale()
    .normalize()
    .sharpen();
  return {
    bytes: new Uint8Array(await image.png().toBuffer()),
    originalWidth: metadata.width,
    originalHeight: metadata.height,
  };
}
