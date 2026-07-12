/* ===================================
   NUMBERSTORE011 - Admin Panel JS
   =================================== */

const API_BASE = window.location.origin + '/api/admin';

// State
const admin = {
  token: localStorage.getItem('ns_admin_token') || '',
  username: localStorage.getItem('ns_admin_user') || '',
  numbers: [],
  currentPage: 1,
  totalPages: 1,
  filterDebounce: null
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  if (admin.token) {
    verifyAndShow();
  }
  // Drag & drop import
  setupDragDrop();
});

async function verifyAndShow() {
  try {
    const res = await apiCall('/verify', 'GET');
    if (res.success) {
      showAdminPanel();
    } else {
      logout();
    }
  } catch {
    logout();
  }
}

function showAdminPanel() {
  document.getElementById('loginPage').style.display = 'none';
  document.getElementById('adminPanel').style.display = 'flex';
  document.getElementById('adminUsername').textContent = admin.username || 'admin';
  loadDashboard();
}

// ===== AUTH =====
async function doLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const errEl = document.getElementById('loginError');
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Gözləyin...';
  errEl.textContent = '';

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();

    if (data.success) {
      admin.token = data.token;
      admin.username = data.admin.username;
      localStorage.setItem('ns_admin_token', data.token);
      localStorage.setItem('ns_admin_user', data.admin.username);
      showAdminPanel();
    } else {
      errEl.textContent = data.message || 'Giriş uğursuz oldu';
    }
  } catch {
    errEl.textContent = 'Server xətası. Yenidən cəhd edin.';
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Daxil ol';
  }
}

function doLogout() {
  admin.token = '';
  localStorage.removeItem('ns_admin_token');
  localStorage.removeItem('ns_admin_user');
  document.getElementById('adminPanel').style.display = 'none';
  document.getElementById('loginPage').style.display = 'flex';
}

function logout() {
  doLogout();
}

function togglePassword() {
  const input = document.getElementById('loginPassword');
  const icon = document.getElementById('passIcon');
  if (input.type === 'password') {
    input.type = 'text';
    icon.className = 'fas fa-eye-slash';
  } else {
    input.type = 'password';
    icon.className = 'fas fa-eye';
  }
}

// ===== API HELPER =====
async function apiCall(endpoint, method = 'GET', body = null, formData = null) {
  const opts = {
    method,
    headers: { 'Authorization': `Bearer ${admin.token}` }
  };
  if (body) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  if (formData) {
    opts.body = formData;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, opts);
  if (res.status === 401) {
    doLogout();
    throw new Error('Unauthorized');
  }
  return res.json();
}

