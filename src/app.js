import { db, CATEGORIES, getExpiryStatus } from './db.js';

// ── State ──────────────────────────────────────────────
let currentPage = 'items';
let filterSpace = 'all';
let filterCategory = 'all';
let searchQuery = '';
let editingItem = null;
let pendingPhoto = null;

// ── Init ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  showPage('items');
  setupFab();
  setupModal();
  checkReminders();
});

// ── Navigation ─────────────────────────────────────────
function renderNav() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      showPage(btn.dataset.page);
    });
  });
}

function showPage(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.querySelector(`.nav-item[data-page="${page}"]`).classList.add('active');

  const fab = document.getElementById('fab');
  fab.style.display = (page === 'items' || page === 'spaces') ? 'flex' : 'none';

  if (page === 'items') renderItems();
  if (page === 'spaces') renderSpaces();
  if (page === 'reminders') renderReminders();
}

// ── Items Page ─────────────────────────────────────────
function renderItems() {
  const spaces = db.getSpaces();
  renderSpaceChips(spaces);
  renderCategoryChips();
  renderItemList();
}

function renderSpaceChips(spaces) {
  const container = document.getElementById('space-chips');
  container.innerHTML = `<button class="chip ${filterSpace === 'all' ? 'active' : ''}" data-val="all">全部</button>`;
  spaces.forEach(s => {
    container.innerHTML += `<button class="chip ${filterSpace === s.id ? 'active' : ''}" data-val="${s.id}">${s.icon} ${s.name}</button>`;
  });
  container.querySelectorAll('.chip').forEach(c => {
    c.addEventListener('click', () => { filterSpace = c.dataset.val; renderItemList(); renderSpaceChips(spaces); });
  });
}

function renderCategoryChips() {
  const container = document.getElementById('category-chips');
  container.innerHTML = `<button class="chip ${filterCategory === 'all' ? 'active' : ''}" data-val="all">全部</button>`;
  CATEGORIES.forEach(cat => {
    container.innerHTML += `<button class="chip ${filterCategory === cat ? 'active' : ''}" data-val="${cat}">${cat}</button>`;
  });
  container.querySelectorAll('.chip').forEach(c => {
    c.addEventListener('click', () => { filterCategory = c.dataset.val; renderItemList(); renderCategoryChips(); });
  });
}

function renderItemList() {
  const items = db.getItems().filter(item => {
    const matchSpace = filterSpace === 'all' || item.spaceId === filterSpace;
    const matchCat = filterCategory === 'all' || item.category === filterCategory;
    const matchSearch = !searchQuery || item.name.includes(searchQuery) || (item.location || '').includes(searchQuery);
    return matchSpace && matchCat && matchSearch;
  });

  const container = document.getElementById('item-list');
  if (items.length === 0) {
    container.innerHTML = `<div class="empty"><div class="empty-icon">📦</div><p>还没有物品，点击 + 添加</p></div>`;
    return;
  }

  const spaces = db.getSpaces();
  container.innerHTML = items.map(item => {
    const space = spaces.find(s => s.id === item.spaceId);
    const expiry = getExpiryStatus(item.expiryDate);
    const thumb = item.photo
      ? `<div class="item-thumb"><img src="${item.photo}" alt=""></div>`
      : `<div class="item-thumb">${getCategoryIcon(item.category)}</div>`;

    let expiryBadge = '';
    if (expiry) {
      expiryBadge = `<span class="badge badge-${expiry.type}">${expiry.label}</span>`;
    }

    return `
      <div class="item-card" data-id="${item.id}">
        ${thumb}
        <div class="item-info">
          <div class="item-name">${item.name}</div>
          <div class="item-meta">
            ${space ? `<span>${space.icon} ${space.name}</span>` : ''}
            ${item.location ? `<span>📍 ${item.location}</span>` : ''}
            ${item.category ? `<span>🏷️ ${item.category}</span>` : ''}
            ${item.quantity ? `<span>🔢 ${item.quantity}</span>` : ''}
          </div>
          ${expiryBadge}
        </div>
      </div>`;
  }).join('');

  container.querySelectorAll('.item-card').forEach(card => {
    card.addEventListener('click', () => openDetail(card.dataset.id));
  });
}

