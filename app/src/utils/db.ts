export interface Todo {
  id: string;
  text: string;
  is_completed: boolean;
  priority: "high" | "medium" | "low";
  due_time: string;
  tag: string;
  user_id?: string;
  created_at?: string;
}

export interface CustomTag {
  id?: string;
  label: string;
  color: string;
}

const DB_NAME = "JustDoItGuestDB";
const DB_VERSION = 3;

let dbInstance: IDBDatabase | null = null;
let dbPromise: Promise<IDBDatabase> | null = null;

export function initDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("todos")) {
        db.createObjectStore("todos", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("tags")) {
        db.createObjectStore("tags", { keyPath: "label" });
      }
    };
  });

  return dbPromise;
}

export function getGuestTodos(): Promise<Todo[]> {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("todos", "readonly");
      const store = transaction.objectStore("todos");
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  });
}

export function saveGuestTodos(todos: Todo[]): Promise<void> {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("todos", "readwrite");
      const store = transaction.objectStore("todos");
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(new Error("Transaction aborted"));

      store.clear();
      todos.forEach((todo) => {
        store.put(todo);
      });
    });
  });
}

export function getGuestTags(): Promise<CustomTag[]> {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("tags", "readonly");
      const store = transaction.objectStore("tags");
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  });
}

export function saveGuestTags(tags: CustomTag[]): Promise<void> {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("tags", "readwrite");
      const store = transaction.objectStore("tags");
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(new Error("Transaction aborted"));

      store.clear();
      tags.forEach((tag) => {
        store.put(tag);
      });
    });
  });
}
