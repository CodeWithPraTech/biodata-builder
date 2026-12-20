const template = {
  name: "Your full name",
  subtitle: "",
  sections: [
    { name: "Personal Details", rows: [
      { heading: "Date of birth", text: "" }, { heading: "Height", text: "" },
      { heading: "Education", text: "" }, { heading: "Occupation", text: "" },
    ] },
    { name: "Family Details", rows: [
      { heading: "Parents", text: "" }, { heading: "Siblings", text: "" },
      { heading: "Native place", text: "" },
    ] },
    { name: "Expectation", rows: [{ heading: "Preference", text: "" }] },
    { name: "Contact Details", rows: [{ heading: "", text: "" }] },
  ],
};

let data = structuredClone(template);
let portrait = [];
let gallery = [];
const sections = document.getElementById("sections");
const preview = document.getElementById("preview");
const status = document.getElementById("editor-status");
const nameField = document.getElementById("name");
const subtitleField = document.getElementById("subtitle");
const portraitField = document.getElementById("portrait");
const galleryField = document.getElementById("gallery");
const resetDialog = document.getElementById("reset-dialog");

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function field(label, tag, initialValue, onInput) {
  const wrapper = element("label", label);
  const input = element(tag);
  input.value = initialValue;
  input.maxLength = tag === "textarea" ? 1200 : 120;
  input.addEventListener("input", () => {
    onInput(input.value);
    renderPreview();
  });
  wrapper.append(input);
  return wrapper;
}

function subsection(section, row) {
  const box = element("div", "", "entry");
  const heading = field("Subsection heading", "input", row.heading, value => { row.heading = value; });
  const text = field("Text", "textarea", row.text, value => { row.text = value; });
  const remove = element("button", "Delete subsection");
  remove.type = "button";
  remove.addEventListener("click", () => {
    section.rows.splice(section.rows.indexOf(row), 1);
    box.remove();
    renderPreview();
  });
  box.append(heading, text, remove);
  return box;
}

function renderEditor() {
  nameField.value = data.name;
  subtitleField.value = data.subtitle;
  sections.replaceChildren();
  for (const section of data.sections) {
    const group = element("fieldset");
    const entries = element("div");
    for (const row of section.rows) entries.append(subsection(section, row));
    const add = element("button", "Add subsection");
    add.type = "button";
    add.addEventListener("click", () => {
      const row = { heading: "", text: "" };
      section.rows.push(row);
      const box = subsection(section, row);
      entries.append(box);
      box.querySelector("input").focus();
    });
    group.append(element("legend", section.name), entries, add);
    sections.append(group);
  }
}

function renderSection(section) {
  const block = element("section");
  block.append(element("h2", section.name));
  for (const { heading, text } of section.rows) {
    if (!heading.trim() && !text.trim()) continue;
    const row = element("div", "", "row");
    if (heading.trim()) row.append(element("h3", heading));
    if (text.trim()) row.append(element("p", text));
    block.append(row);
  }
  return block;
}

function photograph(url, alt) {
  const img = element("img");
  img.src = url;
  img.alt = alt;
  return img;
}

function renderPreview() {
  const sheet = element("article", "", "sheet");
  sheet.append(element("p", "॥ Shree Ganeshaya Namah ॥"), element("h1", data.name));
  if (data.subtitle.trim()) sheet.append(element("p", data.subtitle));
  const layout = element("div", "", "portrait-layout");
  const left = element("div");
  const right = element("div");
  const frame = element("figure", "", "portrait-frame");
  frame.append(portrait.length ? photograph(portrait[0], "Biodata portrait") : element("p", "Your photo"));
  right.append(frame, renderSection(data.sections[3]));
  for (const section of data.sections.slice(0, 3)) left.append(renderSection(section));
  layout.append(left, right);
  sheet.append(layout);
  preview.replaceChildren(sheet);
  if (gallery.length) {
    const photos = element("article", "", "sheet gallery");
    gallery.forEach((url, i) => {
      const frame = element("figure");
      frame.append(photograph(url, "Gallery photo " + (i + 1)));
      photos.append(frame);
    });
    preview.append(photos);
  }
}

function release(urls) {
  urls.forEach(url => URL.revokeObjectURL(url));
}

function photoInput(input, limit, replace) {
  let revision = 0;
  input.addEventListener("change", async () => {
    const files = Array.from(input.files);
    input.value = "";
    if (!files.length) return;
    const selection = ++revision;
    if (files.length > limit || files.some(file =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024)) {
      status.textContent = "Select up to " + limit + " JPEG, PNG or WebP photos, each 12 MB or smaller.";
      return;
    }
    const urls = files.map(file => URL.createObjectURL(file));
    try {
      await Promise.all(urls.map(url => photograph(url, "").decode()));
      if (selection !== revision) {
        release(urls);
        return;
      }
      replace(urls);
      status.textContent = "";
      renderPreview();
    } catch {
      release(urls);
      if (selection === revision) status.textContent = "A selected photo could not be opened.";
    }
  });
  return () => { revision++; };
}

const cancelPortrait = photoInput(portraitField, 1, urls => { release(portrait); portrait = urls; });
const cancelGallery = photoInput(galleryField, 6, urls => { release(gallery); gallery = urls; });
nameField.addEventListener("input", () => { data.name = nameField.value; renderPreview(); });
subtitleField.addEventListener("input", () => { data.subtitle = subtitleField.value; renderPreview(); });
document.getElementById("print").addEventListener("click", () => window.print());
document.getElementById("reset").addEventListener("click", () => {
  resetDialog.returnValue = "";
  resetDialog.showModal();
});
resetDialog.addEventListener("close", () => {
  if (resetDialog.returnValue !== "reset") return;
  cancelPortrait();
  cancelGallery();
  release(portrait);
  release(gallery);
  portrait = [];
  gallery = [];
  data = structuredClone(template);
  status.textContent = "Original template restored.";
  renderEditor();
  renderPreview();
});
renderEditor();
renderPreview();
