const canvas = document.getElementById("biodataCanvas");
const photosCanvas = document.getElementById("photosCanvas");
const pageOneContext = canvas.getContext("2d");
const photosContext = photosCanvas.getContext("2d");
let ctx = pageOneContext;
const workspace = document.querySelector(".workspace");
const editor = document.getElementById("editor");
const editorForm = document.getElementById("editorForm");
const editButton = document.getElementById("editButton");
const closeEditor = document.getElementById("closeEditor");
const photoInput = document.getElementById("photoInput");
const galleryInput = document.getElementById("galleryInput");
const downloadButton = document.getElementById("downloadButton");
const downloadBothButton = document.getElementById("downloadBothButton");
const printButton = document.getElementById("printButton");
const resetButton = document.getElementById("resetButton");
const toast = document.getElementById("toast");

const WIDTH = 1240;
const HEIGHT = 1754;
const RENDER_SCALE = 2;
const MAROON = "#6f1736";
const DARK_MAROON = "#7b2a17";
const GOLD = "#d79b20";
const INK = "#111111";

const placeholder = "ppppppppppp";
const originalData = {
  invocation: "॥ Shree Ganeshaya Namah ॥",
  sections: [
    { title: "Personal Details", rows: ["Full Name", "Date of Birth", "Height", "Place of Birth", "Higher Education", "Job/Occupation", "Salary", "Blood Group"] },
    { title: "Family Details", rows: ["Father's Name", "Mother's Name", "Grandfather's Name", "Grandfather's Occupation", "Brother", "Residential Address", "Native Place", "Farm", "Maternal Uncle (मामा)", "Paternal Uncle (आतेमामा)", "Maternal Uncle (मावशे)"] },
    { title: "Expectation", rows: ["Preference"] },
    { title: "Contact Details", rows: ["Grand Father", "Maternal Uncle", "Cousin", "Mother"] },
  ].map(({ title, rows }) => ({ title, rows: rows.map(label => [label, placeholder]) })),
};

let data = structuredClone(originalData);
let galleryImages = [];
const templateChoice = document.getElementById("templateChoice");
let toastTimer;
let portrait = null;
let portraitUrl = null;
let photoRevision = 0;


function setFont(size, weight = 400, family = "Arial") {
  ctx.font = `${weight} ${size}px ${family}`;
}

function drawLine(x1, y1, x2, y2, width = 2, color = MAROON) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

