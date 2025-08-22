import React, { useCallback, useEffect, useState } from 'react';
import {
    SafeAreaView, View, Text, StyleSheet, TouchableOpacity, StatusBar,
    FlatList, Platform, Modal, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

/* date helpers */
const toLocalYMD = (date) => {
    const d = new Date(date);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 10);
};
const todayYMD = () => toLocalYMD(new Date());
const startOfWeekYMD = () => {
    const d = new Date();
    const diff = (d.getDay() + 6) % 7; // Monday start
    d.setDate(d.getDate() - diff);
    return toLocalYMD(d);
};
const startOfMonthYMD = () => { const d = new Date(); d.setDate(1); return toLocalYMD(d); };
const weekday = (ymd) => {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' });
};
const monthName = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};
const money = (n) => `Rs ${Number(n || 0).toFixed(2)}`;

export default function ReportsScreen({ navigation }) {
    const insets = useSafeAreaInsets();

    const [cattle, setCattle] = useState([]);
    const [selected, setSelected] = useState(null); // null → All cattle
    const [showCattleModal, setShowCattleModal] = useState(false);

    const [fromDate, setFromDate] = useState(todayYMD());
    const [toDate, setToDate] = useState(todayYMD());
    const [showFromPicker, setShowFromPicker] = useState(false);
    const [showToPicker, setShowToPicker] = useState(false);

    const [daily, setDaily] = useState([]);     // [{ localDate, sold, revenue }]
    const [weekly, setWeekly] = useState([]);   // [{ isoYear, isoWeek, weekLabel, rangeFrom, rangeTo, sold, revenue }]
    const [monthly, setMonthly] = useState([]); // [{ month, sold, revenue }]
    const [summary, setSummary] = useState({ produced: 0, sold: 0, remaining: 0, revenue: 0 });

    const [loading, setLoading] = useState(false);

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
            const list = Array.isArray(data?.data) ? data.data : [];
            // sort for stable, correct labels
            list.sort((a, b) => {
                const t = String(a.tagNo || '').localeCompare(String(b.tagNo || ''));
                return t !== 0 ? t : String(a.name || '').localeCompare(String(b.name || ''));
            });
            setCattle(list);
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load cattle', text2: err?.response?.data?.message || err?.message });
        }
    }, [tokenHeaders]);

    useEffect(() => { fetchCattle(); }, [fetchCattle]);

    const loadReports = useCallback(async () => {
        try {
            setLoading(true);
            const headers = await tokenHeaders();
            const params = { from: fromDate, to: toDate };
            if (selected) params.cattleId = selected._id;

            // 1) Revenue (from saved pricePerLiter)
            const [dRes, wRes, mRes] = await Promise.all([
                axios.get(`${API_BASE}/api/milk/stats/revenue-daily`, { headers, params }),
                axios.get(`${API_BASE}/api/milk/stats/revenue-weekly`, { headers, params }),
                axios.get(`${API_BASE}/api/milk/stats/revenue-monthly`, { headers, params }),
            ]);

            const d = Array.isArray(dRes?.data?.data) ? dRes.data.data : [];
            const w = Array.isArray(wRes?.data?.data) ? wRes.data.data : [];
            const m = Array.isArray(mRes?.data?.data) ? mRes.data.data : [];

            setDaily(d);
            setWeekly(w);
            setMonthly(m);

            const revenueSum = d.reduce((acc, r) => acc + (r.revenue || 0), 0);

            // 2) Liters summary (Produced/Sold/Remaining) — correct calculation
            let produced = 0, sold = 0;
            if (selected) {
                // single cattle
                const { data } = await axios.get(`${API_BASE}/api/milk/stats/summary`, {
                    headers,
                    params: { cattleId: selected._id, from: fromDate, to: toDate },
                });
                const s = data?.data || {};
                produced = Number(s.producedTotal || 0);
                sold = Number(s.soldTotal || 0);
            } else {
                // all cattle → aggregate per-cattle summary
                const { data } = await axios.get(`${API_BASE}/api/milk/stats/summary-by-cattle`, {
                    headers,
                    params: { from: fromDate, to: toDate },
                });
                const rows = Array.isArray(data?.data) ? data.data : [];
                produced = rows.reduce((a, r) => a + (r.producedTotal || 0), 0);
                sold = rows.reduce((a, r) => a + (r.soldTotal || 0), 0);
            }
            const remaining = produced - sold;

            setSummary({ produced, sold, remaining, revenue: revenueSum });
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load reports', text2: err?.response?.data?.message || err?.message });
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate, selected, tokenHeaders]);

    useEffect(() => { loadReports(); }, [loadReports]);

    const setToday = () => { const d = todayYMD(); setFromDate(d); setToDate(d); };
    const setThisWeek = () => { setFromDate(startOfWeekYMD()); setToDate(todayYMD()); };
    const setThisMonth = () => { setFromDate(startOfMonthYMD()); setToDate(todayYMD()); };

    const renderDaily = ({ item }) => (
        <View style={styles.row}>
            <Text style={[styles.cell, { flex: 1.2 }]}>{item.localDate}</Text>
            <Text style={[styles.cell, { flex: 1 }]}>{weekday(item.localDate)}</Text>
            <Text style={[styles.cell, { flex: 0.8 }]}>{item.sold || 0} L</Text>
            <Text style={[styles.cell, { flex: 0.9, textAlign: 'right' }]}>{money(item.revenue)}</Text>
        </View>
    );

    const renderWeekly = ({ item }) => (
        <View style={styles.row}>
            <Text style={[styles.cell, { flex: 1.2 }]}>{item.weekLabel}</Text>
            <Text style={[styles.cell, { flex: 1 }]}>{item.rangeFrom} → {item.rangeTo}</Text>
            <Text style={[styles.cell, { flex: 0.8 }]}>{item.sold || 0} L</Text>
            <Text style={[styles.cell, { flex: 0.9, textAlign: 'right' }]}>{money(item.revenue)}</Text>
        </View>
    );

    const renderMonthly = ({ item }) => (
        <View style={styles.row}>
            <Text style={[styles.cell, { flex: 1.2 }]}>{item.month}</Text>
            <Text style={[styles.cell, { flex: 1 }]}>{monthName(item.month)}</Text>
            <Text style={[styles.cell, { flex: 0.8 }]}>{item.sold || 0} L</Text>
            <Text style={[styles.cell, { flex: 0.9, textAlign: 'right' }]}>{money(item.revenue)}</Text>
        </View>
    );

    const selectedLabel = selected
        ? `${String(selected.tagNo || '').trim()} · ${String(selected.name || '').trim()}`
        : 'All cattle';

    return (
        <SafeAreaView style={styles.safe}>
            <StatusBar barStyle="light-content" backgroundColor={GREEN} />
            <View style={styles.appBar}>
                <View style={styles.topLine} />
                <View style={styles.appBarRow}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.leftIcon} activeOpacity={0.8}>
                        <Icon name="arrow-left" size={26} color="#fff" />
                    </TouchableOpacity>
                    <Text numberOfLines={1} style={styles.title}>Reports</Text>
                    <View style={styles.rightIcons}>
                        <TouchableOpacity style={styles.iconBtn} onPress={loadReports}>
                            <Icon name="refresh" size={22} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>
                <View style={styles.bottomLine} />
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 12 }}>
                {/* Filters */}
                <View style={styles.filters}>
                    {/* Cattle selector */}
                    <TouchableOpacity style={styles.selector} onPress={() => setShowCattleModal(true)} activeOpacity={0.85}>
                        <Icon name="cow" size={18} color={GREEN} />
                        <Text style={styles.selectorText}>{selectedLabel}</Text>
                        <Icon name="menu-down" size={20} color={GREEN} />
                    </TouchableOpacity>

                    {/* Quick ranges */}
                    <View style={styles.chips}>
                        <Chip onPress={setToday} text="Today" />
                        <Chip onPress={setThisWeek} text="This week" />
                        <Chip onPress={setThisMonth} text="This month" />
                    </View>

                    {/* Date range */}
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

                {/* Summary */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Summary</Text>
                    <View style={styles.summaryRow}>
                        <SummaryTile label="Produced" value={`${summary.produced} L`} />
                        <SummaryTile label="Sold" value={`${summary.sold} L`} />
                        <SummaryTile label="Remaining" value={`${summary.remaining} L`} />
                        <SummaryTile label="Revenue" value={money(summary.revenue)} />
                    </View>
                </View>

                {/* Daily */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Daily Revenue</Text>
                    <HeaderRow cols={['Date', 'Day', 'Sold', 'Revenue']} />
                    <FlatList
                        data={daily}
                        keyExtractor={(it) => it.localDate}
                        renderItem={renderDaily}
                        scrollEnabled={false}
                        ListEmptyComponent={<Text style={styles.emptySmall}>No daily data</Text>}
                    />
                </View>

                {/* Weekly */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Weekly Revenue</Text>
                    <HeaderRow cols={['Week', 'Range', 'Sold', 'Revenue']} />
                    <FlatList
                        data={weekly}
                        keyExtractor={(it) => it.weekLabel}
                        renderItem={renderWeekly}
                        scrollEnabled={false}
                        ListEmptyComponent={<Text style={styles.emptySmall}>No weekly data</Text>}
                    />
                </View>

                {/* Monthly */}
                <View style={[styles.card, { marginBottom: 12 }]}>
                    <Text style={styles.sectionTitle}>Monthly Revenue</Text>
                    <HeaderRow cols={['Month', 'Name', 'Sold', 'Revenue']} />
                    <FlatList
                        data={monthly}
                        keyExtractor={(it) => it.month}
                        renderItem={renderMonthly}
                        scrollEnabled={false}
                        ListEmptyComponent={<Text style={styles.emptySmall}>No monthly data</Text>}
                    />
                </View>
            </ScrollView>

            {/* Cattle chooser */}
            <Modal
                visible={showCattleModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCattleModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Select Cattle</Text>
                        <TouchableOpacity
                            style={styles.modalItem}
                            onPress={() => { setSelected(null); setShowCattleModal(false); }}
                        >
                            <Text style={[styles.modalItemText, { fontWeight: '800' }]}>All cattle</Text>
                        </TouchableOpacity>
                        <View style={{ maxHeight: 380 }}>
                            {cattle.map((c) => (
                                <TouchableOpacity
                                    key={c._id}
                                    style={styles.modalItem}
                                    onPress={() => { setSelected(c); setShowCattleModal(false); }}
                                >
                                    <Text style={styles.modalItemText}>
                                        {String(c.tagNo || '—')} · {String(c.name || 'Unknown')}
                                    </Text>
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

/* small bits */
const Chip = ({ text, onPress }) => (
    <TouchableOpacity onPress={onPress} style={styles.chip} activeOpacity={0.85}>
        <Text style={styles.chipText}>{text}</Text>
    </TouchableOpacity>
);
const SummaryTile = ({ label, value }) => (
    <View style={styles.summaryTile}>
        <Text style={styles.summaryLabel}>{label}</Text>
        <Text style={styles.summaryValue}>{value}</Text>
    </View>
);
const HeaderRow = ({ cols }) => (
    <View style={[styles.row, { borderBottomWidth: 1, borderColor: '#eee' }]}>
        <Text style={[styles.headCell, { flex: 1.2 }]}>{cols[0]}</Text>
        <Text style={[styles.headCell, { flex: 1 }]}>{cols[1]}</Text>
        <Text style={[styles.headCell, { flex: 0.8 }]}>{cols[2]}</Text>
        <Text style={[styles.headCell, { flex: 0.9, textAlign: 'right' }]}>{cols[3]}</Text>
    </View>
);

/* styles */
const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#fff' },

    appBar: { backgroundColor: GREEN, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3 },
    bottomLine: { height: 2, backgroundColor: AMBER },
    appBarRow: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
    leftIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, textAlign: 'left', marginLeft: 6, color: '#fff', fontSize: 18, fontWeight: '700' },
    rightIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 }, iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },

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
    sectionTitle: { fontSize: 16, fontWeight: '800', color: GREEN, marginBottom: 6 },

    summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    summaryTile: { flexGrow: 1, minWidth: '47%', paddingVertical: 10, paddingHorizontal: 10, borderWidth: 1, borderColor: '#eee', borderRadius: 8 },
    summaryLabel: { color: '#444', fontWeight: '700' },
    summaryValue: { color: '#111', fontSize: 16, fontWeight: '800', marginTop: 2 },

    row: { flexDirection: 'row', paddingVertical: 8 },
    headCell: { color: '#333', fontWeight: '800' },
    cell: { color: '#222' },

    emptySmall: { color: AMBER, marginTop: 8 },

    /* modal */
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 16 },
    modalCard: { width: '100%', maxWidth: 520, borderRadius: 10, backgroundColor: '#fff', padding: 16 },
    modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
    modalItem: { paddingVertical: 12 },
    modalItemText: { fontSize: 16, color: '#222' },
    modalClose: { alignSelf: 'flex-end', marginTop: 8 },
    modalCloseText: { color: GREEN, fontWeight: '700', letterSpacing: 0.5 },
});
