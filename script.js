
// ======================================================
// MY MONEY MANAGER - MARK 2
// ======================================================

// 1. LOAD SAVED DATA
let lentRecords = JSON.parse(localStorage.getItem("lentRecords")) || [];
let giveRecords = JSON.parse(localStorage.getItem("giveRecords")) || [];
let transactions = JSON.parse(localStorage.getItem("transactions")) || [];
let notes = JSON.parse(localStorage.getItem("notes")) || [];
let activeLentId = null;
let activeGiveId = null;

// 2. HTML ELEMENTS
const lentDialog = document.getElementById("lentDialog");
const giveDialog = document.getElementById("giveDialog");
const repaymentDialog = document.getElementById("repaymentDialog");
const givePaymentDialog = document.getElementById("givePaymentDialog");

const lentForm = document.getElementById("lentForm");
const giveForm = document.getElementById("giveForm");
const repaymentForm = document.getElementById("repaymentForm");
const givePaymentForm = document.getElementById("givePaymentForm");

// 3. HELPERS
function saveData() {
    localStorage.setItem("lentRecords", JSON.stringify(lentRecords));
    localStorage.setItem("giveRecords", JSON.stringify(giveRecords));
    localStorage.setItem("transactions", JSON.stringify(transactions));
    localStorage.setItem("notes", JSON.stringify(notes));
}

function createId() {
    return Date.now() + Math.floor(Math.random() * 100000);
}

function formatMoney(amount) {
    return Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    });
}

function todayString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetween(start, end) {
    return Math.max(0, Math.floor(
        (new Date(end + "T00:00:00Z") - new Date(start + "T00:00:00Z")) / 86400000
    ));
}

function addDaysToDate(dateString, days) {
    const d = new Date(dateString + "T00:00:00");
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
}

function getRepayments(record) {
    return record.repayments || [];
}

function getPayments(record) {
    return record.payments || [];
}

// 4. INTEREST CALCULATIONS
function getInterestPaidAsOf(record, endDate) {
    return getRepayments(record)
        .filter(p => p.date <= endDate)
        .reduce((sum, p) => sum + Number(p.interestPortion || 0), 0);
}

function getPrincipalRemainingAsOf(record, endDate) {
    const paid = getRepayments(record)
        .filter(p => p.date <= endDate)
        .reduce((sum, p) => sum + Number(p.principalPortion || 0), 0);

    return Math.max(0, Number(record.amount) - paid);
}

function calculateInterestAsOf(record, endDate = todayString()) {
    const days = daysBetween(record.date, endDate);
    let periodDays = 1;

    if (record.frequency === "weekly") periodDays = 7;
    if (record.frequency === "monthly") periodDays = 30;

    const accrued = (Number(record.interestAmount) / periodDays) * days;
    const alreadyPaid = getInterestPaidAsOf(record, endDate);

    return Math.max(0, accrued - alreadyPaid);
}

function calculateInterest(record) {
    return calculateInterestAsOf(record, todayString());
}

function getPrincipalRemaining(record) {
    return getPrincipalRemainingAsOf(record, todayString());
}

// 5. OPEN AND CLOSE FORMS
document.getElementById("addLentBtn").addEventListener("click", () => {
    lentForm.reset();
    document.getElementById("lentDate").value = todayString();
    document.getElementById("lentDeadline").value = todayString();
    lentDialog.showModal();
});

document.getElementById("addGiveBtn").addEventListener("click", () => {
    giveForm.reset();
    document.getElementById("giveDate").value = todayString();
    document.getElementById("giveDeadline").value = todayString();
    document.getElementById("givePaid").value = 0;
    giveDialog.showModal();
});

document.getElementById("closeLentBtn").addEventListener("click", () => lentDialog.close());
document.getElementById("closeGiveBtn").addEventListener("click", () => giveDialog.close());
document.getElementById("closeRepaymentBtn").addEventListener("click", () => repaymentDialog.close());
document.getElementById("closeGivePaymentBtn").addEventListener("click", () => givePaymentDialog.close());

