const DATABASE_NAME = 'atlas-drift-explore-postcards';
const DATABASE_VERSION = 1;
const STORE_NAME = 'photos';
const CREATED_AT_INDEX = 'createdAt';

/** Persistent storage for the latest exploration postcards. */
export function createPostcardStore(limit = 24) {
  const maxPhotos = Number.isFinite(limit) ? Math.max(1, Math.floor(limit)) : 24;
  let databasePromise;

  function openDatabase() {
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB is unavailable'));
    }
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          const store = db.objectStoreNames.contains(STORE_NAME)
            ? request.transaction.objectStore(STORE_NAME)
            : db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          if (!store.indexNames.contains(CREATED_AT_INDEX)) {
            store.createIndex(CREATED_AT_INDEX, CREATED_AT_INDEX, { unique: false });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Unable to open postcard storage'));
        request.onblocked = () => reject(new Error('Opening postcard storage was blocked'));
      }).catch((error) => {
        databasePromise = null;
        throw error;
      });
    }
    return databasePromise;
  }

  function validPhoto(photo) {
    return Boolean(photo && typeof photo === 'object'
      && typeof photo.id === 'string' && /^postcard-\d+-\d+$/.test(photo.id)
      && typeof photo.dataUrl === 'string'
      && /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo.dataUrl)
      && typeof photo.title === 'string' && typeof photo.systemName === 'string'
      && Number.isFinite(photo.createdAt));
  }

  return {
    async load() {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();
        let photos = [];
        request.onsuccess = () => {
          photos = request.result.filter(validPhoto)
            .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
            .slice(0, maxPhotos);
        };
        tx.oncomplete = () => resolve(photos);
        tx.onerror = () => reject(tx.error || new Error('Unable to read postcards'));
        tx.onabort = () => reject(tx.error || new Error('Reading postcards was aborted'));
      });
    },

    async put(photo) {
      if (!validPhoto(photo)) throw new TypeError('Invalid postcard data');
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(photo);
        const countRequest = store.count();
        countRequest.onsuccess = () => {
          let excess = countRequest.result - maxPhotos;
          if (excess <= 0) return;
          const cursorRequest = store.index(CREATED_AT_INDEX).openKeyCursor();
          cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor || excess <= 0) return;
            store.delete(cursor.primaryKey);
            excess -= 1;
            cursor.continue();
          };
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Unable to save postcard'));
        tx.onabort = () => reject(tx.error || new Error('Saving postcard was aborted'));
      });
    },

    async remove(id) {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Unable to remove postcard'));
        tx.onabort = () => reject(tx.error || new Error('Removing postcard was aborted'));
      });
    },
  };
}
