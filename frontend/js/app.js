/* ===================================
   NUMBERSTORE011 - Main App JavaScript
   =================================== */

// API Configuration - auto-detect backend URL
const API_BASE = window.location.origin + '/api';

// State
const state = {
  numbers: [],
  cart: JSON.parse(localStorage.getItem('ns_cart') || '[]'),
  favorites: JSON.parse(localStorage.getItem('ns_favorites') || '[]'),
  currentPage: 1,
  totalPages: 1,
  total: 0,
  category: '',
  minPrice: '',
  maxPrice: '',
  sort: 'price',
  order: 'asc',
  patternDigits: [],
  loading: false
};

// Phone number pattern structure: 0XX XXX XX XX
// Positions: 0, X, X, ' ', X, X, X, ' ', X, X, ' ', X, X
const PHONE_PATTERN = [
  { type: 'fixed', value: '0' },
  { type: 'editable', pos: 0 },
  { type: 'editable', pos: 1 },
  { type: 'sep', value: ' ' },
  { type: 'editable', pos: 2 },
  { type: 'editable', pos: 3 },
  { type: 'editable', pos: 4 },
  { type: 'sep', value: ' ' },
  { type: 'editable', pos: 5 },
  { type: 'editable', pos: 6 },
  { type: 'sep', value: ' ' },
  { type: 'editable', pos: 7 },
  { type: 'editable', pos: 8 }
];

// 9 editable positions (indices 0-8)
const editableCount = 9;
let patternValues = new Array(editableCount).fill(null); // null = X (wildcard)

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  buildPatternInput();
  loadNumbers();
  updateCartBadge();
  updateFavBadge();
});

// ===== PATTERN INPUT =====
function buildPatternInput() {
  const container = document.getElementById('patternInput');
  container.innerHTML = '';

  PHONE_PATTERN.forEach((item) => {
    if (item.type === 'sep') {
      const sep = document.createElement('span');
      sep.className = 'pattern-separator';
      sep.textContent = item.value;
      container.appendChild(sep);
    } else if (item.type === 'fixed') {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'pattern-digit fixed';
      input.value = item.value;
      input.readOnly = true;
      input.maxLength = 1;
      container.appendChild(input);
    } else {
      const pos = item.pos;
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'pattern-digit editable';
      input.value = 'X';
      input.maxLength = 1;
      input.dataset.pos = pos;
      input.setAttribute('aria-label', `Rəqəm ${pos + 1}`);

      input.addEventListener('focus', function() {
        if (this.value === 'X') this.value = '';
      });

      input.addEventListener('blur', function() {
        if (this.value === '') {
          this.value = 'X';
          patternValues[pos] = null;
          this.classList.remove('filled');
        }
      });

      input.addEventListener('input', function(e) {
        const val = e.target.value.replace(/[^0-9]/g, '');
        if (val === '') {
          this.value = '';
          patternValues[pos] = null;
          this.classList.remove('filled');
        } else {
          this.value = val[val.length - 1];
          patternValues[pos] = this.value;
          this.classList.add('filled');
          // Auto-focus next editable
          const next = container.querySelector(`[data-pos="${pos + 1}"]`);
          if (next) next.focus();
        }
        // Auto-search on pattern change
        clearTimeout(window._searchTimeout);
        window._searchTimeout = setTimeout(doSearch, 600);
      });

      input.addEventListener('keydown', function(e) {
        if (e.key === 'Backspace' && this.value === 'X') {
          // Move to previous
          const prev = container.querySelector(`[data-pos="${pos - 1}"]`);
          if (prev) {
            prev.focus();
            prev.value = '';
            patternValues[pos - 1] = null;
            prev.classList.remove('filled');
          }
        } else if (e.key === 'Enter') {
          doSearch();
        }
      });

      container.appendChild(input);
    }
  });
}

function getPatternQuery() {
  // Build pattern string: fixed 0 + 9 editable positions
  // Where null = X (wildcard), digit = exact match
  let result = '0';
  for (let i = 0; i < editableCount; i++) {
    result += patternValues[i] !== null ? patternValues[i] : 'X';
  }
  return result;
}