// 6. ADD MONEY LENT
lentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = document.getElementById("lentName").value.trim();
    const amount = Number(document.getElementById("lentAmount").value);
    const date = document.getElementById("lentDate").value;
    const frequency = document.getElementById("interestFrequency").value;
    const interestAmount = Number(document.getElementById("interestAmount").value);
    const deadline = document.getElementById("lentDeadline").value;

    if (!name || !date || !deadline || !Number.isFinite(amount) ||
        !Number.isFinite(interestAmount) || amount <= 0 || interestAmount < 0) {
        alert("Please enter valid details.");
        return;
    }

    if (date > todayString()) {
        alert("Lending date cannot be in the future.");
        return;
    }

    if (deadline < date) {
        alert("Deadline cannot be before the lending date.");
        return;
    }

    if (!["daily", "weekly", "monthly"].includes(frequency)) {
        alert("Please select a valid interest frequency.");
        return;
    }

    lentRecords.push({
        id: createId(),
        name,
        amount,
        date,
        frequency,
        interestAmount,
        deadline,
        repayments: []
    });

    transactions.push({
        id: createId(),
        name,
        type: "Money Lent",
        amount,
        date
    });

    saveData();
    renderApp();
    lentForm.reset();
    lentDialog.close();
    alert("Money lent record saved successfully!");
});

// 7. ADD TAKEN MONEY
giveForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = document.getElementById("giveName").value.trim();
    const amount = Number(document.getElementById("giveAmount").value);
    const date = document.getElementById("giveDate").value;
    const deadline = document.getElementById("giveDeadline").value;
    const paid = Number(document.getElementById("givePaid").value || 0);

    if (!name || !date || !deadline || !Number.isFinite(amount) ||
        !Number.isFinite(paid) || amount <= 0 || paid < 0 || paid > amount) {
        alert("Please enter valid payment details.");
        return;
    }

    if (date > todayString()) {
        alert("Recorded date cannot be in the future.");
        return;
    }

    if (deadline < date) {
        alert("Due date cannot be before the recorded date.");
        return;
    }

    giveRecords.push({
        id: createId(),
        name,
        amount,
        date,
        deadline,
        paid,
        payments: paid > 0 ? [{
            id: createId(),
            amount: paid,
            date: todayString()
        }] : []
    });

    transactions.push({
        id: createId(),
        name,
        type: "Money to Give",
        amount,
        date
    });

    if (paid > 0) {
        transactions.push({
            id: createId(),
            name,
            type: "Initial Payment",
            amount: paid,
            date: todayString()
        });
    }

    saveData();
    renderApp();
    giveForm.reset();
    giveDialog.close();
    alert("Taken money record saved successfully!");
});

// 8. REPAYMENT FORM
function openRepaymentForm(id) {
    const record = lentRecords.find(item => item.id === id);
    if (!record) return;

    activeLentId = id;
    document.getElementById("repaymentPerson").textContent = "Repayment from " + record.name;
    document.getElementById("repaymentDate").value = todayString();
    document.getElementById("repaymentAmount").value = "";
    repaymentDialog.showModal();
}

// 9. SAVE REPAYMENT - INTEREST FIRST
repaymentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const record = lentRecords.find(item => item.id === activeLentId);
    if (!record) return;

    const amount = Number(document.getElementById("repaymentAmount").value);
    const date = document.getElementById("repaymentDate").value;

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Please enter a valid repayment amount.");
        return;
    }

    if (!date || date < record.date || date > todayString()) {
        alert("Please enter a valid repayment date.");
        return;
    }

    const repayments = getRepayments(record);
    const latestDate = repayments.reduce(
        (latest, p) => p.date > latest ? p.date : latest,
        record.date
    );

    if (date < latestDate) {
        alert("Please record repayments in date order.");
        return;
    }

    const interestDue = calculateInterestAsOf(record, date);
    const principalDue = getPrincipalRemainingAsOf(record, date);
    const totalDue = interestDue + principalDue;

    if (amount > totalDue + 0.001) {
        alert("Repayment exceeds the outstanding amount.\nOutstanding: " + formatMoney(totalDue));
        return;
    }

    const interestPortion = Math.min(amount, interestDue);
    const principalPortion = Math.min(amount - interestPortion, principalDue);

    record.repayments = repayments;
    record.repayments.push({
        id: createId(),
        amount,
        date,
        interestPortion,
        principalPortion
    });

    transactions.push({
        id: createId(),
        name: record.name,
        type: "Repayment Received",
        amount,
        date
    });

    saveData();
    renderApp();
    repaymentForm.reset();
    repaymentDialog.close();
    alert("Repayment saved successfully!");
});

// 10. PAYMENT FORM - TAKEN MONEY
function openGivePaymentForm(id) {
    const record = giveRecords.find(item => item.id === id);
    if (!record) return;

    activeGiveId = id;
    document.getElementById("givePaymentPerson").textContent = "Payment to " + record.name;
    document.getElementById("givePaymentDate").value = todayString();
    document.getElementById("givePaymentAmount").value = "";
    givePaymentDialog.showModal();
}

