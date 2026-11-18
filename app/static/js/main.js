const API = "/api";

const healthBadge = document.getElementById("health-badge");

async function refreshHealth() {
  if (!healthBadge) return;
  try {
    const response = await fetch(`${API}/health`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    healthBadge.textContent = data.status;
    healthBadge.className = "badge badge--ok";
  } catch (error) {
    healthBadge.textContent = "offline";
    healthBadge.className = "badge badge--error";
  }
}

const noteForm = document.getElementById("note-form");
const formStatus = document.getElementById("form-status");
const noteList = document.getElementById("note-list");

function setStatus(message, kind = "") {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.className = `form-status${kind ? ` form-status--${kind}` : ""}`;
}

function formatDate(value) {
  const date = new Date(value);
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderNote(note) {
  const item = document.createElement("li");
  item.className = "note";
  item.dataset.noteId = String(note.id);

  const main = document.createElement("div");
  main.className = "note-main";

  const title = document.createElement("h3");
  title.className = "note-title";
  title.textContent = note.title;

  main.append(title);

  if (note.body) {
    const body = document.createElement("p");
    body.className = "note-body";
    body.textContent = note.body;
    main.append(body);
  }

  const time = document.createElement("time");
  time.className = "note-time";
  time.dateTime = note.created_at;
  time.textContent = `#${note.id} · ${formatDate(note.created_at)}`;
  main.append(time);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "note-delete";
  remove.dataset.deleteId = String(note.id);
  remove.setAttribute("aria-label", `Delete ${note.title}`);
  remove.textContent = "×";

  item.append(main, remove);
  return item;
}

if (noteForm && noteList) {
  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(noteForm);
    const title = String(form.get("title") ?? "").trim();
    const body = String(form.get("body") ?? "").trim();

    if (!title) {
      setStatus("A title is required.", "error");
      return;
    }

    setStatus("Saving…");
    try {
      const response = await fetch(`${API}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ title, body }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const note = await response.json();
      const empty = noteList.querySelector(".note-empty");
      if (empty) empty.remove();
      noteList.prepend(renderNote(note));

      noteForm.reset();
      setStatus("Saved.", "success");
    } catch (error) {
      setStatus(`Could not save: ${error.message}`, "error");
    } finally {
      refreshHealth();
    }
  });

  noteList.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete-id]");
    if (!button) return;

    const id = button.dataset.deleteId;
    button.disabled = true;
    try {
      const response = await fetch(`${API}/notes/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      button.closest(".note")?.remove();
    } catch (error) {
      button.disabled = false;
      setStatus(`Could not delete: ${error.message}`, "error");
    } finally {
      refreshHealth();
    }
  });
}

refreshHealth();

for (const [formId, endpoint] of [["login-form", "login"], ["register-form", "register"]]) {
  const form = document.getElementById(formId);
  if (!form) continue;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = form.querySelector('[role="status"]');
    const payload = Object.fromEntries(new FormData(form));
    const response = await fetch(`${API}/${endpoint}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    if (response.ok) window.location.assign("/");
    else status.textContent = (await response.json()).detail ?? "Could not sign in";
  });
}

document.getElementById("logout")?.addEventListener("click", async () => {
  await fetch(`${API}/logout`, { method: "POST", headers: { "Content-Type": "application/json" } });
  window.location.assign("/login");
});

const workspaceSelect = document.getElementById("workspace-select");
if (workspaceSelect) {
  fetch(`${API}/me`).then((r) => r.json()).then((me) => {
    for (const workspace of me.workspaces) {
      const option = new Option(`${workspace.name} (${workspace.role})`, workspace.id);
      workspaceSelect.add(option);
    }
    workspaceSelect.value = me.workspace_id;
  });
  workspaceSelect.addEventListener("change", async () => {
    const response = await fetch(`${API}/workspaces/${workspaceSelect.value}/select`, { method: "POST" });
    if (response.ok) window.location.reload();
  });
}

const memberForm = document.getElementById("member-form");
memberForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const response = await fetch(`${API}/members`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.fromEntries(new FormData(memberForm))),
  });
  const status = memberForm.querySelector('[role="status"]');
  status.textContent = response.ok ? "Member added." : (await response.json()).detail;
});
