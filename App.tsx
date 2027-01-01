import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { Component, ErrorInfo, ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MahjongTile } from './src/components/MahjongTile';
import { AppProvider, useApp } from './src/context/AppContext';
import { CalculatorScreen } from './src/screens/CalculatorScreen';
import { LeaderboardScreen } from './src/screens/LeaderboardScreen';
import { PracticeScreen } from './src/screens/PracticeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { THEME } from './src/theme/theme';

type TabKey = 'practice' | 'calculator' | 'leaderboard' | 'profile';

function MainApp() {
  const { lang, setLang, t } = useApp();
  const [activeTab, setActiveTab] = useState<TabKey>('practice');

  const tabs: Array<{ key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { key: 'practice', label: t.tabs.practice, icon: 'game-controller' },
    { key: 'calculator', label: t.tabs.calculator, icon: 'camera' },
    { key: 'leaderboard', label: t.tabs.leaderboard, icon: 'trophy' },
    { key: 'profile', label: t.tabs.profile, icon: 'person' },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {/* Top Brand Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandLeft}>
          <MahjongTile tile="7z" size="xs" />
          <Text style={styles.brandTitle}>{t.appName}</Text>
        </View>
        <TouchableOpacity
          style={styles.langToggle}
          onPress={() => setLang(lang === 'zh-TW' ? 'zh' : lang === 'zh' ? 'en' : 'zh-TW')}
        >
          <Text style={styles.langToggleText}>
            {lang === 'zh-TW' ? '繁體' : lang === 'zh' ? '简体' : 'EN'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active Screen */}
      <View style={styles.screenBody}>
        {activeTab === 'practice' && <PracticeScreen />}
        {activeTab === 'calculator' && <CalculatorScreen />}
        {activeTab === 'leaderboard' && <LeaderboardScreen />}
        {activeTab === 'profile' && <ProfileScreen />}
      </View>

      {/* Bottom Tab Navigation */}
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabItem}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={tab.icon}
                size={21}
                color={active ? THEME.goldBright : THEME.textMuted}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

class RootErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null; info: string }
> {
  state: { error: Error | null; info: string } = { error: null, info: '' };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RootErrorBoundary:', error.message, '\nStack:', error.stack, '\nComponentStack:', info.componentStack);
    this.setState({ info: info.componentStack ?? '' });
  }

  render() {
    if (this.state.error) {
      return (
        <SafeAreaView style={styles.safeArea}>
          <ScrollView style={{ padding: 16 }}>
            <Text style={{ color: THEME.danger, fontSize: 16, fontWeight: '800', marginBottom: 8 }}>
              Runtime Error: {this.state.error.message}
            </Text>
            <Text style={{ color: THEME.textSecondary, fontSize: 12 }}>
              {this.state.error.stack}
            </Text>
            <Text style={{ color: THEME.textMuted, fontSize: 11, marginTop: 12 }}>
              {this.state.info}
            </Text>
          </ScrollView>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <RootErrorBoundary>
        <AppProvider>
          <MainApp />
        </AppProvider>
      </RootErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.bgDeep,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: THEME.bgDeep,
    borderBottomWidth: 1,
    borderBottomColor: THEME.goldMuted,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandEmoji: {
    fontSize: 20,
  },
  brandTitle: {
    color: THEME.goldBright,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  langToggle: {
    borderWidth: 1,
    borderColor: THEME.goldMuted,
    backgroundColor: THEME.bgFelt,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  langToggleText: {
    color: THEME.goldBright,
    fontSize: 11,
    fontWeight: '800',
  },
  screenBody: {
    flex: 1,
    backgroundColor: THEME.bgTable,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.bgDeep,
    borderTopWidth: 1,
    borderTopColor: THEME.goldMuted,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  tabLabelActive: {
    color: THEME.goldBright,
  },
});