// 11. SAVE PAYMENT
givePaymentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const record = giveRecords.find(item => item.id === activeGiveId);
    if (!record) return;

    const amount = Number(document.getElementById("givePaymentAmount").value);
    const date = document.getElementById("givePaymentDate").value;
    const outstanding = Math.max(0, Number(record.amount) - Number(record.paid || 0));

    if (!Number.isFinite(amount) || amount <= 0 || amount > outstanding + 0.001) {
        alert("Please enter a valid payment amount. Outstanding: " + formatMoney(outstanding));
        return;
    }

    if (!date || date < record.date || date > todayString()) {
        alert("Please enter a valid payment date.");
        return;
    }

    record.paid = Number(record.paid || 0) + amount;
    record.payments = getPayments(record);
    record.payments.push({ id: createId(), amount, date });

    transactions.push({
        id: createId(),
        name: record.name,
        type: "Payment Made",
        amount,
        date
    });

    saveData();
    renderApp();
    givePaymentForm.reset();
    givePaymentDialog.close();
    alert("Payment saved successfully!");
});

// 12. EDIT MONEY LENT
function editLentRecord(id) {
    const record = lentRecords.find(item => item.id === id);
    if (!record) return;

    const name = prompt("Person name:", record.name);
    if (name === null) return;

    const amount = Number(prompt("Principal amount:", record.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Invalid amount.");
        return;
    }

    const interest = Number(prompt("Interest per selected period:", record.interestAmount));
    if (!Number.isFinite(interest) || interest < 0) {
        alert("Invalid interest amount.");
        return;
    }

    const frequency = prompt("Interest frequency: daily, weekly, monthly", record.frequency);
    if (!["daily", "weekly", "monthly"].includes(frequency)) {
        alert("Invalid frequency.");
        return;
    }

    record.name = name.trim() || record.name;
    record.amount = amount;
    record.interestAmount = interest;
    record.frequency = frequency;

    saveData();
    renderApp();
}

// 13. DELETE MONEY LENT
function deleteLentRecord(id) {
    if (!confirm("Delete this money lent record?")) return;

    lentRecords = lentRecords.filter(item => item.id !== id);
    saveData();
    renderApp();
}

// 14. EDIT TAKEN MONEY
function editGiveRecord(id) {
    const record = giveRecords.find(item => item.id === id);
    if (!record) return;

    const name = prompt("Person name:", record.name);
    if (name === null) return;

    const amount = Number(prompt("Total borrowed amount:", record.amount));
    if (!Number.isFinite(amount) || amount <= 0 || amount < Number(record.paid || 0)) {
        alert("Invalid amount. It cannot be less than the amount already paid.");
        return;
    }

    record.name = name.trim() || record.name;
    record.amount = amount;

    saveData();
    renderApp();
}

// 15. DELETE TAKEN MONEY
function deleteGiveRecord(id) {
    if (!confirm("Delete this taken money record?")) return;

    giveRecords = giveRecords.filter(item => item.id !== id);
    saveData();
    renderApp();
}

// 16. DASHBOARD
function updateDashboard() {
    const totalReceive = lentRecords.reduce((sum, record) =>
        sum + getPrincipalRemaining(record) + calculateInterest(record), 0);

    const totalGive = giveRecords.reduce((sum, record) =>
        sum + Math.max(0, Number(record.amount) - Number(record.paid || 0)), 0);

    const threeDaysLater = addDaysToDate(todayString(), 3);

    const upcoming = [
        ...lentRecords.map(r => ({ ...r, remaining: getPrincipalRemaining(r) + calculateInterest(r) })),
        ...giveRecords.map(r => ({ ...r, remaining: Math.max(0, Number(r.amount) - Number(r.paid || 0)) }))
    ].filter(r => r.remaining > 0.001 && r.deadline <= threeDaysLater).length;

    document.getElementById("totalReceive").textContent = formatMoney(totalReceive);
    document.getElementById("totalGive").textContent = formatMoney(totalGive);
    document.getElementById("upcomingPayments").textContent = upcoming;
}

// 17. PERSON ACCOUNT DETAILS AND CLEAN LISTS
const personDetailsDialog = document.getElementById("personDetailsDialog");
const personDetailsContent = document.getElementById("personDetailsContent");

function formatDateDisplay(dateString) {
    if (!dateString) return "—";
    const parts = String(dateString).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return escapeHTML(dateString);
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("en-IN", {
        day: "numeric", month: "long", year: "numeric"
    });
}

function openPersonDetails(type, id) {
    const isLent = type === "lent";
    const record = (isLent ? lentRecords : giveRecords).find(item => String(item.id) === String(id));
    if (!record) return;

    document.getElementById("personDetailsTitle").textContent = record.name;
    document.getElementById("personDetailsSubtitle").textContent = isLent ? "Money Given" : "Money Taken";
    document.getElementById("personAvatar").textContent = (record.name || "P").trim().charAt(0).toUpperCase();

    if (isLent) {
        const interest = calculateInterest(record);
        const principal = getPrincipalRemaining(record);
        const outstanding = principal + interest;
        const repayments = getRepayments(record);
        personDetailsContent.innerHTML = `
            <section class="account-summary">
                <span class="detail-label">Total outstanding (principal + interest)</span>
                <strong class="account-total">${formatMoney(outstanding)}</strong>
                <p>${formatMoney(principal)} principal remaining + ${formatMoney(interest)} interest</p>
            </section>
            <section class="detail-panel">
                <div class="detail-row"><span>Original amount given</span><strong>${formatMoney(record.amount)}</strong></div>
                <div class="detail-row"><span>Date given</span><strong>${formatDateDisplay(record.date)}</strong></div>
                <div class="detail-row"><span>Deadline</span><strong>${formatDateDisplay(record.deadline)}</strong></div>
                <div class="detail-row"><span>Interest calculated till date</span><strong>${formatMoney(interest)}</strong></div>
                <div class="detail-row"><span>Interest rate setup</span><strong>${formatMoney(record.interestAmount)} / ${escapeHTML(record.frequency)}</strong></div>
            </section>
            <section class="chat-history">
                <h3>Repayment history</h3>
                ${repayments.length ? repayments.map(payment => `
                    <div class="chat-bubble-row outgoing">
                        <div class="chat-bubble">
                            <strong>Repayment received · ${formatMoney(payment.amount)}</strong>
                            <span>${formatDateDisplay(payment.date)}</span>
                            <small>Interest: ${formatMoney(payment.interestPortion)} · Principal: ${formatMoney(payment.principalPortion)}</small>
                        </div>
                    </div>
                `).join("") : `<p class="empty-history">No repayments recorded yet.</p>`}
            </section>
            <div class="detail-actions">
                <button type="button" class="primary-btn" onclick="personDetailsDialog.close(); openRepaymentForm(${record.id})">Record Repayment</button>
                <button type="button" class="secondary-btn" onclick="personDetailsDialog.close(); editLentRecord(${record.id})">Edit</button>
                <button type="button" class="secondary-btn danger-btn" onclick="personDetailsDialog.close(); deleteLentRecord(${record.id})">Delete</button>
            </div>
        `;
    } else {
        const outstanding = Math.max(0, Number(record.amount) - Number(record.paid || 0));
        const payments = getPayments(record);
        personDetailsContent.innerHTML = `
            <section class="account-summary">
                <span class="detail-label">Outstanding amount</span>
                <strong class="account-total">${formatMoney(outstanding)}</strong>
                <p>${formatMoney(record.amount)} borrowed · ${formatMoney(record.paid || 0)} paid</p>
            </section>
            <section class="detail-panel">
                <div class="detail-row"><span>Total amount taken</span><strong>${formatMoney(record.amount)}</strong></div>
                <div class="detail-row"><span>Date recorded</span><strong>${formatDateDisplay(record.date)}</strong></div>
                <div class="detail-row"><span>Deadline</span><strong>${formatDateDisplay(record.deadline)}</strong></div>
                <div class="detail-row"><span>Already paid</span><strong>${formatMoney(record.paid || 0)}</strong></div>
                <div class="detail-row"><span>Remaining to pay</span><strong>${formatMoney(outstanding)}</strong></div>
            </section>
            <section class="chat-history">
                <h3>Payment history</h3>
                ${payments.length ? payments.map(payment => `
                    <div class="chat-bubble-row outgoing">
                        <div class="chat-bubble">
                            <strong>Payment made · ${formatMoney(payment.amount)}</strong>
                            <span>${formatDateDisplay(payment.date)}</span>
                        </div>
                    </div>
                `).join("") : `<p class="empty-history">No payments recorded yet.</p>`}
            </section>
            <div class="detail-actions">
                <button type="button" class="primary-btn" onclick="personDetailsDialog.close(); openGivePaymentForm(${record.id})">Record Payment</button>
                <button type="button" class="secondary-btn" onclick="personDetailsDialog.close(); editGiveRecord(${record.id})">Edit</button>
                <button type="button" class="secondary-btn danger-btn" onclick="personDetailsDialog.close(); deleteGiveRecord(${record.id})">Delete</button>
            </div>
        `;
    }
    personDetailsDialog.showModal();
}

document.getElementById("closePersonDetailsBtn").addEventListener("click", () => personDetailsDialog.close());
document.getElementById("closePersonDetailsX").addEventListener("click", () => personDetailsDialog.close());

function displayLentRecords() {
    const container = document.getElementById("lentList");
    if (!lentRecords.length) {
        container.innerHTML = "<p>No money lent records yet.</p>";
        return;
    }
    container.innerHTML = lentRecords.map(record => `
        <button type="button" class="person-list-item" onclick="openPersonDetails('lent', ${record.id})">
            <span class="person-list-avatar">${escapeHTML((record.name || "P").trim().charAt(0).toUpperCase())}</span>
            <strong>${escapeHTML(record.name)}</strong>
            <span class="person-list-amount">${formatMoney(record.amount)}</span>
            <span class="person-list-arrow" aria-hidden="true">›</span>
        </button>
    `).join("");
}

function displayGiveRecords() {
    const container = document.getElementById("giveList");
    if (!giveRecords.length) {
        container.innerHTML = "<p>No borrowed money records yet.</p>";
        return;
    }
    container.innerHTML = giveRecords.map(record => `
        <button type="button" class="person-list-item" onclick="openPersonDetails('give', ${record.id})">
            <span class="person-list-avatar">${escapeHTML((record.name || "P").trim().charAt(0).toUpperCase())}</span>
            <strong>${escapeHTML(record.name)}</strong>
            <span class="person-list-amount">${formatMoney(record.amount)}</span>
            <span class="person-list-arrow" aria-hidden="true">›</span>
        </button>
    `).join("");
}

// 19. REMINDERS
function displayReminders() {
    const container = document.getElementById("reminderList");
    const today = todayString();
    const threeDaysLater = addDaysToDate(today, 3);

    const allRecords = [
        ...lentRecords.map(r => ({
            ...r,
            type: "Money to Receive",
            remaining: getPrincipalRemaining(r) + calculateInterest(r)
        })),
        ...giveRecords.map(r => ({
            ...r,
            type: "Money to Pay",
            remaining: Math.max(0, Number(r.amount) - Number(r.paid || 0))
        }))
    ];

    const reminders = allRecords
        .filter(r => r.remaining > 0.001 && r.deadline <= threeDaysLater)
        .sort((a, b) => a.deadline.localeCompare(b.deadline));

    if (!reminders.length) {
        container.innerHTML = "<p>No upcoming payments.</p>";
        return;
    }

    container.innerHTML = reminders.map(record => {
        const overdue = record.deadline < today;
        const daysLeft = daysBetween(today, record.deadline);

        let status = overdue
            ? `OVERDUE by ${daysBetween(record.deadline, today)} day(s)`
            : daysLeft === 0 ? "DUE TODAY"
            : daysLeft === 1 ? "Due tomorrow"
            : `Due in ${daysLeft} days`;

        return `
            <div class="record-item">
                <strong>${escapeHTML(record.name)}</strong>
                <p>${escapeHTML(record.type)}</p>
                <p>Outstanding: ${formatMoney(record.remaining)}</p>
                <p>Due date: ${escapeHTML(record.deadline)}</p>
                <strong>${status}</strong>
            </div>
        `;
    }).join("");
}

// 20. TRANSACTION HISTORY
function displayTransactions() {
    const container = document.getElementById("transactionList");

    if (!transactions.length) {
        container.innerHTML = "<p>No transactions yet.</p>";
        return;
    }

    const sorted = [...transactions].sort((a, b) =>
        b.date.localeCompare(a.date) || b.id - a.id
    );

    container.innerHTML = sorted.map(t => `
        <div class="record-item">
            <strong>${escapeHTML(t.name)}</strong>
            <p>${escapeHTML(t.type)}</p>
            <p>Amount: ${formatMoney(t.amount)}</p>
            <p>Date: ${escapeHTML(t.date)}</p>
        </div>
    `).join("");
}

// ======================================================
// NOTES - CREATE, EDIT, DELETE AND DATE REMINDERS
// ======================================================

const noteDialog = document.getElementById("noteDialog");
const noteForm = document.getElementById("noteForm");
const addNoteBtn = document.getElementById("addNoteBtn");
const closeNoteBtn = document.getElementById("closeNoteBtn");

function normalizeNoteDate(year, month, day) {
    const date = new Date(year, month - 1, day);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) return null;

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function detectDates(text) {
    const found = new Set();
    const monthNames = {
        january: 1, february: 2, march: 3, april: 4,
        may: 5, june: 6, july: 7, august: 8,
        september: 9, october: 10, november: 11, december: 12
    };

    // YYYY-MM-DD
    const isoRegex = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;
    let match;

    while ((match = isoRegex.exec(text)) !== null) {
        const date = normalizeNoteDate(
            Number(match[1]), Number(match[2]), Number(match[3])
        );
        if (date) found.add(date);
    }

    // DD-MM-YYYY or DD/MM/YYYY
    const numericRegex = /\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/g;

    while ((match = numericRegex.exec(text)) !== null) {
        const date = normalizeNoteDate(
            Number(match[3]), Number(match[2]), Number(match[1])
        );
        if (date) found.add(date);
    }

    // 25 December 2026 or December 25, 2026
    const wordRegex = /\b(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})\b|\b([a-zA-Z]+)\s+(\d{1,2}),?\s+(\d{4})\b/g;

    while ((match = wordRegex.exec(text)) !== null) {
        let day, month, year;

        if (match[1]) {
            day = Number(match[1]);
            month = monthNames[match[2].toLowerCase()];
            year = Number(match[3]);
        } else {
            month = monthNames[match[4].toLowerCase()];
            day = Number(match[5]);
            year = Number(match[6]);
        }

        if (month) {
            const date = normalizeNoteDate(year, month, day);
            if (date) found.add(date);
        }
    }

    return [...found].sort();
}

