const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const cors = require("cors");
const bodyParser = require("body-parser");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "frontend", "index.html"));
});
app.use(express.static(path.join(__dirname, "..", "frontend")));

// MongoDB connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ Connected to MongoDB"))
    .catch(err => console.error("❌ MongoDB Connection Error:", err));

// Schema & Model
const expenseSchema = new mongoose.Schema({
    date: { type: String, required: true },
    title: { type: String, required: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    expenseName: String,
    expenseAmount: Number,
    expenseDate: mongoose.Schema.Types.Mixed,
    expenseType: String
});

const Expense = mongoose.model("Expense", expenseSchema, "expenses");

const normalizeExpense = (expense) => {
    const value = expense.toObject ? expense.toObject() : expense;
    const rawDate = value.date || value.expenseDate;
    const date = rawDate ? new Date(rawDate).toISOString().slice(0, 10) : "";
    const rawAmount = value.amount ?? value.expenseAmount;
    const rawType = value.type || value.expenseType;
    const type = rawType === "income" || rawType === "Income"
        ? "income"
        : "expense";

    return {
        _id: value._id,
        date,
        title: value.title || value.expenseName || "",
        amount: Number(rawAmount) || 0,
        type
    };
};

// ------------------- ADD -------------------
app.post("/api/add", async (req, res) => {
    try {
        const { date, title, amount, type } = req.body;
        const expense = new Expense({ date, title, amount, type });
        await expense.save();
        res.status(201).json({ message: "Added successfully", expense });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ------------------- GET ALL TRANSACTIONS -------------------
app.get("/api/transactions", async (req, res) => {
    try {
        const expenses = await Expense.find().sort({ date: -1 });
        res.json(expenses.map(normalizeExpense));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ------------------- GET BY MONTH -------------------
app.get("/api/month/:year/:month", async (req, res) => {
    try {
        const { year, month } = req.params;
        const expenses = await Expense.find();
        const prefix = `${year}-${month}`;
        res.json(expenses
            .map(normalizeExpense)
            .filter(expense => expense.date.startsWith(prefix))
            .sort((a, b) => b.date.localeCompare(a.date)));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ------------------- SUMMARY -------------------
app.get("/api/summary", async (req, res) => {
    try {
        const all = await Expense.find();
        let income = 0, expense = 0;
        all.map(normalizeExpense).forEach(e => e.type === "income"
            ? income += e.amount
            : expense += e.amount);
        res.json({ income, expense });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/summary/:year/:month", async (req, res) => {
    try {
        const { year, month } = req.params;
        const prefix = `${year}-${month}`;
        const all = await Expense.find();
        let income = 0, expense = 0;
        all.map(normalizeExpense)
            .filter(e => e.date.startsWith(prefix))
            .forEach(e => e.type === "income"
                ? income += e.amount
                : expense += e.amount);
        res.json({ income, expense });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ------------------- UPDATE -------------------
app.put("/api/update/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const { date, title, amount, type } = req.body;
        const updated = await Expense.findByIdAndUpdate(id, { date, title, amount, type }, { new: true });
        if (!updated) return res.status(404).json({ error: "Transaction not found" });
        res.json({ message: "Updated successfully", expense: updated });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ------------------- DELETE -------------------
app.delete("/api/delete/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await Expense.findByIdAndDelete(id);
        if (!deleted) return res.status(404).json({ error: "Transaction not found" });
        res.json({ message: "Deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ------------------- START SERVER -------------------
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
