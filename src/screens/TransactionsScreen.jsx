import React, { useCallback, useEffect, useState } from 'react';
import {
    SafeAreaView, View, Text, StyleSheet, TouchableOpacity, StatusBar,
    FlatList, RefreshControl, Platform, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Toast from 'react-native-toast-message';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

let DateTimePicker = null;
try { DateTimePicker = require('@react-native-community/datetimepicker').default; } catch (_) { }

const GREEN = '#2e7d32';
const AMBER = '#ffb300';
const GRAY = '#666';
const API_BASE = 'https://cattle-backend-rouge.vercel.app';

const RESERVED_BOTTOM = 40;

const toLocalYMD = (date) => {
    const d = new Date(date);
    const tzoffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzoffset).toISOString().slice(0, 10);
};
const todayYMD = () => toLocalYMD(new Date());
const startOfWeekYMD = () => {
    const d = new Date();
    const diff = (d.getDay() + 6) % 7; // Monday start
    d.setDate(d.getDate() - diff);
    return toLocalYMD(d);
};
const startOfMonthYMD = () => {
    const d = new Date();
    d.setDate(1);
    return toLocalYMD(d);
};
const money = (n) => `Rs ${Number(n || 0).toFixed(2)}`;

export default function TransactionsScreen({ navigation }) {
    const insets = useSafeAreaInsets();

    const [cattle, setCattle] = useState([]);
    const [selected, setSelected] = useState(null); // null → All cattle
    const [showCattleModal, setShowCattleModal] = useState(false);

    const [fromDate, setFromDate] = useState(todayYMD());
    const [toDate, setToDate] = useState(todayYMD());
    const [showFromPicker, setShowFromPicker] = useState(false);
    const [showToPicker, setShowToPicker] = useState(false);

    const [rows, setRows] = useState([]); // [{ cattle:{_id,tagNo,name}, producedTotal, soldTotal, revenueFromSales }]
    const [totals, setTotals] = useState({ produced: 0, sold: 0, revenueFromSales: 0 });
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const tokenHeaders = useCallback(async () => {
        const token = await AsyncStorage.getItem('auth_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        return headers;
    }, []);

    const fetchCattle = useCallback(async () => {
        try {
            const headers = await tokenHeaders();
            const { data } = await axios.get(`${API_BASE}/api/cattle`, { headers, params: { limit: 500 } });
            const arr = Array.isArray(data?.data) ? data.data : [];
            setCattle(arr);
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load cattle', text2: err?.response?.data?.message || err?.message });
        }
    }, [tokenHeaders]);

    useFocusEffect(useCallback(() => { fetchCattle(); }, [fetchCattle]));

    const onRefresh = async () => {
        setRefreshing(true);
        await Promise.all([fetchCattle(), calc()]);
        setRefreshing(false);
    };

    const setToday = () => { const d = todayYMD(); setFromDate(d); setToDate(d); };
    const setThisWeek = () => { setFromDate(startOfWeekYMD()); setToDate(todayYMD()); };
    const setThisMonth = () => { setFromMonth(); };
    const setFromMonth = () => { setFromDate(startOfMonthYMD()); setToDate(todayYMD()); };

    const calc = useCallback(async () => {
        try {
            if (!fromDate || !toDate) return;
            setLoading(true);
            const headers = await tokenHeaders();

            // Use a single endpoint that already aggregates actual revenue from saved pricePerLiter
            const { data } = await axios.get(`${API_BASE}/api/milk/stats/summary-by-cattle`, {
                headers,
                params: { from: fromDate, to: toDate },
            });
            const list = Array.isArray(data?.data) ? data.data : [];

            if (selected) {
                const row = list.find(
                    (r) => String(r?.cattle?._id || r?.cattleId) === String(selected._id)
                ) || {
                    cattle: { _id: selected._id, tagNo: selected.tagNo, name: selected.name },
                    producedTotal: 0, soldTotal: 0, revenueFromSales: 0,
                };
                setRows([row]);
                setTotals({
                    produced: row.producedTotal || 0,
                    sold: row.soldTotal || 0,
                    revenueFromSales: row.revenueFromSales || 0,
                });
            } else {
                // All cattle
                const total = list.reduce((acc, r) => ({
                    produced: acc.produced + (r.producedTotal || 0),
                    sold: acc.sold + (r.soldTotal || 0),
                    revenueFromSales: acc.revenueFromSales + (r.revenueFromSales || 0),
                }), { produced: 0, sold: 0, revenueFromSales: 0 });

                setRows(list);
                setTotals(total);
            }
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load transactions', text2: err?.response?.data?.message || err?.message });
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate, selected, tokenHeaders]);

    useEffect(() => { calc(); }, [calc]);

    const headerTitle = 'Transactions';

    const renderItem = ({ item }) => (
        <View style={styles.card}>
            <Text style={styles.rowTitle}>{item?.cattle?.tagNo || '—'} · {item?.cattle?.name || 'Unknown'}</Text>
            <View style={styles.rowGrid}>
                <Tile label="Produced" value={`${item.producedTotal || 0} L`} />
                <Tile label="Sold" value={`${item.soldTotal || 0} L`} />
                <Tile label="Revenue" value={money(item.revenueFromSales || 0)} />
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.safe}>
            <StatusBar barStyle="light-content" backgroundColor={GREEN} />
            <View style={styles.appBar}>
                <View style={styles.topLine} />
                <View style={styles.appBarRow}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.leftIcon} activeOpacity={0.8}>
                        <Icon name="arrow-left" size={26} color="#fff" />
                    </TouchableOpacity>
                    <Text numberOfLines={1} style={styles.title}>{headerTitle}</Text>
                    <View style={styles.rightIcons}>
                        <TouchableOpacity onPress={calc} style={styles.iconBtn} activeOpacity={0.85}>
                            <Icon name="refresh" size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>
                <View style={styles.bottomLine} />
            </View>

            {/* Filters */}
            <View style={styles.filters}>
                <TouchableOpacity style={styles.selector} onPress={() => setShowCattleModal(true)} activeOpacity={0.85}>
                    <Icon name="cow" size={18} color={GREEN} />
                    <Text style={styles.selectorText}>
                        {selected ? `${selected.tagNo} · ${selected.name}` : 'All cattle'}
                    </Text>
                    <Icon name="menu-down" size={20} color={GREEN} />
                </TouchableOpacity>

                <View style={styles.chips}>
                    <Chip onPress={setToday} text="Today" />
                    <Chip onPress={setThisWeek} text="This week" />
                    <Chip onPress={setFromMonth} text="This month" />
                </View>

                <View style={styles.rangeRow}>
                    <TouchableOpacity style={styles.dateBtn} onPress={() => setShowFromPicker(true)} activeOpacity={0.85}>
                        <Icon name="calendar" size={18} color={GREEN} />
                        <Text style={styles.dateBtnText}>{fromDate}</Text>
                    </TouchableOpacity>
                    <Text style={{ marginHorizontal: 6, color: GRAY }}>to</Text>
                    <TouchableOpacity style={styles.dateBtn} onPress={() => setShowToPicker(true)} activeOpacity={0.85}>
                        <Icon name="calendar" size={18} color={GREEN} />
                        <Text style={styles.dateBtnText}>{toDate}</Text>
                    </TouchableOpacity>
                </View>

                {DateTimePicker && showFromPicker && (
                    <DateTimePicker
                        value={new Date(fromDate)}
                        mode="date"
                        display={Platform.OS === 'android' ? 'spinner' : 'default'}
                        onChange={(_, d) => { setShowFromPicker(false); if (d) setFromDate(toLocalYMD(d)); }}
                    />
                )}
                {DateTimePicker && showToPicker && (
                    <DateTimePicker
                        value={new Date(toDate)}
                        mode="date"
                        display={Platform.OS === 'android' ? 'spinner' : 'default'}
                        onChange={(_, d) => { setShowToPicker(false); if (d) setToDate(toLocalYMD(d)); }}
                    />
                )}
            </View>

            {/* Results */}
            <FlatList
                contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + RESERVED_BOTTOM }}
                data={rows}
                keyExtractor={(it, idx) => (it.cattle?._id || `row-${idx}`)}
                renderItem={renderItem}
                refreshControl={<RefreshControl refreshing={refreshing || loading} onRefresh={onRefresh} />}
                ListEmptyComponent={<View style={styles.centerFill}><Text style={styles.emptyText}>No data for this range</Text></View>}
            />

            {/* Totals footer */}
            <View style={[styles.card, { marginTop: -6, marginBottom: 20 }]}>
                <Text style={styles.rowTitle}>Grand Totals</Text>
                <View style={styles.rowGrid}>
                    <Tile label="Produced" value={`${totals.produced || 0} L`} />
                    <Tile label="Sold" value={`${totals.sold || 0} L`} />
                    <Tile label="Revenue" value={money(totals.revenueFromSales || 0)} />
                </View>
            </View>

            {/* Cattle chooser */}
            <Modal visible={showCattleModal} transparent animationType="fade" onRequestClose={() => setShowCattleModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Select Cattle</Text>
                        <TouchableOpacity style={styles.modalItem} onPress={() => { setSelected(null); setShowCattleModal(false); }}>
                            <Text style={[styles.modalItemText, { fontWeight: '800' }]}>All cattle</Text>
                        </TouchableOpacity>
                        <View style={{ maxHeight: 380 }}>
                            {cattle.map((c) => (
                                <TouchableOpacity key={c._id} style={styles.modalItem} onPress={() => { setSelected(c); setShowCattleModal(false); }}>
                                    <Text style={styles.modalItemText}>{c.tagNo} · {c.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TouchableOpacity style={styles.modalClose} onPress={() => setShowCattleModal(false)}>
                            <Text style={styles.modalCloseText}>CLOSE</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

/* small components */
const Tile = ({ label, value }) => (
    <View style={styles.tile}>
        <Text style={styles.tileLabel}>{label}</Text>
        <Text style={styles.tileValue}>{value}</Text>
    </View>
);
const Chip = ({ text, onPress }) => (
    <TouchableOpacity onPress={onPress} style={styles.chip} activeOpacity={0.85}>
        <Text style={styles.chipText}>{text}</Text>
    </TouchableOpacity>
);

/* styles */
const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#fff' },

    appBar: { backgroundColor: GREEN, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3 },
    bottomLine: { height: 2, backgroundColor: AMBER },
    appBarRow: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
    leftIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, textAlign: 'left', marginLeft: 6, color: '#fff', fontSize: 18, fontWeight: '700' },
    rightIcons: { flexDirection: 'row', alignItems: 'center' },
    iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },

    filters: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 },

    selector: {
        borderWidth: 1.2, borderColor: GREEN, borderRadius: 10, paddingHorizontal: 12, height: 46,
        flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff'
    },
    selectorText: { flex: 1, color: '#222', fontSize: 15 },

    chips: { flexDirection: 'row', gap: 8, marginTop: 8 },
    chip: { borderWidth: 1, borderColor: GREEN, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#fff' },
    chipText: { color: GREEN, fontWeight: '700' },

    rangeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 },
    dateBtn: {
        flex: 1, borderWidth: 1.2, borderColor: GREEN, borderRadius: 10, paddingHorizontal: 12, height: 46,
        flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff'
    },
    dateBtnText: { color: '#222', fontSize: 15 },

    card: {
        borderWidth: 1, borderColor: '#e7e7e7', borderRadius: 10, padding: 12, marginHorizontal: 12, marginBottom: 12,
        backgroundColor: '#fff', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2,
    },
    rowTitle: { fontSize: 16, fontWeight: '800', color: GREEN, marginBottom: 6 },
    rowGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },

    tile: { width: '48%', paddingVertical: 10, paddingHorizontal: 10, borderWidth: 1, borderColor: '#eee', borderRadius: 8 },
    tileLabel: { color: '#444', fontWeight: '700' },
    tileValue: { color: '#111', fontSize: 16, fontWeight: '800', marginTop: 2 },

    centerFill: { alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
    emptyText: { textAlign: 'center', color: AMBER, fontSize: 14 },

    /* modal */
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 16 },
    modalCard: { width: '100%', maxWidth: 520, borderRadius: 10, backgroundColor: '#fff', padding: 16 },
    modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
    modalItem: { paddingVertical: 12 },
    modalItemText: { fontSize: 16, color: '#222' },
    modalClose: { alignSelf: 'flex-end', marginTop: 8 },
    modalCloseText: { color: GREEN, fontWeight: '700', letterSpacing: 0.5 },
});
