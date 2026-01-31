/* ========================================
   MAP Supplies - Database Service (IndexedDB)
   نظام قاعدة بيانات احترافي لتخزين البيانات محلياً (نسخة مستقرة)
   ======================================== */

class MapDatabase {
    constructor() {
        this.dbName = 'MAP_Supplies_DB';
        this.dbVersion = 1;
        this.db = null;
    }

    async init() {
        return new Promise((resolve) => {
            try {
                const request = indexedDB.open(this.dbName, this.dbVersion);

                request.onerror = (event) => {
                    console.warn("Local DB warning: " + event.target.errorCode);
                    resolve(null); // السماح للموقع بالعمل حتى لو فشلت القاعدة المحلية
                };

                request.onsuccess = (event) => {
                    this.db = event.target.result;
                    console.log("Local Database initialized ✅");
                    // محاولة المهاجرة بعد النجاح وليس أثناء التحديث
                    this.migrateFromLocalStorage();
                    resolve(this.db);
                };

                request.onupgradeneeded = (event) => {
                    const db = event.target.result;

                    // إنشاء مخازن البيانات (Tables)
                    const stores = ['customers', 'orders', 'quotes', 'supervisors', 'notifications', 'settings'];
                    stores.forEach(store => {
                        if (!db.objectStoreNames.contains(store)) {
                            if (store === 'settings') {
                                db.createObjectStore(store, { keyPath: 'key' });
                            } else {
                                db.createObjectStore(store, { keyPath: 'id' });
                            }
                        }
                    });
                    console.log("Local Database stores created ✅");
                };
            } catch (e) {
                console.error("Critical Local DB Error:", e);
                resolve(null);
            }
        });
    }

    migrateFromLocalStorage() {
        if (!this.db) return;

        const keys = {
            'admin_customers': 'customers',
            'admin_orders': 'orders',
            'admin_quotes': 'quotes',
            'admin_supervisors': 'supervisors',
            'admin_notifications': 'notifications'
        };

        try {
            // تنفيذ المهاجرة لكل جدول على حدة لتجنب تعارض الـ Transaction
            Object.entries(keys).forEach(([lsKey, storeName]) => {
                const dataRaw = localStorage.getItem(lsKey);
                if (!dataRaw) return;

                const data = JSON.parse(dataRaw);
                const transaction = this.db.transaction(storeName, 'readwrite');
                const store = transaction.objectStore(storeName);

                data.forEach(item => {
                    if (item.id) store.put(item);
                });
            });
            console.log("Migration from LocalStorage finished ✅");
        } catch (e) {
            console.warn("Migration skipped or failed:", e);
        }
    }

    async getAll(storeName) {
        if (!this.db) return [];
        return new Promise((resolve) => {
            try {
                const transaction = this.db.transaction(storeName, 'readonly');
                const store = transaction.objectStore(storeName);
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => resolve([]);
            } catch (e) { resolve([]); }
        });
    }

    async save(storeName, data) {
        if (!this.db) return false;
        return new Promise((resolve) => {
            try {
                const transaction = this.db.transaction(storeName, 'readwrite');
                const store = transaction.objectStore(storeName);
                const request = store.put(data);
                request.onsuccess = () => resolve(true);
                request.onerror = () => resolve(false);
            } catch (e) { resolve(false); }
        });
    }

    async delete(storeName, id) {
        if (!this.db) return false;
        return new Promise((resolve) => {
            try {
                const transaction = this.db.transaction(storeName, 'readwrite');
                const store = transaction.objectStore(storeName);
                const request = store.delete(id);
                request.onsuccess = () => resolve(true);
                request.onerror = () => resolve(false);
            } catch (e) { resolve(false); }
        });
    }

    async getSetting(key) {
        if (!this.db) return null;
        try {
            const transaction = this.db.transaction('settings', 'readonly');
            const store = transaction.objectStore('settings');
            const request = store.get(key);
            return new Promise((resolve) => {
                request.onsuccess = () => resolve(request.result ? request.result.value : null);
                request.onerror = () => resolve(null);
            });
        } catch (e) { return null; }
    }

    async setSetting(key, value) {
        return this.save('settings', { key, value });
    }
}

const MAP_DB = new MapDatabase();
window.MAP_DB = MAP_DB;
