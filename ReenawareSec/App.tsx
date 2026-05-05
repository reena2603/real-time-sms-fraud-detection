import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {PERMISSIONS, requestMultiple, RESULTS} from 'react-native-permissions';
import HomeScreen from './src/screens/HomeScreen';
import DetailScreen from './src/screens/DetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ThreadScreen from './src/screens/ThreadScreen';
import type {MessageResult} from './src/models/MessageResult';
import {COLORS} from './src/theme';

export type RootStackParamList = {
  Home: undefined;
  ThreadScreen: {sender: string; messages: MessageResult[]};
  DetailScreen: {message: MessageResult};
  SettingsScreen: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

async function requestAppPermissions(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  const granted = await requestMultiple([PERMISSIONS.ANDROID.READ_SMS]);
  if (granted[PERMISSIONS.ANDROID.READ_SMS] !== RESULTS.GRANTED) {
    console.warn(
      '[Reenaware] READ_SMS permission not granted:',
      granted[PERMISSIONS.ANDROID.READ_SMS],
    );
  }

  // POST_NOTIFICATIONS (Android 13+ / API 33) — request via PermissionsAndroid
  // so we avoid the missing type in this version of react-native-permissions
  if (Platform.Version >= 33) {
    const {PermissionsAndroid} = require('react-native');
    const notifStatus = await PermissionsAndroid.request(
      'android.permission.POST_NOTIFICATIONS',
    );
    if (notifStatus !== 'granted') {
      console.warn(
        '[Reenaware] POST_NOTIFICATIONS permission not granted:',
        notifStatus,
      );
    }
  }
}

function App(): React.JSX.Element {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    requestAppPermissions();
    const timer = setTimeout(() => setIsReady(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (!isReady) {
    return (
      <View style={styles.splash}>
        <StatusBar
          barStyle="light-content"
          backgroundColor={COLORS.BACKGROUND}
          translucent={false}
        />
        <Text style={styles.splashEmoji}>🛡️</Text>
        <Text style={styles.splashTitle}>Reenaware Security</Text>
        <Text style={styles.splashSubtitle}>Initialising protection...</Text>
        <ActivityIndicator
          color={COLORS.PRIMARY}
          size="large"
          style={styles.splashLoader}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.BACKGROUND}
        translucent={false}
      />
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerShown: false,
            contentStyle: {backgroundColor: COLORS.BACKGROUND},
            animation: 'fade',
          }}>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="ThreadScreen" component={ThreadScreen} />
          <Stack.Screen name="DetailScreen" component={DetailScreen} />
          <Stack.Screen name="SettingsScreen" component={SettingsScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.BACKGROUND,
  },
  splash: {
    flex: 1,
    backgroundColor: COLORS.BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashEmoji: {
    fontSize: 64,
  },
  splashTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.PRIMARY,
    marginTop: 16,
  },
  splashSubtitle: {
    fontSize: 13,
    color: COLORS.MUTED,
    marginTop: 8,
  },
  splashLoader: {
    marginTop: 24,
  },
});

export default App;