function drawCorner(x, y, flipX, flipY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = MAROON;
  ctx.fillStyle = MAROON;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(0, 112);
  ctx.bezierCurveTo(6, 75, 5, 34, 46, 22);
  ctx.bezierCurveTo(70, 15, 108, 19, 128, 8);
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(13, 76);
  ctx.bezierCurveTo(17, 45, 20, 27, 48, 18);
  ctx.bezierCurveTo(62, 13, 77, 15, 85, 8);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(25, 54);
  ctx.bezierCurveTo(18, 38, 31, 28, 43, 33);
  ctx.bezierCurveTo(52, 37, 47, 50, 39, 47);
  ctx.bezierCurveTo(28, 43, 31, 30, 45, 23);
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(54, 18);
  ctx.bezierCurveTo(58, 34, 75, 40, 87, 29);
  ctx.bezierCurveTo(96, 20, 87, 11, 80, 17);
  ctx.bezierCurveTo(73, 23, 82, 31, 91, 26);
  ctx.lineWidth = 4;
  ctx.stroke();

  [[14, 61, 5], [35, 19, 4], [50, 31, 3]].forEach(([cx, cy, radius]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawBorder() {
  ctx.save();
  ctx.strokeStyle = MAROON;
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, WIDTH - 24, HEIGHT - 24);
  ctx.lineWidth = 2;
  ctx.strokeRect(23, 23, WIDTH - 46, HEIGHT - 46);
  ctx.restore();

  drawCorner(31, 31, 1, 1);
  drawCorner(WIDTH - 31, 31, -1, 1);
  drawCorner(31, HEIGHT - 31, 1, -1);
  drawCorner(WIDTH - 31, HEIGHT - 31, -1, -1);

  drawLine(33, 148, 33, 309, 2);
  drawLine(WIDTH - 33, 148, WIDTH - 33, 309, 2);
  drawLine(33, HEIGHT - 148, 33, HEIGHT - 309, 2);
  drawLine(WIDTH - 33, HEIGHT - 148, WIDTH - 33, HEIGHT - 309, 2);
}

function drawCoverImage(image, x, y, width, height) {
  const imageRatio = image.naturalWidth / image.naturalHeight;
  const targetRatio = width / height;
  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;
  let sourceX = 0;
  let sourceY = 0;

  if (imageRatio > targetRatio) {
    sourceWidth = image.naturalHeight * targetRatio;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = image.naturalWidth / targetRatio;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }

  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

function wrapText(text, maxWidth) {
  const lines = [];
  String(text).split("\n").forEach((paragraph) => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    let line = "";
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    lines.push(line);
  });
  return lines;
}

function drawSection(section, y, options = {}) {
  const x = 105;
  const labelX = 105;
  const colonX = 348;
  const valueX = options.hideLabels ? x : 370;
  const valueWidth = options.valueWidth || 730;
  const size = options.size ?? 22;
  const paint = options.paint ?? true;
  const lineHeight = size * 31 / 22;
  const rowGap = 1;

  ctx.fillStyle = DARK_MAROON;
  setFont(32, 700);
  if (section.title.trim()) {
    if (paint) ctx.fillText(section.title, x, y, WIDTH - 2 * x);
    y += Math.min(42, size * 1.9);
  }

  setFont(size, 400);
  section.rows.forEach(([label, value, showLabel]) => {
    if (!label.trim() && !value.trim()) return;
    const show = Boolean(label.trim()) && (!options.hideLabels || showLabel);
    const labelLines = show ? wrapText(label, 228) : [];
    const valueLines = wrapText(value, show ? valueWidth : options.hideLabels ? 1030 : valueWidth);
    const lines = Math.max(labelLines.length, valueLines.length);

    ctx.fillStyle = INK;
    if (paint) {
      labelLines.forEach((line, index) => ctx.fillText(line, labelX, y + index * lineHeight, 228));
      if (show) ctx.fillText(":", colonX, y);
      const textX = show ? 370 : valueX;
      const textWidth = show ? valueWidth : options.hideLabels ? 1030 : valueWidth;
      valueLines.forEach((line, index) => ctx.fillText(line, textX, y + index * lineHeight, textWidth));
    }
    y += lines * lineHeight + rowGap;
  });
  return y;
}

function draw() {
  ctx = pageOneContext;
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  if (templateChoice.value === "portrait") {
    renderPortraitLayout(ctx, data, portrait);
    return;
  }
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawBorder();

  drawGoldGanesh(ctx, WIDTH / 2, 37, 91);

  ctx.textAlign = "center";
  ctx.fillStyle = DARK_MAROON;
  setFont(35, 700);
  ctx.fillText(data.invocation, WIDTH / 2, 180);
  ctx.textAlign = "left";

  function classicDetails(size, paint) {
    const [personal, family, expectation, contacts, ...custom] = data.sections;
    const afterPersonal = drawSection(personal, 300, { valueWidth: 495, size, paint });
    const gap = size;
    let y = Math.max(afterPersonal + gap, 730);
    for (const section of [family, ...custom, expectation, contacts]) {
      if (!section.title.trim() && !section.rows.some(row => row[0].trim() || row[1].trim())) continue;
      y = drawSection(section, y, { valueWidth: 775, hideLabels: section === contacts, size, paint }) + gap;
    }
    return y;
  }
  let detailSize = 22;
  while (detailSize > 8 && classicDetails(detailSize, false) > HEIGHT - 43) detailSize -= 0.5;
  classicDetails(detailSize, true);

  const photoX = 885;
  const photoY = 315;
  const photoW = 305;
  const photoH = 390;
  ctx.fillStyle = "#fff";
  ctx.fillRect(photoX, photoY, photoW, photoH);
  if (portrait) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX + 3, photoY + 3, photoW - 6, photoH - 6);
    ctx.clip();
    ctx.imageSmoothingQuality = "high";
    drawCoverImage(portrait, photoX + 3, photoY + 3, photoW - 6, photoH - 6);
    ctx.restore();
  }
  ctx.strokeStyle = MAROON;
  ctx.lineWidth = 3;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

}

function drawGallery() {
  const photos = galleryImages.length ? galleryImages : [null, null];
  renderGalleryPage(photosContext, photos, WIDTH, HEIGHT, RENDER_SCALE);
}

