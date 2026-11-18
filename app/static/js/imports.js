const importSite = document.getElementById("import-connection");
const importSpaces = document.getElementById("import-spaces");
const importRuns = document.getElementById("import-runs");
const importMessage = document.getElementById("import-message");
const importSubmit = document.querySelector("#import-form button[type='submit']");

async function importApi(path, options = {}) {
  const response = await fetch(`/api/imports${path}`, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `HTTP ${response.status}`);
  }
  return response.json();
}

async function loadSpaces() {
  importSpaces.replaceChildren(importSpaces.querySelector("legend") || document.createElement("legend"));
  if (!importSite.value) return;
  const spaces = await importApi(`/connections/${importSite.value}/spaces`);
  for (const space of spaces) {
    const label = document.createElement("label");
    label.className = "field";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "space";
    checkbox.value = space.id;
    label.append(checkbox, document.createTextNode(` ${space.name} (${space.key})`));
    importSpaces.append(label);
  }
  if (!spaces.length) importMessage.textContent = "No available spaces.";
}

async function loadImportSites() {
  const response = await fetch("/api/connections");
  if (!response.ok) throw new Error("Connections unavailable");
  const connections = (await response.json()).filter((item) => item.product === "confluence" && item.grant_status === "active");
  importSite.replaceChildren();
  for (const item of connections) importSite.add(new Option(item.site_name, item.id));
  importSite.disabled = !connections.length;
  importSubmit.disabled = !connections.length;
  if (!connections.length) importMessage.textContent = "Connect Confluence to import spaces.";
  else if (importMessage.textContent === "Connect Confluence to import spaces.") importMessage.textContent = "";
  await loadSpaces();
}

async function loadRuns() {
  const runs = await importApi("");
  importRuns.replaceChildren();
  for (const run of runs) {
    const row = document.createElement("li");
    row.className = "note";
    const detail = document.createElement("span");
    detail.textContent = `${run.status} · ${run.pages_imported} pages imported · ${run.pages_failed} failed · updated ${new Date(run.updated_at).toLocaleString()}`;
    row.append(detail);
    if (["pending", "running", "rate_limited"].includes(run.status)) {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "button button--ghost";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () => changeRun(run.id, "cancel"));
      row.append(cancel);
    }
    if (["failed", "partial", "cancelled"].includes(run.status)) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "button button--ghost";
      retry.textContent = "Retry";
      retry.addEventListener("click", () => changeRun(run.id, "retry"));
      row.append(retry);
    }
    if (run.last_error) {
      const error = document.createElement("small");
      error.textContent = run.last_error;
      row.append(error);
    }
    importRuns.append(row);
  }
}

async function changeRun(id, action) {
  try {
    await importApi(`/${id}/${action}`, { method: "POST" });
    importMessage.textContent = action === "cancel" ? "Import cancelled." : "Import queued again.";
    await loadRuns();
  } catch (error) { importMessage.textContent = error.message; }
}

importSite.addEventListener("change", () => loadSpaces().catch((error) => { importMessage.textContent = error.message; }));
document.addEventListener("connections-changed", () => loadImportSites().catch((error) => { importMessage.textContent = error.message; }));
document.getElementById("import-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const spaceIds = [...importSpaces.querySelectorAll("input:checked")].map((input) => input.value);
  if (!spaceIds.length) { importMessage.textContent = "Select at least one space."; return; }
  try {
    await importApi("", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: importSite.value, space_ids: spaceIds }) });
    importMessage.textContent = "Full import queued.";
    await loadRuns();
  } catch (error) { importMessage.textContent = error.message; }
});

Promise.all([loadImportSites(), loadRuns()]).catch((error) => { importMessage.textContent = error.message; });
setInterval(() => loadRuns().catch((error) => { importMessage.textContent = error.message; }), 2000);