function hasPattern() {
  // Has any filled digit
  return patternValues.some(v => v !== null);
}

// ===== API CALLS =====
async function fetchNumbers(params = {}) {
  try {
    const url = new URL(`${API_BASE}/numbers`);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) url.searchParams.set(k, v);
    });
    const res = await fetch(url);
    if (!res.ok) throw new Error('API error');
    return await res.json();
  } catch (e) {
    console.error('Fetch error:', e);
    return null;
  }
}

async function searchNumbers(pattern, params = {}) {
  try {
    const url = new URL(`${API_BASE}/numbers/search`);
    url.searchParams.set('q', pattern);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) url.searchParams.set(k, v);
    });
    const res = await fetch(url);
    if (!res.ok) throw new Error('API error');
    return await res.json();
  } catch (e) {
    console.error('Search error:', e);
    return null;
  }
}

// ===== LOAD & DISPLAY =====
async function loadNumbers(page = 1) {
  if (state.loading) return;
  state.loading = true;
  state.currentPage = page;
  showSkeleton();

  const sortMap = {
    'price_asc': { sort: 'price', order: 'asc' },
    'price_desc': { sort: 'price', order: 'desc' },
    'newest': { sort: 'created_at', order: 'desc' }
  };
  const sortVal = document.getElementById('sortSelect')?.value || 'price_asc';
  const { sort, order } = sortMap[sortVal] || sortMap['price_asc'];

  const params = {
    page,
    limit: 12,
    sort,
    order,
    status: 'active'
  };

  if (state.category) params.category = state.category;
  if (state.minPrice) params.minPrice = state.minPrice;
  if (state.maxPrice) params.maxPrice = state.maxPrice;

  let data;
  const pattern = getPatternQuery();

  if (hasPattern()) {
    data = await searchNumbers(pattern, params);
    updateSectionTitle('Axtarış Nəticələri');
  } else {
    data = await fetchNumbers(params);
    const titles = {
      'VIP': 'VIP NÖMRƏLƏR',
      'Gold': 'GOLD NÖMRƏLƏR',
      'Platinum': 'PLATINUM NÖMRƏLƏR',
      'Budget': 'BÜDCƏ NÖMRƏLƏR',
      '': 'BÜTÜN NÖMRƏLƏR'
    };
    updateSectionTitle(titles[state.category] || 'BÜTÜN NÖMRƏLƏR');
  }

  state.loading = false;

  if (!data || !data.success) {
    showError();
    return;
  }

  state.numbers = data.data;
  state.totalPages = data.pagination.totalPages;
  state.total = data.pagination.total;

  renderNumbers(state.numbers);
  renderPagination(data.pagination);
}

function updateSectionTitle(text) {
  const el = document.getElementById('sectionTitle');
  const icon = state.category === 'VIP' ? 'fa-crown' :
               state.category === 'Gold' ? 'fa-star' :
               state.category === 'Platinum' ? 'fa-gem' :
               state.category === 'Budget' ? 'fa-wallet' : 'fa-phone';
  el.querySelector('h2').innerHTML = `<i class="fas ${icon}"></i> ${text}`;
}

function showSkeleton() {
  const grid = document.getElementById('numbersGrid');
  grid.innerHTML = Array(8).fill('<div class="skeleton-card"></div>').join('');
  document.getElementById('noResults').style.display = 'none';
}

function showError() {
  const grid = document.getElementById('numbersGrid');
  grid.innerHTML = '';
  document.getElementById('noResults').style.display = 'block';
}

function renderNumbers(numbers) {
  const grid = document.getElementById('numbersGrid');
  document.getElementById('noResults').style.display = 'none';

  if (!numbers || numbers.length === 0) {
    grid.innerHTML = '';
    document.getElementById('noResults').style.display = 'block';
    return;
  }

  grid.innerHTML = numbers.map(num => createNumberCard(num)).join('');
}

