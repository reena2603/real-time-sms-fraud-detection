import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  AppStateStatus,
  BackHandler,
  FlatList,
  ListRenderItemInfo,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../App';
import {COLORS, FONTS} from '../theme';
import type {MessageResult} from '../models/MessageResult';
import {checkHealth, analyseMessage} from '../services/api';
import {
  fetchInbox,
  startListening,
  stopListening,
} from '../services/smsService';
import {
  initNotifications,
  showFraudAlert,
} from '../services/notificationService';
import SenderThreadCard from '../components/SenderThreadCard';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type FilterLevel = 'all' | 'high' | 'medium' | 'low';

interface SenderThread {
  sender: string;
  messages: MessageResult[]; // newest first
  worstRisk: 'high' | 'medium' | 'low';
}

const FILTER_OPTIONS: {key: FilterLevel; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'high', label: 'High Risk'},
  {key: 'medium', label: 'Suspicious'},
  {key: 'low', label: 'Safe'},
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getFormattedTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ---------------------------------------------------------------------------
// StatCard — small internal component
// ---------------------------------------------------------------------------
interface StatCardProps {
  value: number;
  label: string;
  color: string;
}

function StatCard({value, label, color}: StatCardProps): React.JSX.Element {
  return (
    <View style={statStyles.card}>
      <Text style={[statStyles.value, {color}]}>{value}</Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  value: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  label: {
    fontSize: 10,
    color: COLORS.MUTED,
    letterSpacing: 1.2,
    marginTop: 2,
  },
});

