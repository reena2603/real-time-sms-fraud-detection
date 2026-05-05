export interface MessageResult {
  id: string;
  sender: string;
  body: string;
  score: number;
  label: 'fraud' | 'legitimate' | 'unknown';
  riskLevel: 'high' | 'medium' | 'low';
  reasons: string[];
  timestamp: string; // ISO 8601 string — keeps navigation params serializable
  isScanned: boolean;
}

export function getRiskColor(riskLevel: string): string {
  switch (riskLevel) {
    case 'high':
      return '#FF4D6D';
    case 'medium':
      return '#FFD166';
    case 'low':
      return '#00E5A0';
    default:
      return '#6B7A87';
  }
}

export function getRiskEmoji(riskLevel: string): string {
  switch (riskLevel) {
    case 'high':
      return '\u274C';
    case 'medium':
      return '\u26A0\uFE0F';
    case 'low':
      return '\u2705';
    default:
      return '\u2022';
  }
}

export function getRiskLabel(riskLevel: string): string {
  switch (riskLevel) {
    case 'high':
      return 'High Risk';
    case 'medium':
      return 'Suspicious';
    case 'low':
      return 'Safe';
    default:
      return 'Unknown';
  }
}

export function createUnscannedResult(
  sender: string,
  body: string,
): MessageResult {
  return {
    id: Date.now().toString(),
    sender,
    body,
    score: 0,
    label: 'unknown',
    riskLevel: 'low',
    reasons: [],
    timestamp: new Date().toISOString(),
    isScanned: false,
  };
}
