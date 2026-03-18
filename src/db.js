// 本地数据库（localStorage）
const DB_KEY = 'home_storage_items';
const SPACES_KEY = 'home_storage_spaces';

const DEFAULT_SPACES = [
  { id: 'kitchen', name: '厨房', icon: '🍳' },
  { id: 'wardrobe', name: '衣柜', icon: '👗' },
  { id: 'living', name: '客厅', icon: '🛋️' },
  { id: 'bedroom', name: '卧室', icon: '🛏️' },
  { id: 'bathroom', name: '卫生间', icon: '🚿' },
  { id: 'storage', name: '储物间', icon: '📦' },
];

export const db = {
  getItems() {
    try {
      return JSON.parse(localStorage.getItem(DB_KEY) || '[]');
    } catch { return []; }
  },

  saveItems(items) {
    localStorage.setItem(DB_KEY, JSON.stringify(items));
  },

  addItem(item) {
    const items = this.getItems();
    item.id = Date.now().toString();
    item.createdAt = new Date().toISOString();
    items.push(item);
    this.saveItems(items);
    return item;
  },

  updateItem(id, data) {
    const items = this.getItems();
    const idx = items.findIndex(i => i.id === id);
    if (idx !== -1) {
      items[idx] = { ...items[idx], ...data };
      this.saveItems(items);
      return items[idx];
    }
  },

  deleteItem(id) {
    const items = this.getItems().filter(i => i.id !== id);
    this.saveItems(items);
  },

  getSpaces() {
    try {
      const saved = JSON.parse(localStorage.getItem(SPACES_KEY));
      return saved || DEFAULT_SPACES;
    } catch { return DEFAULT_SPACES; }
  },

  addSpace(space) {
    const spaces = this.getSpaces();
    space.id = 'space_' + Date.now();
    spaces.push(space);
    localStorage.setItem(SPACES_KEY, JSON.stringify(spaces));
    return space;
  },

  deleteSpace(id) {
    const spaces = this.getSpaces().filter(s => s.id !== id);
    localStorage.setItem(SPACES_KEY, JSON.stringify(spaces));
  }
};

export const CATEGORIES = ['食品', '衣物', '电器', '药品', '文具', '工具', '清洁', '其他'];

export function getExpiryStatus(expiryDate) {
  if (!expiryDate) return null;
  const now = new Date();
  const exp = new Date(expiryDate);
  const days = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: '已过期', type: 'danger', days };
  if (days <= 7) return { label: `${days}天后到期`, type: 'danger', days };
  if (days <= 30) return { label: `${days}天后到期`, type: 'warn', days };
  return { label: `${days}天后到期`, type: 'ok', days };
}
