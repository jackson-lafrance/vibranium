# Vibranium

A minimal React Native app built with Expo.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Strava Integration (Required):**
   - See [STRAVA_SETUP.md](./STRAVA_SETUP.md) for detailed setup instructions
   - You'll need to create a Strava app and configure your `.env` file

3. **Start the app:**
   ```bash
   npx expo start
   ```

4. **Open the app:**
   - Scan QR code with Expo Go app
   - Press `w` for web
   - Press `i` for iOS simulator
   - Press `a` for Android emulator

## What's Included

- Expo SDK 51
- React Native with TypeScript
- Expo Router for navigation
- Firebase integration for workout sessions
- Strava API integration for automatic activity import
- Strength training workout tracker

## Features

- **Workout Tracking**: Record strength training sessions with exercises, sets, reps, and weights
- **Strava Integration**: Connect your Strava account to automatically import activities
- **Dashboard**: View workout statistics and recent sessions
- **Profile Management**: Connect/disconnect Strava and view sync status

---

Built with Expo and React Native.