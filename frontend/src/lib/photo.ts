/** Files bigger than this are not even opened (a phone photo is usually 2-8 MB). */
export const MAX_PHOTO_FILE = 10 * 1024 * 1024;
const SIZE = 320;

/**
 * Turns any photo into a small square JPEG (about 20-50 KB), on the teacher's
 * own device, so only that is sent to the server. This also drops hidden
 * details such as where the photo was taken. Returns base64.
 * Throws Error("photoFileTooLarge") or Error("photoInvalid").
 */
export async function preparePhoto(file: File) {
    if (file.size > MAX_PHOTO_FILE) throw new Error("photoFileTooLarge");

    const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error("photoInvalid");
    });
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext("2d");
    if (!context || side === 0) throw new Error("photoInvalid");

    context.imageSmoothingQuality = "high";
    // Transparent pictures get a white background instead of black
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, SIZE, SIZE);
    // The middle square of the photo
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
    bitmap.close();

    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}
