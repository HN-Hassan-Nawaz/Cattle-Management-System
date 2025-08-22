// src/screens/CattleScreen.js  (add/edit unchanged; delete added)
import React, { useCallback, useState } from 'react';
import {
    SafeAreaView, View, Text, StyleSheet, TouchableOpacity, StatusBar,
    FlatList, RefreshControl, TextInput, Platform, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Toast from 'react-native-toast-message';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const GREEN = '#2e7d32';
const AMBER = '#ffb300';
const ORANGE = '#ffa000';
const RED = '#d32f2f';
const RESERVED_BOTTOM = 96;

const API_BASE = 'https://cattle-backend-rouge.vercel.app';

export default function CattleScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const [items, setItems] = useState([]);
    const [q, setQ] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [busyId, setBusyId] = useState(null); // disable row while deleting

    const goBack = () => {
        if (navigation.canGoBack()) navigation.goBack();
        else navigation.getParent?.()?.toggleDrawer?.();
    };
    const handleAdd = () => navigation.navigate('AddCattle');

    const fetchCattle = useCallback(async (query = '') => {
        try {
            const token = await AsyncStorage.getItem('auth_token');
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;
            const { data } = await axios.get(`${API_BASE}/api/cattle`, { headers, params: { q: query, limit: 100 } });
            setItems(Array.isArray(data?.data) ? data.data : []);
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load cattle', text2: err?.response?.data?.message || err?.message });
        }
    }, []);

    useFocusEffect(useCallback(() => { fetchCattle(q); }, [q, fetchCattle]));

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchCattle(q);
        setRefreshing(false);
    };

    const openEdit = (item) => navigation.navigate('EditCattle', { cattle: item });

    // small cross-platform confirm helper
    const confirm = (title, message) =>
        new Promise((resolve) => {
            if (Platform.OS === 'web' && typeof window !== 'undefined' && window.confirm) {
                resolve(window.confirm(`${title}\n\n${message}`));
            } else {
                Alert.alert(title, message, [
                    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
                    { text: 'Delete', style: 'destructive', onPress: () => resolve(true) },
                ]);
            }
        });

    const deleteOne = async (item) => {
        const ok = await confirm('Delete cattle?', `This will permanently remove ${item.tagNo || item.name}.`);
        if (!ok) return;

        try {
            setBusyId(item._id);
            const token = await AsyncStorage.getItem('auth_token');
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;

            await axios.delete(`${API_BASE}/api/cattle/${item._id}`, { headers });

            // remove from UI
            setItems((prev) => prev.filter((x) => x._id !== item._id));

            Toast.show({ type: 'success', text1: 'Cattle deleted ✅' });
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to delete', text2: err?.response?.data?.message || err?.message });
        } finally {
            setBusyId(null);
        }
    };

    const renderItem = ({ item }) => {
        const date = item.entryDate ? String(item.entryDate).slice(0, 10) : '';
        const disabled = busyId === item._id;
        return (
            <View style={styles.card}>
                <View style={styles.row}>
                    <View style={{ flex: 1, paddingRight: 12 }}>
                        <Text style={styles.tag}>{item.tagNo}</Text>
                        <Text style={styles.name}>{item.name}</Text>
                    </View>

                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={[styles.iconBtnFilled, { backgroundColor: ORANGE, opacity: disabled ? 0.6 : 1 }]}
                            onPress={() => openEdit(item)}
                            disabled={disabled}
                            activeOpacity={0.85}
                        >
                            <Icon name="pencil" size={18} color="#fff" />
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.iconBtnFilled, { backgroundColor: RED, opacity: disabled ? 0.6 : 1 }]}
                            onPress={() => deleteOne(item)}
                            disabled={disabled}
                            activeOpacity={0.85}
                        >
                            <Icon name="trash-can-outline" size={18} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={styles.row2}>
                    <Text style={styles.meta}>{item.breed || '—'}</Text>
                    <Text style={styles.meta}>{date}</Text>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safe}>
            <StatusBar barStyle="light-content" backgroundColor={GREEN} />
            <View style={styles.appBar}>
                <View style={styles.topLine} />
                <View style={styles.appBarRow}>
                    <TouchableOpacity onPress={goBack} style={styles.leftIcon} activeOpacity={0.8}>
                        <Icon name="arrow-left" size={26} color="#fff" />
                    </TouchableOpacity>
                    <Text numberOfLines={1} style={styles.title}>Cattle</Text>
                    <View style={styles.rightIcons}>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => fetchCattle(q)}>
                            <Icon name="magnify" size={22} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>
                <View style={styles.bottomLine} />
            </View>

            <View style={styles.searchWrap}>
                <Icon name="magnify" size={20} color="#666" />
                <TextInput
                    placeholder="Search by tag or name"
                    value={q}
                    onChangeText={setQ}
                    style={styles.search}
                    returnKeyType="search"
                    onSubmitEditing={() => fetchCattle(q)}
                />
                {q ? (
                    <TouchableOpacity onPress={() => setQ('')}>
                        <Icon name="close" size={20} color="#666" />
                    </TouchableOpacity>
                ) : null}
            </View>

            <FlatList
                contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + RESERVED_BOTTOM }}
                data={items}
                keyExtractor={(it) => it.id || it._id}
                renderItem={renderItem}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                ListEmptyComponent={<View style={styles.centerFill}><Text style={styles.emptyText}>No cattle found</Text></View>}
            />

            <TouchableOpacity style={[styles.fab, { bottom: 18 + insets.bottom }]} activeOpacity={0.9} onPress={handleAdd}>
                <Icon name="plus" size={20} color="#fff" />
                <Text style={styles.fabText}>Add</Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#fff' },
    appBar: { backgroundColor: GREEN, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3 },
    appBarRow: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
    bottomLine: { height: 2, backgroundColor: AMBER },
    leftIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, textAlign: 'left', marginLeft: 6, color: '#fff', fontSize: 18, fontWeight: '700' },
    rightIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 }, iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },

    searchWrap: { marginHorizontal: 12, marginTop: 10, marginBottom: 8, borderWidth: 1.2, borderColor: GREEN, borderRadius: 10, paddingHorizontal: 12, height: 46, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff' },
    search: { flex: 1, fontSize: 15 },

    centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' }, emptyText: { textAlign: 'center', color: AMBER, fontSize: 14 },

    card: { borderWidth: 1, borderColor: '#e7e7e7', borderRadius: 10, padding: 12, marginBottom: 12, backgroundColor: '#fff', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2 },
    row: { flexDirection: 'row', alignItems: 'center' },
    actions: { flexDirection: 'row', gap: 8 },
    iconBtnFilled: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },

    tag: { fontWeight: '800', color: GREEN, fontSize: 16 },
    name: { fontWeight: '700', color: '#222', fontSize: 16 },
    row2: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    meta: { color: '#666' },

    fab: { position: 'absolute', right: 18, backgroundColor: ORANGE, height: 52, minWidth: 130, borderRadius: 26, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
    fabText: { color: '#fff', fontWeight: '700', marginLeft: 8 },
});