function createNumberCard(num) {
  const formatted = formatPhone(num.phone);
  const isFav = state.favorites.some(f => f.id === num.id);
  const inCart = state.cart.some(c => c.id === num.id);
  const creditMonths = getCreditMonths(num.price);
  const creditInfo = getCreditInfo(num.price);

  const badgeClass = (num.category || '').toLowerCase();
  const badgeText = num.category || 'Standard';

  return `
    <article class="number-card" onclick="openModal(${num.id})">
      <span class="card-badge ${badgeClass}">${badgeText}</span>
      <div class="card-crown"><i class="fas fa-crown"></i></div>
      <div class="card-number">${formatted}</div>
      <div class="card-operator">${num.operator || ''}</div>
      <div class="card-price">${formatPrice(num.price)} AZN</div>
      <div class="card-credit">Kredit: ${creditInfo.down} AZN ilkin + ${creditInfo.monthly} AZN/${creditMonths} ay</div>
      <div class="card-actions">
        <button class="fav-btn ${isFav ? 'active' : ''}" 
                onclick="event.stopPropagation(); toggleFavorite(${num.id})" 
                aria-label="Seçilmişlərə əlavə et">
          <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
        </button>
        <button class="detail-btn" onclick="event.stopPropagation(); openModal(${num.id})">
          Ətraflı bax <i class="fas fa-chevron-right"></i>
        </button>
      </div>
    </article>
  `;
}

function formatPhone(phone) {
  // Format: 0XX XXX XX XX
  const clean = phone.replace(/\D/g, '');
  if (clean.length === 10) {
    return `${clean.slice(0,3)} ${clean.slice(3,6)} ${clean.slice(6,8)} ${clean.slice(8,10)}`;
  }
  return phone;
}

function formatPrice(price) {
  return parseFloat(price).toLocaleString('az-AZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function getCreditMonths(price) {
  if (price <= 500) return 5;
  if (price <= 1000) return 10;
  return 15;
}

function getCreditInfo(price) {
  const p = parseFloat(price);
  const fee = p * 0.15; // 15% initial payment
  const months = getCreditMonths(p);
  const remaining = p - fee;
  const monthly = remaining / months;
  return {
    down: formatPrice(fee),
    monthly: formatPrice(monthly),
    months,
    fee: formatPrice(fee),
    total: formatPrice(p),
    feeAmount: fee,
    monthlyAmount: monthly
  };
}

// ===== PAGINATION =====
function renderPagination(pagination) {
  const container = document.getElementById('pagination');
  if (pagination.totalPages <= 1) { container.innerHTML = ''; return; }

  const { page, totalPages } = pagination;
  let html = '';

  // Previous
  html += `<button onclick="loadNumbers(${page - 1})" ${page === 1 ? 'disabled' : ''}>
    <i class="fas fa-chevron-left"></i>
  </button>`;

  // Pages
  let start = Math.max(1, page - 2);
  let end = Math.min(totalPages, start + 4);
  start = Math.max(1, end - 4);

  if (start > 1) html += `<button onclick="loadNumbers(1)">1</button>`;
  if (start > 2) html += `<span style="color:var(--text-gray);padding:0 4px">...</span>`;

  for (let i = start; i <= end; i++) {
    html += `<button class="${i === page ? 'active' : ''}" onclick="loadNumbers(${i})">${i}</button>`;
  }

  if (end < totalPages - 1) html += `<span style="color:var(--text-gray);padding:0 4px">...</span>`;
  if (end < totalPages) html += `<button onclick="loadNumbers(${totalPages})">${totalPages}</button>`;

  // Next
  html += `<button onclick="loadNumbers(${page + 1})" ${page === totalPages ? 'disabled' : ''}>
    <i class="fas fa-chevron-right"></i>
  </button>`;

  container.innerHTML = html;
}

// ===== SEARCH & FILTER =====
function doSearch() {
  state.minPrice = document.getElementById('minPrice').value;
  state.maxPrice = document.getElementById('maxPrice').value;
  loadNumbers(1);
}

function applyFilters() {
  state.minPrice = document.getElementById('minPrice').value;
  state.maxPrice = document.getElementById('maxPrice').value;
  loadNumbers(1);
}

function setCategory(btn, cat) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.category = cat;
  loadNumbers(1);
}

