const crypto = require("crypto");
const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === "production";
app.set("trust proxy", 1);

if (isProduction && !process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET must be configured in production");
}

const jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
const authCookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/"
};

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "frontend", "index.html"));
});
app.use(express.static(path.join(__dirname, "..", "frontend")));

const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false }
}, { timestamps: true });

const User = mongoose.model("User", userSchema, "users");

const expenseSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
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
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const date = parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString().slice(0, 10)
        : "";
    const rawAmount = value.amount ?? value.expenseAmount;
    const rawType = value.type || value.expenseType;

    return {
        _id: value._id,
        date,
        title: value.title || value.expenseName || "",
        amount: Number(rawAmount) || 0,
        type: rawType === "income" || rawType === "Income" ? "income" : "expense"
    };
};

const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isProduction ? 10 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many sign-in attempts. Try again in 15 minutes." }
});

const issueAuthCookie = (res, user) => {
    const token = jwt.sign({ sub: user._id.toString() }, jwtSecret, { expiresIn: "7d" });
    res.cookie("authToken", token, { ...authCookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
};

const requireAuth = (req, res, next) => {
    const token = req.cookies.authToken;
    if (!token) return res.status(401).json({ error: "Please sign in to continue" });

    try {
        const payload = jwt.verify(token, jwtSecret);
        req.userId = payload.sub;
        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
            return res.status(401).json({ error: "Your session has expired. Please sign in again." });
        }
        next(error);
    }
};

app.post("/api/auth/signup", authRateLimit, async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
            return res.status(400).json({ error: "Enter a valid email address" });
        }
        if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({ error: "Password must be at least 8 characters and no more than 72 bytes" });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const user = await User.create({ email, passwordHash });
        issueAuthCookie(res, user);
        res.status(201).json({ email: user.email });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ error: "An account with that email already exists" });
        console.error("Sign-up failed:", error);
        res.status(500).json({ error: "Unable to create account right now" });
    }
});

app.post("/api/auth/login", authRateLimit, async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";
        const user = await User.findOne({ email }).select("+passwordHash");

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        issueAuthCookie(res, user);
        res.json({ email: user.email });
    } catch (error) {
        console.error("Sign-in failed:", error);
        res.status(500).json({ error: "Unable to sign in right now" });
    }
});

app.post("/api/auth/logout", (req, res) => {
    res.clearCookie("authToken", authCookieOptions);
    res.status(204).end();
});

app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("email");
        if (!user) return res.status(401).json({ error: "Account not found. Please sign in again." });
        res.json({ email: user.email });
    } catch (error) {
        console.error("Session lookup failed:", error);
        res.status(500).json({ error: "Unable to verify your session right now" });
    }
});

app.use("/api", requireAuth);

const validateTransaction = (body) => {
    const { date, title, amount, type } = body;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return "Enter a valid transaction date";
    }
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
        return "Enter a valid transaction date";
    }
    if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
        return "Title must be between 1 and 120 characters";
    }
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        return "Amount must be a positive number";
    }
    if (type !== "income" && type !== "expense") {
        return "Type must be income or expense";
    }
    return null;
};

app.post("/api/add", async (req, res) => {
    try {
        const error = validateTransaction(req.body);
        if (error) return res.status(400).json({ error });

        const expense = await Expense.create({
            userId: req.userId,
            date: req.body.date,
            title: req.body.title.trim(),
            amount: req.body.amount,
            type: req.body.type
        });
        res.status(201).json({ message: "Added successfully", expense: normalizeExpense(expense) });
    } catch (error) {
        console.error("Transaction creation failed:", error);
        res.status(500).json({ error: "Unable to add transaction right now" });
    }
});

app.get("/api/transactions", async (req, res) => {
    try {
        const expenses = await Expense.find({ userId: req.userId }).sort({ date: -1 });
        res.json(expenses.map(normalizeExpense));
    } catch (error) {
        console.error("Transaction lookup failed:", error);
        res.status(500).json({ error: "Unable to load transactions right now" });
    }
});

app.get("/api/month/:year/:month", async (req, res) => {
    try {
        const { year, month } = req.params;
        if (!/^\d{4}$/.test(year) || !/^(0[1-9]|1[0-2])$/.test(month)) {
            return res.status(400).json({ error: "Invalid month" });
        }
        const prefix = `${year}-${month}`;
        const expenses = await Expense.find({
            userId: req.userId,
            date: { $regex: `^${prefix}` }
        }).sort({ date: -1 });
        res.json(expenses.map(normalizeExpense));
    } catch (error) {
        console.error("Monthly transaction lookup failed:", error);
        res.status(500).json({ error: "Unable to load monthly transactions right now" });
    }
});

const getSummary = async (req, res, year, month) => {
    try {
        const query = { userId: req.userId };
        if (year && month) query.date = { $regex: `^${year}-${month}` };
        const expenses = await Expense.find(query);
        const summary = expenses.map(normalizeExpense).reduce((totals, transaction) => {
            totals[transaction.type] += transaction.amount;
            return totals;
        }, { income: 0, expense: 0 });
        res.json(summary);
    } catch (error) {
        console.error("Summary lookup failed:", error);
        res.status(500).json({ error: "Unable to load summary right now" });
    }
};

app.get("/api/summary", (req, res) => getSummary(req, res));
app.get("/api/summary/:year/:month", (req, res) => {
    const { year, month } = req.params;
    if (!/^\d{4}$/.test(year) || !/^(0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({ error: "Invalid month" });
    }
    return getSummary(req, res, year, month);
});

app.put("/api/update/:id", async (req, res) => {
    try {
        const error = validateTransaction(req.body);
        if (error) return res.status(400).json({ error });
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({ error: "Transaction not found" });
        }

        const updated = await Expense.findOneAndUpdate(
            { _id: req.params.id, userId: req.userId },
            {
                date: req.body.date,
                title: req.body.title.trim(),
                amount: req.body.amount,
                type: req.body.type
            },
            { returnDocument: "after", runValidators: true }
        );
        if (!updated) return res.status(404).json({ error: "Transaction not found" });
        res.json({ message: "Updated successfully", expense: normalizeExpense(updated) });
    } catch (error) {
        console.error("Transaction update failed:", error);
        res.status(500).json({ error: "Unable to update transaction right now" });
    }
});

app.delete("/api/delete/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({ error: "Transaction not found" });
        }
        const deleted = await Expense.findOneAndDelete({
            _id: req.params.id,
            userId: req.userId
        });
        if (!deleted) return res.status(404).json({ error: "Transaction not found" });
        res.json({ message: "Deleted successfully" });
    } catch (error) {
        console.error("Transaction deletion failed:", error);
        res.status(500).json({ error: "Unable to delete transaction right now" });
    }
});

async function start() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Connected to MongoDB");
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
}

if (require.main === module) {
    start().catch(error => {
        console.error("❌ Server startup failed:", error);
        process.exitCode = 1;
    });
}

module.exports = { app, Expense, User, validateTransaction };