function getCategoryIcon(cat) {
  const map = { '食品': '🍎', '衣物': '👕', '电器': '💡', '药品': '💊', '文具': '✏️', '工具': '🔧', '清洁': '🧹', '其他': '📦' };
  return map[cat] || '📦';
}

// ── Spaces Page ────────────────────────────────────────
function renderSpaces() {
  const spaces = db.getSpaces();
  const items = db.getItems();
  const container = document.getElementById('space-grid');

  container.innerHTML = spaces.map(s => {
    const count = items.filter(i => i.spaceId === s.id).length;
    return `
      <div class="space-card" data-id="${s.id}">
        <div class="space-icon">${s.icon}</div>
        <div class="space-name">${s.name}</div>
        <div class="space-count">${count} 件物品</div>
      </div>`;
  }).join('');

  container.querySelectorAll('.space-card').forEach(card => {
    card.addEventListener('click', () => {
      filterSpace = card.dataset.id;
      showPage('items');
    });
  });
}

// ── Reminders Page ─────────────────────────────────────
function renderReminders() {
  const items = db.getItems();
  const expired = [], soon = [], idle = [];

  items.forEach(item => {
    const exp = getExpiryStatus(item.expiryDate);
    if (exp) {
      if (exp.type === 'danger') expired.push({ item, exp });
      else if (exp.type === 'warn') soon.push({ item, exp });
    }
    // 闲置：超过180天未更新
    const created = new Date(item.createdAt);
    const daysSince = Math.floor((Date.now() - created) / (1000 * 60 * 60 * 24));
    if (daysSince > 180 && !item.expiryDate) idle.push({ item, daysSince });
  });

  const container = document.getElementById('reminder-list');
  let html = '';

  if (expired.length) {
    html += `<div class="section-title">⚠️ 已过期 / 即将到期</div>`;
    html += expired.map(({ item, exp }) => reminderCard(item, exp, 'danger')).join('');
  }
  if (soon.length) {
    html += `<div class="section-title" style="margin-top:16px">⏰ 30天内到期</div>`;
    html += soon.map(({ item, exp }) => reminderCard(item, exp, 'warn')).join('');
  }
  if (idle.length) {
    html += `<div class="section-title" style="margin-top:16px">💤 长期闲置（超过180天）</div>`;
    html += idle.map(({ item, daysSince }) => reminderCard(item, { label: `已存放 ${daysSince} 天`, type: 'warn' }, 'warn')).join('');
  }

  if (!html) {
    html = `<div class="empty"><div class="empty-icon">✅</div><p>没有需要处理的提醒</p></div>`;
  }

  container.innerHTML = html;
  container.querySelectorAll('.item-card').forEach(card => {
    card.addEventListener('click', () => openDetail(card.dataset.id));
  });
}

function reminderCard(item, exp, type) {
  const thumb = item.photo
    ? `<div class="item-thumb"><img src="${item.photo}" alt=""></div>`
    : `<div class="item-thumb">${getCategoryIcon(item.category)}</div>`;
  return `
    <div class="item-card" data-id="${item.id}" style="margin-bottom:10px">
      ${thumb}
      <div class="item-info">
        <div class="item-name">${item.name}</div>
        <div class="item-meta"><span>📍 ${item.location || '未设置位置'}</span></div>
        <span class="badge badge-${type}">${exp.label}</span>
      </div>
    </div>`;
}

