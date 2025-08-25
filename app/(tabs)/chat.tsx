import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, FlatList, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AIChatService, ChatSession } from '../../services/aiChatService';
import { useAuthContext } from '../../hooks/useAuthContext';
import ChatInterface from '../../components/ChatInterface';
import { VibraniumTheme } from '../../constants/VibraniumTheme';
import { VibraniumCard, VibraniumButton } from '../../components/ui';

export default function ChatScreen() {
  const { user } = useAuthContext();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [showSessionList, setShowSessionList] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadChatSessions();
    }
  }, [user]);

  const loadChatSessions = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const userSessions = await AIChatService.getUserChatSessions(user.uid);
      setSessions(userSessions);
      
      // If no current session and we have sessions, use the most recent one
      if (!currentSession && userSessions.length > 0) {
        setCurrentSession(userSessions[0]);
      }
    } catch (error) {
      console.error('Error loading chat sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const createNewChat = async () => {
    if (!user) return;
    
    try {
      const newSession = await AIChatService.createChatSession(user.uid);
      setSessions(prev => [newSession, ...prev]);
      setCurrentSession(newSession);
      setShowSessionList(false);
    } catch (error) {
      console.error('Error creating new chat:', error);
      Alert.alert('Error', 'Failed to create new chat session');
    }
  };

  const deleteSession = async (sessionId: string) => {
    try {
      await AIChatService.deleteChatSession(sessionId);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      
      // If we deleted the current session, clear it
      if (currentSession?.id === sessionId) {
        setCurrentSession(null);
      }
    } catch (error) {
      console.error('Error deleting session:', error);
      Alert.alert('Error', 'Failed to delete chat session');
    }
  };

  const onSessionUpdate = (updatedSession: ChatSession) => {
    setSessions(prev => 
      prev.map(s => s.id === updatedSession.id ? updatedSession : s)
    );
    setCurrentSession(updatedSession);
  };

  const renderSessionItem = ({ item }: { item: ChatSession }) => {
    const isActive = currentSession?.id === item.id;
    const lastMessage = item.messages[item.messages.length - 1];
    const preview = lastMessage?.content.substring(0, 60) + (lastMessage?.content.length > 60 ? '...' : '') || 'New chat';
    
    return (
      <TouchableOpacity
        style={[styles.sessionItem, isActive && styles.activeSessionItem]}
        onPress={() => {
          setCurrentSession(item);
          setShowSessionList(false);
        }}
      >
        <View style={styles.sessionContent}>
          <Text style={[styles.sessionTitle, isActive && styles.activeSessionTitle]}>
            {item.title || 'Chat'}
          </Text>
          <Text style={styles.sessionPreview} numberOfLines={2}>
            {preview}
          </Text>
          <Text style={styles.sessionDate}>
            {new Date(item.updatedAt).toLocaleDateString()}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => {
            Alert.alert(
              'Delete Chat',
              'Are you sure you want to delete this chat session?',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => deleteSession(item.id) }
              ]
            );
          }}
        >
          <Ionicons name="trash-outline" size={18} color="#ef4444" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Ionicons name="person-outline" size={48} color="#666" />
          <Text style={styles.errorTitle}>Authentication Required</Text>
          <Text style={styles.errorSubtitle}>Please log in to access the AI chat feature</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (showSessionList) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => setShowSessionList(false)}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chat Sessions</Text>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={createNewChat}
          >
            <Ionicons name="add" size={24} color="#6366f1" />
          </TouchableOpacity>
        </View>
        
        <FlatList
          data={sessions}
          renderItem={renderSessionItem}
          keyExtractor={item => item.id}
          style={styles.sessionsList}
          contentContainerStyle={styles.sessionsContent}
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.headerButton}
          onPress={() => setShowSessionList(true)}
        >
          <Ionicons name="menu" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Vibranium AI</Text>
        <TouchableOpacity 
          style={styles.headerButton}
          onPress={createNewChat}
        >
          <Ionicons name="add" size={24} color="#6366f1" />
        </TouchableOpacity>
      </View>
      
      <ChatInterface 
        session={currentSession || undefined}
        onSessionUpdate={onSessionUpdate}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: VibraniumTheme.spacing.lg,
  },
  errorTitle: {
    ...VibraniumTheme.typography.h5,
    color: VibraniumTheme.colors.text,
    marginTop: VibraniumTheme.spacing.md,
    marginBottom: VibraniumTheme.spacing.xs,
  },
  errorSubtitle: {
    ...VibraniumTheme.typography.body,
    color: VibraniumTheme.colors.textMuted,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: VibraniumTheme.spacing.md,
    paddingVertical: VibraniumTheme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: VibraniumTheme.colors.border,
    backgroundColor: '#111',
  },
  headerButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  sessionsList: {
    flex: 1,
  },
  sessionsContent: {
    padding: 16,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  activeSessionItem: {
    borderColor: '#6366f1',
    backgroundColor: '#1e1b4b',
  },
  sessionContent: {
    flex: 1,
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  activeSessionTitle: {
    color: '#818cf8',
  },
  sessionPreview: {
    fontSize: 14,
    color: '#888',
    marginBottom: 4,
  },
  sessionDate: {
    fontSize: 12,
    color: '#666',
  },
  deleteButton: {
    padding: 8,
    marginLeft: 12,
  },
});
