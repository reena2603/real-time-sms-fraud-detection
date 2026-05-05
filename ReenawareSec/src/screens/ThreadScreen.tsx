import React, {useCallback} from 'react';
import {
  FlatList,
  ListRenderItemInfo,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../App';
import type {MessageResult} from '../models/MessageResult';
import MessageCard from '../components/MessageCard';
import {COLORS} from '../theme';

// ---------------------------------------------------------------------------
// Route type
// ---------------------------------------------------------------------------
type ThreadRouteProp = RouteProp<RootStackParamList, 'ThreadScreen'>;

// ---------------------------------------------------------------------------
// ThreadScreen
// ---------------------------------------------------------------------------
function ThreadScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<ThreadRouteProp>();
  const {sender, messages} = route.params;

  const fraudCount = messages.filter(
    m => m.isScanned && (m.riskLevel === 'high' || m.riskLevel === 'medium'),
  ).length;

  const renderItem = useCallback(
    ({item}: ListRenderItemInfo<MessageResult>) => (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => navigation.navigate('DetailScreen', {message: item})}>
        <MessageCard message={item} />
      </TouchableOpacity>
    ),
    [navigation],
  );

  const keyExtractor = useCallback((item: MessageResult) => item.id, []);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {sender}
          </Text>
          <Text style={styles.headerSubtitle}>
            {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            {fraudCount > 0 ? `  ·  ${fraudCount} suspicious` : ''}
          </Text>
        </View>
        {/* Spacer */}
        <View style={styles.backButton} />
      </View>
      <View style={styles.divider} />

      <FlatList
        data={messages}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No messages</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.BACKGROUND,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: {
    width: 70,
  },
  backText: {
    fontSize: 14,
    color: COLORS.PRIMARY,
    fontWeight: '600',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.TEXT,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.MUTED,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.BORDER,
  },
  list: {
    paddingTop: 12,
    paddingBottom: 24,
  },
  empty: {
    alignItems: 'center',
    marginTop: 60,
  },
  emptyText: {
    color: COLORS.MUTED,
    fontSize: 14,
  },
});

export default ThreadScreen;