function checkReminders() {
  const items = db.getItems();
  let urgentCount = 0;
  items.forEach(item => {
    const exp = getExpiryStatus(item.expiryDate);
    if (exp && exp.type === 'danger') urgentCount++;
  });
  const badge = document.getElementById('reminder-badge');
  if (urgentCount > 0) {
    badge.textContent = urgentCount;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

// ── FAB & Modal ────────────────────────────────────────
function setupFab() {
  document.getElementById('fab').addEventListener('click', () => {
    if (currentPage === 'spaces') {
      openSpaceModal();
    } else {
      openItemModal(null);
    }
  });
}

function setupModal() {
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal('modal-overlay');
  });
  document.getElementById('detail-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal('detail-overlay');
  });
  document.getElementById('space-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal('space-overlay');
  });
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ── Item Modal ─────────────────────────────────────────
function openItemModal(itemId) {
  editingItem = itemId ? db.getItems().find(i => i.id === itemId) : null;
  pendingPhoto = editingItem?.photo || null;

  const spaces = db.getSpaces();
  const spaceOptions = spaces.map(s => `<option value="${s.id}" ${editingItem?.spaceId === s.id ? 'selected' : ''}>${s.icon} ${s.name}</option>`).join('');
  const catOptions = CATEGORIES.map(c => `<option value="${c}" ${editingItem?.category === c ? 'selected' : ''}>${c}</option>`).join('');

  document.getElementById('modal-title').textContent = editingItem ? '编辑物品' : '添加物品';
  document.getElementById('item-form').innerHTML = `
    <div class="form-group">
      <label class="form-label">照片</label>
      <div class="photo-picker" id="photo-picker">
        ${pendingPhoto ? `<img src="${pendingPhoto}" id="photo-preview">` : '<span style="font-size:28px">📷</span><span>点击添加照片</span>'}
        <input type="file" id="photo-input" accept="image/*">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">物品名称 *</label>
      <input class="form-input" id="f-name" placeholder="例：洗衣液" value="${editingItem?.name || ''}">
    </div>
    <div class="form-group">
      <label class="form-label">分类</label>
      <select class="form-select" id="f-category">
        <option value="">请选择</option>${catOptions}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">存放空间</label>
      <select class="form-select" id="f-space">
        <option value="">请选择</option>${spaceOptions}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">具体位置</label>
      <input class="form-input" id="f-location" placeholder="例：第二层左侧" value="${editingItem?.location || ''}">
    </div>
    <div class="form-group">
      <label class="form-label">数量</label>
      <input class="form-input" id="f-quantity" placeholder="例：2瓶" value="${editingItem?.quantity || ''}">
    </div>
    <div class="form-group">
      <label class="form-label">保质期</label>
      <input class="form-input" type="date" id="f-expiry" value="${editingItem?.expiryDate || ''}">
    </div>
    <div class="form-group">
      <label class="form-label">备注</label>
      <textarea class="form-textarea" id="f-note" placeholder="其他信息...">${editingItem?.note || ''}</textarea>
    </div>
    <button class="btn btn-primary" id="save-item-btn">${editingItem ? '保存修改' : '添加物品'}</button>
  `;

  // Photo picker
  const picker = document.getElementById('photo-picker');
  const photoInput = document.getElementById('photo-input');

  picker.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    photoInput.click();
  });

  photoInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      pendingPhoto = ev.target.result;
      // 更新预览但保留 input，不替换整个 picker
      picker.style.padding = '0';
      picker.style.border = 'none';
      let preview = picker.querySelector('img#photo-preview');
      if (!preview) {
        preview = document.createElement('img');
        preview.id = 'photo-preview';
        picker.innerHTML = '';
        picker.appendChild(preview);
        picker.appendChild(photoInput);
      }
      preview.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('save-item-btn').addEventListener('click', saveItem);
  document.getElementById('modal-overlay').classList.add('open');
}