function openNewNote() {
    noteForm.reset();
    document.getElementById("noteId").value = "";
    document.getElementById("noteDialogTitle").textContent = "Create New Note";
    noteDialog.showModal();
}

function editNote(id) {
    const note = notes.find(item => String(item.id) === String(id));
    if (!note) return;

    document.getElementById("noteId").value = note.id;
    document.getElementById("noteTitle").value = note.title;
    document.getElementById("noteContent").value = note.content;
    document.getElementById("noteDialogTitle").textContent = "Edit Note";

    noteDialog.showModal();
}

function deleteNote(id) {
    if (!confirm("Are you sure you want to delete this note?")) return;

    notes = notes.filter(item => String(item.id) !== String(id));

    saveData();
    renderApp();
}

addNoteBtn.addEventListener("click", openNewNote);
closeNoteBtn.addEventListener("click", () => noteDialog.close());

noteForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const id = document.getElementById("noteId").value;
    const title = document.getElementById("noteTitle").value.trim();
    const content = document.getElementById("noteContent").value.trim();

    if (!title || !content) {
        alert("Please enter a title and note description.");
        return;
    }

    const detectedDates = detectDates(title + " " + content);
    const existingNote = notes.find(item => String(item.id) === String(id));

    const oldReminders = existingNote?.reminders || [];
    const reminders = [...oldReminders];

    detectedDates.forEach(date => {
        const alreadyExists = reminders.some(item => item.date === date);

        if (!alreadyExists) {
            const readableDate = new Date(date + "T00:00:00")
                .toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                });

            if (confirm(
                `I found ${readableDate} in your note.\n\nWould you like to create a reminder for this date?`
            )) {
                reminders.push({
                    id: createId(),
                    date,
                    notified: false
                });
            }
        }
    });

    if (existingNote) {
        existingNote.title = title;
        existingNote.content = content;
        existingNote.reminders = reminders;
        existingNote.updatedAt = new Date().toISOString();
    } else {
        notes.push({
            id: createId(),
            title,
            content,
            createdAt: new Date().toISOString(),
            reminders
        });
    }

    saveData();
    renderApp();
    noteForm.reset();
    noteDialog.close();
    alert("Note saved successfully!");
});

