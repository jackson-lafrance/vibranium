import { 
  collection, 
  doc, 
  addDoc, 
  getDocs,
  getDoc,
  updateDoc,
  setDoc,
  deleteDoc,
  query, 
  where,
  orderBy,
  limit,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase.config';
import { toDate } from '../utils/firestoreMapping';
import { User } from 'firebase/auth';
import { UserProfile } from './userService';
import { userService } from './userService';

export interface FriendRequest {
  id?: string;
  fromUserId: string;
  fromUserEmail: string;
  fromUserName?: string;
  toUserId: string;
  toUserEmail: string;
  toUserName?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Date;
  updatedAt: Date;
}

export class FriendsService {
  private static readonly USERS_COLLECTION = 'users';
  private static readonly FRIEND_REQUESTS_COLLECTION = 'friendRequests';

  /**
   * Search for users by email
   */
  static async searchUsersByEmail(email: string): Promise<UserProfile[]> {
    try {
      if (!email || !email.includes('@')) {
        console.warn('Invalid email provided for search:', email);
        return [];
      }

      const usersRef = collection(db, this.USERS_COLLECTION);
      const q = query(
        usersRef,
        where('email', '>=', email.toLowerCase()),
        where('email', '<=', email.toLowerCase() + '\uf8ff'),
        limit(10)
      );

      const querySnapshot = await getDocs(q);
      const users: UserProfile[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        // Use the data as-is from the users collection
        users.push(data as UserProfile);
      });

      console.log(`Search for "${email}" found ${users.length} users`);
      return users;
    } catch (error) {
      console.error('Error searching users:', error);
      return [];
    }
  }

  /**
   * Send friend request
   */
  static async sendFriendRequest(fromUser: User, toUserEmail: string): Promise<string> {
    try {
      // Validate email format
      if (!toUserEmail || !toUserEmail.includes('@')) {
        throw new Error('Please enter a valid email address');
      }

      // First check if the target user exists
      const targetUsers = await this.searchUsersByEmail(toUserEmail);
      let targetUser = targetUsers.find(u => u.email.toLowerCase() === toUserEmail.toLowerCase());
      
      if (!targetUser) {
        // Try exact email match
        const exactQuery = query(
          collection(db, this.USERS_COLLECTION),
          where('email', '==', toUserEmail.toLowerCase())
        );
        const exactSnapshot = await getDocs(exactQuery);
        
        if (exactSnapshot.size === 0) {
          throw new Error(`User not found with email "${toUserEmail}". Make sure they have signed up for the app first.`);
        } else {
          // Found user with exact query
          const userDoc = exactSnapshot.docs[0];
          const data = userDoc.data();
          // Use the data as-is from the users collection
          targetUser = data as UserProfile;
        }
      }

      if (targetUser.uid === fromUser.uid) {
        throw new Error('You cannot send a friend request to yourself');
      }

      // Check if they're already friends
      const fromUserProfile = await userService.getUserProfile(fromUser.uid);
      if (fromUserProfile?.friends && fromUserProfile.friends.includes(targetUser.uid)) {
        throw new Error('You are already friends with this user');
      }

      // Check if there's already a pending request (simplified query)
      const existingRequestQuery = query(
        collection(db, this.FRIEND_REQUESTS_COLLECTION),
        where('fromUserId', '==', fromUser.uid),
        where('toUserId', '==', targetUser.uid)
      );
      const existingRequests = await getDocs(existingRequestQuery);
      
      // Filter for pending status in memory
      const pendingRequests = existingRequests.docs.filter(doc => doc.data().status === 'pending');
      if (pendingRequests.length > 0) {
        throw new Error('Friend request already sent to this user');
      }

      // Check if there's already a request from them to us (simplified query)
      const reverseRequestQuery = query(
        collection(db, this.FRIEND_REQUESTS_COLLECTION),
        where('fromUserId', '==', targetUser.uid),
        where('toUserId', '==', fromUser.uid)
      );
      const reverseRequests = await getDocs(reverseRequestQuery);
      
      // Filter for pending status in memory
      const pendingReverseRequests = reverseRequests.docs.filter(doc => doc.data().status === 'pending');
      if (pendingReverseRequests.length > 0) {
        throw new Error('This user has already sent you a friend request. Check your pending requests.');
      }

      const friendRequest: Omit<FriendRequest, 'id'> = {
        fromUserId: fromUser.uid,
        fromUserEmail: fromUser.email || '',
        fromUserName: fromUser.displayName || '',
        toUserId: targetUser.uid,
        toUserEmail: targetUser.email,
        toUserName: targetUser.displayName || '',
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const docRef = await addDoc(collection(db, this.FRIEND_REQUESTS_COLLECTION), friendRequest);
      return docRef.id;
    } catch (error) {
      console.error('Error sending friend request:', error);
      throw error;
    }
  }

  /**
   * Get pending friend requests received by user
   */
  static async getPendingFriendRequests(userId: string): Promise<FriendRequest[]> {
    try {
      const requestsRef = collection(db, this.FRIEND_REQUESTS_COLLECTION);
      // Single field query to avoid indexing requirements
      const q = query(requestsRef, where('toUserId', '==', userId));

      const querySnapshot = await getDocs(q);
      const requests: FriendRequest[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        // Filter for pending status and add to results
        if (data.status === 'pending') {
          requests.push({
            id: doc.id,
            fromUserId: data.fromUserId,
            fromUserEmail: data.fromUserEmail,
            fromUserName: data.fromUserName,
            toUserId: data.toUserId,
            toUserEmail: data.toUserEmail,
            toUserName: data.toUserName,
            status: data.status,
            createdAt: data.createdAt ? toDate(data.createdAt) : new Date(),
            updatedAt: data.updatedAt ? toDate(data.updatedAt) : new Date(),
          });
        }
      });

      // Sort by createdAt in memory
      return requests.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } catch (error) {
      console.error('Error getting pending friend requests:', error);
      return [];
    }
  }

  /**
   * Accept friend request
   */
  static async acceptFriendRequest(requestId: string): Promise<void> {
    try {
      const requestRef = doc(db, this.FRIEND_REQUESTS_COLLECTION, requestId);
      const requestDoc = await getDoc(requestRef);
      
      if (!requestDoc.exists()) {
        throw new Error('Friend request not found');
      }

      const request = requestDoc.data() as FriendRequest;
      
      // Update request status
      await updateDoc(requestRef, {
        status: 'accepted',
        updatedAt: new Date(),
      });

      // Add each user to the other's friends list
      const fromUserRef = doc(db, this.USERS_COLLECTION, request.fromUserId);
      const toUserRef = doc(db, this.USERS_COLLECTION, request.toUserId);

      await updateDoc(fromUserRef, {
        friends: arrayUnion(request.toUserId),
        updatedAt: new Date(),
      });

      await updateDoc(toUserRef, {
        friends: arrayUnion(request.fromUserId),
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error('Error accepting friend request:', error);
      throw error;
    }
  }

  /**
   * Decline friend request
   */
  static async declineFriendRequest(requestId: string): Promise<void> {
    try {
      const requestRef = doc(db, this.FRIEND_REQUESTS_COLLECTION, requestId);
      await updateDoc(requestRef, {
        status: 'declined',
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error('Error declining friend request:', error);
      throw error;
    }
  }

  /**
   * Get user's friends list
   */
  static async getUserFriends(userId: string): Promise<UserProfile[]> {
    try {
      const userProfile = await userService.getUserProfile(userId);
      if (!userProfile || !userProfile.friends || userProfile.friends.length === 0) {
        return [];
      }

      const friendsRef = collection(db, this.USERS_COLLECTION);
      const friends: UserProfile[] = [];

      // Get friends in batches (Firestore 'in' query limit is 10)
      const friendIds = userProfile.friends;
      for (let i = 0; i < friendIds.length; i += 10) {
        const batch = friendIds.slice(i, i + 10);
        const q = query(friendsRef, where('uid', 'in', batch));
        const querySnapshot = await getDocs(q);

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          // Use the data as-is from the users collection
          friends.push(data as UserProfile);
        });
      }

      return friends;
    } catch (error) {
      console.error('Error getting user friends:', error);
      return [];
    }
  }

    /**
   * Remove friend
   */
  static async removeFriend(userId: string, friendId: string): Promise<void> {
    try {
      // Remove from both users' friends lists
      const userProfileRef = doc(db, this.USERS_COLLECTION, userId);
      const friendProfileRef = doc(db, this.USERS_COLLECTION, friendId);

      const userProfile = await getDoc(userProfileRef);
      const friendProfile = await getDoc(friendProfileRef);

      if (userProfile.exists()) {
        const userData = userProfile.data();
        const updatedFriends = (userData.friends || []).filter((id: string) => id !== friendId);
        await updateDoc(userProfileRef, { friends: updatedFriends, updatedAt: new Date() });
      }

      if (friendProfile.exists()) {
        const friendData = friendProfile.data();
        const updatedFriends = (friendData.friends || []).filter((id: string) => id !== userId);
        await updateDoc(friendProfileRef, { friends: updatedFriends, updatedAt: new Date() });
      }
    } catch (error) {
      console.error('Error removing friend:', error);
      throw error;
    }
  }

  /**
   * Get recent workouts from all friends
   */
  static async getFriendsWorkouts(userId: string, limit: number = 20): Promise<any[]> {
    try {
      const friends = await this.getUserFriends(userId);
      
      if (friends.length === 0) {
        return [];
      }

      // We'll implement this when we create the friends workout view
      // For now, return empty array to avoid circular import
      return [];
    } catch (error) {
      console.error('Error getting friends workouts:', error);
      throw error;
    }
  }

  /**
   * Get detailed workout stats for a specific friend
   */
  static async getFriendStats(friendId: string): Promise<any> {
    try {
      // We'll implement this when we create the friend detail view
      // For now, return empty stats to avoid circular import
      return {
        overall: { totalWorkouts: 0, totalSets: 0, totalDuration: 0, averageDuration: 0 },
        weekly: { totalMinutes: 0, totalKmCardio: 0, totalSets: 0 },
        recentWorkouts: []
      };
    } catch (error) {
      console.error('Error getting friend stats:', error);
      throw error;
    }
  }
}
