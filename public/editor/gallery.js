// Stagger the upright frames consistently across preview, print and downloads.
const galleryWallSlots = {
  2: [[54, 440, 554, 830], [632, 554, 554, 830]],
  3: [[84, 402, 510, 900], [688, 185, 462, 563], [679, 973, 449, 568]],
  4: [[91, 198, 475, 546], [662, 337, 483, 523], [123, 937, 463, 583], [677, 1045, 457, 520]],
  5: [[89, 153, 470, 404], [667, 264, 473, 553], [123, 675, 460, 408], [661, 1002, 474, 587], [98, 1206, 481, 407]],
  6: [[91, 141, 463, 398], [668, 237, 478, 389], [120, 659, 466, 377], [657, 759, 477, 395], [92, 1156, 476, 393], [676, 1282, 466, 376]],
};

function drawWallFrame(ctx, image, slot, index, mat) {
  const [x, y, availableWidth, availableHeight] = slot;
  const edge = 9, inset = mat + edge, photoOffsetX = 6;
  const colors = ["#5f3d31", "#92704c", "#3f3532"];
  const frameColor = colors[index % colors.length];

  // Fit the entire photo inside its mount, including wide and tall uploads.
  const ratio = image ? image.naturalWidth / image.naturalHeight : 0.75;
  const photoWidth = Math.min(availableWidth - 2 * inset, (availableHeight - 2 * inset) * ratio);
  const photoHeight = photoWidth / ratio;
  const halfWidth = photoWidth / 2 + inset;
  const halfHeight = photoHeight / 2 + inset;
  const centerX = x + availableWidth / 2;
  const centerY = y + halfHeight;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.save();
  ctx.shadowColor = "rgba(67, 43, 28, 0.29)";
  ctx.shadowBlur = 23;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 13;
  ctx.fillStyle = frameColor;
  ctx.fillRect(-halfWidth, -halfHeight, 2 * halfWidth, 2 * halfHeight);
  ctx.restore();

  ctx.strokeStyle = "#bf9e6b";
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-halfWidth + 3, -halfHeight + 3, 2 * (halfWidth - 3), 2 * (halfHeight - 3));
  ctx.fillStyle = "#fffdf4";
  ctx.fillRect(-halfWidth + edge, -halfHeight + edge, photoWidth + 2 * mat, photoHeight + 2 * mat);
  ctx.strokeStyle = "#c9bba5";
  ctx.lineWidth = 1;
  const photoX = -photoWidth / 2 + photoOffsetX;
  const photoY = -photoHeight / 2;
  ctx.strokeRect(photoX - 1, photoY - 1, photoWidth + 2, photoHeight + 2);
  if (image) ctx.drawImage(image, photoX, photoY, photoWidth, photoHeight);
  ctx.restore();
}

function renderGalleryPage(context, images, width, height, scale) {
  context.save();
  context.setTransform(scale * width / 1240, 0, 0, scale * height / 1754, 0, 0);
  const wall = context.createRadialGradient(345, 385, 80, 580, 800, 1100);
  wall.addColorStop(0, "#fffbf2");
  wall.addColorStop(0.65, "#f7efe2");
  wall.addColorStop(1, "#e9ddca");
  context.fillStyle = wall;
  context.fillRect(0, 0, 1240, 1754);
  context.lineWidth = 1.5;
  context.strokeStyle = "#a27a49";
  context.strokeRect(28, 28, 1184, 1698);
  context.lineWidth = 1;
  context.strokeStyle = "#d4c3ad";
  context.strokeRect(37, 37, 1166, 1680);
  context.imageSmoothingQuality = "high";
  const slots = galleryWallSlots[images.length];
  const mat = images.length === 2 ? 12 : 22;
  images.forEach((image, index) => drawWallFrame(context, image, slots[index], index, mat));
  context.restore();
}

async function loadGalleryImage(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

// Commit a selection only after every file decodes. A slow previous selection
// cannot replace a newer one, and a bad file leaves the current gallery intact.
function bindGalleryPicker(input, onReady, onCountError, onReadError) {
  document.getElementById("galleryPicker").addEventListener("click", () => input.click());
  let revision = 0;
  input.addEventListener("change", async () => {
    const files = Array.from(input.files);
    input.value = "";
    if (!files.length) return;
    const current = ++revision;
    if (files.length < 3 || files.length > 6) {
      onCountError();
      return;
    }
    try {
      const images = await Promise.all(files.map(async file => {
        const url = URL.createObjectURL(file);
        try {
          return await loadGalleryImage(url);
        } finally {
          URL.revokeObjectURL(url);
        }
      }));
      if (current === revision) onReady(images);
    } catch {
      if (current === revision) onReadError();
    }
  });
  return () => { revision++; };
}