const noteViewDialog = document.getElementById("noteViewDialog");
const noteViewContent = document.getElementById("noteViewContent");

function openNoteView(id) {
    const note = notes.find(item => String(item.id) === String(id));
    if (!note) return;
    document.getElementById("noteViewTitle").textContent = note.title;
    const reminderMarkup = (note.reminders || []).length
        ? (note.reminders || []).map(reminder => `<span class="note-reminder-chip">Reminder · ${formatDateDisplay(reminder.date)}</span>`).join("")
        : "";
    noteViewContent.innerHTML = `
        <div class="note-view-meta">Created ${formatDateDisplay((note.createdAt || "").slice(0, 10))}</div>
        <article class="note-message">${escapeHTML(note.content).replace(/\n/g, "<br>")}</article>
        ${reminderMarkup ? `<div class="note-view-reminders">${reminderMarkup}</div>` : ""}
        <div class="detail-actions">
            <button type="button" class="primary-btn" onclick="noteViewDialog.close(); editNote(${note.id})">Edit Note</button>
            <button type="button" class="secondary-btn danger-btn" onclick="noteViewDialog.close(); deleteNote(${note.id})">Delete Note</button>
        </div>
    `;
    noteViewDialog.showModal();
}

document.getElementById("closeNoteViewBtn").addEventListener("click", () => noteViewDialog.close());
document.getElementById("closeNoteViewX").addEventListener("click", () => noteViewDialog.close());

