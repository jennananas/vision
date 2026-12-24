export const MAX_SOURCE_IMAGE_SIZE = 15 * 1024 * 1024;
export const MAX_STORED_IMAGE_LENGTH = 700_000;

export function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Cette image ne peut pas être lue."));
    image.src = source;
  });
}

export async function prepareImage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const maxDimension = 1400;
    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible de préparer cette image.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const imageData = canvas.toDataURL("image/webp", 0.82);
    if (imageData.length > MAX_STORED_IMAGE_LENGTH) {
      throw new Error("Cette image reste trop volumineuse après compression. Choisis une image plus légère.");
    }
    return imageData;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
