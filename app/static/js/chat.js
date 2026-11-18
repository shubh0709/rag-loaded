const conversationList = document.getElementById("conversation-list");
const turns = document.getElementById("chat-turns");
const form = document.getElementById("chat-form");
const status = document.getElementById("chat-status");
let conversationId = null;

async function chatApi(path = "", options = {}) {
  const response = await fetch(`/api/chat${path}`, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.detail || `HTTP ${response.status}`);
  if (options.method === "POST" && body && typeof body === "object" && !Array.isArray(body)) {
    body.trace_id = response.headers.get("X-Trace-ID");
  }
  return body;
}

function showTurn(turn) {
  const row = document.createElement("li");
  row.className = "chat-turn";
  const question = document.createElement("p");
  question.className = "chat-question";
  question.textContent = turn.question;
  const answer = document.createElement("p");
  answer.textContent = turn.answer;
  const sources = document.createElement("ul");
  sources.className = "chat-sources";
  for (const citation of turn.citations) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = citation.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const date = citation.modified_at || citation.indexed_at;
    const dateLabel = citation.modified_at ? "modified" : "indexed";
    link.textContent = `[${citation.id}] ${citation.title} · version ${citation.version} · ${dateLabel} ${new Date(date).toLocaleString()}`;
    item.append(link);
    sources.append(item);
  }
  row.append(question, answer, sources);
  if (turn.status === "access_unavailable") {
    const next = document.createElement("p");
    const link = document.createElement("a");
    link.href = "/connections";
    link.textContent = "Check Confluence connection";
    next.append(link);
    row.append(next);
  }
  const designUrl = document.querySelector('section[aria-label="Chat"]').dataset.designUrl;
  if (turn.status && turn.status !== "answered" && designUrl) {
    const next = document.createElement("p");
    const link = document.createElement("a");
    link.href = designUrl;
    link.textContent = "See how this response was produced";
    next.append(link);
    if (turn.trace_id) {
      const trace = document.createElement("code");
      trace.className = "chat-trace-id";
      trace.textContent = `Trace ID: ${turn.trace_id}`;
      next.append(trace);
    }
    row.append(next);
  }
  turns.append(row);
}

async function loadConversations() {
  const items = await chatApi();
  conversationList.replaceChildren();
  for (const item of items) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-history-button";
    button.textContent = item.title;
    button.addEventListener("click", async () => {
      status.textContent = "Loading conversation…";
      try {
        const detail = await chatApi(`/${encodeURIComponent(item.id)}`);
        conversationId = detail.id;
        turns.replaceChildren();
        detail.turns.forEach(showTurn);
        status.textContent = "Conversation loaded.";
      } catch (error) { status.textContent = error.message; }
    });
    row.append(button);
    conversationList.append(row);
  }
}

document.getElementById("new-chat").addEventListener("click", () => {
  conversationId = null;
  turns.replaceChildren();
  status.textContent = "New conversation ready.";
  document.getElementById("chat-question").focus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = document.getElementById("chat-question").value.trim();
  if (!question) return;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  status.textContent = "Checking access and gathering evidence…";
  try {
    const result = await chatApi("", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, conversation_id: conversationId }),
    });
    conversationId = result.conversation_id;
    showTurn({ question, ...result });
    document.getElementById("chat-question").value = "";
    status.textContent = result.status === "answered" ? "Answer ready." : result.answer;
    await loadConversations();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

loadConversations().catch((error) => { status.textContent = error.message; });
