const form = document.getElementById("cfsLocalAiForm");
const prompt = document.getElementById("cfsLocalAiPrompt");
const status = document.getElementById("cfsLocalAiStatus");
const answer = document.getElementById("cfsLocalAiAnswer");

form?.addEventListener("submit", async event => {
  event.preventDefault();
  const text = String(prompt?.value || "").trim();
  if (!text || text.length > 2000) return;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  answer.hidden = true;
  answer.textContent = "";
  status.textContent = "Lokales Modell wird gefragt …";
  try {
    const response = await fetch("/api/cfs-ai/ask", {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: text })
    });
    const body = await response.json();
    if (!response.ok || body?.source !== "local_model" || typeof body.answer !== "string") throw new Error("local unavailable");
    answer.textContent = body.answer;
    answer.hidden = false;
    status.textContent = "Antwort vom lokalen Modell. Nicht regelbasiert.";
  } catch {
    status.textContent = "Keine lokale Modellantwort verfügbar. Prüfe Anmeldung und lokalen Modellstatus.";
  } finally {
    button.disabled = false;
  }
});
