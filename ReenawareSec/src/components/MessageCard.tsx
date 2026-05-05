import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet, Text, View} from 'react-native';
import {formatDistanceToNow} from 'date-fns';
import type {MessageResult} from '../models/MessageResult';
import {
  getRiskColor,
  getRiskEmoji,
  getRiskLabel,
} from '../models/MessageResult';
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

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
interface Props {
  message: MessageResult;
}

function MessageCard({message}: Props): React.JSX.Element {
  const pulseAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (!message.isScanned) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.3,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [message.isScanned, pulseAnim]);

  const riskColor = getRiskColor(message.riskLevel);

  const bodyPreview =
    message.body.length > 90 ? message.body.slice(0, 90) + '...' : message.body;

  const timeAgo = formatDistanceToNow(new Date(message.timestamp), {
    addSuffix: true,
  });

  const showReasons =
    message.isScanned &&
    (message.riskLevel === 'high' || message.riskLevel === 'medium') &&
    message.reasons.length > 0;

  return (
    <View style={styles.container}>
      {/* Left colour accent bar */}
      <View style={[styles.accentBar, {backgroundColor: riskColor}]} />

      {/* Main content */}
      <View style={styles.content}>
        {/* Top row — sender + timestamp */}
        <View style={styles.topRow}>
          <Text style={styles.sender} numberOfLines={1}>
            {message.sender}
          </Text>
          <Text style={styles.timeText}>{timeAgo}</Text>
        </View>

        {/* Message body preview */}
        <Text style={styles.body}>{bodyPreview}</Text>

        {/* Bottom row — scanning indicator or risk result */}
        <View style={styles.bottomRow}>
          {!message.isScanned ? (
            <View style={styles.analysingRow}>
              <Animated.View style={[styles.pulseDot, {opacity: pulseAnim}]} />
              <Text style={styles.analysingText}>Analysing...</Text>
            </View>
          ) : (
            <View>
              <Text style={[styles.riskLabel, {color: riskColor}]}>
                {getRiskEmoji(message.riskLevel)}{' '}
                {getRiskLabel(message.riskLevel)}
              </Text>

              {showReasons && (
                <View style={styles.reasonsRow}>
                  {message.reasons.slice(0, 2).map((reason, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.reasonChip,
                        {
                          backgroundColor: hexToRgba(riskColor, 0.1),
                          borderColor: hexToRgba(riskColor, 0.25),
                        },
                      ]}>
                      <Text
                        style={[styles.reasonText, {color: riskColor}]}
                        numberOfLines={1}>
                        {reason.length > 40
                          ? reason.slice(0, 40) + '...'
                          : reason}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.SURFACE,
    borderRadius: 10,
    marginBottom: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  accentBar: {
    width: 3,
  },
  content: {
    flex: 1,
    paddingLeft: 14,
    paddingRight: 12,
    paddingVertical: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sender: {
    flex: 1,
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.TEXT,
    marginRight: 8,
  },
  timeText: {
    fontSize: 11,
    color: COLORS.MUTED,
    flexShrink: 0,
  },
  body: {
    fontSize: 13,
    color: COLORS.MUTED,
    marginTop: 4,
    lineHeight: 18,
  },
  bottomRow: {
    marginTop: 8,
  },
  analysingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.MUTED,
    marginRight: 6,
  },
  analysingText: {
    fontSize: 11,
    color: COLORS.MUTED,
  },
  riskLabel: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  reasonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  reasonChip: {
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    marginRight: 6,
    marginTop: 4,
  },
  reasonText: {
    fontSize: 10,
  },
});

export default React.memo(MessageCard);
