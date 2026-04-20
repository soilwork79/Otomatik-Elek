const DB_NAME = 'certfill-preview-db';
const STORE_NAME = 'previews';

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function clearPreviews() {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
    tx.objectStore(STORE_NAME).clear();
  });
}

async function putPreview(record) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
    tx.objectStore(STORE_NAME).put(record);
  });
}

async function getPreview(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => {
      const result = request.result || null;
      db.close();
      resolve(result);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  (async () => {
    if (message.type === 'certfill:clearPreviews') {
      await clearPreviews();
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'certfill:storePreview') {
      await putPreview({
        key: `${message.loadedAt}:${message.certificateNo}`,
        certificateNo: message.certificateNo,
        loadedAt: message.loadedAt,
        mimeType: message.mimeType || 'application/pdf',
        fileName: message.fileName || '',
        bytes: message.bytes
      });
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'certfill:getPreview') {
      const record = await getPreview(`${message.loadedAt}:${message.certificateNo}`);
      if (!record) {
        sendResponse({ ok: false });
        return;
      }
      sendResponse({
        ok: true,
        mimeType: record.mimeType,
        fileName: record.fileName,
        bytes: record.bytes
      });
    }
  })().catch((error) => {
    sendResponse({ ok: false, error: error?.message || String(error) });
  });

  return true;
});