function displayNotes() {
    const container = document.getElementById("notesList");
    if (!notes.length) {
        container.innerHTML = "<p>No notes yet. Create your first note!</p>";
        return;
    }
    container.innerHTML = notes.map(note => `
        <button type="button" class="person-list-item note-list-item" onclick="openNoteView(${note.id})">
            <span class="person-list-avatar note-list-avatar">✎</span>
            <strong>${escapeHTML(note.title)}</strong>
            <span class="person-list-arrow" aria-hidden="true">›</span>
        </button>
    `).join("");
}

function displayNoteReminders() {
    const container = document.getElementById("noteReminderList");
    const reminders = [];

    notes.forEach(note => {
        (note.reminders || []).forEach(reminder => {
            reminders.push({
                noteId: note.id,
                noteTitle: note.title,
                date: reminder.date
            });
        });
    });

    reminders.sort((a, b) => a.date.localeCompare(b.date));

    if (!reminders.length) {
        container.innerHTML = "<p>No note reminders yet.</p>";
        return;
    }

    const today = todayString();

    container.innerHTML = reminders.map(reminder => {
        let status;

        if (reminder.date < today) {
            status = `OVERDUE by ${daysBetween(reminder.date, today)} day(s)`;
        } else if (reminder.date === today) {
            status = "DUE TODAY";
        } else {
            status = `Upcoming — ${daysBetween(today, reminder.date)} day(s) left`;
        }

        return `
            <div class="record-item note-reminder">
                <strong>${escapeHTML(reminder.noteTitle)}</strong>
                <p>Reminder date: ${escapeHTML(reminder.date)}</p>
                <strong>${status}</strong>
            </div>
        `;
    }).join("");
}

