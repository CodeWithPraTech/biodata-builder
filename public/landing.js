async function connectEditor() {
  try {
    const response = await fetch("deployment.json", { cache: "no-store" });
    if (!response.ok) return;
    const { editorOrigin } = await response.json();
    const url = new URL(editorOrigin);
    if (url.protocol !== "https:" || url.href !== url.origin + "/") return;
    const start = document.getElementById("start");
    start.href = new URL("/auth/continue", url).href;
    start.hidden = false;
    document.getElementById("unavailable").hidden = true;
    document.getElementById("status").hidden = true;
  } catch {
    // Stay on the public page until an HTTPS editor is configured.
  }
}
const signIn = document.getElementById("sign-in");
signIn.close();
signIn.showModal();
signIn.addEventListener("cancel", event => event.preventDefault());
connectEditor();
