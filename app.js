// ---------- Helpers ----------
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function daysUntil(dateStr) {
  const now = new Date();
  const target = new Date(dateStr);
  const diffMs = target.setHours(23, 59, 59, 999) - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function freshnessTag(expiryDate) {
  const days = daysUntil(expiryDate);
  if (days < 0) return { label: 'Expired', cls: 'expired' };
  if (days === 0) return { label: 'Use today', cls: 'soon' };
  if (days <= 2) return { label: `${days}d left`, cls: 'soon' };
  return { label: `${days}d left`, cls: 'ok' };
}

let toastTimer = null;
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type === 'error' ? 'error' : ''}`;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}

const CATEGORY_ICON = {
  'Cooked Meals': '🍲',
  Produce: '🥕',
  Bakery: '🥖',
  Dairy: '🥛',
  Pantry: '🥫',
  Other: '🍽️',
};

// ---------- Auth-aware nav ----------
function refreshNav() {
  const loggedIn = Auth.isLoggedIn();
  const user = Auth.getUser();

  document.querySelectorAll('.auth-only').forEach((el) => (el.hidden = !loggedIn));
  document.querySelectorAll('.guest-only').forEach((el) => (el.hidden = loggedIn));

  if (loggedIn && user) {
    document.getElementById('helloUser').textContent = `Hi, ${user.name.split(' ')[0]} (${user.role})`;
  }

  document.querySelectorAll('.main-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === currentRoute());
  });
}

document.getElementById('logoutBtn').addEventListener('click', () => {
  Auth.clearSession();
  showToast('Logged out. See you soon!');
  window.location.hash = '#home';
  refreshNav();
});

// ---------- Router ----------
function currentRoute() {
  return (window.location.hash || '#home').replace('#', '');
}

const VIEW_IDS = {
  home: 'view-home',
  browse: 'view-browse',
  login: 'view-login',
  register: 'view-register',
  dashboard: null, // resolved dynamically by role
};

function hideAllViews() {
  document.querySelectorAll('.view').forEach((v) => (v.hidden = true));
}

async function router() {
  const route = currentRoute();
  hideAllViews();
  refreshNav();

  if (route === 'home') {
    document.getElementById('view-home').hidden = false;
    loadStats();
    return;
  }

  if (route === 'browse') {
    document.getElementById('view-browse').hidden = false;
    loadDonations();
    return;
  }

  if (route === 'login') {
    if (Auth.isLoggedIn()) { window.location.hash = '#dashboard'; return; }
    document.getElementById('view-login').hidden = false;
    return;
  }

  if (route === 'register') {
    if (Auth.isLoggedIn()) { window.location.hash = '#dashboard'; return; }
    document.getElementById('view-register').hidden = false;
    return;
  }

  if (route === 'dashboard') {
    if (!Auth.isLoggedIn()) { window.location.hash = '#login'; return; }
    const user = Auth.getUser();
    if (user.role === 'donor') {
      document.getElementById('view-dashboard-donor').hidden = false;
      loadMyDonations();
    } else {
      document.getElementById('view-dashboard-recipient').hidden = false;
      loadMyClaims();
    }
    return;
  }

  // fallback
  window.location.hash = '#home';
}

window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);

// ---------- Home stats ----------
async function loadStats() {
  try {
    const stats = await Api.getStats();
    document.getElementById('statMeals').textContent = stats.mealsShared;
    document.getElementById('statTotal').textContent = stats.totalDonations;
    document.getElementById('statActive').textContent = stats.activeListings;
    document.getElementById('statCompleted').textContent = stats.completedDonations;
    document.getElementById('statDonors').textContent = stats.donorCount;
  } catch (err) {
    // stats are non-critical; fail silently on the home page
    console.warn(err.message);
  }
}

// ---------- Browse ----------
function crateCardHtml(donation) {
  const fresh = freshnessTag(donation.expiryDate);
  const user = Auth.getUser();
  const canClaim = Auth.isLoggedIn() && user.role === 'recipient' && donation.status === 'available';
  const thumbStyle = donation.imageUrl
    ? `style="background-image:url('${escapeHtml(donation.imageUrl)}')"`
    : '';

  let statusPill = '';
  if (donation.status === 'claimed') statusPill = `<span class="status-pill claimed">Claimed</span>`;
  if (donation.status === 'completed') statusPill = `<span class="status-pill completed">Completed</span>`;

  let actionHtml = '';
  if (canClaim) {
    actionHtml = `<button class="btn btn-primary btn-block" data-claim="${donation.id}">Claim this</button>`;
  } else if (!Auth.isLoggedIn()) {
    actionHtml = `<a href="#login" data-nav="login" class="btn btn-outline btn-block">Log in to claim</a>`;
  } else if (user.role === 'donor') {
    actionHtml = `<span class="badge available">Posted by ${donation.donorId === user.id ? 'you' : donation.donorName}</span>`;
  } else if (donation.status !== 'available') {
    actionHtml = `<span class="badge ${donation.status}">${donation.status}</span>`;
  }

  return `
    <article class="crate-card">
      ${statusPill}
      <div class="crate-thumb" ${thumbStyle}>${donation.imageUrl ? '' : CATEGORY_ICON[donation.category] || '🍽️'}</div>
      <div class="crate-body">
        <span class="crate-category">${escapeHtml(donation.category)}</span>
        <h3 class="crate-title">${escapeHtml(donation.title)}</h3>
        <p class="crate-desc">${escapeHtml(donation.description)}</p>
        <span class="freshness-tag ${fresh.cls}">${fresh.label} · expires ${formatDate(donation.expiryDate)}</span>
        <div class="crate-meta">
          <span>${donation.quantity} ${escapeHtml(donation.unit)}</span>
          <span>${escapeHtml(donation.pickupAddress)}</span>
        </div>
      </div>
      <div class="crate-footer">${actionHtml}</div>
    </article>
  `;
}

async function loadDonations() {
  const grid = document.getElementById('donationGrid');
  const empty = document.getElementById('browseEmpty');
  const search = document.getElementById('searchInput').value.trim();
  const category = document.getElementById('categoryFilter').value;

  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (category) params.set('category', category);
  const query = params.toString() ? `?${params.toString()}` : '';

  try {
    const { donations } = await Api.getDonations(query);
    if (!donations.length) {
      grid.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    grid.innerHTML = donations.map(crateCardHtml).join('');

    grid.querySelectorAll('[data-claim]').forEach((btn) => {
      btn.addEventListener('click', () => claimDonation(btn.dataset.claim));
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

document.getElementById('filterForm').addEventListener('submit', (e) => {
  e.preventDefault();
  loadDonations();
});

async function claimDonation(id) {
  try {
    await Api.claimDonation(id);
    showToast('Donation claimed! Check the pickup window and address.');
    loadDonations();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- Login ----------
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const errorEl = document.getElementById('loginError');
  errorEl.hidden = true;

  const payload = {
    email: form.email.value.trim(),
    password: form.password.value,
  };

  try {
    const { token, user } = await Api.login(payload);
    Auth.setSession(token, user);
    showToast(`Welcome back, ${user.name.split(' ')[0]}!`);
    form.reset();
    window.location.hash = '#dashboard';
    refreshNav();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.hidden = false;
  }
});

// ---------- Register ----------
document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const errorEl = document.getElementById('registerError');
  errorEl.hidden = true;

  const payload = {
    name: form.name.value.trim(),
    email: form.email.value.trim(),
    password: form.password.value,
    role: form.role.value,
    phone: form.phone.value.trim(),
    address: form.address.value.trim(),
  };

  try {
    const { token, user } = await Api.register(payload);
    Auth.setSession(token, user);
    showToast(`Account created. Welcome, ${user.name.split(' ')[0]}!`);
    form.reset();
    window.location.hash = '#dashboard';
    refreshNav();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.hidden = false;
  }
});

// ---------- Donor dashboard ----------
document.getElementById('postForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const errorEl = document.getElementById('postError');
  const successEl = document.getElementById('postSuccess');
  errorEl.hidden = true;
  successEl.hidden = true;

  const payload = {
    title: form.title.value.trim(),
    description: form.description.value.trim(),
    category: form.category.value,
    quantity: form.quantity.value,
    unit: form.unit.value.trim() || 'servings',
    expiryDate: form.expiryDate.value,
    pickupWindow: form.pickupWindow.value.trim(),
    pickupAddress: form.pickupAddress.value.trim(),
    imageUrl: form.imageUrl.value.trim(),
  };

  try {
    await Api.createDonation(payload);
    successEl.textContent = 'Donation posted! It is now visible to recipients.';
    successEl.hidden = false;
    form.reset();
    loadMyDonations();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.hidden = false;
  }
});

function myDonationItemHtml(d) {
  const fresh = freshnessTag(d.expiryDate);
  let actions = '';
  if (d.status === 'available') {
    actions = `<button class="btn btn-outline" data-cancel="${d.id}">Cancel</button>`;
  } else if (d.status === 'claimed') {
    actions = `<button class="btn btn-primary" data-complete="${d.id}">Mark picked up</button>`;
  }
  return `
    <div class="listing-item">
      <div class="listing-item-top">
        <h4>${escapeHtml(d.title)}</h4>
        <span class="badge ${d.status}">${d.status}</span>
      </div>
      <span class="freshness-tag ${fresh.cls}">${fresh.label}</span>
      <span>${d.quantity} ${escapeHtml(d.unit)} · ${escapeHtml(d.pickupAddress)}</span>
      ${d.claimedByName ? `<span>Claimed by ${escapeHtml(d.claimedByName)}</span>` : ''}
      <div class="listing-actions">${actions}</div>
    </div>
  `;
}

async function loadMyDonations() {
  const list = document.getElementById('myDonationsList');
  try {
    const { donations } = await Api.getMine();
    if (!donations.length) {
      list.innerHTML = `<p class="empty-state">You haven't posted anything yet. Use the form to share your first donation.</p>`;
      return;
    }
    list.innerHTML = donations.map(myDonationItemHtml).join('');

    list.querySelectorAll('[data-cancel]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          await Api.cancelDonation(btn.dataset.cancel);
          showToast('Donation cancelled.');
          loadMyDonations();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );
    list.querySelectorAll('[data-complete]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          await Api.completeDonation(btn.dataset.complete);
          showToast('Marked as picked up. Thank you for donating!');
          loadMyDonations();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- Recipient dashboard ----------
function myClaimItemHtml(d) {
  let actions = '';
  if (d.status === 'claimed') {
    actions = `<button class="btn btn-outline" data-unclaim="${d.id}">Release claim</button>`;
  }
  return `
    <div class="listing-item">
      <div class="listing-item-top">
        <h4>${escapeHtml(d.title)}</h4>
        <span class="badge ${d.status}">${d.status}</span>
      </div>
      <span>${d.quantity} ${escapeHtml(d.unit)} · from ${escapeHtml(d.donorName)}</span>
      <span>Pickup: ${escapeHtml(d.pickupAddress)} (${escapeHtml(d.pickupWindow || 'Flexible')})</span>
      <div class="listing-actions">${actions}</div>
    </div>
  `;
}

async function loadMyClaims() {
  const list = document.getElementById('myClaimsList');
  try {
    const { donations } = await Api.getClaimed();
    if (!donations.length) {
      list.innerHTML = `<p class="empty-state">You haven't claimed anything yet. <a href="#browse" data-nav="browse">Browse available food</a>.</p>`;
      return;
    }
    list.innerHTML = donations.map(myClaimItemHtml).join('');

    list.querySelectorAll('[data-unclaim]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          await Api.unclaimDonation(btn.dataset.unclaim);
          showToast('Claim released.');
          loadMyClaims();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// initial paint
refreshNav();
