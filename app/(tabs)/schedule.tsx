import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { VibraniumTheme } from '../../constants/VibraniumTheme';

export default function ScheduleScreen() {
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Schedule</Text>
      </View>

      {/* Main Content Area - Blank for now */}
      <View style={styles.content}>
        <Text style={styles.placeholderText}>Schedule coming soon</Text>
        <Text style={styles.subtitleText}>Plan your perfect routine...</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  header: {
    paddingHorizontal: VibraniumTheme.spacing.xl,
    paddingTop: VibraniumTheme.spacing.lg,
    paddingBottom: VibraniumTheme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: VibraniumTheme.colors.border,
  },
  headerTitle: {
    ...VibraniumTheme.typography.h2,
    color: VibraniumTheme.colors.text,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: VibraniumTheme.spacing.xl,
  },
  placeholderText: {
    ...VibraniumTheme.typography.h3,
    color: VibraniumTheme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: VibraniumTheme.spacing.sm,
  },
  subtitleText: {
    ...VibraniumTheme.typography.body,
    color: VibraniumTheme.colors.textMuted,
    textAlign: 'center',
  },
});
