import {NativeModules} from 'react-native';
import SmsRetriever from 'react-native-sms-retriever';
import type {SmsListenerEvent} from 'react-native-sms-retriever';
import {createUnscannedResult} from '../models/MessageResult';
import type {MessageResult} from '../models/MessageResult';

// ---------------------------------------------------------------------------
// react-native-get-sms-android does not ship TypeScript types, so we declare
// the minimal shape we use here.
// ---------------------------------------------------------------------------
interface SmsFilter {
  box: string;
  maxCount: number;
  indexFrom: number;
  minDate?: number;
}

interface RawSms {
  _id: string;
  address: string;
  body: string;
  date: number;
}

const SmsAndroid = NativeModules.Sms as {
  list(
    filter: string,
    failCallback: (err: string) => void,
    successCallback: (count: number, smsList: string) => void,
  ): void;
};

// ---------------------------------------------------------------------------
// fetchInbox — read existing messages from the SMS inbox
// ---------------------------------------------------------------------------
export async function fetchInbox(
  limit: number = 50,
  since?: number,
): Promise<MessageResult[]> {
  return new Promise(resolve => {
    if (!SmsAndroid) {
      console.warn('[smsService] SmsAndroid native module not available');
      resolve([]);
      return;
    }

    const filter: SmsFilter = {
      box: 'inbox',
      maxCount: limit,
      indexFrom: 0,
      ...(since !== undefined && {minDate: since}),
    };

    SmsAndroid.list(
      JSON.stringify(filter),
      (err: string) => {
        console.warn('[smsService] fetchInbox error:', err);
        resolve([]);
      },
      (_count: number, smsList: string) => {
        try {
          const arr: RawSms[] = JSON.parse(smsList);
          const results: MessageResult[] = arr
            .map(sms => {
              const result = createUnscannedResult(
                sms.address ?? 'Unknown',
                sms.body ?? '',
              );
              // Override the id and timestamp with real SMS data
              return {
                ...result,
                id: String(sms._id),
                timestamp: new Date(sms.date).toISOString(),
              };
            })
            // sort newest first
            .sort(
              (a, b) => b.timestamp.localeCompare(a.timestamp),
            );
          resolve(results);
        } catch (parseErr) {
          console.warn('[smsService] JSON parse error:', parseErr);
          resolve([]);
        }
      },
    );
  });
}

// ---------------------------------------------------------------------------
// startListening / stopListening — real-time incoming SMS
// ---------------------------------------------------------------------------

// Android SMS Retriever API expires after ~5 minutes; renew every 4 minutes.
const RETRIEVER_RENEWAL_MS = 4 * 60 * 1000;
let renewalTimer: ReturnType<typeof setInterval> | null = null;

export function startListening(
  onMessage: (message: MessageResult) => void,
): void {
  SmsRetriever.startSmsRetriever()
    .then(() => {
      SmsRetriever.addSmsListener((event: SmsListenerEvent) => {
        if (!event.message) {
          return;
        }
        // Incoming SMS body is the full OTP/message string;
        // sender is not available via the retriever API so we fall back.
        const result = createUnscannedResult('Unknown', event.message);
        onMessage(result);
      });
    })
    .catch(err => {
      console.warn('[smsService] startSmsRetriever failed:', err);
    });

  // Re-register before the 5-minute window expires so the listener never drops.
  if (renewalTimer !== null) {
    clearInterval(renewalTimer);
  }
  renewalTimer = setInterval(() => {
    SmsRetriever.startSmsRetriever().catch(err =>
      console.warn('[smsService] retriever renewal failed:', err),
    );
  }, RETRIEVER_RENEWAL_MS);
}

export function stopListening(): void {
  if (renewalTimer !== null) {
    clearInterval(renewalTimer);
    renewalTimer = null;
  }
  try {
    SmsRetriever.removeSmsListener();
  } catch (err) {
    console.warn('[smsService] removeSmsListener failed:', err);
  }
}