function saveItem() {
  const name = document.getElementById('f-name').value.trim();
  if (!name) { showToast('请输入物品名称'); return; }

  const data = {
    name,
    category: document.getElementById('f-category').value,
    spaceId: document.getElementById('f-space').value,
    location: document.getElementById('f-location').value.trim(),
    quantity: document.getElementById('f-quantity').value.trim(),
    expiryDate: document.getElementById('f-expiry').value,
    note: document.getElementById('f-note').value.trim(),
    photo: pendingPhoto,
  };

  if (editingItem) {
    db.updateItem(editingItem.id, data);
    showToast('已保存修改');
  } else {
    db.addItem(data);
    showToast('物品已添加');
  }

  closeModal('modal-overlay');
  renderItems();
  checkReminders();
}

// ── Detail Modal ───────────────────────────────────────
function openDetail(itemId) {
  const item = db.getItems().find(i => i.id === itemId);
  if (!item) return;

  const spaces = db.getSpaces();
  const space = spaces.find(s => s.id === item.spaceId);
  const expiry = getExpiryStatus(item.expiryDate);

  const photoEl = item.photo
    ? `<div class="detail-photo"><img src="${item.photo}" alt=""></div>`
    : `<div class="detail-photo">${getCategoryIcon(item.category)}</div>`;

  document.getElementById('detail-content').innerHTML = `
    ${photoEl}
    <div class="detail-row"><span class="detail-key">名称</span><span class="detail-val">${item.name}</span></div>
    <div class="detail-row"><span class="detail-key">分类</span><span class="detail-val">${item.category || '未设置'}</span></div>
    <div class="detail-row"><span class="detail-key">空间</span><span class="detail-val">${space ? space.icon + ' ' + space.name : '未设置'}</span></div>
    <div class="detail-row"><span class="detail-key">位置</span><span class="detail-val">${item.location || '未设置'}</span></div>
    <div class="detail-row"><span class="detail-key">数量</span><span class="detail-val">${item.quantity || '未设置'}</span></div>
    <div class="detail-row"><span class="detail-key">保质期</span><span class="detail-val">${item.expiryDate || '未设置'}${expiry ? ' <span class="badge badge-' + expiry.type + '">' + expiry.label + '</span>' : ''}</span></div>
    ${item.note ? `<div class="detail-row"><span class="detail-key">备注</span><span class="detail-val">${item.note}</span></div>` : ''}
    <div class="detail-row"><span class="detail-key">录入时间</span><span class="detail-val">${new Date(item.createdAt).toLocaleDateString('zh-CN')}</span></div>
    <button class="btn btn-primary" id="edit-btn">编辑</button>
    <button class="btn btn-danger" id="delete-btn">删除</button>
  `;

  document.getElementById('edit-btn').addEventListener('click', () => {
    closeModal('detail-overlay');
    openItemModal(itemId);
  });
  document.getElementById('delete-btn').addEventListener('click', () => {
    if (confirm(`确定删除「${item.name}」？`)) {
      db.deleteItem(itemId);
      closeModal('detail-overlay');
      renderItems();
      checkReminders();
      showToast('已删除');
    }
  });

  document.getElementById('detail-overlay').classList.add('open');
}

// ── Space Modal ────────────────────────────────────────
function openSpaceModal() {
  document.getElementById('space-overlay').classList.add('open');
  document.getElementById('save-space-btn').onclick = () => {
    const name = document.getElementById('s-name').value.trim();
    const icon = document.getElementById('s-icon').value.trim() || '📦';
    if (!name) { showToast('请输入空间名称'); return; }
    db.addSpace({ name, icon });
    closeModal('space-overlay');
    renderSpaces();
    showToast('空间已添加');
    document.getElementById('s-name').value = '';
    document.getElementById('s-icon').value = '';
  };
}

// ── Search ─────────────────────────────────────────────
document.getElementById('search-input').addEventListener('input', e => {
  searchQuery = e.target.value.trim();
  renderItemList();
});

// ── Toast ──────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}
