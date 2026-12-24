// Shrinks a phone photo before upload: a 12 MP picture is 4 MB, the survey needs about 100 KB.
// Works in the browser only (canvas). Returns a data URL (JPEG).

const MAX_SIDE = 1280;
const TARGET_BYTES = 300 * 1024;

export async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); // keeps portrait photos upright
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  let quality = 0.72;
  let url = canvas.toDataURL('image/jpeg', quality);
  // base64 is 4/3 the size of the bytes
  while ((url.length * 3) / 4 > TARGET_BYTES && quality > 0.3) {
    quality -= 0.1;
    url = canvas.toDataURL('image/jpeg', quality);
  }
  return url;
}