// ===== NAVIGATION =====
function showPage(pageId, navEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${pageId}`).classList.add('active');
  if (navEl) navEl.classList.add('active');
  event.preventDefault();

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('mobile-open');

  // Load data for page
  if (pageId === 'dashboard') loadDashboard();
  if (pageId === 'numbers') { admin.currentPage = 1; loadNumbers(); }
  if (pageId === 'add') {
    resetForm();
    document.getElementById('addPageTitle').innerHTML = '<i class="fas fa-plus-circle"></i> Nömrə Əlavə Et';
    document.getElementById('submitBtnText').textContent = 'Əlavə Et';
    document.getElementById('editId').value = '';
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('mobile-open');
}

// ===== DASHBOARD =====
async function loadDashboard() {
  try {
    const data = await apiCall('/dashboard');
    if (!data.success) return;

    const { stats, recentNumbers, recentUpdated } = data.data;
    document.getElementById('statTotal').textContent = stats.total;
    document.getElementById('statActive').textContent = stats.active;
    document.getElementById('statReserved').textContent = stats.reserved;
    document.getElementById('statSold').textContent = stats.sold;

    document.querySelectorAll('.stat-card').forEach(c => c.classList.remove('loading'));

    renderDashTable('recentBody', recentNumbers);
    renderDashTable('updatedBody', recentUpdated);

  } catch (err) {
    console.error('Dashboard error:', err);
  }
}

function renderDashTable(tbodyId, rows) {
  const tbody = document.getElementById(tbodyId);
  if (!rows || rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-gray);padding:20px;">Məlumat yoxdur</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(r => `
    <tr>
      <td style="font-weight:600;letter-spacing:1px;">${formatPhoneAdmin(r.phone)}</td>
      <td style="color:var(--gold);font-weight:600;">${r.price} AZN</td>
      <td style="color:var(--text-gray);">${r.operator}</td>
      <td><span class="status-badge ${r.status}">${statusLabel(r.status)}</span></td>
    </tr>
  `).join('');
}

// ===== NUMBERS TABLE =====
async function loadNumbers(page = 1) {
  admin.currentPage = page;
  const loading = document.getElementById('tableLoading');
  const tbody = document.getElementById('numbersBody');
  loading.style.display = 'block';
  tbody.innerHTML = '';

  const params = new URLSearchParams();
  params.set('page', page);
  params.set('limit', 20);

  const search = document.getElementById('filterSearch')?.value;
  const status = document.getElementById('filterStatus')?.value;
  const category = document.getElementById('filterCategory')?.value;
  const operator = document.getElementById('filterOperator')?.value;
  const minPrice = document.getElementById('filterMinPrice')?.value;
  const maxPrice = document.getElementById('filterMaxPrice')?.value;

  if (search) params.set('search', search);
  if (status) params.set('status', status);
  if (category) params.set('category', category);
  if (operator) params.set('operator', operator);
  if (minPrice) params.set('minPrice', minPrice);
  if (maxPrice) params.set('maxPrice', maxPrice);

  try {
    const res = await fetch(`${API_BASE}/numbers?${params}`, {
      headers: { 'Authorization': `Bearer ${admin.token}` }
    });
    const data = await res.json();

    loading.style.display = 'none';

    if (!data.success) { tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-gray);">Xəta baş verdi</td></tr>'; return; }

    admin.numbers = data.data;
    admin.totalPages = data.pagination.totalPages;

    renderNumbersTable(data.data, data.pagination);
    renderAdminPagination(data.pagination);

  } catch (err) {
    loading.style.display = 'none';
    console.error(err);
  }
}

function renderNumbersTable(rows, pagination) {
  const tbody = document.getElementById('numbersBody');

  if (!rows || rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text-gray);">Nömrə tapılmadı</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td style="color:var(--text-gray);font-size:11px;">#${r.id}</td>
      <td style="font-weight:700;letter-spacing:1px;font-size:14px;">${formatPhoneAdmin(r.phone)}</td>
      <td style="color:var(--gold);font-weight:600;">${parseFloat(r.price).toLocaleString()} AZN</td>
      <td style="color:var(--text-gray);">${r.operator}</td>
      <td>
        <span style="background:rgba(212,175,55,0.1);color:var(--gold);padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;">${r.category}</span>
      </td>
      <td>
        <button class="status-badge ${r.status}" onclick="quickChangeStatus(${r.id}, '${r.status}')" title="Statusu dəyiş">
          ${statusIcon(r.status)} ${statusLabel(r.status)}
        </button>
      </td>
      <td style="color:var(--text-gray);font-size:12px;">${new Date(r.created_at).toLocaleDateString('az-AZ')}</td>
      <td>
        <div class="action-btns">
          <button class="btn-edit" onclick="openEditModal(${r.id})" title="Redaktə et"><i class="fas fa-edit"></i></button>
          <button class="btn-delete" onclick="confirmDelete(${r.id}, '${r.phone}')" title="Sil"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderAdminPagination(pagination) {
  const container = document.getElementById('adminPagination');
  if (pagination.totalPages <= 1) { container.innerHTML = ''; return; }

  const { page, totalPages } = pagination;
  let html = '';

  html += `<button onclick="loadNumbers(${page - 1})" ${page === 1 ? 'disabled' : ''}><i class="fas fa-chevron-left"></i></button>`;

  let start = Math.max(1, page - 2);
  let end = Math.min(totalPages, start + 4);
  start = Math.max(1, end - 4);

  for (let i = start; i <= end; i++) {
    html += `<button class="${i === page ? 'active' : ''}" onclick="loadNumbers(${i})">${i}</button>`;
  }

  html += `<button onclick="loadNumbers(${page + 1})" ${page === totalPages ? 'disabled' : ''}><i class="fas fa-chevron-right"></i></button>`;

  container.innerHTML = html;
}

// ===== FILTERS =====
function debounceFilter() {
  clearTimeout(admin.filterDebounce);
  admin.filterDebounce = setTimeout(applyAdminFilter, 400);
}

function applyAdminFilter() {
  loadNumbers(1);
}

function resetAdminFilter() {
  ['filterSearch', 'filterMinPrice', 'filterMaxPrice'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['filterStatus', 'filterCategory', 'filterOperator'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  loadNumbers(1);
}

// ===== ADD / EDIT NUMBER =====
async function submitNumber(e) {
  e.preventDefault();
  const editId = document.getElementById('editId').value;
  const phone = document.getElementById('formPhone').value.trim().replace(/\s/g, '');
  const price = document.getElementById('formPrice').value;
  const operator = document.getElementById('formOperator').value;
  const category = document.getElementById('formCategory').value;
  const status = document.getElementById('formStatus').value;
  const errorEl = document.getElementById('formError');
  const btn = document.getElementById('submitBtn');

  errorEl.textContent = '';

  if (phone.length < 7) { errorEl.textContent = 'Düzgün telefon nömrəsi daxil edin'; return; }

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Gözləyin...';

  try {
    let data;
    const body = { phone, price: parseFloat(price), operator, category, status };

    if (editId) {
      data = await apiCall(`/numbers/${editId}`, 'PUT', body);
    } else {
      data = await apiCall('/numbers', 'POST', body);
    }

    if (data.success) {
      showToast(editId ? 'Nömrə yeniləndi' : 'Nömrə əlavə edildi', 'success');
      resetForm();
      if (editId) {
        showPage('numbers', document.querySelector('[data-page="numbers"]'));
      }
    } else {
      errorEl.textContent = data.message || 'Xəta baş verdi';
    }

  } catch (err) {
    errorEl.textContent = 'Server xətası';
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i class="fas fa-save"></i> <span id="submitBtnText">${document.getElementById('editId').value ? 'Yadda saxla' : 'Əlavə Et'}</span>`;
  }
}

