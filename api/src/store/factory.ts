import { DynamoStore } from './dynamo.js';
import { MemoryStore } from './memory.js';
import { Store } from './types.js';

let singleton: Store | null = null;

export function getStore(): Store {
  if (singleton) return singleton;
  const mode = (process.env.STORE_MODE || 'memory').toLowerCase();
  if (mode === 'dynamo' && process.env.TABLE_NAME) {
    singleton = new DynamoStore(process.env.TABLE_NAME, process.env.AWS_REGION);
  } else {
    singleton = new MemoryStore();
  }
  return singleton;
}

export function resetStoreForTests(store: Store): void {
  singleton = store;
}
