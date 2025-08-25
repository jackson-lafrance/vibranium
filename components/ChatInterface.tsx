import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AIChatService, ChatMessage, ChatSession } from '../services/aiChatService';
import { useAuthContext } from '../hooks/useAuthContext';
import { VibraniumTheme } from '../constants/VibraniumTheme';

interface ChatBubbleProps {
  message: ChatMessage;
  isUser: boolean;
  groupedAbove: boolean;
  showTimestamp: boolean;
}

const ChatBubble: React.FC<ChatBubbleProps> = ({ message, isUser, groupedAbove, showTimestamp }) => {
  return (
    <View style={[
      styles.bubbleContainer,
      isUser ? styles.userBubbleContainer : styles.aiBubbleContainer,
      groupedAbove && (isUser ? styles.groupedUserContainer : styles.groupedAiContainer)
    ]}>
      <View style={[
        styles.bubble,
        isUser ? styles.userBubble : styles.aiBubble,
        groupedAbove && (isUser ? styles.userBubbleGrouped : styles.aiBubbleGrouped)
      ]}>
        <Text style={[styles.bubbleText, isUser ? styles.userBubbleText : styles.aiBubbleText]}>
          {message.content}
        </Text>
        {showTimestamp && (
          <Text style={[styles.timestamp, isUser ? styles.userTimestamp : styles.aiTimestamp]}>
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        )}
      </View>
    </View>
  );
};

