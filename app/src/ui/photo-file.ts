import { todayISO } from '../domain/dates';
import { exifDate, fitWithin, PHOTO_MAX_SIDE, THUMB_MAX_SIDE } from '../domain/photos';
import type { NewPhoto } from '../data/store';

/** Loads an image file; the browser applies the photo's rotation (EXIF) itself. */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('format d’image non reconnu'));
    img.src = url;
  });
}

function shrink(img: HTMLImageElement, max: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, max);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('le navigateur ne sait pas réduire l’image'));
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve({ blob, width, height }) : reject(new Error('réduction impossible'))), 'image/jpeg', quality));
}

/** Turns a picture from the phone into what the album stores: a 2000 px JPEG, a 480 px thumbnail, and its date. */
export async function preparePhoto(file: File): Promise<NewPhoto> {
  const head = await file.slice(0, 256 * 1024).arrayBuffer();
  const taken_on = exifDate(head) ?? todayISO(new Date(file.lastModified || Date.now()));
  const img = await loadImage(file);
  try {
    const photo = await shrink(img, PHOTO_MAX_SIDE, 0.85);
    const thumb = await shrink(img, THUMB_MAX_SIDE, 0.8);
    return { caption: '', taken_on, width: photo.width, height: photo.height, photo: photo.blob, thumb: thumb.blob };
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
