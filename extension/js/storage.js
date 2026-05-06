// IndexedDB wrapper for exam reports.
// Object store: exams { id (auto), startedAt, finishedAt, sections: [...], totals: {...} }

(function (global) {
  const DB_NAME = 'goethe-a1-mock';
  const DB_VERSION = 1;
  const STORE = 'exams';

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const os = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
          os.createIndex('startedAt', 'startedAt');
          os.createIndex('kind', 'kind');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function tx(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const store = t.objectStore(STORE);
      let result;
      Promise.resolve(fn(store)).then((r) => { result = r; }).catch(reject);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  async function saveExam(record) {
    return tx('readwrite', (store) => new Promise((resolve, reject) => {
      const req = store.add(record);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }

  async function listExams() {
    return tx('readonly', (store) => new Promise((resolve, reject) => {
      const req = store.index('startedAt').openCursor(null, 'prev');
      const out = [];
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) { out.push(cur.value); cur.continue(); } else { resolve(out); }
      };
      req.onerror = () => reject(req.error);
    }));
  }

  async function getExam(id) {
    return tx('readonly', (store) => new Promise((resolve, reject) => {
      const req = store.get(Number(id));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }

  async function deleteExam(id) {
    return tx('readwrite', (store) => new Promise((resolve, reject) => {
      const req = store.delete(Number(id));
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    }));
  }

  global.Storage = { saveExam, listExams, getExam, deleteExam };
})(window);
