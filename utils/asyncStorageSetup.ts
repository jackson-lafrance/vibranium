// Firebase Auth AsyncStorage setup for React Native
// This ensures AsyncStorage is available for Firebase Auth persistence

import AsyncStorage from '@react-native-async-storage/async-storage';

// Make AsyncStorage globally available for Firebase
if (typeof global !== 'undefined') {
  (global as any).AsyncStorage = AsyncStorage;
}

// For web environments, provide a fallback
if (typeof window !== 'undefined' && !(window as any).AsyncStorage) {
  (window as any).AsyncStorage = {
    getItem: (key: string) => Promise.resolve(localStorage.getItem(key)),
    setItem: (key: string, value: string) => Promise.resolve(localStorage.setItem(key, value)),
    removeItem: (key: string) => Promise.resolve(localStorage.removeItem(key)),
    clear: () => Promise.resolve(localStorage.clear()),
    getAllKeys: () => Promise.resolve(Object.keys(localStorage)),
    multiGet: (keys: string[]) => Promise.resolve(keys.map(key => [key, localStorage.getItem(key)])),
    multiSet: (keyValuePairs: [string, string][]) => {
      keyValuePairs.forEach(([key, value]) => localStorage.setItem(key, value));
      return Promise.resolve();
    },
    multiRemove: (keys: string[]) => {
      keys.forEach(key => localStorage.removeItem(key));
      return Promise.resolve();
    }
  };
}

// Additional setup for React Native environment
if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
  // Ensure AsyncStorage is available for Firebase to detect
  (global as any).AsyncStorage = AsyncStorage;
}

export default AsyncStorage;
