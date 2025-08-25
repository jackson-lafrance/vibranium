import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../firebase.config';
import { userService } from './userService';

// Strava API configuration
const STRAVA_CLIENT_ID = process.env.EXPO_PUBLIC_STRAVA_CLIENT_ID || 'your_strava_client_id';
const STRAVA_CLIENT_SECRET = process.env.EXPO_PUBLIC_STRAVA_CLIENT_SECRET || 'your_strava_client_secret';

// Try using Expo's auth proxy for better compatibility
const STRAVA_REDIRECT_URI = AuthSession.makeRedirectUri({
  preferLocalhost: true
});

const STRAVA_BASE_URL = 'https://www.strava.com/api/v3';
const STRAVA_AUTH_URL = 'https://www.strava.com/oauth/authorize';
const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token';

WebBrowser.maybeCompleteAuthSession();

export interface StravaTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  athleteId: string;
}

export interface StravaActivity {
  name: string;
  type: 'Workout';
  start_date_local: string;
  elapsed_time: number; // in seconds
  description?: string;
  trainer?: boolean;
}

// Strava API activity response interface
export interface StravaApiActivity {
  id: number;
  name: string;
  description?: string; // Activity description
  distance: number; // in meters
  moving_time: number; // in seconds
  elapsed_time: number; // in seconds
  total_elevation_gain: number; // in meters
  type: string; // 'Run', 'Ride', 'Swim', etc.
  sport_type: string; // More specific type
  start_date: string; // ISO 8601 format
  start_date_local: string; // ISO 8601 format in local timezone
  achievement_count?: number;
  kudos_count?: number;
  comment_count?: number;
  athlete_count?: number;
  photo_count?: number;
  map?: {
    id: string;
    summary_polyline: string;
    resource_state: number;
  };
  trainer?: boolean;
  commute?: boolean;
  manual?: boolean;
  private?: boolean;
  visibility?: string;
  flagged?: boolean;
  gear_id?: string;
  from_accepted_tag?: boolean;
  upload_id?: number;
  average_speed?: number; // in m/s
  max_speed?: number; // in m/s
  average_cadence?: number;
  average_watts?: number;
  weighted_average_watts?: number;
  kilojoules?: number;
  device_watts?: boolean;
  has_heartrate?: boolean;
  average_heartrate?: number;
  max_heartrate?: number;
  heartrate_opt_out?: boolean;
  display_hide_heartrate_option?: boolean;
  elev_high?: number;
  elev_low?: number;
  pr_count?: number;
  total_photo_count?: number;
  has_kudoed?: boolean;
}

export class StravaService {
  private static readonly STORAGE_KEY_PREFIX = 'strava_tokens_';
  