function subsectionField(section, row, isName, isNew, rows, addButton) {
  const wrapper = document.createElement("div");
  wrapper.className = "field entry";
  const nameLabel = document.createElement("label");
  const nameCaption = document.createElement("span");
  nameCaption.textContent = "Subsection heading";
  const name = document.createElement("input");
  name.className = "subsection-name";
  name.value = row[0];
  name.maxLength = 120;
  name.placeholder = "Subsection heading";
  nameLabel.append(nameCaption, name);
  const isLong = isNew || section.title === "Family Details" || row[0] === "Higher Education" || row[0] === "Preference";
  const value = document.createElement(isLong ? "textarea" : "input");
  const textLabel = document.createElement("label");
  const textCaption = document.createElement("span");
  textCaption.textContent = "Subsection text";
  value.value = row[1];
  value.maxLength = 1200;
  value.placeholder = "Subsection text";
  textLabel.append(textCaption, value);
  const updateLabel = () => value.setAttribute("aria-label", row[0].trim() ? "Subsection text for " + row[0].trim() : "Subsection text");
  updateLabel();
  name.addEventListener("input", () => {
    row[0] = name.value;
    row[2] = true;
    updateLabel();
    draw();
  });
  value.addEventListener("input", () => {
    row[1] = value.value;
    draw();
  });
  wrapper.append(nameLabel, textLabel);
  if (!isName) {
    const remove = document.createElement("button");
    remove.className = "subsection-button";
    remove.type = "button";
    remove.textContent = "Delete subsection";
    remove.addEventListener("click", () => {
      section.rows.splice(section.rows.indexOf(row), 1);
      wrapper.remove();
      (rows.querySelector("input") ?? addButton).focus();
      draw();
    });
    wrapper.appendChild(remove);
  }
  return wrapper;
}

function sectionEditor(section, sectionIndex, addSection) {
    const fieldset = document.createElement("fieldset");
  fieldset.className = "editor-fieldset";
  const legend = document.createElement("legend");
  legend.textContent = section.title || "New section";
  const titleField = document.createElement("label");
  titleField.className = "field section-title";
  const titleCaption = document.createElement("span");
  titleCaption.textContent = "Section heading";
  const title = document.createElement("input");
  title.value = section.title;
  title.placeholder = "Section heading";
  title.maxLength = 120;
  title.addEventListener("input", () => {
    section.title = title.value;
    legend.textContent = title.value.trim() || "New section";
    draw();
  });
  titleField.append(titleCaption, title);
  const rows = document.createElement("div");
  const add = document.createElement("button");
  add.type = "button";
  add.className = "subsection-button add-subsection";
  add.textContent = "+ Add subsection";
  section.rows.forEach((row, index) => {
    rows.appendChild(subsectionField(section, row, sectionIndex === 0 && index === 0, sectionIndex >= originalData.sections.length, rows, add));
  });
  add.addEventListener("click", () => {
    const row = ["", "", true];
    section.rows.push(row);
    const field = subsectionField(section, row, false, true, rows, add);
    rows.appendChild(field);
    field.querySelector("input").focus();
  });
  fieldset.append(legend, titleField, add, rows);
  if (sectionIndex >= originalData.sections.length) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "subsection-button";
    remove.textContent = "Delete section";
    remove.addEventListener("click", () => {
      data.sections.splice(data.sections.indexOf(section), 1);
      fieldset.remove();
      addSection.focus();
      draw();
    });
    fieldset.appendChild(remove);
  }
  return fieldset;
}

function buildEditor() {
  const addSection = document.createElement("button");
  addSection.type = "button";
  addSection.className = "subsection-button add-subsection";
  addSection.textContent = "+ Add section";
  const groups = document.createElement("div");
  data.sections.forEach((section, index) => {
    groups.appendChild(sectionEditor(section, index, addSection));
  });
  addSection.addEventListener("click", () => {
    const section = { title: "", rows: [["", "", true]] };
    data.sections.push(section);
    const fields = sectionEditor(section, data.sections.length - 1, addSection);
    groups.appendChild(fields);
    fields.querySelector("input").focus();
  });
  editorForm.replaceChildren(addSection, groups);
}

function toggleEditor(force) {
  const isOpen = typeof force === "boolean" ? force : !workspace.classList.contains("editor-open");
  workspace.classList.toggle("editor-open", isOpen);
  editor.setAttribute("aria-hidden", String(!isOpen));
  editButton.setAttribute("aria-expanded", String(isOpen));
  editButton.textContent = isOpen ? "Hide editor" : "Edit details";
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

editButton.addEventListener("click", () => toggleEditor());
closeEditor.addEventListener("click", () => toggleEditor(false));
printButton.addEventListener("click", () => window.print());

downloadButton.addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = "Marriage_Biodata.png";
  link.href = canvas.toDataURL("image/png", 1);
  link.click();
  showToast("Page 1 downloaded as a high-resolution PNG.");
});

