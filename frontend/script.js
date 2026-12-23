const API_URL = "/api";
let editId = null;
let currentFilter = null;

const authView = document.getElementById("authView");
const dashboard = document.getElementById("dashboard");
const authMessage = document.getElementById("authMessage");
const transactionMessage = document.getElementById("transactionMessage");
const addBtn = document.getElementById("addBtn");
const tbody = document.querySelector("#miniTable tbody");

const requestJson = async (url, options = {}) => {
  const response = await fetch(`${API_URL}${url}`, {
    credentials: "same-origin",
    ...options
  });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(result?.error || "Request failed");
  return result;
};

const setAuthMode = (mode) => {
  const signup = mode === "signup";
  document.getElementById("authHeading").textContent = signup ? "Create your account" : "Sign in to your account";
  document.getElementById("loginForm").hidden = signup;
  document.getElementById("signupForm").hidden = !signup;
  document.getElementById("showLoginBtn").classList.toggle("active", !signup);
  document.getElementById("showSignupBtn").classList.toggle("active", signup);
  authMessage.textContent = "";
};

const showDashboard = async (email) => {
  authView.hidden = true;
  dashboard.hidden = false;
  document.getElementById("currentUser").textContent = email;
  try {
    await Promise.all([updateSummary(), loadTransactions()]);
  } catch (error) {
    transactionMessage.textContent = error.message;
  }
};

const submitAuthForm = async (event, endpoint, form) => {
  event.preventDefault();
  authMessage.textContent = "";
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    const result = await requestJson(`/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.querySelector('input[type="email"]').value,
        password: form.querySelector('input[type="password"]').value
      })
    });
    form.reset();
    await showDashboard(result.email);
  } catch (error) {
    authMessage.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
};

document.getElementById("showLoginBtn").addEventListener("click", () => setAuthMode("login"));
document.getElementById("showSignupBtn").addEventListener("click", () => setAuthMode("signup"));
document.getElementById("loginForm").addEventListener("submit", event => {
  submitAuthForm(event, "login", event.currentTarget);
});
document.getElementById("signupForm").addEventListener("submit", event => {
  submitAuthForm(event, "signup", event.currentTarget);
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    await requestJson("/auth/logout", { method: "POST" });
    dashboard.hidden = true;
    authView.hidden = false;
    setAuthMode("login");
    tbody.replaceChildren();
    authMessage.textContent = "You have been signed out.";
  } catch (error) {
    transactionMessage.textContent = error.message;
  }
});

const updateSummary = async (year, month) => {
  const url = year && month ? `/summary/${year}/${month}` : "/summary";
  const summary = await requestJson(url);
  const income = summary.income || 0;
  const expense = summary.expense || 0;
  document.getElementById("income").textContent = `₹${income.toFixed(2)}`;
  document.getElementById("expense").textContent = `₹${expense.toFixed(2)}`;
  document.getElementById("balance").textContent = `₹${(income - expense).toFixed(2)}`;
};

const appendCell = (row, value, className) => {
  const cell = document.createElement("td");
  cell.textContent = value;
  if (className) cell.className = className;
  row.appendChild(cell);
};

const loadTransactions = async (year, month) => {
  const url = year && month ? `/month/${year}/${month}` : "/transactions";
  const transactions = await requestJson(url);
  tbody.replaceChildren();

  transactions.forEach(transaction => {
    const row = document.createElement("tr");
    appendCell(row, transaction.date);
    appendCell(row, transaction.title);
    appendCell(row, transaction.type, transaction.type);
    appendCell(row, `₹${transaction.amount.toFixed(2)}`);

    const actions = document.createElement("td");
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "editBtn";
    editButton.dataset.id = transaction._id;
    editButton.textContent = "Edit";
    actions.appendChild(editButton);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "deleteBtn";
    deleteButton.dataset.id = transaction._id;
    deleteButton.textContent = "Delete";
    actions.appendChild(deleteButton);
    row.appendChild(actions);
    tbody.appendChild(row);
  });
};

const refreshDashboard = async () => {
  const filter = currentFilter ? currentFilter.split("-") : [];
  await Promise.all([
    updateSummary(filter[0], filter[1]),
    loadTransactions(filter[0], filter[1])
  ]);
};

document.getElementById("transactionForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  transactionMessage.textContent = "";
  const date = document.getElementById("date").value;
  const title = document.getElementById("title").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const type = document.getElementById("type").value;
  const isEditing = Boolean(editId);
  addBtn.disabled = true;

  try {
    await requestJson(isEditing ? `/update/${editId}` : "/add", {
      method: isEditing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, title, amount, type })
    });
    form.reset();
    editId = null;
    addBtn.textContent = "Add Transaction";
    transactionMessage.textContent = isEditing ? "Transaction updated." : "Transaction added.";
    await refreshDashboard();
  } catch (error) {
    transactionMessage.textContent = error.message;
  } finally {
    addBtn.disabled = false;
  }
});

tbody.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.classList.contains("editBtn")) {
    try {
      const transaction = (await requestJson("/transactions"))
        .find(item => item._id === button.dataset.id);
      if (!transaction) return;
      editId = transaction._id;
      document.getElementById("date").value = transaction.date;
      document.getElementById("title").value = transaction.title;
      document.getElementById("amount").value = transaction.amount;
      document.getElementById("type").value = transaction.type;
      addBtn.textContent = "Save Changes";
      document.getElementById("date").scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (error) {
      transactionMessage.textContent = error.message;
    }
    return;
  }

  if (button.classList.contains("deleteBtn") && confirm("Delete this transaction?")) {
    transactionMessage.textContent = "";
    try {
      await requestJson(`/delete/${button.dataset.id}`, { method: "DELETE" });
      transactionMessage.textContent = "Transaction deleted.";
      await refreshDashboard();
    } catch (error) {
      transactionMessage.textContent = error.message;
    }
  }
});

document.getElementById("viewMonthBtn").addEventListener("click", async () => {
  currentFilter = document.getElementById("monthPicker").value;
  if (!currentFilter) {
    transactionMessage.textContent = "Select a month first.";
    return;
  }
  try {
    await refreshDashboard();
  } catch (error) {
    transactionMessage.textContent = error.message;
  }
});

document.getElementById("resetMonthBtn").addEventListener("click", async () => {
  currentFilter = null;
  document.getElementById("monthPicker").value = "";
  try {
    await refreshDashboard();
  } catch (error) {
    transactionMessage.textContent = error.message;
  }
});

const initialize = async () => {
  try {
    const user = await requestJson("/auth/me");
    await showDashboard(user.email);
  } catch (error) {
    if (error.message !== "Please sign in to continue" && !error.message.includes("session has expired")) {
      authMessage.textContent = error.message;
    }
    authView.hidden = false;
    dashboard.hidden = true;
  }
};

initialize();
