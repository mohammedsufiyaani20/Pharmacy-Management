/**
 * Unified Data Service
 * - Automatically connects to XAMPP PHP + MySQL REST API when available.
 * - Seamlessly falls back to a stateful localStorage store when deployed on Vercel
 *   without a PHP server, keeping all CRUD, transactions, RBAC, and reports live.
 */

const STORAGE_KEY = 'pharmacare_dbms_store_v2';

function addDays(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function createInitialStore() {
  return {
    users: [
      { id: 1, username: 'admin', full_name: 'System Administrator', password: 'admin123', role: 'admin', created_at: addDays(-30) },
      { id: 2, username: 'pharmacist', full_name: 'Lead Pharmacist', password: 'pharma123', role: 'pharmacist', created_at: addDays(-20) },
    ],
    medicines: [
      { id: 101, name: 'Paracetamol 500mg', category: 'Analgesic', manufacturer: 'ABC Pharma', expiry_date: addDays(240), price: 50.0, quantity: 120, reorder_level: 20 },
      { id: 102, name: 'Dolo 650', category: 'Antipyretic', manufacturer: 'Micro Labs', expiry_date: addDays(18), price: 25.5, quantity: 12, reorder_level: 20 },
      { id: 103, name: 'Vicks Action 500', category: 'Cold & Flu', manufacturer: 'Apollo Pharmacy Labs', expiry_date: addDays(180), price: 35.0, quantity: 45, reorder_level: 15 },
      { id: 104, name: 'Amoxicillin 250mg', category: 'Antibiotic', manufacturer: 'Cipla Ltd', expiry_date: addDays(12), price: 85.0, quantity: 8, reorder_level: 15 },
      { id: 105, name: 'Cetirizine 10mg', category: 'Antihistamine', manufacturer: 'Sun Pharma', expiry_date: addDays(365), price: 18.0, quantity: 90, reorder_level: 20 },
      { id: 106, name: 'Azithromycin 500mg', category: 'Antibiotic', manufacturer: "Dr. Reddy's", expiry_date: addDays(-5), price: 115.0, quantity: 14, reorder_level: 15 },
      { id: 107, name: 'Omeprazole 20mg', category: 'Antacid', manufacturer: 'Zydus Cadila', expiry_date: addDays(290), price: 42.0, quantity: 65, reorder_level: 15 },
    ],
    prescriptions: [
      {
        id: 1,
        patient_name: 'Rahul Verma',
        doctor_name: 'Dr. Ananya Rao',
        prescription_date: addDays(0),
        user_id: 1,
        created_by: 'admin',
        pharmacist_name: 'System Administrator',
        notes: 'Fever and mild throat infection - 5 days course',
        total_amount: 151.0,
        items: [
          { medicine_id: 101, name: 'Paracetamol 500mg', category: 'Analgesic', manufacturer: 'ABC Pharma', quantity: 2, unit_price: 50.0 },
          { medicine_id: 102, name: 'Dolo 650', category: 'Antipyretic', manufacturer: 'Micro Labs', quantity: 2, unit_price: 25.5 },
        ],
      },
    ],
    sessionUser: null,
    nextIds: { user: 3, medicine: 108, prescription: 2 },
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return createInitialStore();
  }
}

function saveStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function detectApiBase() {
  if (import.meta.env.VITE_API_BASE) return import.meta.env.VITE_API_BASE;
  if (typeof window !== 'undefined' && window.location.pathname.includes('/pms-project')) {
    return '/pms-project/api';
  }
  if (import.meta.env.DEV) {
    return '/api';
  }
  return null;
}

const API_BASE = detectApiBase();
let backendMode = API_BASE ? 'unknown' : 'cloud-demo';

async function apiFetch(endpoint, options = {}) {
  if (!API_BASE || backendMode === 'cloud-demo') {
    throw new Error('USE_LOCAL_STORE');
  }
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    backendMode = 'cloud-demo';
    throw new Error('USE_LOCAL_STORE');
  }
  backendMode = 'php-mysql';
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload.error || 'Request failed');
  }
  return payload;
}

