const paymentForm = document.querySelector("#paymentForm");
const paymentMethod = document.querySelector("#paymentMethod");
const paymentMethodLabel = document.querySelector("#paymentMethodLabel");
const paymentAmount = document.querySelector("#paymentAmount");
const paymentAmountLabel = document.querySelector("#paymentAmountLabel");
const paymentService = document.querySelector("#paymentService");
const paymentServiceLabel = document.querySelector("#paymentServiceLabel");
const paymentMessage = document.querySelector("#paymentMessage");
const qrisPreview = document.querySelector("#qrisPreview");
const qrisModal = document.querySelector("#qrisModal");
let csrfToken = "";

fetch("api/auth.php", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "same-origin",
  body: JSON.stringify({ action: "session" }),
}).then((response) => response.json())
  .then((data) => { csrfToken = data.csrf || ""; })
  .catch(() => {});

document.querySelectorAll("[data-payment-method]").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-payment-method]").forEach((item) => {
      const isActive = item === tab;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });

    paymentMethod.value = tab.dataset.paymentMethod;
    paymentMethodLabel.textContent = tab.dataset.paymentMethod.toUpperCase();
    qrisPreview.hidden = tab.dataset.paymentMethod !== "qris";
  });
});

paymentAmount.addEventListener("input", () => {
  const amount = Number(paymentAmount.value);
  paymentAmountLabel.textContent = amount > 0
    ? `Rp ${amount.toLocaleString("id-ID")}`
    : "Rp 0";
});

paymentService.addEventListener("change", () => {
  paymentServiceLabel.textContent =
    paymentService.options[paymentService.selectedIndex].text.toUpperCase();
});

qrisPreview.addEventListener("click", () => {
  qrisModal.hidden = false;
  document.body.classList.add("login-open");
});

document.querySelectorAll("[data-close-qris]").forEach((element) => {
  element.addEventListener("click", () => {
    qrisModal.hidden = true;
    document.body.classList.remove("login-open");
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !qrisModal.hidden) {
    qrisModal.hidden = true;
    document.body.classList.remove("login-open");
  }
});

paymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!paymentForm.checkValidity()) {
    paymentMessage.textContent = "Lengkapi email/nomor telepon, layanan, dan nominal pembayaran.";
    paymentForm.reportValidity();
    return;
  }

  const amount = Number(paymentAmount.value);
  if (amount < 10000) {
    paymentMessage.textContent = "Minimum payment: Rp 10.000";
    paymentAmount.focus();
    return;
  }

  try {
    const response = await fetch("api/orders.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        action: "create",
        contact: document.querySelector("#paymentName").value.trim(),
        service: paymentService.options[paymentService.selectedIndex].text,
        method: paymentMethod.value,
        amount,
        _csrf: csrfToken,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Gagal membuat order");
    paymentMessage.textContent =
      `Order ${data.order_code} berhasil dibuat — menunggu konfirmasi pembayaran`;
    paymentForm.reset();
    paymentAmountLabel.textContent = "Rp 0";
    paymentServiceLabel.textContent = "NOT SELECTED";
    paymentMethod.value = "qris";
    paymentMethodLabel.textContent = "QRIS";
    document.querySelectorAll("[data-payment-method]").forEach((tab) => {
      const isActive = tab.dataset.paymentMethod === "qris";
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
    qrisPreview.hidden = false;
  } catch (error) {
    paymentMessage.textContent = error.message;
  }
});
