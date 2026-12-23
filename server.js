const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// Ensure data directory and initial seed database exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_DB = {
  zohoConfig: {
    dataCenter: '.in',
    oauthStatus: 'Mocked (Ready for Self-Client)',
    crmCreditsRemaining: 5000,
    booksDailyRemaining: 1000,
    deskCreditsRemaining: 5000
  },
  admissions: [
    {
      id: 'ADM-1001',
      studentName: 'Aarav Sharma',
      parentName: 'Rohan Sharma',
      email: 'rohan.sharma@example.com',
      grade: 'Grade 5',
      stage: 'Enrolled',
      zohoLeadId: 'zcrm_lead_908123',
      consentSigned: true,
      createdAt: '2026-12-20T09:30:00Z'
    },
    {
      id: 'ADM-1002',
      studentName: 'Ananya Verma',
      parentName: 'Priya Verma',
      email: 'priya.verma@example.com',
      grade: 'Grade 3',
      stage: 'Inquiry',
      zohoLeadId: 'zcrm_lead_908124',
      consentSigned: false,
      createdAt: '2026-12-22T14:15:00Z'
    }
  ],
  invoices: [
    {
      id: 'INV-2026-01',
      studentId: 'ADM-1001',
      studentName: 'Aarav Sharma',
      amount: 25000,
      currency: 'INR',
      description: 'Term 1 Tuition & Lab Fee',
      status: 'Paid',
      zohoInvoiceId: 'zb_inv_44102',
      createdAt: '2026-12-20T09:35:00Z'
    }
  ],
  tickets: [
    {
      id: 'TKT-501',
      parentName: 'Rohan Sharma',
      subject: 'School Bus Route #4 Timing',
      department: 'Transport',
      priority: 'Medium',
      status: 'Open',
      zohoTicketId: 'zdesk_tkt_7781',
      createdAt: '2026-12-21T08:10:00Z'
    }
  ],
  apiLogs: [
    {
      id: 1,
      timestamp: '2026-12-22T14:15:00Z',
      direction: 'OUTBOUND',
      module: 'Zoho CRM',
      method: 'POST',
      endpoint: '/crm/v8/Leads',
      status: 201,
      summary: 'Created Lead for Ananya Verma (Mocked)'
    }
  ]
};

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2));
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function addApiLog(db, { direction, module, method, endpoint, status, summary }) {
  db.apiLogs.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    direction,
    module,
    method,
    endpoint,
    status,
    summary
  });
  db.apiLogs = db.apiLogs.slice(0, 50);
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // --- API ROUTES ---
  if (pathname === '/api/state' && req.method === 'GET') {
    return sendJson(res, 200, readDb());
  }

  // 1. Create Admission -> Mock Zoho CRM Lead + Zoho Cliq Alert
  if (pathname === '/api/admissions' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.studentName || !body.parentName || !body.email) {
        return sendJson(res, 400, { error: 'studentName, parentName, and email are required' });
      }
      const db = readDb();
      const admId = `ADM-${1001 + db.admissions.length}`;
      const zohoLeadId = `zcrm_lead_${Math.floor(100000 + Math.random() * 900000)}`;

      const newAdmission = {
        id: admId,
        studentName: body.studentName,
        parentName: body.parentName,
        email: body.email,
        grade: body.grade || 'Grade 1',
        stage: 'Inquiry',
        zohoLeadId,
        consentSigned: false,
        createdAt: new Date().toISOString()
      };

      // TODO: Replace with real Zoho CRM API v8 call: POST https://www.zohoapis.<dc>/crm/v8/Leads
      db.admissions.unshift(newAdmission);
      db.zohoConfig.crmCreditsRemaining = Math.max(0, db.zohoConfig.crmCreditsRemaining - 1);

      addApiLog(db, {
        direction: 'OUTBOUND',
        module: 'Zoho CRM',
        method: 'POST',
        endpoint: '/crm/v8/Leads',
        status: 201,
        summary: `Created Lead ${zohoLeadId} for ${body.studentName}`
      });

      // TODO: Replace with Zoho Cliq Incoming Webhook POST
      addApiLog(db, {
        direction: 'OUTBOUND',
        module: 'Zoho Cliq',
        method: 'POST',
        endpoint: '/api/v2/channelsbyname/admissions/message',
        status: 200,
        summary: `Posted new admission alert for ${body.studentName}`
      });

      writeDb(db);
      return sendJson(res, 201, newAdmission);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
  }

  // 2. Simulate Zoho CRM Webhook: Admission Approved -> Auto-Create Invoice in Zoho Books
  if (pathname === '/api/workflows/approve-admission' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const db = readDb();
      const adm = db.admissions.find(a => a.id === body.admissionId);
      if (!adm) return sendJson(res, 404, { error: 'Admission not found' });

      adm.stage = 'Enrolled';
      adm.consentSigned = true;

      // Step A: Simulated Incoming Webhook from Zoho CRM
      addApiLog(db, {
        direction: 'WEBHOOK',
        module: 'Zoho CRM',
        method: 'POST',
        endpoint: '/webhooks/zoho/crm-enrolled',
        status: 200,
        summary: `Received Enrolled webhook for ${adm.studentName} (${adm.zohoLeadId})`
      });

      // Step B: Auto-create Fee Invoice in Zoho Books
      // TODO: Replace with real Zoho Books API v3 call: POST https://www.zohoapis.<dc>/books/v3/invoices
      const existingInv = db.invoices.find(i => i.studentId === adm.id);
      let invoice = existingInv;
      if (!existingInv) {
        invoice = {
          id: `INV-2026-${String(db.invoices.length + 1).padStart(2, '0')}`,
          studentId: adm.id,
          studentName: adm.studentName,
          amount: 25000,
          currency: 'INR',
          description: `Term 1 Tuition Fee (${adm.grade})`,
          status: 'Unpaid',
          zohoInvoiceId: `zb_inv_${Math.floor(10000 + Math.random() * 90000)}`,
          createdAt: new Date().toISOString()
        };
        db.invoices.unshift(invoice);
        db.zohoConfig.booksDailyRemaining = Math.max(0, db.zohoConfig.booksDailyRemaining - 1);

        addApiLog(db, {
          direction: 'OUTBOUND',
          module: 'Zoho Books',
          method: 'POST',
          endpoint: '/books/v3/invoices',
          status: 201,
          summary: `Auto-generated invoice ${invoice.zohoInvoiceId} for ${adm.studentName}`
        });
      }

      writeDb(db);
      return sendJson(res, 200, { admission: adm, invoice });
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
  }

  // 3. Simulate Zoho Books Webhook: Invoice Paid
  if (pathname === '/api/workflows/pay-invoice' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const db = readDb();
      const inv = db.invoices.find(i => i.id === body.invoiceId);
      if (!inv) return sendJson(res, 404, { error: 'Invoice not found' });

      inv.status = 'Paid';

      // TODO: Real webhook listener will verify X-Webhook-Secret header from Zoho Books
      addApiLog(db, {
        direction: 'WEBHOOK',
        module: 'Zoho Books',
        method: 'POST',
        endpoint: '/webhooks/zoho/books-payment',
        status: 200,
        summary: `Invoice ${inv.zohoInvoiceId} marked Paid (${inv.currency} ${inv.amount})`
      });

      writeDb(db);
      return sendJson(res, 200, inv);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
  }

  // 4. Create Support Ticket -> Mock Zoho Desk
  if (pathname === '/api/tickets' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.parentName || !body.subject) {
        return sendJson(res, 400, { error: 'parentName and subject are required' });
      }
      const db = readDb();
      const ticket = {
        id: `TKT-${501 + db.tickets.length}`,
        parentName: body.parentName,
        subject: body.subject,
        department: body.department || 'General',
        priority: body.priority || 'Medium',
        status: 'Open',
        zohoTicketId: `zdesk_tkt_${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString()
      };

      // TODO: Replace with real Zoho Desk API v1 call: POST https://desk.zoho.<dc>/api/v1/tickets
      db.tickets.unshift(ticket);
      db.zohoConfig.deskCreditsRemaining = Math.max(0, db.zohoConfig.deskCreditsRemaining - 1);

      addApiLog(db, {
        direction: 'OUTBOUND',
        module: 'Zoho Desk',
        method: 'POST',
        endpoint: '/api/v1/tickets',
        status: 201,
        summary: `Created Ticket ${ticket.zohoTicketId}: ${ticket.subject}`
      });

      writeDb(db);
      return sendJson(res, 201, ticket);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
  }

  // 5. Reset Demo Data
  if (pathname === '/api/reset' && req.method === 'POST') {
    const fresh = JSON.parse(JSON.stringify(DEFAULT_DB));
    writeDb(fresh);
    return sendJson(res, 200, fresh);
  }

  // --- STATIC FILE SERVING ---
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Dummy School Portal running at http://localhost:${PORT}`);
});
