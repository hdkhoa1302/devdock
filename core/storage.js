const storage = (() => {
  const db = new Promise((resolve, reject) => {
    const req = indexedDB.open("DevDockDB", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("data");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  async function access(key, value, write) {
    const database = await db;
    return new Promise((resolve, reject) => {
      const tx = database.transaction("data", write ? "readwrite" : "readonly"),
        store = tx.objectStore("data");
      const scoped = new URL(".", location.href).pathname + ":" + key;
      const req = write ? store.put(value, scoped) : store.get(scoped);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  return { get: (key) => access(key), set: (key, v) => access(key, v, true) };
})();
