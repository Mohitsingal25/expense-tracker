const API_URL = "/api";
let editId = null; // track transaction being edited

// ------------------- DASHBOARD -------------------
if (document.getElementById("addBtn")) {
  const addBtn = document.getElementById("addBtn");

  // Add / Save Transaction
  addBtn.addEventListener("click", async () => {
    const date = document.getElementById("date").value;
    const title = document.getElementById("title").value;
    const amount = parseFloat(document.getElementById("amount").value);
    const type = document.getElementById("type").value;

    if (!date || !title || !amount) return alert("Please fill all fields");

    try {
      let res;
      if (editId) {
        res = await fetch(`${API_URL}/update/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, title, amount, type })
        });
      } else {
        res = await fetch(`${API_URL}/add`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, title, amount, type })
        });
      }

      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const result = await res.json();
        if (res.ok) {
          alert(editId ? "✅ Updated successfully!" : "✅ Added successfully!");
          document.getElementById("date").value = "";
          document.getElementById("title").value = "";
          document.getElementById("amount").value = "";
          editId = null;
          addBtn.textContent = "Add Transaction";
          updateSummary();
          loadTransactions();
        } else {
          alert("❌ Error: " + result.error);
        }
      } else {
        const text = await res.text();
        console.error("Server returned HTML instead of JSON:", text);
        alert("❌ Server error. Check console.");
      }
    } catch (err) {
      alert("❌ Network Error: " + err.message);
    }
  });

  // ------------------- SUMMARY -------------------
  const updateSummary = async (year, month) => {
    try {
      let url = `${API_URL}/summary`;
      if (year && month) url = `${API_URL}/summary/${year}/${month}`;
      const summary = await fetch(url).then(res => res.json());

      const income = summary.income || 0;
      const expense = summary.expense || 0;
      document.getElementById("income").textContent = `₹${income.toFixed(2)}`;
      document.getElementById("expense").textContent = `₹${expense.toFixed(2)}`;
      document.getElementById("balance").textContent = `₹${(income - expense).toFixed(2)}`;
    } catch (err) {
      console.error("Error fetching summary:", err);
    }
  };

  updateSummary();

  // ------------------- MINI TABLE -------------------
  const tbody = document.querySelector("#miniTable tbody");

  const loadTransactions = async (year, month) => {
    try {
      let url = `${API_URL}/transactions`;
      if (year && month) url = `${API_URL}/month/${year}/${month}`;
      const data = await fetch(url).then(res => res.json());

      tbody.innerHTML = "";
      data.forEach(e => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${e.date}</td>
          <td>${e.title}</td>
          <td>${e.type}</td>
          <td>₹${e.amount.toFixed(2)}</td>
          <td>
            <button class="editBtn" data-id="${e._id}" data-date="${e.date}" data-title="${e.title}" data-amount="${e.amount}" data-type="${e.type}">Edit</button>
            <button class="deleteBtn" data-id="${e._id}">Delete</button>
          </td>
        `;
        tbody.appendChild(tr);
      });

      // ------------------- EDIT -------------------
      document.querySelectorAll(".editBtn").forEach(btn => {
        btn.addEventListener("click", () => {
          editId = btn.dataset.id;
          document.getElementById("date").value = btn.dataset.date;
          document.getElementById("title").value = btn.dataset.title;
          document.getElementById("amount").value = btn.dataset.amount;
          document.getElementById("type").value = btn.dataset.type;
          addBtn.textContent = "Save Changes";
        });
      });

      // ------------------- DELETE -------------------
      document.querySelectorAll(".deleteBtn").forEach(btn => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          if (confirm("Are you sure you want to delete this transaction?")) {
            try {
              const res = await fetch(`${API_URL}/delete/${id}`, { method: "DELETE" });

              const contentType = res.headers.get("content-type");
              if (contentType && contentType.includes("application/json")) {
                const result = await res.json();
                if (res.ok) {
                  alert("🗑️ Deleted successfully");
                  editId = null;
                  addBtn.textContent = "Add Transaction";
                  updateSummary();
                  loadTransactions(year, month);
                } else {
                  alert("❌ Error: " + result.error);
                }
              } else {
                const text = await res.text();
                console.error("Server returned HTML instead of JSON:", text);
                alert("❌ Server error. Check console.");
              }

            } catch (err) {
              alert("❌ Network Error: " + err.message);
            }
          }
        });
      });

    } catch (err) {
      console.error("Error fetching transactions:", err);
    }
  };

  // Initial load
  loadTransactions();

  // ------------------- MONTH FILTER -------------------
  document.getElementById("viewMonthBtn").addEventListener("click", () => {
    const monthVal = document.getElementById("monthPicker").value;
    if (!monthVal) return alert("Select a month");
    const [year, month] = monthVal.split("-");
    updateSummary(year, month);
    loadTransactions(year, month);
  });

  document.getElementById("resetMonthBtn").addEventListener("click", () => {
    document.getElementById("monthPicker").value = "";
    editId = null;
    addBtn.textContent = "Add Transaction";
    updateSummary();
    loadTransactions();
  });
}