  // Get user-specific storage key
  private static getStorageKey(): string {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No authenticated user for Strava tokens');
    }
    return `${this.STORAGE_KEY_PREFIX}${currentUser.uid}`;
  }

  /**
   * Clear legacy device-wide Strava tokens (migration helper)
   */
  private static async clearLegacyTokens(): Promise<void> {
    try {
      await AsyncStorage.removeItem('strava_tokens'); // Old device-wide key
    } catch (error) {
      console.warn('Error clearing legacy Strava tokens:', error);
    }
  }

  // Validate Strava configuration
  private static validateConfig(): boolean {
    if (!STRAVA_CLIENT_ID || STRAVA_CLIENT_ID === 'your_strava_client_id') {
      console.error('❌ Strava Client ID not configured. Please set EXPO_PUBLIC_STRAVA_CLIENT_ID in your .env file');
      return false;
    }
    if (!STRAVA_CLIENT_SECRET || STRAVA_CLIENT_SECRET === 'your_strava_client_secret') {
      console.error('❌ Strava Client Secret not configured. Please set EXPO_PUBLIC_STRAVA_CLIENT_SECRET in your .env file');
      return false;
    }
    return true;
  }

  // OAuth Authentication
  static async authenticate(): Promise<StravaTokens | null> {
    try {
      // Validate configuration first
      if (!this.validateConfig()) {
        throw new Error('Strava API credentials not configured. Please check your .env file.');
      }

      // Log the redirect URI for debugging
      console.log('🔗 Strava Redirect URI:', STRAVA_REDIRECT_URI);
      console.log('📝 Make sure this matches your Strava app Authorization Callback Domain');

      const request = new AuthSession.AuthRequest({
        clientId: STRAVA_CLIENT_ID,
        scopes: ['activity:read_all'],
        redirectUri: STRAVA_REDIRECT_URI,
        responseType: AuthSession.ResponseType.Code,
        extraParams: {
          approval_prompt: 'force'
        },
      });

      const result = await request.promptAsync({
        authorizationEndpoint: STRAVA_AUTH_URL,
      });

      if (result.type === 'success' && result.params.code) {
        const tokens = await this.exchangeCodeForTokens(result.params.code);
        if (tokens) {
          await this.storeTokens(tokens);
          return tokens;
        }
      }
      
      return null;
    } catch (error) {
      console.error('Strava authentication error:', error);
      return null;
    }
  }

  // Exchange authorization code for access tokens
  private static async exchangeCodeForTokens(code: string): Promise<StravaTokens | null> {
    try {
      const response = await fetch(STRAVA_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: STRAVA_CLIENT_ID,
          client_secret: STRAVA_CLIENT_SECRET,
          code,
          grant_type: 'authorization_code',
        }),
      });

      const data = await response.json();

      if (response.ok && data.access_token) {
        return {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          expiresAt: data.expires_at * 1000, // Convert to milliseconds
          athleteId: data.athlete.id.toString(),
        };
      }

      throw new Error(data.message || 'Failed to exchange code for tokens');
    } catch (error) {
      console.error('Token exchange error:', error);
      return null;
    }
  }

  // Refresh access token
  static async refreshAccessToken(refreshToken: string): Promise<StravaTokens | null> {
    try {
      // Validate configuration first
      if (!this.validateConfig()) {
        throw new Error('Strava API credentials not configured. Please check your .env file.');
      }

      const response = await fetch(STRAVA_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: STRAVA_CLIENT_ID,
          client_secret: STRAVA_CLIENT_SECRET,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      const data = await response.json();

      if (response.ok && data.access_token) {
        const tokens: StravaTokens = {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          expiresAt: data.expires_at * 1000,
          athleteId: data.athlete?.id?.toString() || '',
        };
        
        await this.storeTokens(tokens);
        return tokens;
      }

      throw new Error(data.message || 'Failed to refresh token');
    } catch (error) {
      console.error('Token refresh error:', error);
      return null;
    }
  }

  // Get valid access token (refresh if needed)
  static async getValidTokens(): Promise<StravaTokens | null> {
    try {
      const tokens = await this.getStoredTokens();
      if (!tokens) return null;

      // Check if token is expired (with 5 minute buffer)
      const now = Date.now();
      const bufferTime = 5 * 60 * 1000; // 5 minutes

      if (tokens.expiresAt - bufferTime <= now) {
        return await this.refreshAccessToken(tokens.refreshToken);
      }

      return tokens;
    } catch (error) {
      console.error('Error getting valid tokens:', error);
      return null;
    }
  }

  // Store tokens securely
  private static async storeTokens(tokens: StravaTokens): Promise<void> {
    try {
      // Store in AsyncStorage for local access
      await AsyncStorage.setItem(this.getStorageKey(), JSON.stringify(tokens));
      
      // Also store in Firestore for persistence across devices
      const currentUser = auth.currentUser;
      if (currentUser) {
        await userService.updateStravaTokens(currentUser.uid, tokens);
        console.log('✅ Strava tokens stored in Firestore');
      }
    } catch (error) {
      console.error('Error storing Strava tokens:', error);
    }
  }

  // Get stored tokens (prioritize Firestore, fallback to AsyncStorage)
  static async getStoredTokens(): Promise<StravaTokens | null> {
    try {
      const currentUser = auth.currentUser;
      
      // First try to get from Firestore if user is authenticated
      if (currentUser) {
        const userProfile = await userService.getUserProfile(currentUser.uid);
        if (userProfile?.stravaTokens) {
          console.log('📱 Retrieved Strava tokens from Firestore');
          // Also store in AsyncStorage for faster local access
          await AsyncStorage.setItem(this.getStorageKey(), JSON.stringify(userProfile.stravaTokens));
          return userProfile.stravaTokens;
        }
      }
      
      // Fallback to AsyncStorage
      const tokensJson = await AsyncStorage.getItem(this.getStorageKey());
      if (tokensJson) {
        console.log('📱 Retrieved Strava tokens from AsyncStorage');
        return JSON.parse(tokensJson);
      }
      
      return null;
    } catch (error) {
      console.error('Error getting stored tokens:', error);
      return null;
    }
  }

  // Check if user is connected to Strava
  static async isConnected(): Promise<boolean> {
    // Clear any legacy tokens first
    await this.clearLegacyTokens();
    
    const tokens = await this.getStoredTokens();
    return tokens !== null;
  }

  // Disconnect from Strava
  static async disconnect(): Promise<void> {
    try {
      // Remove from AsyncStorage
      await AsyncStorage.removeItem(this.getStorageKey());
      
      // Remove from Firestore
      const currentUser = auth.currentUser;
      if (currentUser) {
        await userService.removeStravaData(currentUser.uid);
        console.log('✅ Strava data removed from Firestore');
      }
    } catch (error) {
      console.error('Error disconnecting from Strava:', error);
    }
  }

  // Create activity on Strava
  static async createActivity(activity: StravaActivity): Promise<boolean> {
    try {
      const tokens = await this.getValidTokens();
      if (!tokens) {
        throw new Error('No valid Strava tokens available');
      }

      const response = await fetch(`${STRAVA_BASE_URL}/activities`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${tokens.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(activity),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create Strava activity');
      }

      return true;
    } catch (error) {
      console.error('Error creating Strava activity:', error);
      throw error;
    }
  }

  // Get athlete profile
  static async getAthleteProfile(): Promise<any> {
    try {
      const tokens = await this.getValidTokens();
      if (!tokens) {
        throw new Error('No valid Strava tokens available');
      }

      const response = await fetch(`${STRAVA_BASE_URL}/athlete`, {
        headers: {
          'Authorization': `Bearer ${tokens.accessToken}`,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Strava Athlete Profile API Error:', {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        throw new Error(`Failed to get athlete profile: ${response.status} ${response.statusText}`);
      }

      const athleteProfile = await response.json();
      
      // Store athlete profile in Firestore
      const currentUser = auth.currentUser;
      if (currentUser) {
        await userService.updateStravaProfile(currentUser.uid, athleteProfile);
        console.log('✅ Strava athlete profile stored in Firestore');
      }
      
      return athleteProfile;
    } catch (error) {
      console.error('Error getting athlete profile:', error);
      throw error;
    }
  }

  // Get activities from Strava
  static async getActivities(
    page: number = 1,
    perPage: number = 50,
    after?: number, // Unix timestamp
    before?: number // Unix timestamp
  ): Promise<StravaApiActivity[]> {
    try {
      const tokens = await this.getValidTokens();
      if (!tokens) {
        throw new Error('No valid Strava tokens available');
      }

      console.log('🔑 Making Strava API request with token:', tokens.accessToken.substring(0, 10) + '...');

      const params = new URLSearchParams({
        page: page.toString(),
        per_page: perPage.toString(),
      });

      if (after) {
        params.append('after', after.toString());
      }
      if (before) {
        params.append('before', before.toString());
      }

      const response = await fetch(`${STRAVA_BASE_URL}/athlete/activities?${params}`, {
        headers: {
          'Authorization': `Bearer ${tokens.accessToken}`,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Strava API Error:', {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        throw new Error(`Failed to get Strava activities: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const activities: StravaApiActivity[] = await response.json();
      
      // Filter for ironman-relevant activities: Run, Ride (cycling), Swim
      return activities.filter(activity => 
        ['Run', 'Ride', 'Swim'].includes(activity.type) ||
        ['Running', 'Cycling', 'Swimming'].includes(activity.sport_type)
      );
    } catch (error) {
      console.error('Error getting Strava activities:', error);
      throw error;
    }
  }

  // Get recent activities (last 30 days)
  static async getRecentActivities(): Promise<StravaApiActivity[]> {
    const thirtyDaysAgo = Math.floor((Date.now() - (30 * 24 * 60 * 60 * 1000)) / 1000);
    return this.getActivities(1, 100, thirtyDaysAgo);
  }

  // Get all activities from a specific date
  static async getActivitiesSince(since: Date): Promise<StravaApiActivity[]> {
    const sinceTimestamp = Math.floor(since.getTime() / 1000);
    const allActivities: StravaApiActivity[] = [];
    let page = 1;
    const perPage = 100;

    try {
      while (true) {
        const activities = await this.getActivities(page, perPage, sinceTimestamp);
        
        if (activities.length === 0) {
          break; // No more activities
        }

        allActivities.push(...activities);

        if (activities.length < perPage) {
          break; // Last page
        }

        page++;
      }

      return allActivities;
    } catch (error) {
      console.error('Error getting activities since date:', error);
      throw error;
    }
  }
}
