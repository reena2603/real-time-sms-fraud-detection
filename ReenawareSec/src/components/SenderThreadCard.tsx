import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {formatDistanceToNow} from 'date-fns';
import type {MessageResult} from '../models/MessageResult';
import {getRiskColor, getRiskLabel} from '../models/MessageResult';
import {COLORS} from '../theme';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function worstRisk(messages: MessageResult[]): 'high' | 'medium' | 'low' {
  if (messages.some(m => m.riskLevel === 'high')) {
    return 'high';
  }
  if (messages.some(m => m.riskLevel === 'medium')) {
    return 'medium';
  }
  return 'low';
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface Props {
  sender: string;
  messages: MessageResult[]; // all messages for this sender, newest first
}

// ---------------------------------------------------------------------------
// SenderThreadCard
// ---------------------------------------------------------------------------
function SenderThreadCard({sender, messages}: Props): React.JSX.Element {
  const risk = worstRisk(messages.filter(m => m.isScanned));
  const riskColor = getRiskColor(risk);
  const latest = messages[0];
  const timeAgo = formatDistanceToNow(new Date(latest.timestamp), {
    addSuffix: true,
  });
  const preview =
    latest.body.length > 80 ? latest.body.slice(0, 80) + '...' : latest.body;

  const fraudCount = messages.filter(
    m => m.isScanned && (m.riskLevel === 'high' || m.riskLevel === 'medium'),
  ).length;

  return (
    <View style={styles.container}>
      {/* Left colour accent bar */}
      <View style={[styles.accentBar, {backgroundColor: riskColor}]} />

      <View style={styles.content}>
        {/* Top row — sender + timestamp */}
        <View style={styles.topRow}>
          <Text style={styles.sender} numberOfLines={1}>
            {sender}
          </Text>
          <Text style={styles.timeText}>{timeAgo}</Text>
        </View>

        {/* Message preview */}
        <Text style={styles.preview} numberOfLines={2}>
          {preview}
        </Text>

        {/* Bottom row — risk badge + message count */}
        <View style={styles.bottomRow}>
          <View
            style={[
              styles.riskChip,
              {backgroundColor: hexToRgba(riskColor, 0.12)},
            ]}>
            <Text style={[styles.riskChipText, {color: riskColor}]}>
              {getRiskLabel(risk)}
            </Text>
          </View>

          {fraudCount > 0 && (
            <Text style={styles.fraudCount}>{fraudCount} suspicious</Text>
          )}

          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>
              {messages.length} {messages.length === 1 ? 'msg' : 'msgs'}
            </Text>
          </View>
        </View>
      </View>

      {/* Chevron */}
      <Text style={styles.chevron}>›</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    overflow: 'hidden',
  },
  accentBar: {
    width: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sender: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.TEXT,
    flex: 1,
    marginRight: 8,
  },
  timeText: {
    fontSize: 11,
    color: COLORS.MUTED,
  },
  preview: {
    fontSize: 13,
    color: COLORS.MUTED,
    lineHeight: 18,
    marginBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  riskChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  riskChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  fraudCount: {
    fontSize: 11,
    color: COLORS.DANGER,
  },
  countBadge: {
    marginLeft: 'auto',
    backgroundColor: COLORS.SURFACE2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  countBadgeText: {
    fontSize: 11,
    color: COLORS.MUTED,
  },
  chevron: {
    fontSize: 22,
    color: COLORS.MUTED,
    alignSelf: 'center',
    paddingRight: 12,
  },
});

export default React.memo(SenderThreadCard);
