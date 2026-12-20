async function connectEditor() {
  try {
    const response = await fetch("deployment.json");
    if (!response.ok) return;
    const { editorOrigin } = await response.json();
    const url = new URL(editorOrigin);
    if (url.protocol !== "https:" || url.href !== url.origin + "/") return;
    const start = document.getElementById("start");
    start.href = url.href;
    start.hidden = false;
    document.getElementById("status").hidden = true;
  } catch {
    // Stay on the public page until an HTTPS editor is configured.
  }
}
connectEditor();