function filterCategory(cat) {
  state.category = cat;
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.cat === cat);
  });
  toggleMenu();
  loadNumbers(1);
}

function resetSearch() {
  patternValues = new Array(editableCount).fill(null);
  buildPatternInput();
  state.category = '';
  state.minPrice = '';
  state.maxPrice = '';
  document.getElementById('minPrice').value = '';
  document.getElementById('maxPrice').value = '';
  document.getElementById('sortSelect').value = 'price_asc';
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.tab-btn[data-cat=""]').classList.add('active');
  loadNumbers(1);
}

// ===== MODAL =====
async function openModal(id) {
  const num = state.numbers.find(n => n.id === id);
  if (!num) {
    // Fetch from API
    try {
      const res = await fetch(`${API_BASE}/numbers/${id}`);
      const data = await res.json();
      if (data.success) showModal(data.data);
    } catch(e) {}
    return;
  }
  showModal(num);
}

function showModal(num) {
  const isFav = state.favorites.some(f => f.id === num.id);
  const inCart = state.cart.some(c => c.id === num.id);
  const creditInfo = getCreditInfo(num.price);
  const formatted = formatPhone(num.phone);

  const creditOptions = [];
  if (parseFloat(num.price) <= 500) {
    creditOptions.push(5);
  } else if (parseFloat(num.price) <= 1000) {
    creditOptions.push(5, 10);
  } else {
    creditOptions.push(5, 10, 15);
  }

  let creditOptionsHtml = creditOptions.map(m => {
    const remaining = parseFloat(num.price) - (parseFloat(num.price) * 0.15);
    const monthly = remaining / m;
    return `
      <div class="credit-option" onclick="selectCreditOption(this, ${m}, ${monthly.toFixed(2)})">
        <div class="months">${m}</div>
        <div class="months-label">ay</div>
        <div class="monthly">${formatPrice(monthly)} AZN</div>
      </div>
    `;
  }).join('');

  document.getElementById('modalContent').innerHTML = `
    <div class="modal-number-display">
      <span class="modal-crown"><i class="fas fa-crown"></i></span>
      <div class="modal-phone">${formatted}</div>
      <div class="modal-price-big">${formatPrice(num.price)} AZN</div>
    </div>

    <div class="modal-info-grid">
      <div class="modal-info-item">
        <div class="modal-info-label">Operator</div>
        <div class="modal-info-value">${num.operator || '-'}</div>
      </div>
      <div class="modal-info-item">
        <div class="modal-info-label">Kateqoriya</div>
        <div class="modal-info-value">${num.category || '-'}</div>
      </div>
      <div class="modal-info-item">
        <div class="modal-info-label">Status</div>
        <div class="modal-info-value" style="color:var(--gold)">Aktiv</div>
      </div>
      <div class="modal-info-item">
        <div class="modal-info-label">Qiymət</div>
        <div class="modal-info-value" style="color:var(--gold)">${formatPrice(num.price)} AZN</div>
      </div>
    </div>

    <div class="credit-calculator" id="modalCreditCalc">
      <h4><i class="fas fa-calculator"></i> Kredit Hesablaması</h4>
      <div class="credit-fee-info">
        <strong>15% ilkin ödəniş: ${creditInfo.fee} AZN</strong> — Kredit seçsəniz bu məbləği ilk öncə ödəyirsiniz
      </div>
      <p style="font-size:12px;color:var(--text-gray);margin-bottom:12px;">Ay sayını seçin:</p>
      <div class="credit-options-grid" id="creditOptionsGrid">
        ${creditOptionsHtml}
      </div>
      <div id="selectedCreditInfo" style="display:none;margin-top:14px;background:rgba(212,175,55,0.08);border-radius:8px;padding:12px;">
        <div style="font-size:13px;line-height:1.8;" id="creditSummaryText"></div>
      </div>
    </div>

    <div class="modal-actions">
      <button class="modal-fav-btn ${isFav ? 'active' : ''}" 
              id="modalFavBtn"
              onclick="toggleFavoriteModal(${num.id}, this)"
              aria-label="Seçilmişlərə əlavə et">
        <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
      </button>
      <button class="modal-add-cart" onclick="addToCartFromModal(${num.id})">
        <i class="fas fa-shopping-cart"></i>
        ${inCart ? 'Səbətdədir' : 'Səbətə əlavə et'}
      </button>
    </div>
  `;

  // Store current number for modal
  window._modalNum = num;
  window._selectedCredit = null;

  document.getElementById('modalOverlay').classList.add('show');
  document.body.style.overflow = 'hidden';
}