// ---------------------------------------------------------------------------
// HomeScreen
// ---------------------------------------------------------------------------
function HomeScreen(): React.JSX.Element {
  const [messages, setMessages] = useState<MessageResult[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isApiOnline, setIsApiOnline] = useState<boolean>(false);
  const [filterLevel, setFilterLevel] = useState<FilterLevel>('all');
  const [isInitialScan, setIsInitialScan] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<string>(getFormattedTime());
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Tracks when we last fetched so AppState handler only pulls new messages.
  const lastFetchTimeRef = useRef<number>(Date.now());

  // ── Live clock ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(getFormattedTime());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  // ── Foreground resume: fetch messages that arrived while app was backgrounded ──
  useEffect(() => {
    const handleAppState = async (nextState: AppStateStatus) => {
      if (nextState !== 'active') {
        return;
      }
      const since = lastFetchTimeRef.current;
      lastFetchTimeRef.current = Date.now();
      const fresh = await fetchInbox(50, since);
      if (fresh.length === 0) {
        return;
      }
      setMessages(prev => {
        const existingIds = new Set(prev.map(m => m.id));
        const unseen = fresh.filter(m => !existingIds.has(m.id));
        return unseen.length > 0 ? [...unseen, ...prev] : prev;
      });
      for (const msg of fresh) {
        const result = await analyseMessage(msg.body, msg.sender);
        setMessages(prev =>
          prev.map(m => (m.id === msg.id ? {...result, id: msg.id} : m)),
        );
        await showFraudAlert(result);
      }
    };

    const sub = AppState.addEventListener('change', handleAppState);
    return () => sub.remove();
  }, []);

  // ── Android hardware back button ───────────────────────────────────────────
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      Alert.alert(
        'Exit Reenaware Security?',
        'The app will stop monitoring incoming messages.',
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Exit',
            style: 'destructive',
            onPress: () => BackHandler.exitApp(),
          },
        ],
      );
      return true;
    });
    return () => sub.remove();
  }, []);

  // ── Init + inbox scan + live listener ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      // 1. Spin up notification channel
      await initNotifications();

      // 2. API health check
      const online = await checkHealth();
      if (!cancelled) {
        setIsApiOnline(online);
      }

      // 3. Fetch SMS inbox (unscanned placeholders)
      lastFetchTimeRef.current = Date.now();
      const inbox = await fetchInbox(50);
      if (cancelled) {
        return;
      }
      setMessages(inbox);
      setIsLoading(false);
      setIsInitialScan(false);

      // 4. Analyse each message sequentially; update list by id
      for (const msg of inbox) {
        if (cancelled) {
          break;
        }
        const result = await analyseMessage(msg.body, msg.sender);
        if (cancelled) {
          break;
        }
        setMessages(prev =>
          prev.map(m => (m.id === msg.id ? {...result, id: msg.id} : m)),
        );
      }
    };

    init();

    // 5. Live SMS listener for newly arriving messages
    startListening(async (incoming: MessageResult) => {
      if (cancelled) {
        return;
      }
      setMessages(prev => [incoming, ...prev]);

      const result = await analyseMessage(incoming.body, incoming.sender);
      if (cancelled) {
        return;
      }
      setMessages(prev =>
        prev.map(m =>
          m.id === incoming.id ? {...result, id: incoming.id} : m,
        ),
      );
      await showFraudAlert(result);
    });

    return () => {
      cancelled = true;
      stopListening();
    };
  }, []);

  // ── Group messages by sender ──────────────────────────────────────────────
  const threads = useMemo<SenderThread[]>(() => {
    const map = new Map<string, MessageResult[]>();
    for (const msg of messages) {
      const existing = map.get(msg.sender) ?? [];
      map.set(msg.sender, [...existing, msg]);
    }
    // Build thread list, sort each thread newest-first, then sort threads by
    // latest message timestamp newest-first
    return Array.from(map.entries())
      .map(([sender, msgs]) => {
        const sorted = [...msgs].sort((a, b) =>
          b.timestamp.localeCompare(a.timestamp),
        );
        const scanned = sorted.filter(m => m.isScanned);
        const worstRisk: 'high' | 'medium' | 'low' = scanned.some(
          m => m.riskLevel === 'high',
        )
          ? 'high'
          : scanned.some(m => m.riskLevel === 'medium')
          ? 'medium'
          : 'low';
        return {sender, messages: sorted, worstRisk};
      })
      .sort((a, b) =>
        b.messages[0].timestamp.localeCompare(a.messages[0].timestamp),
      );
  }, [messages]);

  // ── Apply filter to threads ──────────────────────────────────────────────
  const filteredThreads = useMemo<SenderThread[]>(() => {
    if (filterLevel === 'all') {
      return threads;
    }
    return threads.filter(t => t.worstRisk === filterLevel);
  }, [threads, filterLevel]);

  const stats = useMemo(() => {
    const scanned = messages.filter(m => m.isScanned);
    return {
      total: scanned.length,
      fraud: scanned.filter(m => m.riskLevel === 'high').length,
      safe: scanned.filter(m => m.riskLevel === 'low').length,
    };
  }, [messages]);

  const scanRemaining = useMemo(
    () => messages.filter(m => !m.isScanned).length,
    [messages],
  );

  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  // ── Render helpers ──────────────────────────────────────────────────────────
  const renderItem = useCallback(
    ({item}: ListRenderItemInfo<SenderThread>) => (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() =>
          navigation.navigate('ThreadScreen', {
            sender: item.sender,
            messages: item.messages,
          })
        }>
        <SenderThreadCard sender={item.sender} messages={item.messages} />
      </TouchableOpacity>
    ),
    [navigation],
  );

  const keyExtractor = useCallback((item: SenderThread) => item.sender, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    lastFetchTimeRef.current = Date.now();
    const online = await checkHealth();
    setIsApiOnline(online);
    const inbox = await fetchInbox(50);
    setMessages(inbox);
    for (const msg of inbox) {
      const result = await analyseMessage(msg.body, msg.sender);
      setMessages(prev =>
        prev.map(m => (m.id === msg.id ? {...result, id: msg.id} : m)),
      );
    }
    setIsRefreshing(false);
  }, []);

  // ── List header: sections A, B, C, F ───────────────────────────────────────
  const ListHeaderComponent = useCallback(
    () => (
      <>
        {/* ────────────────────────────────────────────────────────────────── */}
        {/* SECTION A — HEADER                                                */}
        {/* ────────────────────────────────────────────────────────────────── */}
        <View style={styles.headerRow}>
          {/* Brand */}
          <View>
            <Text>
              <Text style={styles.brandGreen}>Reenaware </Text>
              <Text style={styles.brandWhite}>Security</Text>
            </Text>
            <Text style={styles.tagline}>MOBILE FRAUD PROTECTION</Text>
          </View>

          {/* Right column: settings + API badge + clock */}
          <View style={styles.headerRight}>
            <TouchableOpacity
              onPress={() => navigation.navigate('SettingsScreen')}
              style={styles.settingsBtn}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <Text style={styles.settingsIcon}>⚙️</Text>
            </TouchableOpacity>
            <View
              style={[
                styles.statusBadge,
                isApiOnline ? styles.badgeOnline : styles.badgeOffline,
              ]}>
              <Text
                style={[
                  styles.statusText,
                  {color: isApiOnline ? COLORS.PRIMARY : COLORS.DANGER},
                ]}>
                {isApiOnline ? '● API Online' : '● API Offline'}
              </Text>
            </View>
            <Text style={styles.clock}>{currentTime}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* ────────────────────────────────────────────────────────────────── */}
        {/* SECTION B — STAT CARDS                                            */}
        {/* ────────────────────────────────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <StatCard value={stats.total} label="SCANNED" color={COLORS.TEXT} />
          <View style={styles.statGap} />
          <StatCard value={stats.fraud} label="FRAUD" color={COLORS.DANGER} />
          <View style={styles.statGap} />
          <StatCard value={stats.safe} label="SAFE" color={COLORS.PRIMARY} />
        </View>

        {/* ────────────────────────────────────────────────────────────────── */}
        {/* SECTION C — FILTER CHIPS                                          */}
        {/* ────────────────────────────────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterContent}>
          {FILTER_OPTIONS.map(opt => {
            const active = filterLevel === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setFilterLevel(opt.key)}
                style={[
                  styles.chip,
                  active ? styles.chipActive : styles.chipInactive,
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    active ? styles.chipTextActive : styles.chipTextInactive,
                  ]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* SCAN PROGRESS BANNER ────────────────────────────────────────────────── */}
        {scanRemaining > 0 && !isLoading && (
          <View style={styles.scanBanner}>
            <Text style={styles.scanBannerText}>
              {`Analysing ${scanRemaining} message${
                scanRemaining !== 1 ? 's' : ''
              }...`}
            </Text>
          </View>
        )}

        {/* ────────────────────────────────────────────────────────────────── */}
        {/* SECTION F — LOADING INDICATOR                                     */}
        {/* ────────────────────────────────────────────────────────────────── */}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={COLORS.PRIMARY} size="large" />
            <Text style={styles.loadingText}>
              {isInitialScan
                ? 'Scanning your inbox...'
                : 'Updating analysis...'}
            </Text>
          </View>
        )}

        {/* Section label above the message list */}
        {!isLoading && threads.length > 0 && (
          <Text style={styles.sectionLabel}>SENDERS ({threads.length})</Text>
        )}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isApiOnline,
      currentTime,
      stats.total,
      stats.fraud,
      stats.safe,
      filterLevel,
      isLoading,
      isInitialScan,
      messages.length,
      scanRemaining,
      navigation,
    ],
  );

  // ── Empty state: section E ──────────────────────────────────────────────────
  const ListEmptyComponent = useCallback(
    () =>
      !isLoading ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🛡️</Text>
          {threads.length === 0 ? (
            <>
              <Text style={styles.emptyTitle}>Your inbox is empty</Text>
              <Text style={styles.emptySubtitle}>
                New messages will be scanned automatically as they arrive
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.emptyTitle}>No messages found</Text>
              <Text style={styles.emptySubtitle}>
                No messages match this filter
              </Text>
            </>
          )}
        </View>
      ) : null,
    [isLoading, threads.length],
  );

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.BACKGROUND} />
      <FlatList<SenderThread>
        data={filteredThreads}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={ListHeaderComponent}
        ListEmptyComponent={ListEmptyComponent}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.PRIMARY}
            colors={[COLORS.PRIMARY]}
          />
        }
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.BACKGROUND,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    flexGrow: 1,
  },

  // ── Header ──────────────────────────────────────────────────────────────────
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: 20,
    paddingBottom: 16,
  },
  brandGreen: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.PRIMARY,
  },
  brandWhite: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.TEXT,
  },
  tagline: {
    fontSize: 11,
    color: COLORS.MUTED,
    letterSpacing: 1.5,
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeOnline: {
    backgroundColor: 'rgba(0,229,160,0.1)',
    borderColor: 'rgba(0,229,160,0.3)',
  },
  badgeOffline: {
    backgroundColor: 'rgba(255,77,109,0.1)',
    borderColor: 'rgba(255,77,109,0.3)',
  },
  statusText: {
    fontSize: 11,
  },
  clock: {
    fontSize: 12,
    color: COLORS.MUTED,
    marginTop: 6,
    fontFamily: FONTS.MONO,
  },
  settingsBtn: {
    alignSelf: 'flex-end',
    marginBottom: 8,
  },
  settingsIcon: {
    fontSize: 22,
  },
  scanBanner: {
    backgroundColor: 'rgba(0,229,160,0.08)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,229,160,0.15)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
    marginHorizontal: -16,
  },
  scanBannerText: {
    fontSize: 12,
    color: COLORS.PRIMARY,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.BORDER,
    marginBottom: 16,
  },

  // ── Stats ───────────────────────────────────────────────────────────────────
  statsRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  statGap: {
    width: 10,
  },

  // ── Filter chips ────────────────────────────────────────────────────────────
  filterScroll: {
    marginBottom: 16,
  },
  filterContent: {
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: COLORS.PRIMARY,
  },
  chipInactive: {
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  chipText: {
    fontSize: 13,
  },
  chipTextActive: {
    color: COLORS.BACKGROUND,
    fontWeight: 'bold',
  },
  chipTextInactive: {
    color: COLORS.MUTED,
  },

  // ── Section label ────────────────────────────────────────────────────────────
  sectionLabel: {
    fontSize: 10,
    color: COLORS.MUTED,
    letterSpacing: 1.5,
    marginBottom: 10,
  },

  // ── Loading ──────────────────────────────────────────────────────────────────
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.MUTED,
    marginTop: 12,
  },

  // ── Empty state ──────────────────────────────────────────────────────────────
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyEmoji: {
    fontSize: 56,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.TEXT,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.MUTED,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default HomeScreen;
