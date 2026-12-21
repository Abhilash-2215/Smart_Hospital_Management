/* ==========================================================================
   Smart Hospital Management System — Billing & Receipts (js/billing.js)
   Handles: Itemized Bills, Editing, Simulated Payment Flow (NO card stored),
            Receipts & Printable Hospital Invoices.
   ========================================================================== */

(function () {
  const { load, save, uid, notify, todayOffset } = window.HMSDB;
  const { escapeHtml, money, openModal, closeModal, showToast } = window.HMSUI;

  function createBill({ appointmentId, patientId, consultationFee, labFee, medicineFee, notes }) {
    const db = load();
    const consult = Math.max(0, Number(consultationFee) || 0);
    const lab = Math.max(0, Number(labFee) || 0);
    const med = Math.max(0, Number(medicineFee) || 0);
    const total = consult + lab + med;
    if (total <= 0) throw new Error("Total bill amount must be greater than ₹0.");

    const bill = {
      id: uid("BILL"),
      appointmentId: appointmentId || "",
      patientId,
      date: todayOffset(0),
      consultationFee: consult,
      labFee: lab,
      medicineFee: med,
      total,
      status: "UNPAID",
      paymentMethod: "",
      paidAt: "",
      receiptNo: "",
      notes: (notes || "").trim()
    };
    db.bills.unshift(bill);
    save(db);
    notify("patient", patientId, "New Hospital Bill Generated", `Invoice ${bill.id} for ${money(total)} is ready for payment.`);
    return bill;
  }

  function updateBill(billId, { consultationFee, labFee, medicineFee, status, notes }) {
    const db = load();
    const b = db.bills.find(x => x.id === billId);
    if (!b) throw new Error("Bill not found.");
    b.consultationFee = Math.max(0, Number(consultationFee) || 0);
    b.labFee = Math.max(0, Number(labFee) || 0);
    b.medicineFee = Math.max(0, Number(medicineFee) || 0);
    b.total = b.consultationFee + b.labFee + b.medicineFee;
    if (notes !== undefined) b.notes = notes.trim();
    if (status === "PAID" && b.status !== "PAID") {
      b.status = "PAID";
      b.paymentMethod = b.paymentMethod || "Admin Counter";
      b.paidAt = todayOffset(0);
      b.receiptNo = b.receiptNo || uid("RCP");
      notify("patient", b.patientId, "Payment Recorded", `Invoice ${b.id} (${money(b.total)}) has been marked PAID.`);
    } else if (status) {
      b.status = status;
    }
    save(db);
    return b;
  }

  function payBillSimulated(billId, method = "UPI") {
    const db = load();
    const b = db.bills.find(x => x.id === billId);
    if (!b) throw new Error("Bill not found.");
    if (b.status === "PAID") throw new Error("Bill is already paid.");

    b.status = "PAID";
    b.paymentMethod = method;
    b.paidAt = todayOffset(0);
    b.receiptNo = uid("RCP");
    save(db);

    const pat = db.patients.find(p => p.id === b.patientId);
    notify("admin", "ADM-1", "Payment Received", `${pat?.name || "Patient"} paid ${money(b.total)} for ${b.id} via ${method}.`);
    notify("patient", b.patientId, "Payment Successful", `Receipt ${b.receiptNo} generated for ${b.id} (${money(b.total)}).`);
    return b;
  }

  function openInvoiceModal(billId, modalContainerId = "invoiceModalArea", modalId = "invoiceModal") {
    const db = load();
    const b = db.bills.find(x => x.id === billId);
    if (!b) return showToast("Not found", "Invoice does not exist.", "error");
    const pat = db.patients.find(p => p.id === b.patientId);
    const appt = db.appointments.find(a => a.id === b.appointmentId);
    const doc = appt ? db.doctors.find(d => d.id === appt.doctorId) : null;
    const area = document.getElementById(modalContainerId);
    if (!area) return;

    area.innerHTML = `
      <div class="print-head">
        <div class="flex-row">
          <img src="assets/icons/logo.svg" alt="Logo" style="width:42px;height:42px;">
          <div>
            <h3>${escapeHtml(db.settings.hospitalName)}</h3>
            <small style="color:#475569;">${escapeHtml(db.settings.address)} • ${escapeHtml(db.settings.phone)}</small>
          </div>
        </div>
        <span class="badge ${b.status === "PAID" ? "badge-paid" : "badge-unpaid"}">${b.status}</span>
      </div>
      <div class="print-meta">
        <div><span>Invoice ID</span><strong>${escapeHtml(b.id)}</strong></div>
        <div><span>Receipt No</span><strong>${escapeHtml(b.receiptNo || "Pending Payment")}</strong></div>
        <div><span>Patient</span><strong>${escapeHtml(pat?.name || b.patientId)} (${escapeHtml(pat?.id || "")})</strong></div>
        <div><span>Doctor</span><strong>${escapeHtml(doc?.name || "—")}</strong></div>
        <div><span>Bill Date</span><strong>${escapeHtml(b.date)}</strong></div>
        <div><span>Payment Mode</span><strong>${escapeHtml(b.paymentMethod || "—")} ${b.paidAt ? `• ${escapeHtml(b.paidAt)}` : ""}</strong></div>
      </div>
      <table class="print-table">
        <thead><tr><th>Description</th><th class="text-right">Amount</th></tr></thead>
        <tbody>
          <tr><td>Doctor Consultation Charges</td><td class="text-right">${money(b.consultationFee)}</td></tr>
          <tr><td>Laboratory &amp; Diagnostic Charges</td><td class="text-right">${money(b.labFee)}</td></tr>
          <tr><td>Medicine &amp; Pharmacy Charges</td><td class="text-right">${money(b.medicineFee)}</td></tr>
          <tr class="total"><td>Total Payable Amount</td><td class="text-right">${money(b.total)}</td></tr>
        </tbody>
      </table>
      ${b.notes ? `<p style="margin:0;font-size:0.83rem;color:#475569;"><strong>Notes:</strong> ${escapeHtml(b.notes)}</p>` : ""}
      <div class="print-sig">
        <small style="color:#64748b;">Computer-generated hospital invoice/receipt (Demo prototype — no real card data collected).</small>
        <div style="text-align:center;min-width:170px;">
          <div style="border-top:1.5px solid #0f172a;padding-top:4px;font-size:0.78rem;font-weight:700;">Billing Desk Authorized</div>
        </div>
      </div>`;
    openModal(modalId);
  }

  function downloadReceiptText(billId) {
    const db = load();
    const b = db.bills.find(x => x.id === billId);
    if (!b) return;
    const pat = db.patients.find(p => p.id === b.patientId);
    const content = [
      `${db.settings.hospitalName} — Payment Receipt`,
      `----------------------------------------`,
      `Invoice ID   : ${b.id}`,
      `Receipt No   : ${b.receiptNo || "UNPAID"}`,
      `Patient      : ${pat?.name || b.patientId}`,
      `Date         : ${b.date}`,
      `Consultation : ${money(b.consultationFee)}`,
      `Laboratory   : ${money(b.labFee)}`,
      `Medicine     : ${money(b.medicineFee)}`,
      `TOTAL        : ${money(b.total)}`,
      `Status       : ${b.status} ${b.paymentMethod ? `(${b.paymentMethod})` : ""}`,
      `----------------------------------------`,
      `Thank you for choosing ${db.settings.hospitalName}.`
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${b.id}-receipt.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast("Receipt downloaded", `${b.id}-receipt.txt saved.`, "success");
  }

  function openCheckoutModal(billId, onPaid) {
    let ov = document.getElementById("hmsCheckoutModal");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "hmsCheckoutModal";
      ov.className = "modal-overlay";
      ov.innerHTML = `
        <div class="modal modal-sm">
          <div class="modal-header">
            <div><h3>Simulated Payment Checkout</h3><p>Prototype flow — do not enter real card details</p></div>
            <button class="icon-btn" type="button" onclick="HMSUI.closeModal('hmsCheckoutModal')"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div id="checkoutSummary" style="padding:12px 14px;border-radius:12px;background:var(--primary-soft);margin-bottom:14px;"></div>
          <form id="checkoutForm">
            <div class="form-group">
              <label>Select Payment Method</label>
              <select class="form-control" id="checkoutMethod">
                <option value="UPI">UPI (Instant)</option>
                <option value="Debit / Credit Card (Demo)">Debit / Credit Card (Demo)</option>
                <option value="Net Banking">Net Banking</option>
                <option value="Hospital Cash Desk">Hospital Cash Desk</option>
              </select>
            </div>
            <div class="form-group" style="margin-top:10px;">
              <label>Simulated Reference / UPI ID (optional)</label>
              <input class="form-control" id="checkoutRef" placeholder="demo@upi">
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" type="button" onclick="HMSUI.closeModal('hmsCheckoutModal')">Cancel</button>
              <button class="btn btn-teal" type="submit"><i class="fa-solid fa-lock"></i> Confirm Simulated Payment</button>
            </div>
          </form>
        </div>`;
      document.body.appendChild(ov);
      ov.addEventListener("click", (e) => { if (e.target === ov) closeModal("hmsCheckoutModal"); });
    }
    const db = load();
    const b = db.bills.find(x => x.id === billId);
    if (!b) return;
    document.getElementById("checkoutSummary").innerHTML = `
      <div class="flex-between"><span>Invoice <strong>${escapeHtml(b.id)}</strong></span><strong style="font-size:1.2rem;color:var(--primary);">${money(b.total)}</strong></div>
      <small class="muted">Consult ${money(b.consultationFee)} • Lab ${money(b.labFee)} • Meds ${money(b.medicineFee)}</small>`;

    document.getElementById("checkoutForm").onsubmit = (e) => {
      e.preventDefault();
      try {
        const method = document.getElementById("checkoutMethod").value;
        const paid = payBillSimulated(billId, method);
        closeModal("hmsCheckoutModal");
        showToast("Payment successful!", `Receipt ${paid.receiptNo} issued for ${money(paid.total)}.`, "success");
        onPaid && onPaid(paid);
      } catch (err) {
        showToast("Payment error", err.message, "error");
      }
    };
    openModal("hmsCheckoutModal");
  }

  window.HMSBilling = { createBill, updateBill, payBillSimulated, openInvoiceModal, downloadReceiptText, openCheckoutModal };
})();
