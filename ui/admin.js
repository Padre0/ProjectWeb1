let csrfToken = "";
let activeStatus = "";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function formatRupiah(value) {
  return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
}

async function apiRequest(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Permintaan gagal");
  return data;
}

async function loadOrders() {
  try {
    const data = await apiRequest("api/orders.php", {
      action: "list",
      status: activeStatus,
      search: document.querySelector("#orderSearch").value.trim(),
      _csrf: csrfToken,
    });

    document.querySelector("#totalOrders").textContent = data.stats.total;
    document.querySelector("#pendingOrders").textContent = data.stats.pending;
    document.querySelector("#processingOrders").textContent = data.stats.processing;
    document.querySelector("#completedOrders").textContent = data.stats.completed;

    document.querySelector("#orderTableBody").innerHTML = data.orders.length
      ? data.orders.map((order) => `
        <tr>
          <td><b>${escapeHtml(order.order_code)}</b></td>
          <td>${escapeHtml(order.contact)}</td>
          <td>${escapeHtml(order.service)}</td>
          <td>${escapeHtml(order.method).toUpperCase()}</td>
          <td>${formatRupiah(order.amount)}</td>
          <td>
            <select class="order-status" data-order-id="${order.id}" aria-label="Status ${escapeHtml(order.order_code)}">
              ${["pending", "paid", "processing", "completed", "cancelled"].map((status) =>
                `<option value="${status}" ${order.status === status ? "selected" : ""}>${status.toUpperCase()}</option>`
              ).join("")}
            </select>
          </td>
          <td>${escapeHtml(order.created_at)}</td>
          <td><button class="status-button" type="button" data-save-order="${order.id}">SAVE</button></td>
        </tr>`).join("")
      : '<tr><td colspan="8">Belum ada order.</td></tr>';

    document.querySelectorAll("[data-save-order]").forEach((button) => {
      button.addEventListener("click", async () => {
        const orderId = Number(button.dataset.saveOrder);
        const statusSelect = document.querySelector(`.order-status[data-order-id="${orderId}"]`);
        try {
          await apiRequest("api/orders.php", {
            action: "update",
            order_id: orderId,
            status: statusSelect.value,
            _csrf: csrfToken,
          });
          loadOrders();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  } catch (error) {
    document.querySelector("#orderTableBody").innerHTML =
      `<tr><td colspan="8">${escapeHtml(error.message)}</td></tr>`;
  }
}

async function loadSession() {
  try {
    const session = await apiRequest("api/auth.php", { action: "session" });
    csrfToken = session.csrf;

    if (!session.authenticated || session.user.role !== "admin") {
      document.querySelector("#adminLoginModal").hidden = false;
      return;
    }

    document.querySelector("#adminLoginModal").hidden = true;
    document.querySelector("#adminEmail").textContent = session.user.email;
    loadOrders();
  } catch (error) {
    document.querySelector("#adminLoginMessage").textContent = error.message;
  }
}

document.querySelector("#adminLoginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#adminEmailInput");
  const password = document.querySelector("#adminPasswordInput");
  const message = document.querySelector("#adminLoginMessage");

  if (!email.checkValidity() || !password.checkValidity()) {
    message.textContent = "Masukkan email dan password yang valid.";
    return;
  }

  try {
    await apiRequest("api/auth.php", {
      action: "login",
      email: email.value,
      password: password.value,
      _csrf: csrfToken,
    });
    loadSession();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.querySelectorAll("[data-status]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-status]").forEach((item) =>
      item.classList.toggle("is-active", item === button)
    );
    activeStatus = button.dataset.status;
    document.querySelector("#adminTitle").textContent =
      activeStatus ? `${activeStatus.toUpperCase()} ORDERS` : "ALL ORDERS";
    loadOrders();
  });
});

document.querySelector("#orderSearch").addEventListener("input", loadOrders);
document.querySelector("#refreshOrders").addEventListener("click", loadOrders);
document.querySelector("#adminLogout").addEventListener("click", async () => {
  try {
    await apiRequest("api/auth.php", { action: "logout", _csrf: csrfToken });
  } finally {
    window.location.reload();
  }
});

loadSession();