function sendNoteNotifications() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const today = todayString();
    let notified = {};

    try {
        notified = JSON.parse(localStorage.getItem("noteNotificationsSent") || "{}");
    } catch {
        notified = {};
    }

    Object.keys(notified).forEach(key => {
        if (!key.endsWith(today)) delete notified[key];
    });

    notes.forEach(note => {
        (note.reminders || []).forEach(reminder => {
            if (reminder.date !== today) return;

            const key = `note_${note.id}_${reminder.id}_${today}`;
            if (notified[key]) return;

            new Notification("My Money Manager - Note Reminder", {
                body: `${note.title}\nYou have a reminder for today!`,
                tag: key
            });

            notified[key] = true;
        });
    });

    localStorage.setItem("noteNotificationsSent", JSON.stringify(notified));
}

// 21. RENDER APP
function renderApp() {
    updateDashboard();
    displayLentRecords();
    displayGiveRecords();
    displayReminders();
    displayTransactions();
    displayNotes();
    displayNoteReminders();
}

// 22. BACKUP
document.getElementById("downloadBackupBtn").addEventListener("click", function() {
    const backupData = {
        appName: "My Money Manager",
        backupVersion: 2,
        backupDate: new Date().toISOString(),
        lentRecords,
        giveRecords,
        notes,
        transactions
    };

    const blob = new Blob([JSON.stringify(backupData, null, 4)], {
        type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `MyMoneyManager_Backup_${todayString()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    document.getElementById("backupStatus").textContent = "Backup downloaded successfully!";
});

// 23. RESTORE BACKUP
document.getElementById("restoreBackupBtn").addEventListener("click", function() {
    document.getElementById("backupFileInput").click();
});

document.getElementById("backupFileInput").addEventListener("change", async function(event) {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const backupData = JSON.parse(await file.text());

        if (backupData.appName !== "My Money Manager" ||
            ![1, 2].includes(backupData.backupVersion) ||
            !Array.isArray(backupData.lentRecords) ||
            !Array.isArray(backupData.giveRecords) ||
            !Array.isArray(backupData.transactions) ||(backupData.notes !== undefined && !Array.isArray(backupData.notes))) {
            throw new Error("Invalid or unsupported backup file.");
        }   
        if (!confirm(
            "Restoring this backup will replace your current records.\n\n" +
            "Money Lent: " + backupData.lentRecords.length + "\n" +
            "Taken Money: " + backupData.giveRecords.length + "\n" +
            "Transactions: " + backupData.transactions.length + "\n\nContinue?"
        )) return;

        lentRecords = backupData.lentRecords;
        giveRecords = backupData.giveRecords;
        transactions = backupData.transactions;
        notes = backupData.notes || [];

        saveData();
        renderApp();
        document.getElementById("backupStatus").textContent = "Backup restored successfully!";
        alert("Your financial records have been restored successfully!");
    } catch (error) {
        alert("Unable to restore backup: " + error.message);
    } finally {
        event.target.value = "";
    }
});

// 24. PAYMENT NOTIFICATIONS
function getNotificationReminders() {
    const threeDaysLater = addDaysToDate(todayString(), 3);

    const records = [
        ...lentRecords.map(r => ({
            ...r,
            type: "Money to Receive",
            remaining: getPrincipalRemaining(r) + calculateInterest(r)
        })),
        ...giveRecords.map(r => ({
            ...r,
            type: "Money to Pay",
            remaining: Math.max(0, Number(r.amount) - Number(r.paid || 0))
        }))
    ];

    return records.filter(r => r.remaining > 0.001 && r.deadline <= threeDaysLater);
}

function sendPaymentNotifications() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const today = todayString();
    const reminders = getNotificationReminders();

    let notified = {};
    try {
        notified = JSON.parse(localStorage.getItem("paymentNotificationsSent") || "{}");
    } catch {
        notified = {};
    }

    Object.keys(notified).forEach(key => {
        if (!key.endsWith(today)) delete notified[key];
    });

    reminders.forEach(record => {
        const key = `${record.type}_${record.id}_${today}`;
        if (notified[key]) return;

        const daysLeft = daysBetween(today, record.deadline);
        let message = record.deadline < today
            ? `Overdue by ${daysBetween(record.deadline, today)} day(s)`
            : daysLeft === 0 ? "Payment is due today!"
            : `Payment is due in ${daysLeft} day(s).`;

        new Notification("My Money Manager", {
            body: `${record.name} - ${record.type}\n${message}\nOutstanding: ${formatMoney(record.remaining)}`,
            tag: key
        });

        notified[key] = true;
    });

    localStorage.setItem("paymentNotificationsSent", JSON.stringify(notified));
}

document.getElementById("enableNotificationsBtn").addEventListener("click", async function() {
    const status = document.getElementById("notificationStatus");

    if (!("Notification" in window)) {
        status.textContent = "Your browser does not support notifications.";
        return;
    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {
        status.textContent = "Notifications enabled successfully!";
        sendPaymentNotifications();
    } else {
        status.textContent = "Notification permission was not granted.";
    }
});

if ("Notification" in window && Notification.permission === "granted") {
    sendPaymentNotifications();
    sendNoteNotifications();
}

// 25. NAVIGATION
document.querySelectorAll(".nav-tab").forEach(button => {
    button.addEventListener("click", function() {
        const targetId = this.dataset.section;

        document.querySelectorAll(".nav-tab").forEach(tab => {
            tab.classList.remove("active");
            tab.removeAttribute("aria-current");
        });

        document.querySelectorAll(".tab-section").forEach(section => {
            section.classList.remove("active");
            section.hidden = true;
        });

        this.classList.add("active");
        this.setAttribute("aria-current", "page");

        const target = document.getElementById(targetId);
        if (target) {
            target.hidden = false;
            target.classList.add("active");
        }
    });
});

// 26. THREE-DOT SETTINGS MENU
const settingsDialog = document.getElementById("settingsDialog");
const appMenu = document.querySelector(".app-menu");

document.getElementById("openBackupMenu").addEventListener("click", () => {
    appMenu.removeAttribute("open");
    settingsDialog.showModal();
    document.getElementById("backupSettings").scrollIntoView({ block: "nearest" });
});

document.getElementById("openNotificationsMenu").addEventListener("click", () => {
    appMenu.removeAttribute("open");
    settingsDialog.showModal();
    document.getElementById("notificationSettings").scrollIntoView({ block: "nearest" });
});

document.getElementById("closeSettingsBtn").addEventListener("click", () => {
    settingsDialog.close();
});

// 27. INITIAL DISPLAY
renderApp();

console.log("My Money Manager loaded successfully.");