interface ChatInterfaceProps {
  session?: ChatSession;
  onSessionUpdate?: (session: ChatSession) => void;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ session: initialSession, onSessionUpdate }) => {
  const { user } = useAuthContext();
  const [messages, setMessages] = useState<ChatMessage[]>(initialSession?.messages || []);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [session, setSession] = useState<ChatSession | null>(initialSession || null);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (initialSession) {
      setMessages(initialSession.messages);
      setSession(initialSession);
    }
  }, [initialSession]);

  // FlatList inverted keeps newest at bottom without manual scroll logic

  const orderedMessages = useMemo(() => [...messages].reverse(), [messages]);

  const renderItem = useCallback(({ item, index }: { item: ChatMessage; index: number }) => {
    const prevChrono = orderedMessages[index + 1]; // because inverted
    let groupedAbove = false;
    let showTimestamp = true;
    if (prevChrono) {
      const sameRole = prevChrono.role === item.role;
      const diff = Math.abs(new Date(item.timestamp).getTime() - new Date(prevChrono.timestamp).getTime());
      groupedAbove = sameRole && diff < 5 * 60 * 1000; // 5 min
    }
    const nextChrono = orderedMessages[index - 1];
    if (nextChrono && nextChrono.role === item.role) {
      const diffNext = Math.abs(new Date(nextChrono.timestamp).getTime() - new Date(item.timestamp).getTime());
      if (diffNext < 5 * 60 * 1000) showTimestamp = false; // middle of group
    }
    return (
      <ChatBubble
        message={item}
        isUser={item.role === 'user'}
        groupedAbove={groupedAbove}
        showTimestamp={showTimestamp}
      />
    );
  }, [orderedMessages]);

  const keyExtractor = useCallback((item: ChatMessage) => item.id, []);

  const sendMessage = async () => {
    if (!inputText.trim() || !user || isLoading) return;

    const userMessageText = inputText.trim();
    setInputText('');
    setIsLoading(true);

    try {
      // Add user message immediately to UI
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: userMessageText,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, userMessage]);

      // Send to AI service
      const aiResponse = await AIChatService.sendMessage(
        userMessageText,
        user,
        session?.id
      );

      // Update messages with AI response
      setMessages(prev => [...prev, aiResponse]);

      // Update session if callback provided
      if (onSessionUpdate && session) {
        const updatedSession = await AIChatService.getChatSession(session.id);
        if (updatedSession) {
          setSession(updatedSession);
          onSessionUpdate(updatedSession);
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message. Please try again.');
      
      // Add error message
      const errorMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: "I'm sorry, I'm having trouble responding right now. Please try again in a moment.",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>Please log in to use the chat feature.</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 8 : 0}
    >
      <View style={styles.listWrapper}>
        <FlatList
          ref={listRef}
            // Inverted so bottom stays anchored; newest appears at bottom visually
          inverted
          data={orderedMessages}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.messagesContent}
          ListFooterComponent={(
            messages.length === 0 ? (
              <View style={styles.welcomeContainer}>
                <Ionicons name="bicycle" size={48} color={VibraniumTheme.colors.primary} />
                <Text style={styles.welcomeTitle}>Welcome to Vibranium AI!</Text>
                <Text style={styles.welcomeSubtitle}>
                  Your personal Ironman training coach. I can help you with:
                </Text>
                <View style={styles.featuresList}>
                  <Text style={styles.featureItem}>🏊‍♀️ Swimming technique and training plans</Text>
                  <Text style={styles.featureItem}>🚴‍♀️ Cycling power zones and bike workouts</Text>
                  <Text style={styles.featureItem}>🏃‍♀️ Running pacing and endurance building</Text>
                  <Text style={styles.featureItem}>💪 Triathlon-specific strength training</Text>
                  <Text style={styles.featureItem}>📊 Performance analysis and race strategy</Text>
                  <Text style={styles.featureItem}>🥤 Nutrition and hydration planning</Text>
                  <Text style={styles.featureItem}>⚡ Brick workouts and transition training</Text>
                </View>
                <Text style={styles.promptText}>Ready to dominate your next Ironman? Ask me anything!</Text>
              </View>
            ) : isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={VibraniumTheme.colors.primary} />
                <Text style={styles.loadingText}>Vibranium AI is thinking...</Text>
              </View>
            ) : null
          )}
          removeClippedSubviews
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
        />
      </View>
  <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 10) }]}>        
        <TextInput
          style={styles.textInput}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask about training plans, race strategy, technique tips, or performance analysis..."
          placeholderTextColor={VibraniumTheme.colors.textMuted}
          multiline
          maxLength={500}
          editable={!isLoading}
          onSubmitEditing={sendMessage}
          blurOnSubmit={false}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || isLoading) && styles.sendButtonDisabled]}
          onPress={sendMessage}
          disabled={!inputText.trim() || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="send" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: VibraniumTheme.spacing.lg,
  },
  errorText: {
    color: VibraniumTheme.colors.error,
    fontSize: VibraniumTheme.typography.body.fontSize,
    textAlign: 'center',
  },
  messagesContainer: {
    flex: 1,
  },
  listWrapper: {
    flex: 1,
    minHeight: 0, // prevents flex children from expanding when keyboard shows
  },
  messagesContent: {
    padding: VibraniumTheme.spacing.md,
    paddingBottom: VibraniumTheme.spacing.lg,
  },
  welcomeContainer: {
    alignItems: 'center',
    paddingVertical: VibraniumTheme.spacing.xl,
    paddingHorizontal: VibraniumTheme.spacing.lg,
  },
  welcomeTitle: {
    ...VibraniumTheme.typography.h2,
    color: VibraniumTheme.colors.text,
    marginTop: VibraniumTheme.spacing.md,
    marginBottom: VibraniumTheme.spacing.xs,
  },
  welcomeSubtitle: {
    ...VibraniumTheme.typography.body,
    color: VibraniumTheme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: VibraniumTheme.spacing.lg,
  },
  featuresList: {
    marginBottom: VibraniumTheme.spacing.xl,
  },
  featureItem: {
    ...VibraniumTheme.typography.caption,
    color: VibraniumTheme.colors.textMuted,
    marginBottom: VibraniumTheme.spacing.xs,
    textAlign: 'left',
  },
  promptText: {
    ...VibraniumTheme.typography.body,
    color: VibraniumTheme.colors.primary,
    textAlign: 'center',
    fontWeight: '500',
  },
  bubbleContainer: {
    marginBottom: VibraniumTheme.spacing.md,
  },
  userBubbleContainer: {
    alignItems: 'flex-end',
  },
  aiBubbleContainer: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    padding: VibraniumTheme.spacing.sm,
    borderRadius: VibraniumTheme.borderRadius.lg,
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowOffset: { width: 0, height: 2 },
  shadowRadius: 4,
  elevation: 1,
  },
  userBubble: {
    backgroundColor: VibraniumTheme.colors.primary,
    borderBottomRightRadius: VibraniumTheme.borderRadius.sm,
  },
  aiBubble: {
    backgroundColor: VibraniumTheme.colors.surface,
    borderBottomLeftRadius: VibraniumTheme.borderRadius.sm,
  },
  // Grouping containers reduce vertical spacing between stacked bubbles of same speaker
  groupedUserContainer: {
    marginBottom: VibraniumTheme.spacing.xs,
  },
  groupedAiContainer: {
    marginBottom: VibraniumTheme.spacing.xs,
  },
  userBubbleGrouped: {
    borderTopRightRadius: VibraniumTheme.borderRadius.sm,
  },
  aiBubbleGrouped: {
    borderTopLeftRadius: VibraniumTheme.borderRadius.sm,
  },
  bubbleText: {
    fontSize: VibraniumTheme.typography.body.fontSize,
    lineHeight: VibraniumTheme.typography.body.lineHeight,
  },
  userBubbleText: {
    color: VibraniumTheme.colors.text,
  },
  aiBubbleText: {
    color: VibraniumTheme.colors.text,
  },
  timestamp: {
    fontSize: VibraniumTheme.typography.caption.fontSize,
    marginTop: VibraniumTheme.spacing.xs,
    opacity: 0.7,
  },
  userTimestamp: {
    color: VibraniumTheme.colors.textSecondary,
    textAlign: 'right',
  },
  aiTimestamp: {
    color: VibraniumTheme.colors.textMuted,
    textAlign: 'left',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: VibraniumTheme.spacing.md,
  },
  loadingText: {
    color: VibraniumTheme.colors.primary,
    marginLeft: VibraniumTheme.spacing.xs,
    fontSize: VibraniumTheme.typography.bodySmall.fontSize,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: VibraniumTheme.spacing.md,
    paddingTop: VibraniumTheme.spacing.sm,
    backgroundColor: VibraniumTheme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: VibraniumTheme.colors.border,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: VibraniumTheme.colors.surfaceLight,
    borderRadius: VibraniumTheme.borderRadius.xl,
    paddingHorizontal: VibraniumTheme.spacing.md,
    paddingVertical: VibraniumTheme.spacing.sm,
    color: VibraniumTheme.colors.text,
    fontSize: VibraniumTheme.typography.body.fontSize,
    marginRight: VibraniumTheme.spacing.sm,
    borderWidth: 1,
    borderColor: VibraniumTheme.colors.border,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: VibraniumTheme.borderRadius.xl,
    backgroundColor: VibraniumTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: VibraniumTheme.colors.textDisabled,
  },
  inputFieldContainer: {
    flex: 1,
    marginBottom: 0,
    marginRight: VibraniumTheme.spacing.sm,
  },
});

export default ChatInterface;
