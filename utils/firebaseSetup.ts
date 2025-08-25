// Setup AsyncStorage for Firebase Auth persistence
import AsyncStorage from '@react-native-async-storage/async-storage';

// Make AsyncStorage available globally for Firebase
if (typeof global !== 'undefined') {
  global.AsyncStorage = AsyncStorage;
}

export default AsyncStorage;
