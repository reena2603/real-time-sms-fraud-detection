import notifee, {AndroidImportance} from '@notifee/react-native';
import type {MessageResult} from '../models/MessageResult';

const CHANNEL_ID = 'fraud_alerts';

// ---------------------------------------------------------------------------
// initNotifications — call once at app start (e.g. in App.tsx useEffect)
// ---------------------------------------------------------------------------
export async function initNotifications(): Promise<void> {
  try {
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: 'Fraud Alerts',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
    });
  } catch (err) {
    console.warn('[notificationService] initNotifications failed:', err);
  }
}

// ---------------------------------------------------------------------------
// showFraudAlert — display a high-priority notification for risky messages
// ---------------------------------------------------------------------------
export async function showFraudAlert(message: MessageResult): Promise<void> {
  if (message.riskLevel !== 'high' && message.riskLevel !== 'medium') {
    return;
  }

  const preview =
    message.body.length > 80 ? message.body.slice(0, 80) + '...' : message.body;

  try {
    await notifee.displayNotification({
      title: '\u26A0\uFE0F Suspicious Message \u2014 Reenaware Security',
      body: preview,
      android: {
        channelId: CHANNEL_ID,
        pressAction: {
          id: 'default',
        },
      },
    });
  } catch (err) {
    console.warn('[notificationService] showFraudAlert failed:', err);
  }
}
