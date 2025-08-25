# Firebase Setup Instructions

## Required Firestore Index

To enable proper workout session queries, you need to create a composite index in Firestore.

### Steps to Create the Index:

1. Go to the [Firebase Console](https://console.firebase.google.com)
2. Select your project: `vibranium-2a4cd`
3. Navigate to **Firestore Database** > **Indexes**
4. Click **Create Index**
5. Configure the index:
   - **Collection ID**: `workoutSessions`
   - **Fields**:
     - `userId` → Ascending
     - `completedAt` → Descending
   - **Query scopes**: Collection

### Alternative: Use the Auto-Generated Link

When you see the Firestore index error in the console, click the provided link to automatically create the index with the correct configuration.

The error message will contain a link like:
```
https://console.firebase.google.com/v1/r/project/vibranium-2a4cd/firestore/indexes?create_composite=...
```

### After Creating the Index

1. Wait 1-2 minutes for the index to build
2. Update `workoutSessionService.ts` to use `orderBy('completedAt', 'desc')` in the query
3. Remove the JavaScript sorting fallback

## Current Status

✅ AsyncStorage configured for Firebase Auth persistence  
🔄 Firestore index pending creation (temporary JavaScript sorting in place)  
✅ Workout session saving and dashboard display working  

## Note

The app currently works without the index by sorting results in JavaScript. Creating the index will improve performance and enable server-side sorting.