export function getMedicineStatus(med) {
  const qty = Number(med.quantity);
  const reorder = Number(med.reorder_level ?? 15);
  let stock = { label: 'In Stock', tone: 'emerald' };
  if (qty <= 0) stock = { label: 'Out of Stock', tone: 'rose' };
  else if (qty <= reorder) stock = { label: 'Low Stock', tone: 'amber' };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${med.expiry_date}T00:00:00`);
  const daysLeft = Math.round((exp - today) / (1000 * 60 * 60 * 24));

  let expiry = { label: 'Valid', tone: 'slate', daysLeft };
  if (daysLeft < 0) expiry = { label: 'Expired', tone: 'rose', daysLeft };
  else if (daysLeft <= 30) expiry = { label: `Expiring (${daysLeft}d)`, tone: 'amber', daysLeft };

  return { stock, expiry, daysLeft };
}

export function getBackendLabel() {
  return backendMode === 'php-mysql' ? 'XAMPP PHP + MySQL' : 'Vercel Interactive Store';
}

export async function getSession() {
  try {
    const data = await apiFetch('auth.php');
    return { user: data.user, mode: getBackendLabel() };
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    backendMode = 'cloud-demo';
    const store = loadStore();
    return { user: store.sessionUser, mode: getBackendLabel() };
  }
}

export async function login(username, password) {
  try {
    const data = await apiFetch('auth.php', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', username, password }),
    });
    return { user: data.user, mode: getBackendLabel() };
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    const found = store.users.find((u) => u.username === username && u.password === password);
    if (!found) throw new Error('Invalid username or password.');
    const sessionUser = { id: found.id, username: found.username, full_name: found.full_name, role: found.role };
    store.sessionUser = sessionUser;
    saveStore(store);
    return { user: sessionUser, mode: getBackendLabel() };
  }
}

export async function logout() {
  try {
    await apiFetch('auth.php', { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    store.sessionUser = null;
    saveStore(store);
  }
}

export async function fetchDashboard() {
  try {
    return await apiFetch('dashboard.php');
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    const cutoff = addDays(30);
    const meds = store.medicines;

    const total_units = meds.reduce((s, m) => s + Number(m.quantity), 0);
    const inventory_value = meds.reduce((s, m) => s + Number(m.price) * Number(m.quantity), 0);
    const low_stock = meds.filter((m) => Number(m.quantity) <= Number(m.reorder_level)).sort((a, b) => a.quantity - b.quantity);
    const expiring = meds.filter((m) => m.expiry_date <= cutoff).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));

    const catMap = new Map();
    for (const m of meds) {
      const cur = catMap.get(m.category) || { category: m.category, sku_count: 0, total_units: 0, valuation: 0 };
      cur.sku_count += 1;
      cur.total_units += Number(m.quantity);
      cur.valuation += Number(m.price) * Number(m.quantity);
      catMap.set(m.category, cur);
    }

    return {
      stats: {
        total_medicines: meds.length,
        total_units,
        inventory_value,
        low_stock_count: low_stock.length,
        expiry_alert_count: expiring.length,
        total_prescriptions: store.prescriptions.length,
        total_revenue: store.prescriptions.reduce((s, p) => s + Number(p.total_amount), 0),
      },
      low_stock,
      expiring,
      categories: Array.from(catMap.values()).sort((a, b) => b.valuation - a.valuation),
      recent_prescriptions: [...store.prescriptions].sort((a, b) => b.id - a.id).slice(0, 6),
    };
  }
}

export async function fetchMedicines() {
  try {
    const data = await apiFetch('medicines.php');
    return data.medicines;
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    return [...loadStore().medicines].sort((a, b) => b.id - a.id);
  }
}

export async function saveMedicine(med) {
  const isEdit = Boolean(med.id);
  try {
    return await apiFetch('medicines.php', {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(med),
    });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    if (isEdit) {
      const idx = store.medicines.findIndex((m) => Number(m.id) === Number(med.id));
      if (idx === -1) throw new Error('Medicine not found.');
      store.medicines[idx] = { ...store.medicines[idx], ...med, price: Number(med.price), quantity: Number(med.quantity), reorder_level: Number(med.reorder_level) };
      saveStore(store);
      return { medicine: store.medicines[idx] };
    }
    const created = {
      ...med,
      id: store.nextIds.medicine++,
      price: Number(med.price),
      quantity: Number(med.quantity),
      reorder_level: Number(med.reorder_level ?? 15),
    };
    store.medicines.unshift(created);
    saveStore(store);
    return { medicine: created };
  }
}

export async function deleteMedicine(id) {
  try {
    return await apiFetch(`medicines.php?id=${id}`, { method: 'DELETE' });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    const used = store.prescriptions.some((p) => p.items.some((i) => Number(i.medicine_id) === Number(id)));
    if (used) throw new Error('Cannot delete this medicine because it is referenced in existing prescriptions.');
    store.medicines = store.medicines.filter((m) => Number(m.id) !== Number(id));
    saveStore(store);
    return { ok: true };
  }
}

export async function fetchPrescriptions() {
  try {
    const data = await apiFetch('prescriptions.php');
    return data.prescriptions;
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    return [...loadStore().prescriptions].sort((a, b) => b.id - a.id);
  }
}

export async function createPrescription(payload) {
  try {
    return await apiFetch('prescriptions.php', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    const today = addDays(0);
    const merged = new Map();
    for (const item of payload.items || []) {
      const mid = Number(item.medicine_id);
      const qty = Number(item.quantity);
      if (mid > 0 && qty > 0) merged.set(mid, (merged.get(mid) || 0) + qty);
    }
    if (!payload.patient_name?.trim() || !payload.doctor_name?.trim() || merged.size === 0) {
      throw new Error('Patient, doctor, date, and at least one medicine are required.');
    }

    let total = 0;
    const lineItems = [];
    for (const [mid, qty] of merged.entries()) {
      const med = store.medicines.find((m) => Number(m.id) === mid);
      if (!med) throw new Error('Selected medicine not found.');
      if (med.expiry_date < today) throw new Error(`Cannot dispense "${med.name}" because it expired on ${med.expiry_date}.`);
      if (Number(med.quantity) < qty) throw new Error(`Insufficient stock for "${med.name}" (available: ${med.quantity}).`);
      total += Number(med.price) * qty;
      lineItems.push({
        medicine_id: med.id,
        name: med.name,
        category: med.category,
        manufacturer: med.manufacturer,
        quantity: qty,
        unit_price: Number(med.price),
      });
    }

    for (const li of lineItems) {
      const med = store.medicines.find((m) => Number(m.id) === li.medicine_id);
      med.quantity -= li.quantity;
    }

    const rx = {
      id: store.nextIds.prescription++,
      patient_name: payload.patient_name.trim(),
      doctor_name: payload.doctor_name.trim(),
      prescription_date: payload.prescription_date || today,
      notes: payload.notes?.trim() || '',
      user_id: store.sessionUser?.id || 1,
      created_by: store.sessionUser?.username || 'admin',
      pharmacist_name: store.sessionUser?.full_name || 'System Administrator',
      total_amount: total,
      items: lineItems,
    };
    store.prescriptions.unshift(rx);
    saveStore(store);
    return { id: rx.id, total_amount: total };
  }
}

export async function fetchUsers() {
  try {
    const data = await apiFetch('users.php');
    return data.users;
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    return store.users.map((u) => ({
      id: u.id,
      username: u.username,
      full_name: u.full_name,
      role: u.role,
      created_at: u.created_at,
      rx_count: store.prescriptions.filter((p) => Number(p.user_id) === Number(u.id)).length,
    }));
  }
}

export async function createUser(payload) {
  try {
    return await apiFetch('users.php', { method: 'POST', body: JSON.stringify(payload) });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    if (!payload.username?.trim() || !payload.full_name?.trim() || (payload.password || '').length < 6) {
      throw new Error('Username, full name, and password (min 6 chars) are required.');
    }
    if (store.users.some((u) => u.username === payload.username.trim())) {
      throw new Error(`Username "${payload.username}" already exists.`);
    }
    const created = {
      id: store.nextIds.user++,
      username: payload.username.trim(),
      full_name: payload.full_name.trim(),
      password: payload.password,
      role: payload.role === 'admin' ? 'admin' : 'pharmacist',
      created_at: addDays(0),
    };
    store.users.push(created);
    saveStore(store);
    return { id: created.id };
  }
}

export async function updateUser(payload) {
  try {
    return await apiFetch('users.php', { method: 'PUT', body: JSON.stringify(payload) });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    const u = store.users.find((x) => Number(x.id) === Number(payload.id));
    if (!u) throw new Error('User not found.');
    if (payload.action === 'role') {
      if (Number(u.id) === Number(store.sessionUser?.id)) throw new Error('You cannot change your own active role.');
      u.role = payload.role;
    } else if (payload.action === 'reset_password') {
      if ((payload.new_password || '').length < 6) throw new Error('Password must be at least 6 characters.');
      u.password = payload.new_password;
    }
    saveStore(store);
    return { ok: true };
  }
}

export async function deleteUser(id) {
  try {
    return await apiFetch(`users.php?id=${id}`, { method: 'DELETE' });
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const store = loadStore();
    if (Number(id) === Number(store.sessionUser?.id)) throw new Error('You cannot delete your own account.');
    if (store.prescriptions.some((p) => Number(p.user_id) === Number(id))) {
      throw new Error('Cannot delete this user because they have linked prescriptions.');
    }
    store.users = store.users.filter((u) => Number(u.id) !== Number(id));
    saveStore(store);
    return { ok: true };
  }
}

export async function fetchReports(from, to) {
  try {
    return await apiFetch(`reports.php?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  } catch (err) {
    if (err.message !== 'USE_LOCAL_STORE') throw err;
    const dash = await fetchDashboard();
    const store = loadStore();
    const topMap = new Map();
    for (const rx of store.prescriptions) {
      if (rx.prescription_date < from || rx.prescription_date > to) continue;
      for (const item of rx.items) {
        const cur = topMap.get(item.medicine_id) || { name: item.name, category: item.category, units_dispensed: 0, revenue: 0 };
        cur.units_dispensed += Number(item.quantity);
        cur.revenue += Number(item.quantity) * Number(item.unit_price);
        topMap.set(item.medicine_id, cur);
      }
    }
    const cutoff = addDays(30);
    const alerts = store.medicines.filter((m) => Number(m.quantity) <= Number(m.reorder_level) || m.expiry_date <= cutoff);
    return {
      from,
      to,
      category_report: dash.categories,
      top_dispensed: Array.from(topMap.values()).sort((a, b) => b.units_dispensed - a.units_dispensed),
      alerts,
    };
  }
}

export function downloadCsv(filename, headers, rows) {
  const escape = (val) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
