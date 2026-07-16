const state = {
  employees: [],
  currentEmployeeId: null,
};

const employeeSelect = document.getElementById("employee-select");
const roleBadge = document.getElementById("role-badge");
const chatWindow = document.getElementById("chat-window");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");

function currentEmployee() {
  return state.employees.find((e) => e.employee_id === state.currentEmployeeId);
}

function renderRoleBadge() {
  const emp = currentEmployee();
  roleBadge.textContent = emp ? emp.role : "";
}

async function loadEmployees() {
  const res = await fetch("/api/employees");
  state.employees = await res.json();
  employeeSelect.innerHTML = state.employees
    .map((e) => `<option value="${e.employee_id}">${e.name} (${e.employee_id})</option>`)
    .join("");
  state.currentEmployeeId = state.employees[0]?.employee_id ?? null;
  renderRoleBadge();
}

employeeSelect.addEventListener("change", () => {
  state.currentEmployeeId = employeeSelect.value;
  renderRoleBadge();
});

function appendMessage(role, html, extraClass = "") {
  const wrap = document.createElement("div");
  wrap.className = `msg msg-${role}`;
  const bubble = document.createElement("div");
  bubble.className = `bubble ${extraClass}`.trim();
  bubble.innerHTML = html;
  wrap.appendChild(bubble);
  chatWindow.appendChild(wrap);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return wrap;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function metaChips({ sources, confidence, tool_used, escalated }) {
  const chips = [];
  if (escalated) return "";
  for (const s of sources || []) {
    chips.push(`<span class="chip chip-source">📄 ${escapeHtml(s)}</span>`);
  }
  if (tool_used) {
    chips.push(`<span class="chip chip-tool">🔧 ${escapeHtml(tool_used)}</span>`);
  }
  if (confidence) {
    chips.push(`<span class="chip chip-confidence-${confidence}">confidence: ${confidence}</span>`);
  }
  return chips.length ? `<div class="meta-row">${chips.join("")}</div>` : "";
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;

  const emp = currentEmployee();
  if (!emp) return;

  appendMessage("user", escapeHtml(message));
  chatInput.value = "";
  chatInput.disabled = true;
  chatForm.querySelector("button").disabled = true;

  const thinking = appendMessage("assistant", "…");

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, employee_id: emp.employee_id, role: emp.role }),
    });
    const data = await res.json();
    thinking.remove();

    if (!res.ok) {
      appendMessage("assistant", escapeHtml(data.detail || "Something went wrong."), "escalated");
      return;
    }

    const html = `${escapeHtml(data.answer)}${metaChips(data)}`;
    appendMessage("assistant", html, data.escalated ? "escalated" : "");
  } catch (err) {
    thinking.remove();
    appendMessage("assistant", "Network error — is the backend running?", "escalated");
  } finally {
    chatInput.disabled = false;
    chatForm.querySelector("button").disabled = false;
    chatInput.focus();
  }
});

// --- Tabs ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "audit") loadAudit();
  });
});

// --- Audit log ---
const auditStatus = document.getElementById("audit-status");
const auditTableBody = document.querySelector("#audit-table tbody");

async function loadAudit() {
  const emp = currentEmployee();
  if (!emp) return;

  if (emp.role !== "hr_admin") {
    auditStatus.textContent = "Audit log requires the HR Admin role — switch the session selector above.";
    auditTableBody.innerHTML = "";
    return;
  }

  auditStatus.textContent = "Loading…";
  try {
    const params = new URLSearchParams({ employee_id: emp.employee_id, role: emp.role });
    const res = await fetch(`/api/audit?${params}`);
    const rows = await res.json();
    if (!res.ok) {
      auditStatus.textContent = rows.detail || "Failed to load audit log.";
      return;
    }
    auditStatus.textContent = `${rows.length} interaction(s)`;
    auditTableBody.innerHTML = rows
      .map(
        (r) => `
      <tr class="${r.escalated ? "escalated-row" : ""}">
        <td>${escapeHtml(r.timestamp)}</td>
        <td>${escapeHtml(r.employee_id)} (${escapeHtml(r.role)})</td>
        <td class="question-cell">${escapeHtml(r.question)}</td>
        <td class="answer-cell">${escapeHtml(r.answer)}</td>
        <td>${(r.sources || []).map(escapeHtml).join(", ")}</td>
        <td>${escapeHtml(r.confidence || "")}</td>
        <td>${r.escalated ? "yes" : "no"}</td>
        <td>${escapeHtml(r.tool_used || "")}</td>
        <td>${escapeHtml(r.provider)}</td>
      </tr>`
      )
      .join("");
  } catch (err) {
    auditStatus.textContent = "Network error loading audit log.";
  }
}

document.getElementById("refresh-audit").addEventListener("click", loadAudit);

loadEmployees();
