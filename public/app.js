let appState = null;

const TAB_TITLES = {
  dashboard: 'Dashboard Overview',
  admissions: 'Admissions (Zoho CRM + Sign + Cliq)',
  invoices: 'Fee Invoicing (Zoho Books)',
  tickets: 'Parent Support (Zoho Desk)',
  console: 'Zoho API & Webhook Activity Log'
};

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3200);
}

// Tab switching
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById(`tab-${tab}`).classList.add('active');
    document.getElementById('pageTitle').textContent = TAB_TITLES[tab];
  });
});

async function fetchState() {
  const res = await fetch('/api/state');
  appState = await res.json();
  renderAll();
}

function renderAll() {
  if (!appState) return;
  const { zohoConfig, admissions, invoices, tickets, apiLogs } = appState;

  document.getElementById('crmCredits').textContent = zohoConfig.crmCreditsRemaining;
  document.getElementById('booksCredits').textContent = zohoConfig.booksDailyRemaining;
  document.getElementById('deskCredits').textContent = zohoConfig.deskCreditsRemaining;

  document.getElementById('kpiAdmissions').textContent = admissions.length;
  document.getElementById('kpiInvoices').textContent = invoices.length;
  document.getElementById('kpiTickets').textContent = tickets.filter(t => t.status === 'Open').length;
  document.getElementById('kpiLogs').textContent = apiLogs.length;

  // Admissions Table
  document.getElementById('admissionsTableBody').innerHTML = admissions.map(a => `
    <tr>
      <td><strong>${a.id}</strong></td>
      <td>${a.studentName}<br><small style="color:#64748b">${a.parentName}</small></td>
      <td>${a.grade}</td>
      <td><code>${a.zohoLeadId}</code></td>
      <td><span class="badge ${a.stage === 'Enrolled' ? 'enrolled' : 'inquiry'}">${a.stage}</span></td>
      <td>
        ${a.stage !== 'Enrolled'
          ? `<button class="btn-sm" onclick="approveAdmission('${a.id}')">Simulate CRM Approve</button>`
          : '<span style="color:#16a34a;font-size:12px;">Enrolled &amp; Invoiced</span>'}
      </td>
    </tr>
  `).join('');

  // Invoices Table
  document.getElementById('invoicesTableBody').innerHTML = invoices.map(inv => `
    <tr>
      <td><strong>${inv.id}</strong></td>
      <td>${inv.studentName}</td>
      <td>${inv.description}</td>
      <td>${inv.currency} ${inv.amount.toLocaleString()}</td>
      <td><code>${inv.zohoInvoiceId}</code></td>
      <td><span class="badge ${inv.status === 'Paid' ? 'paid-ok' : 'unpaid'}">${inv.status}</span></td>
      <td>
        ${inv.status !== 'Paid'
          ? `<button class="btn-sm" onclick="payInvoice('${inv.id}')">Simulate Books Paid Webhook</button>`
          : '<span style="color:#16a34a;font-size:12px;">Settled</span>'}
      </td>
    </tr>
  `).join('');

  // Tickets Table
  document.getElementById('ticketsTableBody').innerHTML = tickets.map(t => `
    <tr>
      <td><strong>${t.id}</strong></td>
      <td>${t.parentName}</td>
      <td>${t.subject}</td>
      <td>${t.department} (${t.priority})</td>
      <td><code>${t.zohoTicketId}</code></td>
      <td><span class="badge open">${t.status}</span></td>
    </tr>
  `).join('');

  // Console Logs
  document.getElementById('apiLogList').innerHTML = apiLogs.map(log => `
    <div class="log-row ${log.direction === 'WEBHOOK' ? 'webhook' : ''}">
      <div class="log-meta">[${new Date(log.timestamp).toLocaleTimeString()}] ${log.direction} • ${log.module} • HTTP ${log.status}</div>
      <div><strong>${log.method} ${log.endpoint}</strong> — ${log.summary}</div>
    </div>
  `).join('');
}

// Form: New Admission
document.getElementById('admissionForm').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    studentName: document.getElementById('admStudentName').value.trim(),
    parentName: document.getElementById('admParentName').value.trim(),
    email: document.getElementById('admEmail').value.trim(),
    grade: document.getElementById('admGrade').value
  };
  const res = await fetch('/api/admissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    e.target.reset();
    showToast('Student pushed to Zoho CRM (Mock) & Cliq alert sent!');
    await fetchState();
  }
});

// Workflow: Approve Admission -> Auto-Invoice
async function approveAdmission(admissionId) {
  const res = await fetch('/api/workflows/approve-admission', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ admissionId })
  });
  if (res.ok) {
    showToast('CRM Webhook received! Term 1 Invoice auto-created in Zoho Books.');
    await fetchState();
  }
}

// Workflow: Pay Invoice Webhook
async function payInvoice(invoiceId) {
  const res = await fetch('/api/workflows/pay-invoice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ invoiceId })
  });
  if (res.ok) {
    showToast('Zoho Books Payment Webhook received! Invoice marked Paid.');
    await fetchState();
  }
}

// Form: New Support Ticket
document.getElementById('ticketForm').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    parentName: document.getElementById('tktParentName').value.trim(),
    subject: document.getElementById('tktSubject').value.trim(),
    department: document.getElementById('tktDepartment').value,
    priority: document.getElementById('tktPriority').value
  };
  const res = await fetch('/api/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    e.target.reset();
    showToast('Support ticket created in Zoho Desk (Mock)!');
    await fetchState();
  }
});

// Reset Demo Data
document.getElementById('resetBtn').addEventListener('click', async () => {
  await fetch('/api/reset', { method: 'POST' });
  showToast('Demo data reset to initial state.');
  await fetchState();
});

fetchState();