function selectCreditOption(el, months, monthly) {
  document.querySelectorAll('.credit-option').forEach(o => o.classList.remove('active'));
  el.classList.add('active');

  const num = window._modalNum;
  const fee = parseFloat(num.price) * 0.15;
  
  window._selectedCredit = { months, monthly, fee };

  const summaryEl = document.getElementById('selectedCreditInfo');
  summaryEl.style.display = 'block';
  document.getElementById('creditSummaryText').innerHTML = `
    <strong style="color:var(--gold)">Kredit Planı:</strong><br>
    📋 Nömrə: <strong>${formatPhone(num.phone)}</strong><br>
    💰 Qiymət: <strong>${formatPrice(num.price)} AZN</strong><br>
    💳 15% ilkin ödəniş: <strong>${formatPrice(fee)} AZN</strong><br>
    📅 Aylıq ödəniş: <strong>${formatPrice(monthly)} AZN × ${months} ay</strong><br>
    🔢 Cəmi: <strong>${formatPrice(num.price)} AZN</strong>
  `;
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('show');
  document.body.style.overflow = '';
  window._modalNum = null;
  window._selectedCredit = null;
}

function addToCartFromModal(id) {
  const num = window._modalNum;
  if (!num) return;
  addToCart(num, window._selectedCredit);
  closeModal();
}

// ===== CART =====
function addToCart(num, creditInfo = null) {
  if (state.cart.some(c => c.id === num.id)) {
    showToast('Bu nömrə artıq səbətdədir', 'info');
    return;
  }
  state.cart.push({ ...num, creditInfo });
  saveCart();
  updateCartBadge();
  renderCart();
  showToast(`${formatPhone(num.phone)} səbətə əlavə edildi`, 'success');
}

function removeFromCart(id) {
  state.cart = state.cart.filter(c => c.id !== id);
  saveCart();
  updateCartBadge();
  renderCart();
}

function saveCart() {
  localStorage.setItem('ns_cart', JSON.stringify(state.cart));
}

function updateCartBadge() {
  document.getElementById('cartCount').textContent = state.cart.length;
}

function renderCart() {
  const body = document.getElementById('cartBody');
  const footer = document.getElementById('cartFooter');
  const totalEl = document.getElementById('cartTotalPrice');

  if (state.cart.length === 0) {
    body.innerHTML = `
      <div class="cart-empty">
        <i class="fas fa-shopping-cart"></i>
        <p>Səbət boşdur</p>
      </div>
    `;
    footer.style.display = 'none';
    return;
  }

  let total = 0;
  body.innerHTML = state.cart.map(item => {
    const price = parseFloat(item.price);
    total += price;
    const months = getCreditMonths(price);
    const creditInfo = item.creditInfo;
    const fee = price * 0.15;
    const remaining = price - fee;

    let creditHtml = '';
    if (creditInfo) {
      creditHtml = `
        <div class="credit-details">
          <div class="credit-info">
            ✅ Kredit seçildi: ${creditInfo.months} ay
          </div>
          <div class="credit-summary">
            İlkin ödəniş: <strong>${formatPrice(fee)} AZN</strong><br>
            Aylıq: <strong>${formatPrice(creditInfo.monthly)} AZN × ${creditInfo.months} ay</strong>
          </div>
        </div>
      `;
    }

    return `
      <div class="cart-item">
        <div class="cart-item-header">
          <div class="cart-item-number">${formatPhone(item.phone)}</div>
          <button class="cart-item-remove" onclick="removeFromCart(${item.id})">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <div class="cart-item-price">${formatPrice(price)} AZN</div>
        <div class="credit-toggle">
          <label>
            <input type="checkbox" onchange="toggleCartItemCredit(${item.id}, this)" ${creditInfo ? 'checked' : ''}>
            Kreditlə al (15% ilkin + aylıq bölmə)
          </label>
        </div>
        ${creditHtml}
        ${!creditInfo ? `
        <div class="credit-details hidden" id="cartCredit_${item.id}">
          <select class="months-select" onchange="setCartItemMonths(${item.id}, this.value)">
            ${months >= 5 ? `<option value="5">5 ay — ${formatPrice(remaining/5)} AZN/ay</option>` : ''}
            ${months >= 10 ? `<option value="10">10 ay — ${formatPrice(remaining/10)} AZN/ay</option>` : ''}
            ${months >= 15 ? `<option value="15">15 ay — ${formatPrice(remaining/15)} AZN/ay</option>` : ''}
          </select>
        </div>` : ''}
      </div>
    `;
  }).join('');

  totalEl.textContent = `${formatPrice(total)} AZN`;
  footer.style.display = 'block';
}

