import React, {useEffect, useRef} from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {format} from 'date-fns';
import type {RootStackParamList} from '../../App';
import {
  getRiskColor,
  getRiskEmoji,
  getRiskLabel,
} from '../models/MessageResult';
import {COLORS} from '../theme';

// ---------------------------------------------------------------------------
// Route type
// ---------------------------------------------------------------------------
type DetailRouteProp = RouteProp<RootStackParamList, 'DetailScreen'>;

// ---------------------------------------------------------------------------
// Safety tips (shown only for high risk)
// ---------------------------------------------------------------------------
const SAFETY_TIPS = [
  'Never share your PIN or OTP with anyone, including agents.',
  'Legitimate M-Pesa, Tigo Pesa and Airtel Money services will never ask for your PIN via SMS.',
  'If you have already responded, call your telecom provider immediately to secure your account.',
  'Report fraud attempts to the Tanzania Communications Regulatory Authority (TCRA).',
];

// ---------------------------------------------------------------------------
// DetailScreen
// ---------------------------------------------------------------------------
function DetailScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const route = useRoute<DetailRouteProp>();
  const {message} = route.params;

  const riskColor = getRiskColor(message.riskLevel);
  const scoreBarAnim = useRef(new Animated.Value(0)).current;

  // Animate score bar on mount
  useEffect(() => {
    Animated.timing(scoreBarAnim, {
      toValue: message.score,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [scoreBarAnim, message.score]);

  const scoreBarWidth = scoreBarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const showFraudSignals =
    message.riskLevel === 'high' || message.riskLevel === 'medium';
  const showSafetyTips = message.riskLevel === 'high';

  const formattedDate = format(
    new Date(message.timestamp),
    'dd MMM yyyy, HH:mm',
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* ─────────────────────────────────────────────────────────────── */}
      {/* SECTION A — HEADER                                              */}
      {/* ─────────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Message Analysis</Text>

        {/* Spacer to keep title visually centred */}
        <View style={styles.backButton} />
      </View>
      <View style={styles.headerDivider} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* ───────────────────────────────────────────────────────────── */}
        {/* SECTION B — RISK BANNER                                       */}
        {/* ───────────────────────────────────────────────────────────── */}
        <View
          style={[
            styles.banner,
            {
              backgroundColor: hexToRgba(riskColor, 0.08),
              borderColor: hexToRgba(riskColor, 0.25),
            },
          ]}>
          {/* Emoji + Score percentage */}
          <View style={styles.bannerTopRow}>
            <Text style={styles.bannerEmoji}>
              {getRiskEmoji(message.riskLevel)}
            </Text>
            <Text style={[styles.bannerScore, {color: riskColor}]}>
              {Math.round(message.score * 100)}% Risk
            </Text>
          </View>

          {/* Risk label */}
          <Text style={[styles.bannerLabel, {color: riskColor}]}>
            {getRiskLabel(message.riskLevel).toUpperCase()}
          </Text>

          {/* Animated score bar */}
          <View style={styles.scoreBarTrack}>
            <Animated.View
              style={[
                styles.scoreBarFill,
                {width: scoreBarWidth, backgroundColor: riskColor},
              ]}
            />
          </View>
        </View>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* SECTION C — MESSAGE DETAILS CARD                              */}
        {/* ───────────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          {/* FROM */}
          <Text style={styles.detailLabel}>FROM</Text>
          <Text style={styles.detailValue}>{message.sender}</Text>

          <View style={styles.cardDivider} />

          {/* RECEIVED */}
          <Text style={styles.detailLabel}>RECEIVED</Text>
          <Text style={styles.detailValue}>{formattedDate}</Text>

          <View style={styles.cardDivider} />

          {/* MESSAGE BODY */}
          <Text style={styles.detailLabel}>MESSAGE</Text>
          <Text style={styles.messageBody}>{message.body}</Text>
        </View>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* SECTION D — FRAUD SIGNALS                                     */}
        {/* ───────────────────────────────────────────────────────────── */}
        {showFraudSignals ? (
          <>
            <Text style={styles.sectionTitle}>Why this was flagged</Text>
            <Text style={styles.sectionSubtitle}>
              The following patterns were detected in this message
            </Text>

            {message.reasons.map((reason, idx) => (
              <View key={idx} style={styles.reasonRow}>
                <View style={styles.reasonIcon}>
                  <Text style={styles.reasonIconText}>!</Text>
                </View>
                <Text style={styles.reasonText}>{reason}</Text>
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Why this was flagged</Text>
            <View style={styles.safeCard}>
              <Text style={styles.safeCardText}>
                ✅{'  '}No fraud signals detected in this message
              </Text>
            </View>
          </>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* SECTION E — SAFETY TIPS (high risk only)                      */}
        {/* ───────────────────────────────────────────────────────────── */}
        {showSafetyTips && (
          <>
            <Text style={styles.sectionTitle}>Stay Safe</Text>
            <View style={styles.card}>
              {SAFETY_TIPS.map((tip, idx) => (
                <View key={idx} style={styles.tipRow}>
                  <Text style={styles.tipBullet}>•</Text>
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* SECTION F — ACTION BUTTONS                                    */}
        {/* ───────────────────────────────────────────────────────────── */}
        <View style={styles.actionsContainer}>
          {showFraudSignals && (
            <TouchableOpacity
              style={styles.btnOutline}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}>
              <Text style={styles.btnOutlineText}>Mark as Safe</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.btnFilled,
              showFraudSignals ? styles.btnFilledSpaced : undefined,
            ]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}>
            <Text style={styles.btnFilledText}>Close</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.BACKGROUND,
  },

  // ── Header ─────────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backButton: {
    minWidth: 70,
  },
  backText: {
    fontSize: 14,
    color: COLORS.PRIMARY,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.TEXT,
  },
  headerDivider: {
    height: 1,
    backgroundColor: COLORS.BORDER,
  },

  // ── Scroll ──────────────────────────────────────────────────────────────────
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },

  // ── Risk banner ─────────────────────────────────────────────────────────────
  banner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
    marginTop: 16,
  },
  bannerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerEmoji: {
    fontSize: 32,
  },
  bannerScore: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  bannerLabel: {
    fontSize: 12,
    letterSpacing: 2,
    marginTop: 8,
  },
  scoreBarTrack: {
    height: 6,
    backgroundColor: COLORS.BORDER,
    borderRadius: 3,
    marginTop: 14,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: 6,
    borderRadius: 3,
  },

  // ── Detail card ─────────────────────────────────────────────────────────────
  card: {
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  detailLabel: {
    fontSize: 10,
    color: COLORS.MUTED,
    letterSpacing: 1.5,
  },
  detailValue: {
    fontSize: 14,
    color: COLORS.TEXT,
    fontWeight: 'bold',
    marginTop: 4,
  },
  cardDivider: {
    height: 1,
    backgroundColor: COLORS.BORDER,
    marginVertical: 12,
  },
  messageBody: {
    fontSize: 14,
    color: COLORS.TEXT,
    lineHeight: 22,
    marginTop: 6,
  },

  // ── Section headings ────────────────────────────────────────────────────────
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.TEXT,
    marginTop: 24,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.MUTED,
    marginTop: 4,
    marginBottom: 12,
  },

  // ── Reason rows ─────────────────────────────────────────────────────────────
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,77,109,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,77,109,0.15)',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    gap: 10,
  },
  reasonIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,77,109,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  reasonIconText: {
    fontSize: 12,
    color: COLORS.DANGER,
    fontWeight: 'bold',
  },
  reasonText: {
    fontSize: 13,
    color: COLORS.TEXT,
    flex: 1,
    lineHeight: 18,
  },

  // ── Safe card ───────────────────────────────────────────────────────────────
  safeCard: {
    backgroundColor: 'rgba(0,229,160,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(0,229,160,0.15)',
    borderRadius: 8,
    padding: 16,
    marginTop: 12,
  },
  safeCardText: {
    fontSize: 13,
    color: COLORS.PRIMARY,
  },

  // ── Safety tips ─────────────────────────────────────────────────────────────
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  tipBullet: {
    fontSize: 14,
    color: COLORS.PRIMARY,
    marginRight: 8,
    lineHeight: 20,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.MUTED,
    lineHeight: 20,
  },

  // ── Action buttons ──────────────────────────────────────────────────────────
  actionsContainer: {
    marginTop: 24,
    marginBottom: 32,
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: COLORS.PRIMARY,
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  btnOutlineText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.PRIMARY,
  },
  btnFilled: {
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  btnFilledText: {
    fontSize: 15,
    color: COLORS.TEXT,
  },
  btnFilledSpaced: {
    marginTop: 10,
  },
});

export default DetailScreen;