function resetForm() {
  document.getElementById('numberForm').reset();
  document.getElementById('editId').value = '';
  document.getElementById('formError').textContent = '';
  document.getElementById('addPageTitle').innerHTML = '<i class="fas fa-plus-circle"></i> Nömrə Əlavə Et';
  document.getElementById('submitBtnText').textContent = 'Əlavə Et';
}

// ===== EDIT MODAL =====
function openEditModal(id) {
  const num = admin.numbers.find(n => n.id === id);
  if (!num) return;

  document.getElementById('editModalId').value = id;
  document.getElementById('editPhone').value = num.phone;
  document.getElementById('editPrice').value = num.price;
  document.getElementById('editOperator').value = num.operator;
  document.getElementById('editCategory').value = num.category;
  document.getElementById('editStatus').value = num.status;

  document.getElementById('editModalOverlay').classList.add('show');
}

function closeEditModal() {
  document.getElementById('editModalOverlay').classList.remove('show');
}

async function saveEdit(e) {
  e.preventDefault();
  const id = document.getElementById('editModalId').value;
  const body = {
    phone: document.getElementById('editPhone').value.replace(/\s/g, ''),
    price: parseFloat(document.getElementById('editPrice').value),
    operator: document.getElementById('editOperator').value,
    category: document.getElementById('editCategory').value,
    status: document.getElementById('editStatus').value
  };

  try {
    const data = await apiCall(`/numbers/${id}`, 'PUT', body);
    if (data.success) {
      showToast('Nömrə yeniləndi', 'success');
      closeEditModal();
      loadNumbers(admin.currentPage);
    } else {
      showToast(data.message || 'Xəta baş verdi', 'error');
    }
  } catch {
    showToast('Server xətası', 'error');
  }
}

// ===== DELETE =====
function confirmDelete(id, phone) {
  const overlay = document.getElementById('confirmOverlay');
  document.getElementById('confirmMsg').textContent = `"${formatPhoneAdmin(phone)}" nömrəsini silmək istədiyinizə əminsinizmi?`;
  overlay.classList.add('show');
  document.getElementById('confirmYes').onclick = () => deleteNumber(id);
}

function closeConfirm() {
  document.getElementById('confirmOverlay').classList.remove('show');
}

async function deleteNumber(id) {
  closeConfirm();
  try {
    const data = await apiCall(`/numbers/${id}`, 'DELETE');
    if (data.success) {
      showToast('Nömrə silindi', 'success');
      loadNumbers(admin.currentPage);
    } else {
      showToast(data.message || 'Xəta baş verdi', 'error');
    }
  } catch {
    showToast('Server xətası', 'error');
  }
}