function toggleCartItemCredit(id, checkbox) {
  const item = state.cart.find(c => c.id === id);
  if (!item) return;

  const creditDiv = document.getElementById(`cartCredit_${id}`);
  if (checkbox.checked) {
    if (creditDiv) creditDiv.classList.remove('hidden');
    // Set default credit
    const months = getCreditMonths(parseFloat(item.price));
    const fee = parseFloat(item.price) * 0.15;
    const monthly = (parseFloat(item.price) - fee) / months;
    item.creditInfo = { months, monthly, fee };
    saveCart();
    renderCart();
  } else {
    if (creditDiv) creditDiv.classList.add('hidden');
    item.creditInfo = null;
    saveCart();
    renderCart();
  }
}

function setCartItemMonths(id, months) {
  const item = state.cart.find(c => c.id === id);
  if (!item) return;
  const fee = parseFloat(item.price) * 0.15;
  const monthly = (parseFloat(item.price) - fee) / parseInt(months);
  item.creditInfo = { months: parseInt(months), monthly, fee };
  saveCart();
}

// ===== CHECKOUT - WhatsApp =====
function checkout() {
  if (state.cart.length === 0) {
    showToast('Səbət boşdur', 'error');
    return;
  }

  const lines = ['🏆 *NUMBERSTORE011 - Sifariş*', '━━━━━━━━━━━━━━━━━━━━'];

  state.cart.forEach((item, idx) => {
    const price = parseFloat(item.price);
    lines.push(`\n📱 *Nömrə ${idx + 1}:* ${formatPhone(item.phone)}`);
    lines.push(`💰 Qiymət: ${formatPrice(price)} AZN`);
    lines.push(`📡 Operator: ${item.operator || '-'}`);
    lines.push(`🏷️ Kateqoriya: ${item.category || '-'}`);

    if (item.creditInfo) {
      const fee = price * 0.15;
      lines.push(`💳 *Ödəniş üsulu: KREDİT*`);
      lines.push(`   ✅ 15% ilkin ödəniş: ${formatPrice(fee)} AZN`);
      lines.push(`   📅 ${item.creditInfo.months} aylıq: ${formatPrice(item.creditInfo.monthly)} AZN/ay`);
      lines.push(`   🔢 Cəmi: ${formatPrice(price)} AZN`);
    } else {
      lines.push(`💳 *Ödəniş üsulu: NAĞD*`);
      lines.push(`   💵 Ödəniləcək: ${formatPrice(price)} AZN`);
    }
    lines.push('─────────────────────');
  });

  const totalPrice = state.cart.reduce((s, i) => s + parseFloat(i.price), 0);
  lines.push(`\n🧾 *ÜMUMI CƏMİ: ${formatPrice(totalPrice)} AZN*`);
  lines.push('\n📝 Zəhmət olmasa bu sifariş haqqında məlumat verin.');

  const msg = encodeURIComponent(lines.join('\n'));
  window.open(`https://wa.me/994559406018?text=${msg}`, '_blank');
}

