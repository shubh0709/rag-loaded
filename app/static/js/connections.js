const list = document.getElementById("connection-list");
const status = document.getElementById("connection-status");
const selection = new URLSearchParams(location.search).get("selection");

async function api(path, options = {}) {
  const response = await fetch(`/api/connections${path}`, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `HTTP ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
}

async function loadConnections() {
  const connections = await api("");
  list.replaceChildren();
  if (!connections.length) {
    const empty = document.createElement("li");
    empty.textContent = "No connections yet.";
    list.append(empty);
    return;
  }
  for (const connection of connections) {
    const row = document.createElement("li");
    row.className = "note";
    const details = document.createElement("span");
    details.textContent = `${connection.product} · ${connection.site_name} · ${connection.grant_status}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button--ghost";
    remove.textContent = "Disconnect";
    remove.setAttribute("aria-label", `Disconnect ${connection.product} from ${connection.site_name}`);
    remove.addEventListener("click", async () => {
      try {
        await api(`/${connection.id}`, { method: "DELETE" });
        status.textContent = "Disconnected.";
        await loadConnections();
        document.dispatchEvent(new Event("connections-changed"));
      } catch (error) { status.textContent = error.message; }
    });
    row.append(details, remove);
    list.append(row);
  }
}

if (selection) {
  api(`/pending/${encodeURIComponent(selection)}`).then((sites) => {
    const picker = document.getElementById("cloud-id");
    for (const site of sites) picker.add(new Option(`${site.name} (${site.url})`, site.id));
    document.getElementById("site-selection").hidden = false;
  }).catch((error) => { status.textContent = error.message; });
  document.getElementById("site-selection-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await api("/select", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selection, cloud_id: document.getElementById("cloud-id").value }),
      });
      history.replaceState(null, "", "/connections");
      document.getElementById("site-selection").hidden = true;
      status.textContent = "Connected.";
      await loadConnections();
      document.dispatchEvent(new Event("connections-changed"));
    } catch (error) { status.textContent = error.message; }
  });
}

loadConnections().catch((error) => { status.textContent = error.message; });
