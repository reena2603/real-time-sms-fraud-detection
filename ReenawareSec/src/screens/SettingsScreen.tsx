import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import {COLORS, FONTS} from '../theme';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const DEFAULT_API_URL = 'http://10.0.2.2:8000';
const STORAGE_KEY = 'api_base_url';

const APP_INFO = [
  {label: 'App Name', value: 'Reenaware Security'},
  {label: 'Version', value: '1.0.0'},
  {label: 'Platform', value: 'Android'},
  {label: 'Purpose', value: 'Mobile Money Fraud Detection'},
  {label: 'Region', value: 'Tanzania'},
  {label: 'Built with', value: 'React Native + FastAPI + ML'},
];

const HOW_IT_WORKS = [
  "The app reads your incoming SMS messages in real time using Android's SMS broadcast receiver.",
  'Each message is sent to the Reenaware Security API which runs a machine learning model trained on Tanzania mobile money fraud patterns.',
  'The API returns a fraud risk score, a label, and the specific signals that triggered the alert.',
  'If a message is high or medium risk, you receive an immediate notification so you can act before responding.',
];

// ---------------------------------------------------------------------------
// SettingsScreen
// ---------------------------------------------------------------------------
function SettingsScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const [apiUrl, setApiUrl] = useState<string>(DEFAULT_API_URL);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isTestingApi, setIsTestingApi] = useState<boolean>(false);
  const [apiTestResult, setApiTestResult] = useState<
    'online' | 'offline' | 'untested'
  >('untested');

  // Load saved URL on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(saved => {
      if (saved) {
        setApiUrl(saved);
      }
    });
  }, []);

  const handleTestConnection = useCallback(async () => {
    setIsTestingApi(true);
    setApiTestResult('untested');
    try {
      const base = apiUrl.replace(/\/$/, '');
      await axios.get(`${base}/health`, {timeout: 15000});
      setApiTestResult('online');
    } catch (e: any) {
      // Any HTTP response (e.g. 404) means the server is reachable
      if (e?.response) {
        setApiTestResult('online');
      } else {
        setApiTestResult('offline');
      }
    } finally {
      setIsTestingApi(false);
    }
  }, [apiUrl]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, apiUrl);
      Alert.alert(
        'Saved ✓',
        'API URL saved. Restart the app to apply the new address.',
      );
    } catch (_e) {
      Alert.alert('Error', 'Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  }, [apiUrl]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* HEADER                                                              */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.backButton} />
      </View>
      <View style={styles.headerDivider} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* API CONFIGURATION                                                   */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        <Text style={styles.sectionLabel}>API CONFIGURATION</Text>
        <View style={styles.card}>
          <Text style={styles.inputLabel}>Backend API URL</Text>
          <TextInput
            style={styles.textInput}
            value={apiUrl}
            onChangeText={text => {
              setApiUrl(text);
              setApiTestResult('untested');
            }}
            placeholder="http://10.0.2.2:8000"
            placeholderTextColor={COLORS.MUTED}
            autoCapitalize="none"
            keyboardType="url"
            autoCorrect={false}
          />
          <Text style={styles.helperText}>
            {
              "• Use 10.0.2.2:8000 for Android emulator\n• Use your PC's local IP for a physical device\n• Use your server URL for production"
            }
          </Text>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.btnTest}
              onPress={handleTestConnection}
              disabled={isTestingApi}
              activeOpacity={0.7}>
              {isTestingApi ? (
                <ActivityIndicator color={COLORS.PRIMARY} size="small" />
              ) : (
                <Text style={styles.btnTestText}>Test Connection</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btnSave}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.7}>
              {isSaving ? (
                <ActivityIndicator color={COLORS.BACKGROUND} size="small" />
              ) : (
                <Text style={styles.btnSaveText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          {apiTestResult === 'online' && (
            <Text style={styles.testResultOnline}>✓ Connected</Text>
          )}
          {apiTestResult === 'offline' && (
            <Text style={styles.testResultOffline}>✗ Unreachable</Text>
          )}
        </View>

        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* ABOUT                                                               */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        <Text style={[styles.sectionLabel, styles.sectionLabelSpaced]}>
          ABOUT
        </Text>
        <View style={styles.aboutCard}>
          {APP_INFO.map((row, idx) => (
            <View
              key={row.label}
              style={[
                styles.aboutRow,
                idx < APP_INFO.length - 1 && styles.aboutRowBorder,
              ]}>
              <Text style={styles.aboutLabel}>{row.label}</Text>
              <Text style={styles.aboutValue}>{row.value}</Text>
            </View>
          ))}
        </View>

        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* HOW IT WORKS                                                        */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        <Text style={[styles.sectionLabel, styles.sectionLabelSpaced]}>
          HOW IT WORKS
        </Text>
        <View style={styles.card}>
          {HOW_IT_WORKS.map((step, idx) => (
            <View
              key={idx}
              style={[
                styles.stepRow,
                idx < HOW_IT_WORKS.length - 1 && styles.stepRowSpaced,
              ]}>
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>{idx + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* DISCLAIMER                                                          */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        <View style={styles.disclaimerCard}>
          <Text style={styles.disclaimerText}>
            {
              '⚠️  This app is a university research prototype. It uses a machine learning model trained on synthetic data and may not catch all fraud attempts. Always exercise caution with unsolicited messages asking for your PIN, OTP, or personal details.'
            }
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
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
    paddingTop: 20,
    paddingBottom: 40,
  },

  // ── Section label ────────────────────────────────────────────────────────────
  sectionLabel: {
    fontSize: 10,
    color: COLORS.MUTED,
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  sectionLabelSpaced: {
    marginTop: 24,
  },

  // ── Card ─────────────────────────────────────────────────────────────────────
  card: {
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 12,
    padding: 16,
  },

  // ── API config inputs ────────────────────────────────────────────────────────
  inputLabel: {
    fontSize: 12,
    color: COLORS.MUTED,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: COLORS.BACKGROUND,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 8,
    padding: 12,
    color: COLORS.TEXT,
    fontSize: 13,
    fontFamily: FONTS.MONO,
  },
  helperText: {
    fontSize: 11,
    color: COLORS.MUTED,
    lineHeight: 18,
    marginTop: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 10,
  },
  btnTest: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.PRIMARY,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
  },
  btnTestText: {
    fontSize: 13,
    color: COLORS.PRIMARY,
  },
  btnSave: {
    flex: 1,
    backgroundColor: COLORS.PRIMARY,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
  },
  btnSaveText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.BACKGROUND,
  },
  testResultOnline: {
    fontSize: 12,
    color: COLORS.PRIMARY,
    marginTop: 10,
  },
  testResultOffline: {
    fontSize: 12,
    color: COLORS.DANGER,
    marginTop: 10,
  },

  // ── About card ───────────────────────────────────────────────────────────────
  aboutCard: {
    backgroundColor: COLORS.SURFACE,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
    borderRadius: 12,
    overflow: 'hidden',
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  aboutRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.BORDER,
  },
  aboutLabel: {
    fontSize: 12,
    color: COLORS.MUTED,
  },
  aboutValue: {
    fontSize: 13,
    color: COLORS.TEXT,
    textAlign: 'right',
    flex: 1,
    marginLeft: 16,
  },

  // ── How it works ────────────────────────────────────────────────────────────
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepRowSpaced: {
    marginBottom: 14,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  stepNumber: {
    fontSize: 12,
    color: COLORS.PRIMARY,
    fontWeight: 'bold',
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.MUTED,
    lineHeight: 20,
  },

  // ── Disclaimer ──────────────────────────────────────────────────────────────
  disclaimerCard: {
    backgroundColor: 'rgba(255,209,102,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,209,102,0.2)',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    marginBottom: 8,
  },
  disclaimerText: {
    fontSize: 12,
    color: COLORS.WARNING,
    lineHeight: 18,
  },
});

export default SettingsScreen;
