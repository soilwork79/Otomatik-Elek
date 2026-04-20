const DB_NAME = 'certfill-preview-db';
const STORE_NAME = 'previews';
const stateEl = document.getElementById('state');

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

async function init() {
  const params = new URLSearchParams(window.location.search);
  const certificateNo = (params.get('cert') || '').trim();
  const loadedAt = (params.get('loadedAt') || '').trim();

  if (!certificateNo || !loadedAt) {
    stateEl.textContent = 'Önizleme bilgisi eksik.';
    return;
  }

  try {
    const record = await getPreview(`${loadedAt}:${certificateNo}`);
    if (!record?.bytes?.length) {
      stateEl.textContent = 'Bu sertifika için PDF önizleme bulunamadı.';
      return;
    }

    const blob = new Blob([new Uint8Array(record.bytes)], { type: record.mimeType || 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);
    const frame = document.createElement('iframe');
    frame.src = `${blobUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`;
    frame.addEventListener('load', () => {
      stateEl.remove();
    }, { once: true });
    document.body.appendChild(frame);
  } catch (error) {
    stateEl.textContent = 'Önizleme açılamadı.';
  }
}

init();
