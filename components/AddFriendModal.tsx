import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import { User } from 'firebase/auth';
import { FriendsService } from '../services/friendsService';

interface AddFriendModalProps {
  visible: boolean;
  onClose: () => void;
  currentUser: User;
  onFriendRequestSent: () => void;
}

export const AddFriendModal: React.FC<AddFriendModalProps> = ({
  visible,
  onClose,
  currentUser,
  onFriendRequestSent,
}) => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSendRequest = async () => {
    if (!email.trim()) {
      Alert.alert('Error', 'Please enter an email address');
      return;
    }

    if (!email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      await FriendsService.sendFriendRequest(currentUser, email.trim().toLowerCase());
      Alert.alert('Success', 'Friend request sent!');
      setEmail('');
      onFriendRequestSent();
      onClose();
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to send friend request';
      
      // Provide more helpful error messages
      if (errorMessage.includes('User not found')) {
        Alert.alert(
          'User Not Found', 
          `No user found with email "${email.trim()}". Make sure they have signed up for the app first.`
        );
      } else if (errorMessage.includes('already friends')) {
        Alert.alert('Already Friends', 'You are already friends with this user.');
      } else if (errorMessage.includes('Friend request already sent')) {
        Alert.alert('Request Already Sent', 'You have already sent a friend request to this user.');
      } else if (errorMessage.includes('already sent you a friend request')) {
        Alert.alert(
          'Incoming Request Found', 
          'This user has already sent you a friend request. Check your Requests tab to accept it.'
        );
      } else if (errorMessage.includes('cannot send a friend request to yourself')) {
        Alert.alert('Invalid Request', 'You cannot send a friend request to yourself.');
      } else {
        Alert.alert('Error', errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setEmail('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose}>
            <Text style={styles.cancelButton}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Add Friend</Text>
          <View style={styles.placeholder} />
        </View>

        <View style={styles.content}>
          <Text style={styles.label}>Enter friend's email address:</Text>
          <Text style={styles.helpText}>
            Your friend must have signed up for the app using this email address.
          </Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="friend@example.com"
            placeholderTextColor="#666"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />

          <TouchableOpacity
            style={[styles.sendButton, isLoading && styles.sendButtonDisabled]}
            onPress={handleSendRequest}
            disabled={isLoading}
          >
            <Text style={styles.sendButtonText}>
              {isLoading ? 'Sending...' : 'Send Friend Request'}
            </Text>
          </TouchableOpacity>
          
          <Text style={styles.footerText}>
            Once they accept your request, you'll be able to see each other's workouts in the Friends feed.
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  cancelButton: {
    color: '#007AFF',
    fontSize: 16,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 60,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  label: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 15,
    color: '#fff',
    fontSize: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  sendButton: {
    backgroundColor: '#007AFF',
    borderRadius: 10,
    padding: 15,
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#333',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  helpText: {
    color: '#888',
    fontSize: 14,
    marginBottom: 15,
    textAlign: 'center',
  },
  footerText: {
    color: '#666',
    fontSize: 12,
    marginTop: 20,
    textAlign: 'center',
    lineHeight: 16,
  },
});