// ===== FAVORITES =====
function toggleFavorite(id) {
  const num = state.numbers.find(n => n.id === id);
  if (!num) return;

  const idx = state.favorites.findIndex(f => f.id === id);
  if (idx >= 0) {
    state.favorites.splice(idx, 1);
    showToast('Seçilmişlərdən çıxarıldı', 'info');
  } else {
    state.favorites.push(num);
    showToast('Seçilmişlərə əlavə edildi', 'success');
  }

  localStorage.setItem('ns_favorites', JSON.stringify(state.favorites));
  updateFavBadge();
  renderNumbers(state.numbers); // Re-render to update heart icons
}

function toggleFavoriteModal(id, btn) {
  const num = window._modalNum;
  if (!num) return;
  const idx = state.favorites.findIndex(f => f.id === id);
  if (idx >= 0) {
    state.favorites.splice(idx, 1);
    btn.classList.remove('active');
    btn.querySelector('i').className = 'far fa-heart';
    showToast('Seçilmişlərdən çıxarıldı', 'info');
  } else {
    state.favorites.push(num);
    btn.classList.add('active');
    btn.querySelector('i').className = 'fas fa-heart';
    showToast('Seçilmişlərə əlavə edildi', 'success');
  }
  localStorage.setItem('ns_favorites', JSON.stringify(state.favorites));
  updateFavBadge();
}

function updateFavBadge() {
  document.getElementById('favCount').textContent = state.favorites.length;
}

function renderFavorites() {
  const body = document.getElementById('favBody');
  if (state.favorites.length === 0) {
    body.innerHTML = `
      <div class="cart-empty">
        <i class="fas fa-heart"></i>
        <p>Seçilmiş nömrə yoxdur</p>
      </div>
    `;
    return;
  }
  body.innerHTML = state.favorites.map(num => `
    <div class="cart-item">
      <div class="cart-item-header">
        <div class="cart-item-number">${formatPhone(num.phone)}</div>
        <button class="cart-item-remove" onclick="removeFavorite(${num.id})">
          <i class="fas fa-times"></i>
        </button>
      </div>
      <div class="cart-item-price">${formatPrice(num.price)} AZN</div>
      <button class="detail-btn" style="margin-top:8px;" onclick="addToCart(${JSON.stringify(num).replace(/"/g, '&quot;')});toggleFavorites();">
        <i class="fas fa-cart-plus"></i> Səbətə əlavə et
      </button>
    </div>
  `).join('');
}

function removeFavorite(id) {
  state.favorites = state.favorites.filter(f => f.id !== id);
  localStorage.setItem('ns_favorites', JSON.stringify(state.favorites));
  updateFavBadge();
  renderFavorites();
}

// ===== UI TOGGLES =====
function toggleCart() {
  const sidebar = document.getElementById('cartSidebar');
  const overlay = document.getElementById('cartOverlay');
  const isOpen = sidebar.classList.contains('open');

  if (!isOpen) {
    renderCart();
    sidebar.classList.add('open');
    overlay.classList.add('show');
    document.body.style.overflow = 'hidden';
  } else {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
    document.body.style.overflow = '';
  }
}

function toggleFavorites() {
  const sidebar = document.getElementById('favSidebar');
  const overlay = document.getElementById('favOverlay');
  const isOpen = sidebar.classList.contains('open');

  if (!isOpen) {
    renderFavorites();
    sidebar.classList.add('open');
    overlay.classList.add('show');
    document.body.style.overflow = 'hidden';
  } else {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
    document.body.style.overflow = '';
  }
}

function toggleMenu() {
  const menu = document.getElementById('mobileMenu');
  const overlay = document.getElementById('menuOverlay');
  menu.classList.toggle('open');
  overlay.classList.toggle('show');
}

// ===== TOAST =====
function showToast(msg, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${msg}`;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ===== KEYBOARD =====
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    const cartSidebar = document.getElementById('cartSidebar');
    if (cartSidebar.classList.contains('open')) toggleCart();
    const favSidebar = document.getElementById('favSidebar');
    if (favSidebar.classList.contains('open')) toggleFavorites();
    const mobileMenu = document.getElementById('mobileMenu');
    if (mobileMenu.classList.contains('open')) toggleMenu();
  }
});
