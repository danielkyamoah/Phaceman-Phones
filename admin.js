const defaults = [
  { name: 'iPhone 15 Pro', category: 'iPhone', price: 'GH₵ 8,499', image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=700&q=85' },
  { name: 'Apple Watch Series 9', category: 'Watch', price: 'GH₵ 5,299', image: 'https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?auto=format&fit=crop&w=700&q=85' },
  { name: 'AirPods Pro', category: 'AirPods', price: 'GH₵ 2,199', image: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=700&q=85' },
  { name: '20W USB-C Charger', category: 'Accessories', price: 'GH₵ 349', image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=700&q=85' }
];
let products = JSON.parse(localStorage.getItem('phacemanProducts') || 'null') || defaults;
async function loadOnlineProducts() {
  try {
    const response = await fetch('/api/products', { cache: 'no-store' });
    if (!response.ok) return;
    const result = await response.json();
    if (Array.isArray(result.products) && result.products.length > 0) {
      products = result.products;
      localStorage.setItem('phacemanProducts', JSON.stringify(products));
      render();
    }
  } catch (error) {
    console.error('Unable to load products:', error);
  }
}
loadOnlineProducts();
setInterval(loadOnlineProducts, 10000);
let orders = JSON.parse(localStorage.getItem('phacemanOrders') || '[]');
let loadingOrders = false;
const rows = document.getElementById('productRows');

function save() {
  localStorage.setItem('phacemanProducts', JSON.stringify(products));
  render();
}
function parsePrice(price) { const amount = Number(String(price).replace(/[^0-9.]/g, '')); return Number.isFinite(amount) ? amount : 0; }
function render() {
  document.getElementById('productCount').textContent = products.length;
  rows.innerHTML = products.map((p, i) => `<tr>
    <td><div class="product-cell"><img class="product-thumb" src="${escapeHtml(p.image || 'assets/flyer.png')}" alt=""><span>${escapeHtml(p.name)}</div></td>
    <td>${escapeHtml(p.category)}</td>
    <td><strong>${escapeHtml(p.price)}</strong></td>
    <td><span class="status">Active</span></td>
    <td><div class="product-row-actions"><button type="button" class="loan-edit-button" aria-label="Edit ${escapeHtml(p.name)}" onclick="editProduct(${i})">Edit</button><button type="button" class="delete-button" aria-label="Delete ${escapeHtml(p.name)}" onclick="removeProduct(${i})">×</button></div></td>
  </tr>`).join('');
  renderOrders();
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function normalizeSupabaseOrder(order) {
  return {
    id: order.id,
    name: order.product_name,
    category: order.category,
    price: order.price,
    status: order.status || 'New',
    date: order.created_at,
    customer: {
      name: order.customer_name,
      phone: order.customer_phone,
      location: order.customer_location
    }
  };
}

async function loadOnlineOrders() {
  if (loadingOrders) return;
  loadingOrders = true;

  try {
    const response = await fetch('/api/orders', { cache: 'no-store' });
    if (!response.ok) return;

    const result = await response.json();
    const onlineOrders = (result.orders || []).map(normalizeSupabaseOrder);
    orders = onlineOrders;
    localStorage.setItem('phacemanOrders', JSON.stringify(orders));
    renderOrders();
  } catch (error) {
    console.error('Unable to load online orders:', error);
  } finally {
    loadingOrders = false;
  }
}

function renderOrders() {
  const orderRows = document.getElementById('orderRows');
  document.getElementById('orderCount').textContent = orders.length;
  const revenue = orders.reduce((total, order) => total + parsePrice(order.price), 0);
  document.getElementById('revenueCount').textContent = `GH₵ ${revenue.toLocaleString()}`;
  orderRows.innerHTML = orders.map(order => {
    const customer = order.customer || {};
    const customerName = escapeHtml(customer.name || 'Not provided');
    const customerContact = [customer.phone, customer.location].filter(Boolean).map(escapeHtml).join('<br>') || 'Not provided';
    return `<tr>
      <td><strong>${customerName}</strong><br><small>${customerContact}</small></td>
      <td><strong>${escapeHtml(order.name)}</strong></td>
      <td>${escapeHtml(order.category)}</td>
      <td>${escapeHtml(order.price)}</td>
      <td><span class="status">${escapeHtml(order.status || 'New')}</span></td>
      <td>${escapeHtml(new Date(order.date).toLocaleString())}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="6">No orders yet.</td></tr>';
}
window.removeProduct = async (index) => {
  if (!confirm('Remove this product?')) return;
  const product = products[index];
  if (product?.id) {
    try {
      const response = await fetch(`/api/products?id=${encodeURIComponent(product.id)}`, { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Could not delete product.');
      }
    } catch (error) {
      alert(error.message);
      return;
    }
  }
  products.splice(index, 1);
  save();
  await loadOnlineProducts();
};
window.addEventListener('storage', (event) => {
  if (event.key === 'phacemanProducts') { products = JSON.parse(event.newValue || 'null') || defaults; render(); }
  if (event.key === 'phacemanOrders') { orders = JSON.parse(event.newValue || '[]'); renderOrders(); }
});
render();
loadOnlineOrders();
setInterval(loadOnlineOrders, 10000);

const modal = document.getElementById('modal');
const productForm = document.getElementById('productForm');

document.getElementById('openModal').onclick = () => {
  productForm.reset();
  productForm.elements.index.value = '-1';
  document.getElementById('productModalKind').textContent = 'NEW ITEM';
  document.getElementById('productModalTitle').textContent = 'Add a product';
  modal.classList.add('open');
};
window.editProduct = (index) => {
  const product = products[index];
  productForm.elements.index.value = index;
  productForm.elements.name.value = product.name;
  productForm.elements.category.value = product.category === 'Accessories' ? 'Laptops' : product.category;
  productForm.elements.condition.value = product.condition || '';
  productForm.elements.details.value = product.details || '';
  productForm.elements.price.value = product.price;
  document.getElementById('productModalKind').textContent = 'EDIT ITEM';
  document.getElementById('productModalTitle').textContent = 'Edit product';
  modal.classList.add('open');
};
document.getElementById('closeModal').onclick = () => modal.classList.remove('open');
modal.onclick = e => { if (e.target === modal) modal.classList.remove('open') };
productForm.onsubmit = async (event) => {
  event.preventEventDefault?.();
  event.preventDefault();

  const submitButton = event.currentTarget.querySelector('[type="submit"]');
  const data = new FormData(event.currentTarget);
  submitButton.disabled = true;
  submitButton.textContent = 'Uploading...';

  async function uploadFile(file, kind) {
    if (!file || file.size === 0) return '';

    const maxSize = kind === 'image' ? 20 * 1024 * 1024 : 20 * 1024 * 1024;
    if (file.size > maxSize) throw new Error(kind === 'image' ? 'Image must be 20 MB or smaller.' : 'Video must be 20 MB or smaller.');

    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });

    const response = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, fileName: file.name, mimeType: file.type, base64 })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not upload file.');
    return result.url;
  }

  try {
    const imageUrl = await uploadFile(data.get('imageFile'), 'image');
    const videoUrl = await uploadFile(data.get('videoFile'), 'video');
    const index = Number(data.get('index'));

    const payload = {
      name: String(data.get('name')).trim(),
      category: String(data.get('category')).trim(),
      price: String(data.get('price')).trim(),
      condition: String(data.get('condition') || '').trim(),
      details: String(data.get('details') || '').trim()
    };

    if (index >= 0) {
      const existing = products[index];
      payload.image = imageUrl || existing.image;
      payload.video = videoUrl || existing.video;

      if (existing.id) {
        const response = await fetch(`/api/products?id=${encodeURIComponent(existing.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || 'Could not update product.');
        }
      } else {
        products[index] = { ...existing, ...payload };
      }
    } else {
      payload.image = imageUrl || 'assets/flyer.png';
      payload.video = videoUrl;
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Could not add product.');
      }
    }
    await loadOnlineProducts();
    save();
    event.currentTarget.reset();
    modal.classList.remove('open');
  } catch (error) {
    alert(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Save product';
  }
};

document.getElementById('clearOrders').onclick = async () => {
  if (!confirm('Clear all orders?')) return;

  try {
    const response = await fetch('/api/orders', { method: 'DELETE', cache: 'no-store' });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      alert(result.error || `Could not clear online orders (status ${response.status}).`);
      return;
    }

    orders = [];
    localStorage.setItem('phacemanOrders', '[]');
    renderOrders();
  } catch (error) {
    console.error('Unable to clear online orders:', error);
    alert('Could not contact the server to clear online orders.');
  }
};

setInterval(() => {
  const storedProducts = JSON.parse(localStorage.getItem('phacemanProducts') || 'null') || defaults;
  if (JSON.stringify(products) !== JSON.stringify(storedProducts)) {
    products = storedProducts;
    render();
  }
}, 2000);

const loanDefaults = window.PHACEMAN_LOAN_DEFAULTS;

let loanPlans = JSON.parse(localStorage.getItem('phacemanLoanPlans') || 'null') || loanDefaults;
const loanPlanSelect = document.getElementById('loanPlanSelect');
const loanRows = document.getElementById('loanRows');
const loanModal = document.getElementById('loanModal');
const loanForm = document.getElementById('loanForm');

function renderLoans() {
  if (!loanRows || !loanPlanSelect) return;
  const plan = loanPlanSelect.value;
  loanRows.innerHTML = (loanPlans[plan] || []).map((row, index) => `
    <tr>
      <td><strong>${row[0]}</strong></td><td>${row[1]}</td><td>${row[2]}</td><td>${row[3]}</td>
      <td class="loan-row-actions">
        <button type="button" class="loan-edit-button" onclick="editLoan(${index})" aria-label="Edit ${row[0]}">Edit</button>
        <button type="button" class="delete-button" onclick="removeLoan(${index})" aria-label="Delete ${row[0]}">×</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="5">No loan plans in this category.</td></tr>';
}

function saveLoans() {
  localStorage.setItem('phacemanLoanPlans', JSON.stringify(loanPlans));
  renderLoans();
}

window.editLoan = (index) => {
  const row = loanPlans[loanPlanSelect.value][index];
  loanForm.elements.index.value = index;
  loanForm.elements.model.value = row[0];
  loanForm.elements.price.value = row[1];
  loanForm.elements.downpayment.value = row[2];
  loanForm.elements.payment.value = row[3];
  document.getElementById('loanModalTitle').textContent = 'Edit loan plan';
  loanModal.classList.add('open');
};

window.removeLoan = (index) => {
  if (!confirm('Remove this loan plan?')) return;
  loanPlans[loanPlanSelect.value].splice(index, 1);
  saveLoans();
};

loanPlanSelect?.addEventListener('change', renderLoans);
document.getElementById('openLoanModal')?.addEventListener('click', () => {
  loanForm.reset();
  loanForm.elements.index.value = '-1';
  document.getElementById('loanModalTitle').textContent = 'Add a loan plan';
  loanModal.classList.add('open');
});
document.getElementById('closeLoanModal')?.addEventListener('click', () => loanModal.classList.remove('open'));
loanModal?.addEventListener('click', (event) => { if (event.target === loanModal) loanModal.classList.remove('open'); });

loanForm?.addEventListener('submit', (event) => {
  event.preventEventDefault?.();
  event.preventDefault();
  const data = new FormData(loanForm);
  const plan = loanPlanSelect.value;
  const row = [data.get('model').trim(), data.get('price').trim(), data.get('downpayment').trim(), data.get('payment').trim()];
  const index = Number(data.get('index'));
  if (index >= 0) loanPlans[plan][index] = row;
  else loanPlans[plan].push(row);
  saveLoans();
  loanModal.classList.remove('open');
});

window.addEventListener('storage', (event) => {
  if (event.key === 'phacemanLoanPlans') {
    loanPlans = JSON.parse(event.newValue || 'null') || loanDefaults;
    renderLoans();
  }
});
renderLoans();

async function protectAdminPage() {
  try {
    const response = await fetch('/api/auth', { cache: 'no-store' });
    if (!response.ok) {
      window.location.replace('/admin-login.html');
      return false;
    }
    return true;
  } catch (_) {
    window.location.replace('/admin-login.html');
    return false;
  }
}

protectAdminPage().then((authenticated) => {
  if (!authenticated) {
    document.body.style.display = 'none';
  }
});

document.getElementById('adminLogout')?.addEventListener('click', async () => {
  await fetch('/api/auth', { method: 'DELETE' });
  window.location.replace('/admin-login.html');
});

const adminSidebar = document.querySelector('.sidebar');
const adminMenuToggle = document.querySelector('.admin-menu-toggle');

function closeAdminMenu() {
  adminSidebar?.classList.remove('menu-open');
  adminMenuToggle?.setAttribute('aria-expanded', 'false');
  adminMenuToggle?.setAttribute('aria-label', 'Open navigation menu');
}

adminMenuToggle?.addEventListener('click', () => {
  const open = adminSidebar.classList.toggle('menu-open');
  adminMenuToggle.setAttribute('aria-expanded', String(open));
  adminMenuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
});

adminSidebar?.querySelectorAll('nav a').forEach((link) => {
  link.addEventListener('click', closeAdminMenu);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeAdminMenu();
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 760) closeAdminMenu();
});

function updateAdminGreeting() {
  const greeting = document.getElementById('adminGreeting');
  if (!greeting) return;

  const hour = new Date().getHours();
  let timeGreeting = 'Good evening';

  if (hour >= 5 && hour < 12) {
    timeGreeting = 'Good morning';
  } else if (hour >= 12 && hour < 17) {
    timeGreeting = 'Good afternoon';
  }

  greeting.textContent = `${timeGreeting}, Manager`;
}

updateAdminGreeting();
setInterval(updateAdminGreeting, 60 * 1000);
