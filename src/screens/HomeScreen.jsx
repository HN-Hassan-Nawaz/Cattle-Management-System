// src/screens/HomeScreen.js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Toast from 'react-native-toast-message';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const API_BASE = 'https://cattle-backend-rouge.vercel.app';

const GREEN = '#2e7d32';
const BG = '#f4f6f5';
const CARD_BG = '#fff';
const RESERVED_BOTTOM = 96; // space for FAB + breathing room

export default function HomeScreen({ navigation, route, user: userProp }) {
  const insets = useSafeAreaInsets();
  const [displayName, setDisplayName] = useState('');
  const [syncing, setSyncing] = useState(false);

  // Keep display name in sync with props & storage
  useEffect(() => {
    const fromProp =
      userProp?.name ??
      userProp?.fullName ??
      userProp?.username ??
      userProp?.email?.split('@')[0] ??
      '';

    if (fromProp) {
      setDisplayName(fromProp);
      return;
    }

    (async () => {
      try {
        const cached = await AsyncStorage.getItem('auth_user');
        if (cached) {
          const u = JSON.parse(cached);
          const n =
            u?.name ?? u?.fullName ?? u?.username ?? u?.email?.split('@')[0] ?? '';
          setDisplayName(n);
        }
      } catch { }
    })();
  }, [userProp, route?.params]);

  const handleSync = async () => {
    try {
      setSyncing(true);
      const res = await axios.post(`${API_BASE}/sync`);
      Toast.show({ type: 'success', text1: 'Sync complete', text2: res.data?.message || 'Done' });
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Sync failed', text2: e.message });
    } finally {
      setSyncing(false);
    }
  };

  const Tile = ({ title, icon, onPress }) => (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.card}>
      <View style={styles.cardIconWrap}>
        <Icon name={icon} size={44} color={GREEN} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={GREEN} />

      {/* App bar */}
      <View style={[styles.appBar, { paddingTop: insets.top }]}>
        <View style={styles.appBarRow}>
          <TouchableOpacity
            onPress={() => navigation?.toggleDrawer?.()}
            style={styles.barBtn}
            activeOpacity={0.85}
          >
            <Icon name="menu" size={22} color="#fff" />
          </TouchableOpacity>

          <Text numberOfLines={1} style={styles.AppName}>
            Cattle Management System
          </Text>

          <TouchableOpacity
            onPress={() => Toast.show({ type: 'info', text1: 'Notifications' })}
            style={styles.barBtn}
            activeOpacity={0.85}
          >
            <Icon name="bell" size={20} color="#ffec80" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Curved green hero with user name at bottom-right */}
      <View style={styles.hero}>
        <View style={styles.heroDecor} />
        <View style={styles.heroNameBox}>
          <Icon name="account" size={18} color="#e8f5e9" />
          <Text numberOfLines={1} style={styles.heroNameText}>
            {displayName || 'Guest'}
          </Text>
        </View>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + RESERVED_BOTTOM },
        ]}
      >
        <View style={styles.grid}>
          <Tile title="Cattle" icon="cow" onPress={() => navigation.navigate('Cattle')} />
          <Tile
            title="Milk Records"
            icon="bottle-soda"
            onPress={() => navigation.navigate('MilkRecords')}
          />
          <Tile
            title="Transactions"
            icon="currency-usd"
            onPress={() => navigation.navigate('Transactions')}
          />
          <Tile title="Reports" icon="chart-bar" onPress={() => navigation.navigate('Reports')} />
        </View>
      </ScrollView>

      {/* FAB lifted above bottom inset */}
      <TouchableOpacity
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        onPress={handleSync}
        disabled={syncing}
        activeOpacity={0.9}
      >
        <Icon name="sync" size={18} color="#fff" />
        <Text style={styles.fabText}>{syncing ? 'Syncing…' : 'Sync data'}</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },

  /* App bar */
  appBar: { backgroundColor: GREEN },
  appBarRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  barBtn: {
    height: 40,
    width: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  AppName: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '900', textAlign: 'center' },

  /* Green hero under bar */
  hero: {
    backgroundColor: GREEN,
    height: 140,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    marginBottom: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  // subtle lighter shape for a premium look
  heroDecor: {
    position: 'absolute',
    right: -40,
    top: -30,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(85, 221, 80, 0.1)',
  },
  // user name chip at bottom-right
  heroNameBox: {
    position: 'absolute',
    right: 16,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  heroNameText: { color: '#fff', fontWeight: '800', maxWidth: 220 },

  /* Page content */
  scroll: { flex: 1, backgroundColor: BG },
  content: {
    paddingHorizontal: 16,
    paddingTop: 40,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    backgroundColor: CARD_BG,
    borderRadius: 18,
    paddingVertical: 22,
    paddingHorizontal: 14,
    marginBottom: 14,
    alignItems: 'center',

    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
  },
  cardIconWrap: {
    width: 70,
    height: 70,
    borderRadius: 16,
    backgroundColor: '#e8f5e9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#2f2f2f', textAlign: 'center' },

  /* FAB */
  fab: {
    position: 'absolute',
    right: 18,
    backgroundColor: '#ffa000',
    borderRadius: 28,
    paddingHorizontal: 16,
    height: 48,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  fabText: { color: '#fff', fontWeight: '700' },
});
