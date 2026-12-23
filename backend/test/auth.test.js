const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const mongoose = require("mongoose");
const { app, Expense, User, validateTransaction } = require("../server");

const mongoTestUri = process.env.MONGO_TEST_URI;

test("transaction validation rejects impossible dates and accepts leap days", () => {
    const transaction = { date: "2026-02-31", title: "Test", amount: 1, type: "expense" };
    assert.equal(validateTransaction(transaction), "Enter a valid transaction date");
    assert.equal(validateTransaction({ ...transaction, date: "2024-02-29" }), null);
});

test("accounts only see and modify their own transactions", {
    skip: !mongoTestUri && "Set MONGO_TEST_URI to an isolated test database"
}, async t => {
    await mongoose.connect(mongoTestUri);
    const server = await new Promise(resolve => {
        const instance = app.listen(0, () => resolve(instance));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const suffix = randomUUID();
    const aliceEmail = `alice-${suffix}@example.test`;
    const bobEmail = `bob-${suffix}@example.test`;
    let aliceId;
    let bobId;

    t.after(async () => {
        const userIds = [aliceId, bobId].filter(Boolean);
        if (userIds.length) await Expense.deleteMany({ userId: { $in: userIds } });
        await User.deleteMany({ email: { $in: [aliceEmail, bobEmail] } });
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
        await mongoose.disconnect();
    });

    const send = async (path, { method = "GET", cookie, body } = {}) => {
        const headers = {};
        if (cookie) headers.Cookie = cookie;
        if (body) headers["Content-Type"] = "application/json";
        const response = await fetch(`${baseUrl}${path}`, {
            method,
            headers,
            body: body ? JSON.stringify(body) : undefined
        });
        return {
            response,
            data: response.status === 204 ? null : await response.json(),
            cookie: response.headers.get("set-cookie")?.split(";")[0]
        };
    };

    const alicePassword = "correct-horse-42";
    const aliceSignup = await send("/api/auth/signup", {
        method: "POST",
        body: { email: aliceEmail, password: alicePassword }
    });
    assert.equal(aliceSignup.response.status, 201);
    assert.match(aliceSignup.response.headers.get("set-cookie"), /HttpOnly/i);
    const aliceCookie = aliceSignup.cookie;
    const alice = await User.findOne({ email: aliceEmail }).select("+passwordHash");
    aliceId = alice._id;
    assert.notEqual(alice.passwordHash, alicePassword);

    const bobSignup = await send("/api/auth/signup", {
        method: "POST",
        body: { email: bobEmail, password: "correct-horse-43" }
    });
    assert.equal(bobSignup.response.status, 201);
    const bobCookie = bobSignup.cookie;
    bobId = (await User.findOne({ email: bobEmail }))._id;

    const unauthenticated = await send("/api/transactions");
    assert.equal(unauthenticated.response.status, 401);

    const created = await send("/api/add", {
        method: "POST",
        cookie: aliceCookie,
        body: { date: "2026-12-23", title: "Test item", amount: 12.5, type: "expense" }
    });
    assert.equal(created.response.status, 201);
    const transactionId = created.data.expense._id;

    const bobTransactions = await send("/api/transactions", { cookie: bobCookie });
    assert.equal(bobTransactions.response.status, 200);
    assert.deepEqual(bobTransactions.data, []);

    const bobUpdate = await send(`/api/update/${transactionId}`, {
        method: "PUT",
        cookie: bobCookie,
        body: { date: "2026-12-23", title: "Stolen edit", amount: 1, type: "income" }
    });
    assert.equal(bobUpdate.response.status, 404);

    const bobDelete = await send(`/api/delete/${transactionId}`, {
        method: "DELETE",
        cookie: bobCookie
    });
    assert.equal(bobDelete.response.status, 404);

    const aliceTransactions = await send("/api/transactions", { cookie: aliceCookie });
    assert.equal(aliceTransactions.response.status, 200);
    assert.equal(aliceTransactions.data.length, 1);
    assert.equal(aliceTransactions.data[0].title, "Test item");

    const logout = await send("/api/auth/logout", {
        method: "POST",
        cookie: aliceCookie
    });
    assert.equal(logout.response.status, 204);
    const signedOutTransactions = await send("/api/transactions");
    assert.equal(signedOutTransactions.response.status, 401);
});