// ===== QUICK STATUS CHANGE =====
async function quickChangeStatus(id, currentStatus) {
  const statuses = ['active', 'reserved', 'sold'];
  const next = statuses[(statuses.indexOf(currentStatus) + 1) % statuses.length];

  try {
    const data = await apiCall(`/numbers/${id}/status`, 'PATCH', { status: next });
    if (data.success) {
      showToast(`Status: ${statusLabel(next)}`, 'success');
      loadNumbers(admin.currentPage);
    } else {
      showToast(data.message || 'Xəta', 'error');
    }
  } catch {
    showToast('Server xətası', 'error');
  }
}

// ===== IMPORT =====
function setupDragDrop() {
  const zone = document.getElementById('importZone');
  if (!zone) return;

  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) setImportFile(file);
  });
}

function handleFileSelect(input) {
  if (input.files[0]) setImportFile(input.files[0]);
}

function setImportFile(file) {
  window._importFile = file;
  document.getElementById('importFileName').textContent = file.name;
  document.getElementById('importSelected').style.display = 'flex';
  document.getElementById('importBtn').style.display = 'inline-flex';
  document.getElementById('importResult').style.display = 'none';
}

function clearImportFile() {
  window._importFile = null;
  document.getElementById('importFile').value = '';
  document.getElementById('importSelected').style.display = 'none';
  document.getElementById('importBtn').style.display = 'none';
  document.getElementById('importResult').style.display = 'none';
}

async function doImport() {
  if (!window._importFile) return;

  const btn = document.getElementById('importBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> İdxal edilir...';

  const formData = new FormData();
  formData.append('file', window._importFile);

  try {
    const res = await fetch(`${API_BASE}/import`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${admin.token}` },
      body: formData
    });
    const data = await res.json();

    const resultEl = document.getElementById('importResult');
    resultEl.style.display = 'block';

    if (data.success) {
      resultEl.className = 'import-result success';
      resultEl.innerHTML = `
        <strong><i class="fas fa-check-circle"></i> İdxal uğurla tamamlandı!</strong><br>
        📊 Ümumi: ${data.stats.total}<br>
        ✅ Yeni əlavə edildi: ${data.stats.inserted}<br>
        🔄 Yeniləndi: ${data.stats.updated}<br>
        ❌ Xəta: ${data.stats.errors}
      `;
      showToast(`İdxal tamamlandı: ${data.stats.inserted} yeni, ${data.stats.updated} yeniləndi`, 'success');
    } else {
      resultEl.className = 'import-result error';
      resultEl.innerHTML = `<strong><i class="fas fa-times-circle"></i> Xəta:</strong> ${data.message}`;
    }

  } catch (err) {
    const resultEl = document.getElementById('importResult');
    resultEl.style.display = 'block';
    resultEl.className = 'import-result error';
    resultEl.innerHTML = '<strong>Server xətası baş verdi</strong>';
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-upload"></i> Yüklə və İdxal Et';
  }
}

// ===== EXPORT =====
async function exportNumbers() {
  try {
    const res = await fetch(`${API_BASE}/export`, {
      headers: { 'Authorization': `Bearer ${admin.token}` }
    });
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `numberstore-export-${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Excel fayl yükləndi', 'success');
  } catch {
    showToast('Export xətası', 'error');
  }
}

// ===== HELPERS =====
function formatPhoneAdmin(phone) {
  const clean = phone.replace(/\D/g, '');
  if (clean.length === 10) {
    return `${clean.slice(0,3)} ${clean.slice(3,6)} ${clean.slice(6,8)} ${clean.slice(8,10)}`;
  }
  return phone;
}

function statusLabel(status) {
  const map = { active: 'Aktiv', reserved: 'Rezerv', sold: 'Satılmış' };
  return map[status] || status;
}

function statusIcon(status) {
  const map = { active: '✅', reserved: '🕐', sold: '❌' };
  return map[status] || '';
}

// ===== TOAST =====
function showToast(msg, type = 'info') {
  const container = document.getElementById('adminToast');
  const toast = document.createElement('div');
  toast.className = `toast-item ${type}`;
  const icons = { success: 'fa-check-circle success', error: 'fa-times-circle error', info: 'fa-info-circle info' };
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${msg}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