function dataUrlToBytes(dataUrl) {
  const binary = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function joinBytes(chunks) {
  const totalLength = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  chunks.forEach((chunk) => {
    output.set(chunk, offset);
    offset += chunk.length;
  });
  return output;
}

function createTwoPagePdf(canvases) {
  const encoder = new TextEncoder();
  const jpegPages = canvases.map((item) => dataUrlToBytes(item.toDataURL("image/jpeg", 0.94)));
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const objectCount = 2 + jpegPages.length * 3;
  const objects = new Map();

  objects.set(1, encoder.encode("<< /Type /Catalog /Pages 2 0 R >>"));
  const pageIds = jpegPages.map((_, index) => 3 + index * 3);
  objects.set(2, encoder.encode(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`));

  jpegPages.forEach((jpeg, index) => {
    const pageId = 3 + index * 3;
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    const imageName = `Im${index + 1}`;
    const content = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/${imageName} Do\nQ`;
    objects.set(
      pageId,
      encoder.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /${imageName} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`),
    );
    objects.set(
      contentId,
      encoder.encode(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`),
    );
    objects.set(
      imageId,
      joinBytes([
        encoder.encode(`<< /Type /XObject /Subtype /Image /Width ${canvases[index].width} /Height ${canvases[index].height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`),
        jpeg,
        encoder.encode("\nendstream"),
      ]),
    );
  });

  const chunks = [encoder.encode("%PDF-1.4\n%Canvas biodata\n")];
  const offsets = [0];
  let byteOffset = chunks[0].length;

  for (let id = 1; id <= objectCount; id += 1) {
    offsets[id] = byteOffset;
    const objectBytes = joinBytes([
      encoder.encode(`${id} 0 obj\n`),
      objects.get(id),
      encoder.encode("\nendobj\n"),
    ]);
    chunks.push(objectBytes);
    byteOffset += objectBytes.length;
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= objectCount; id += 1) {
    xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  chunks.push(encoder.encode(xref));
  return new Blob(chunks, { type: "application/pdf" });
}

downloadBothButton.addEventListener("click", () => {
  try {
    const pdf = createTwoPagePdf([canvas, photosCanvas]);
    const url = URL.createObjectURL(pdf);
    const link = document.createElement("a");
    link.download = "Marriage_Biodata_and_Photos.pdf";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Both pages downloaded as one PDF.");
  } catch (error) {
    showToast("Couldn’t create the PDF. Please try again.");
  }
});

document.getElementById("photoPicker").addEventListener("click", () => photoInput.click());
editorForm.addEventListener("submit", event => event.preventDefault());
photoInput.addEventListener("change", async () => {
  const [file] = photoInput.files;
  photoInput.value = "";
  if (!file) return;
  const revision = ++photoRevision;
  const url = URL.createObjectURL(file);
  try {
    const image = await loadGalleryImage(url);
    if (revision !== photoRevision) {
      URL.revokeObjectURL(url);
      return;
    }
    if (portraitUrl) URL.revokeObjectURL(portraitUrl);
    portrait = image;
    portraitUrl = url;
    draw();
    showToast("Portrait updated.");
  } catch {
    URL.revokeObjectURL(url);
    if (revision === photoRevision) showToast("The portrait could not be opened.");
  }
});

const cancelGallerySelection = bindGalleryPicker(galleryInput, images => {
  galleryImages = images;
  drawGallery();
  showToast(`${images.length} photos added to page 2.`);
}, () => showToast("Choose 3 to 6 photos together for page 2."),
   () => showToast("One of the selected photos could not be opened."));

resetButton.addEventListener("click", () => {
  data = structuredClone(originalData);
  photoRevision++;
  cancelGallerySelection();
  if (portraitUrl) URL.revokeObjectURL(portraitUrl);
  portraitUrl = null;
  portrait = null;
  galleryImages = [];
  buildEditor();
  draw();
  drawGallery();
  showToast("Original details restored.");
});

function applyTemplate() {
  canvas.width = WIDTH * RENDER_SCALE;
  draw();
  drawGallery();
}

templateChoice.addEventListener("change", applyTemplate);
buildEditor();
applyTemplate();
