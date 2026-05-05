import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createUnscannedResult} from '../models/MessageResult';
import type {MessageResult} from '../models/MessageResult';

export const BASE_URL = 'http://10.0.2.2:8000';

async function getBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem('api_base_url');
  const url = saved ?? BASE_URL;
  console.log('[API] Using base URL:', url);
  return url.replace(/\/$/, '');
}

function makeClient(baseURL: string) {
  return axios.create({
    baseURL,
    timeout: 15000,
    headers: {'Content-Type': 'application/json'},
  });
}

// ---------------------------------------------------------------------------
// Raw shapes returned by the FastAPI backend
// ---------------------------------------------------------------------------
interface AnalyseResponse {
  score: number;
  label: string;
  risk_level: string;
  reasons: string[];
}

// ---------------------------------------------------------------------------
// Maps a raw API response onto a complete MessageResult
// ---------------------------------------------------------------------------
function mapResponse(
  raw: AnalyseResponse,
  sender: string,
  body: string,
): MessageResult {
  const riskLevel = (['high', 'medium', 'low'] as const).includes(
    raw.risk_level as 'high' | 'medium' | 'low',
  )
    ? (raw.risk_level as 'high' | 'medium' | 'low')
    : 'low';

  const label = (['fraud', 'legitimate', 'unknown'] as const).includes(
    raw.label as 'fraud' | 'legitimate' | 'unknown',
  )
    ? (raw.label as 'fraud' | 'legitimate' | 'unknown')
    : 'unknown';

  return {
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    sender,
    body,
    score: raw.score,
    label,
    riskLevel,
    reasons: raw.reasons ?? [],
    timestamp: new Date().toISOString(),
    isScanned: true,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function checkHealth(): Promise<boolean> {
  try {
    const baseURL = await getBaseUrl();
    const client = makeClient(baseURL);
    const response = await client.get('/health');
    console.log('[API] /health response:', JSON.stringify(response.data));
    return true;
  } catch (e: any) {
    // If we got ANY HTTP response the server is up — only a network-level
    // error (no response at all) means truly offline.
    if (e?.response) {
      console.log('[API] /health reachable (status:', e.response.status, ')');
      return true;
    }
    console.log('[API] /health unreachable:', e?.message, e?.code);
    return false;
  }
}

export async function analyseMessage(
  body: string,
  sender: string,
): Promise<MessageResult> {
  try {
    const baseURL = await getBaseUrl();
    const client = makeClient(baseURL);
    const response = await client.post<AnalyseResponse>('/analyse', {
      message: body,
      sender,
    });
    console.log('[API] /analyse response:', JSON.stringify(response.data));
    return mapResponse(response.data, sender, body);
  } catch (e: any) {
    console.log('[API] /analyse error:', e?.message, e?.code);
    const fallback = createUnscannedResult(sender, body);
    return {
      ...fallback,
      label: 'unknown',
      riskLevel: 'low',
      reasons: ['API unreachable \u2014 check connection'],
      isScanned: true,
    };
  }
}

export async function analyseBatch(
  messages: Array<{body: string; sender: string}>,
): Promise<MessageResult[]> {
  try {
    const baseURL = await getBaseUrl();
    const client = makeClient(baseURL);
    const payload = messages.map(m => ({message: m.body, sender: m.sender}));
    console.log('[API] /analyse/batch sending', payload.length, 'messages');
    const response = await client.post<AnalyseResponse[]>(
      '/analyse/batch',
      payload,
    );
    return response.data.map((raw, i) =>
      mapResponse(raw, messages[i].sender, messages[i].body),
    );
  } catch (e: any) {
    console.log('[API] /analyse/batch error:', e?.message, e?.code);
    return [];
  }
}
