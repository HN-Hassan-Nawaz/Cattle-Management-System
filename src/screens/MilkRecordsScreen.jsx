// src/screens/MilkRecordsScreen.js
import React, { useCallback, useEffect, useState } from 'react';
import {
    SafeAreaView, View, Text, StyleSheet, TouchableOpacity, StatusBar,
    FlatList, RefreshControl, TextInput, Platform, Modal,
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
const ORANGE = '#ffa000';
const GRAY = '#666';

const RESERVED_BOTTOM = 96;
const API_BASE = 'https://cattle-backend-rouge.vercel.app';

const toLocalYMD = (date) => {
    const d = new Date(date);
    const tzoffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzoffset).toISOString().slice(0, 10);
};
const todayYMD = () => toLocalYMD(new Date());
const startOfWeekYMD = () => {
    const d = new Date();
    const day = d.getDay();
    const diff = (day + 6) % 7; // Monday start
    d.setDate(d.getDate() - diff);
    return toLocalYMD(d);
};
const startOfMonthYMD = () => {
    const d = new Date();
    d.setDate(1);
    return toLocalYMD(d);
};

export default function MilkRecordsScreen({ navigation }) {
    const insets = useSafeAreaInsets();

    const [cattleList, setCattleList] = useState([]);
    const [selectedCattle, setSelectedCattle] = useState(null);

    const [fromDate, setFromDate] = useState(todayYMD());   // <- user’s “target day”
    const [toDate, setToDate] = useState(todayYMD());
    const [showFromPicker, setShowFromPicker] = useState(false);
    const [showToPicker, setShowToPicker] = useState(false);

    const [daily, setDaily] = useState([]);
    const [summary, setSummary] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [loading, setLoading] = useState(false);

    const [showCattleModal, setShowCattleModal] = useState(false);

    // Production modal
    const [prodModalOpen, setProdModalOpen] = useState(false);
    const [prodShift, setProdShift] = useState('morning');
    const [prodLiters, setProdLiters] = useState('');
    const [prodNotes, setProdNotes] = useState('');
    const [prodDate, setProdDate] = useState(todayYMD());

    // Sale modal
    const [saleModalOpen, setSaleModalOpen] = useState(false);
    const [saleLiters, setSaleLiters] = useState('');
    const [salePrice, setSalePrice] = useState('');
    const [saleBuyer, setSaleBuyer] = useState('');
    const [saleNotes, setSaleNotes] = useState('');
    const [saleDate, setSaleDate] = useState(todayYMD());

    // Quick-add chooser for single FAB
    const [quickAddOpen, setQuickAddOpen] = useState(false);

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
            setCattleList(arr);
            if (!selectedCattle && arr.length) setSelectedCattle(arr[0]);
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load cattle', text2: err?.response?.data?.message || err?.message });
        }
    }, [tokenHeaders, selectedCattle]);

    const fetchStats = useCallback(async () => {
        if (!selectedCattle || !fromDate || !toDate) return;
        try {
            setLoading(true);
            const headers = await tokenHeaders();
            const [dRes, sRes] = await Promise.all([
                axios.get(`${API_BASE}/api/milk/stats/daily`, { headers, params: { cattleId: selectedCattle._id, from: fromDate, to: toDate } }),
                axios.get(`${API_BASE}/api/milk/stats/summary`, { headers, params: { cattleId: selectedCattle._id, from: fromDate, to: toDate } }),
            ]);
            setDaily(Array.isArray(dRes?.data?.data) ? dRes.data.data : []);
            setSummary(sRes?.data?.data || null);
        } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to load milk stats', text2: err?.response?.data?.message || err?.message });
        } finally {
            setLoading(false);
        }
    }, [selectedCattle, fromDate, toDate, tokenHeaders]);

    useFocusEffect(useCallback(() => { fetchCattle(); }, [fetchCattle]));
    useEffect(() => { fetchStats(); }, [fetchStats]);

    const onRefresh = async () => {
        setRefreshing(true);
        await Promise.all([fetchCattle(), fetchStats()]);
        setRefreshing(false);
    };

    const setToday = () => { const d = todayYMD(); setFromDate(d); setToDate(d); };
    const setThisWeek = () => { setFromDate(startOfWeekYMD()); setToDate(todayYMD()); };
    const setThisMonth = () => { setFromDate(startOfMonthYMD()); setToDate(todayYMD()); };

    /** OPEN PRODUCTION MODAL
     *  If opened from a day card → use that row's date.
     *  If opened from the global "+ Add Milk" FAB → use the LEFT date field (fromDate).
     */
    const openProduction = (row, shift) => {
        setProdShift(shift);
        // 👇 key change: prefer row.localDate, else the selected fromDate, else today
        const baseDate = row?.localDate || fromDate || todayYMD();
        setProdDate(baseDate);
        setProdLiters(String(shift === 'morning' ? (row?.morning ?? '') : (row?.evening ?? '')));
        setProdNotes('');
        setProdModalOpen(true);
    };

    const saveProduction = async () => {
        try {
            if (!selectedCattle) return;
            const liters = Number(prodLiters);
            if (!Number.isFinite(liters) || liters < 0) {
                Toast.show({ type: 'error', text1: 'Enter valid liters (>= 0)' });
                return;
            }
            // ⛔ prevent future-dated entries
            if (prodDate > todayYMD()) {
                Toast.show({ type: 'error', text1: 'Date cannot be in the future' });
                return;
            }

            const headers = await tokenHeaders();
            await axios.post(`${API_BASE}/api/milk/production`, {
                cattleId: selectedCattle._id,
                localDate: prodDate,
                shift: prodShift,
                liters,
                notes: String(prodNotes || ''),
            }, { headers });
            Toast.show({ type: 'success', text1: 'Production saved ✅' });
            setProdModalOpen(false);
            fetchStats();
        } catch (err) {
            const status = err?.response?.status;
            if (status === 409) {
                Toast.show({ type: 'error', text1: 'Duplicate production shift', text2: 'Try editing instead.' });
            } else {
                Toast.show({ type: 'error', text1: 'Failed to save', text2: err?.response?.data?.message || err?.message });
            }
        }
    };

    const openSale = (row) => {
        // keep using row's date for sales created from a specific day
        setSaleDate(row?.localDate || fromDate || todayYMD());
        const rem = Number(row?.remaining || 0);
        setSaleLiters(rem > 0 ? String(rem) : '');
        setSalePrice('');
        setSaleBuyer('');
        setSaleNotes('');
        setSaleModalOpen(true);
    };

    const saveSale = async () => {
        try {
            if (!selectedCattle) return;

            const liters = Number(saleLiters);
            if (!Number.isFinite(liters) || liters < 0) {
                Toast.show({ type: 'error', text1: 'Enter valid sale liters (>= 0)' });
                return;
            }
            // Price per liter: REQUIRED and > 0
            if (salePrice === '') {
                Toast.show({ type: 'error', text1: 'Price per liter is required', text2: 'Please enter a value greater than 0' });
                return;
            }
            const priceNum = Number(salePrice);
            if (!Number.isFinite(priceNum) || priceNum <= 0) {
                Toast.show({ type: 'error', text1: 'Invalid price per liter', text2: 'Price must be a number greater than 0' });
                return;
            }

            // optional: also block future sales
            if (saleDate > todayYMD()) {
                Toast.show({ type: 'error', text1: 'Date cannot be in the future' });
                return;
            }

            const headers = await tokenHeaders();
            await axios.post(`${API_BASE}/api/milk/sales`, {
                cattleId: selectedCattle._id,
                localDate: saleDate,
                liters,
                pricePerLiter: priceNum, // ✅ always send a valid, positive number
                buyer: String(saleBuyer || ''),
                notes: String(saleNotes || ''),
            }, { headers });

            Toast.show({ type: 'success', text1: 'Sale added ✅' });
            setSaleModalOpen(false);
            fetchStats();
        } catch (err) {
            const status = err?.response?.status;
            if (status === 409) {
                const rem = err?.response?.data?.details?.remaining;
                Toast.show({
                    type: 'error',
                    text1: 'Sale exceeds available',
                    text2: typeof rem === 'number' ? `Remaining available: ${rem} L` : (err?.response?.data?.message || 'Check quantities.')
                });
            } else {
                Toast.show({ type: 'error', text1: 'Failed to add sale', text2: err?.response?.data?.message || err?.message });
            }
        }
    };

    const headerTitle = selectedCattle ? `Milk Records · ${selectedCattle.tagNo}` : 'Milk Records';

    const renderDay = ({ item }) => (
        <View style={styles.cardContainer}>
            <Text style={styles.dayTitle}>{item.localDate}</Text>

            <View style={styles.actionRow}>
                <ActionButton label="Add Morning" onPress={() => openProduction(item, 'morning')} bg={GREEN} />
                <ActionButton label="Add Evening" onPress={() => openProduction(item, 'evening')} bg={GREEN} />
                <ActionButton label="Add Sale" onPress={() => openSale(item)} bg={ORANGE} />
            </View>

            <View style={styles.grid}>
                <Metric label="Morning" value={item.morning ?? 0} />
                <Metric label="Evening" value={item.evening ?? 0} />
                <Metric label="Produced" value={item.producedTotal ?? 0} />
                <Metric label="Sold" value={item.soldTotal ?? 0} />
                <Metric label="Remaining" value={item.remaining ?? 0} />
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
                        <TouchableOpacity style={styles.iconBtn} onPress={() => fetchStats()}>
                            <Icon name="refresh" size={22} color="#fff" />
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
                        {selectedCattle ? `${selectedCattle.tagNo} · ${selectedCattle.name}` : 'Select cattle'}
                    </Text>
                    <Icon name="menu-down" size={20} color={GREEN} />
                </TouchableOpacity>

                <View style={styles.chips}>
                    <Chip onPress={setToday} text="Today" />
                    <Chip onPress={setThisWeek} text="This week" />
                    <Chip onPress={setThisMonth} text="This month" />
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

            {/* Summary */}
            <View style={styles.cardContainer}>
                <Text style={styles.summaryTitle}>Summary</Text>
                <View style={styles.summaryGrid}>
                    <SumItem label="Morning" value={summary?.morning || 0} />
                    <SumItem label="Evening" value={summary?.evening || 0} />
                    <SumItem label="Produced" value={summary?.producedTotal || 0} />
                    <SumItem label="Sold" value={summary?.soldTotal || 0} />
                    <SumItem label="Remaining" value={summary?.remaining || 0} />
                </View>
            </View>

            {/* Daily list */}
            <FlatList
                contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + RESERVED_BOTTOM }}
                data={daily}
                keyExtractor={(it) => it.localDate}
                renderItem={renderDay}
                refreshControl={<RefreshControl refreshing={refreshing || loading} onRefresh={onRefresh} />}
                ListEmptyComponent={<View style={styles.centerFill}><Text style={styles.emptyText}>{selectedCattle ? 'No records in this range' : 'No cattle found'}</Text></View>}
            />

            {/* Cattle modal */}
            <Modal visible={showCattleModal} transparent animationType="fade" onRequestClose={() => setShowCattleModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Select Cattle</Text>
                        <View style={{ maxHeight: 380 }}>
                            {cattleList.map((c) => (
                                <TouchableOpacity key={c._id} style={styles.modalItem} onPress={() => { setSelectedCattle(c); setShowCattleModal(false); }}>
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

            {/* Production modal */}
            <Modal visible={prodModalOpen} transparent animationType="slide" onRequestClose={() => setProdModalOpen(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Save Production</Text>
                        <FormRow label="Date">
                            <TextInput value={prodDate} onChangeText={setProdDate} placeholder="YYYY-MM-DD" style={styles.input} />
                        </FormRow>
                        <FormRow label="Shift">
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                <ToggleBtn text="Morning" on={prodShift === 'morning'} onPress={() => setProdShift('morning')} />
                                <ToggleBtn text="Evening" on={prodShift === 'evening'} onPress={() => setProdShift('evening')} />
                            </View>
                        </FormRow>
                        <FormRow label="Liters">
                            <TextInput value={prodLiters} onChangeText={setProdLiters} placeholder="e.g. 6.5" keyboardType="numeric" style={styles.input} />
                        </FormRow>
                        <FormRow label="Notes">
                            <TextInput value={prodNotes} onChangeText={setProdNotes} placeholder="optional" style={[styles.input, { height: 80, textAlignVertical: 'top', paddingTop: 8 }]} multiline />
                        </FormRow>

                        <View style={styles.modalActions}>
                            <ModalButton label="Cancel" onPress={() => setProdModalOpen(false)} gray />
                            <ModalButton label="Save" onPress={saveProduction} primary />
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Sale modal */}
            <Modal visible={saleModalOpen} transparent animationType="slide" onRequestClose={() => setSaleModalOpen(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Add Sale</Text>
                        <FormRow label="Date">
                            <TextInput value={saleDate} onChangeText={setSaleDate} placeholder="YYYY-MM-DD" style={styles.input} />
                        </FormRow>
                        <FormRow label="Liters">
                            <TextInput value={saleLiters} onChangeText={setSaleLiters} placeholder="e.g. 4" keyboardType="numeric" style={styles.input} />
                        </FormRow>
                        <FormRow label="Price/Liter">
                            <TextInput
                                value={salePrice}
                                onChangeText={setSalePrice}
                                placeholder="required"
                                keyboardType="numeric"
                                style={styles.input}
                            />
                        </FormRow>
                        <FormRow label="Buyer">
                            <TextInput value={saleBuyer} onChangeText={setSaleBuyer} placeholder="optional" style={styles.input} />
                        </FormRow>
                        <FormRow label="Notes">
                            <TextInput value={saleNotes} onChangeText={setSaleNotes} placeholder="optional" style={[styles.input, { height: 80, textAlignVertical: 'top', paddingTop: 8 }]} multiline />
                        </FormRow>

                        <View style={styles.modalActions}>
                            <ModalButton label="Cancel" onPress={() => setSaleModalOpen(false)} gray />
                            <ModalButton label="Save" onPress={saveSale} warn />
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Single FAB + chooser: uses fromDate as the add date */}
            {selectedCattle && (
                <>
                    <View style={[styles.singleFabWrap, { bottom: 18 + insets.bottom }]}>
                        <TouchableOpacity style={styles.singleFab} onPress={() => setQuickAddOpen(true)} activeOpacity={0.9}>
                            <Icon name="plus" size={20} color="#fff" />
                            <Text style={styles.fabText}>Add Milk</Text>
                        </TouchableOpacity>
                    </View>

                    <Modal visible={quickAddOpen} transparent animationType="fade" onRequestClose={() => setQuickAddOpen(false)}>
                        <View style={styles.modalOverlay}>
                            <View style={styles.modalCard}>
                                <Text style={styles.modalTitle}>Add milk for {fromDate}</Text>
                                <View style={{ flexDirection: 'row', gap: 10 }}>
                                    <ModalButton
                                        label="Morning"
                                        primary
                                        onPress={() => {
                                            setQuickAddOpen(false);
                                            // 👇 pass no row so openProduction uses fromDate (selected left date)
                                            openProduction(null, 'morning');
                                        }}
                                    />
                                    <ModalButton
                                        label="Evening"
                                        primary
                                        onPress={() => {
                                            setQuickAddOpen(false);
                                            openProduction(null, 'evening');
                                        }}
                                    />
                                </View>
                                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#bbb', alignSelf: 'flex-end', marginTop: 10 }]} onPress={() => setQuickAddOpen(false)}>
                                    <Text style={styles.modalBtnText}>Close</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </Modal>
                </>
            )}
        </SafeAreaView>
    );
}

/* Small components */
const Chip = ({ text, onPress }) => (
    <TouchableOpacity onPress={onPress} style={styles.chip} activeOpacity={0.85}>
        <Text style={styles.chipText}>{text}</Text>
    </TouchableOpacity>
);
const SumItem = ({ label, value }) => (
    <View style={styles.sumItem}>
        <Text style={styles.sumLabel}>{label}</Text>
        <Text style={styles.sumValue}>{value} L</Text>
    </View>
);
const Metric = ({ label, value }) => (
    <View style={styles.metricBox}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.metricValue}>{value} L</Text>
    </View>
);
const ActionButton = ({ label, onPress, bg }) => (
    <TouchableOpacity onPress={onPress} style={[styles.smallBtn, { backgroundColor: bg }]} activeOpacity={0.9}>
        <Text style={styles.smallBtnText}>{label}</Text>
    </TouchableOpacity>
);
const FormRow = ({ label, children }) => (
    <View style={styles.formRow}>
        <Text style={styles.formLabel}>{label}</Text>
        {children}
    </View>
);
const ModalButton = ({ label, onPress, primary, warn, gray }) => (
    <TouchableOpacity
        onPress={onPress}
        style={[
            styles.modalBtn,
            gray && { backgroundColor: '#bbb' },
            primary && { backgroundColor: GREEN },
            warn && { backgroundColor: ORANGE },
        ]}
    >
        <Text style={styles.modalBtnText}>{label}</Text>
    </TouchableOpacity>
);
const ToggleBtn = ({ text, on, onPress }) => (
    <TouchableOpacity onPress={onPress} style={[styles.toggleBtn, on && { backgroundColor: GREEN }]}>
        <Text style={[styles.toggleText, on && { color: '#fff' }]}>{text}</Text>
    </TouchableOpacity>
);

/* ---------- styles ---------- */
const baseCard = {
    borderWidth: 1,
    borderColor: '#e7e7e7',
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 12,
    marginBottom: 12,
    backgroundColor: '#fff',
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#fff' },

    appBar: { backgroundColor: GREEN, elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3 },
    bottomLine: { height: 2, backgroundColor: AMBER },
    appBarRow: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
    leftIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, textAlign: 'left', marginLeft: 6, color: '#fff', fontSize: 18, fontWeight: '700' },
    rightIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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

    cardContainer: { ...baseCard },
    summaryTitle: { fontSize: 16, fontWeight: '800', color: GREEN, marginBottom: 6 },
    summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    sumItem: { width: '48%' },
    sumLabel: { color: '#444', fontWeight: '700' },
    sumValue: { color: '#111', fontSize: 16, fontWeight: '800', marginTop: 2 },

    centerFill: { alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
    emptyText: { textAlign: 'center', color: AMBER, fontSize: 14 },

    dayTitle: { fontSize: 16, fontWeight: '800', color: GREEN },

    actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    smallBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18 },
    smallBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    metricBox: { width: '48%', paddingVertical: 10, paddingHorizontal: 10, borderWidth: 1, borderColor: '#eee', borderRadius: 8 },
    metricLabel: { color: '#444', fontWeight: '700' },
    metricValue: { color: '#111', fontSize: 16, fontWeight: '800', marginTop: 2 },

    singleFabWrap: { position: 'absolute', right: 18 },
    singleFab: {
        backgroundColor: ORANGE, height: 52, minWidth: 160, borderRadius: 26, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', elevation: 6,
        shadowColor: '#000', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4
    },
    fabText: { color: '#fff', fontWeight: '700', marginLeft: 8 },

    /* Modals / Inputs */
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 16 },
    modalCard: { width: '100%', maxWidth: 520, borderRadius: 10, backgroundColor: '#fff', padding: 16 },
    modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
    modalItem: { paddingVertical: 12 },
    modalItemText: { fontSize: 16, color: '#222' },
    modalClose: { alignSelf: 'flex-end', marginTop: 8 },
    modalCloseText: { color: GREEN, fontWeight: '700', letterSpacing: 0.5 },

    formRow: { marginBottom: 10 },
    formLabel: { fontSize: 13, fontWeight: '700', color: '#4b4b4b', marginBottom: 6 },
    input: {
        backgroundColor: '#fff', borderRadius: 10, borderWidth: 1.4, borderColor: GREEN,
        paddingHorizontal: 14, height: 46, fontSize: 15, elevation: 1, shadowColor: '#000',
        shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2,
    },
    toggleBtn: { borderWidth: 1.2, borderColor: GREEN, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff' },
    toggleText: { color: GREEN, fontWeight: '700' },

    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
    modalBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
    modalBtnText: { color: '#fff', fontWeight: '700' },
});