// src/screens/Add_Cattle.js
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
    SafeAreaView, View, Text, StyleSheet, TouchableOpacity,
    StatusBar, ScrollView, TextInput, Modal, Platform,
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

const BREEDS = ['Ayrshire', 'Friesian', 'Guernsey', 'Jersey'];

const API_BASE = 'https://cattle-backend-rouge.vercel.app';

export default function Add_Cattle({ navigation, route }) {
    const insets = useSafeAreaInsets();

    const cattle = route?.params?.cattle || null;
    const isEdit = route?.name === 'EditCattle' || !!cattle;

    // --- local form state
    const [tagNo, setTagNo] = useState(cattle?.tagNo ?? '');
    const [name, setName] = useState(cattle?.name ?? '');
    const [breed, setBreed] = useState(cattle?.breed ?? '');
    const [notes, setNotes] = useState(cattle?.notes ?? '');
    const [entryDate, setEntryDate] = useState(
        cattle?.entryDate ? new Date(cattle.entryDate) : new Date()
    );

    const [showBreedModal, setShowBreedModal] = useState(false);
    const [breedQuery, setBreedQuery] = useState('');
    const [showDate, setShowDate] = useState(false);
    const [saving, setSaving] = useState(false);

    // set header title
    useEffect(() => {
        navigation?.setOptions?.({ title: isEdit ? 'Edit Cattle' : 'New Cattle' });
    }, [isEdit, navigation]);

    // 🔁 Resync when switching between different edited items
    useEffect(() => {
        if (isEdit && cattle) {
            setTagNo(cattle.tagNo ?? '');
            setName(cattle.name ?? '');
            setBreed(cattle.breed ?? '');
            setNotes(cattle.notes ?? '');
            setEntryDate(cattle.entryDate ? new Date(cattle.entryDate) : new Date());
        }
    }, [isEdit, cattle?._id]);

    // ✅ Ensure the form is cleared whenever this screen is focused in Add mode
    useFocusEffect(
        useCallback(() => {
            if (!isEdit) {
                setTagNo('');
                setName('');
                setBreed('');
                setNotes('');
                setEntryDate(new Date());
            }
        }, [isEdit])
    );

    const goBack = () => {
        if (navigation?.navigate) navigation.navigate('Cattle');
        else navigation.getParent?.()?.navigate?.('Cattle');
    };

    const dateStr = entryDate ? entryDate.toISOString().slice(0, 10) : '';

    const save = async () => {
        if (!tagNo || !name) {
            Toast.show({ type: 'error', text1: 'Tag No & Name are required' });
            return;
        }
        try {
            setSaving(true);

            const token = await AsyncStorage.getItem('auth_token');
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;

            const payload = {
                tagNo: String(tagNo).trim(),
                name: String(name).trim(),
                breed: String(breed || '').trim(),
                notes: String(notes || '').trim(),
                entryDate: dateStr,
            };

            if (isEdit) {
                const id = cattle?._id || cattle?.id;
                await axios.put(`${API_BASE}/api/cattle/${id}`, payload, { headers });
                Toast.show({ type: 'success', text1: 'Cattle updated ✅' });
            } else {
                const { data } = await axios.post(`${API_BASE}/api/cattle/add`, payload, { headers });
                Toast.show({
                    type: 'success',
                    text1: 'Cattle saved ✅',
                    text2: data?.data?.name ? `Added ${data.data.name}` : undefined,
                });
            }

            goBack();
        } catch (err) {
            const status = err?.response?.status;
            if (status === 409) {
                Toast.show({ type: 'error', text1: 'Duplicate tag number', text2: 'This tag number already exists.' });
            } else if (status === 400) {
                const details = err?.response?.data?.details;
                Toast.show({
                    type: 'error',
                    text1: 'Validation failed',
                    text2: Array.isArray(details) ? details.join(' • ') : err?.response?.data?.message || 'Check inputs.',
                });
            } else if (status === 401) {
                Toast.show({ type: 'error', text1: 'Unauthorized', text2: 'Please log in again.' });
            } else {
                Toast.show({
                    type: 'error',
                    text1: isEdit ? 'Failed to update cattle' : 'Failed to save cattle',
                    text2: err?.response?.data?.message || err?.message || 'Something went wrong.',
                });
            }
        } finally {
            setSaving(false);
        }
    };

    const onPickDate = (_e, d) => {
        if (Platform.OS !== 'ios') setShowDate(false);
        if (d) setEntryDate(d);
    };

    const filteredBreeds = useMemo(() => {
        const q = breedQuery.trim().toLowerCase();
        if (!q) return BREEDS;
        return BREEDS.filter((b) => b.toLowerCase().includes(q));
    }, [breedQuery]);

    const selectBreed = (b) => {
        setBreed(b);
        setShowBreedModal(false);
        setBreedQuery('');
    };

    const createBreed = () => {
        const q = breedQuery.trim();
        if (!q) {
            Toast.show({ type: 'info', text1: 'Type a name to create a breed' });
            return;
        }
        setBreed(q);
        setShowBreedModal(false);
        setBreedQuery('');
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
                    <Text style={styles.title}>{isEdit ? 'Edit Cattle' : 'New Cattle'}</Text>
                    <View style={styles.rightSpacer} />
                </View>
                <View style={styles.bottomLine} />
            </View>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 110 }]}
                keyboardShouldPersistTaps="handled"
            >
                <Field label="Cattle's breed (optional)">
                    <TouchableOpacity activeOpacity={0.85} style={styles.select} onPress={() => setShowBreedModal(true)}>
                        <Text style={[styles.selectText, !breed && { color: '#949494' }]}>{breed || "Cattle's breed (optional)"}</Text>
                        <Icon name="menu-down" size={22} color={GREEN} />
                    </TouchableOpacity>
                </Field>

                <Field label="Tag no. *">
                    <TextInput
                        value={tagNo}
                        onChangeText={setTagNo}
                        placeholder="e.g. TAG-001"
                        style={styles.input}
                        autoCapitalize="characters"
                    />
                </Field>

                <Field label="Cattle Name *">
                    <TextInput value={name} onChangeText={setName} placeholder="e.g. Daisy" style={styles.input} />
                </Field>

                <Field label="Date of entry on the farm.">
                    <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.dateInput}
                        onPress={() => {
                            if (DateTimePicker) setShowDate(true);
                            else Toast.show({ type: 'info', text1: 'Enter date as YYYY-MM-DD' });
                        }}
                    >
                        <Text style={styles.dateText}>{dateStr || 'YYYY-MM-DD'}</Text>
                        <Icon name="calendar" size={20} color={GREEN} />
                    </TouchableOpacity>

                    {DateTimePicker && showDate && (
                        <DateTimePicker
                            value={entryDate || new Date()}
                            mode="date"
                            display={Platform.OS === 'android' ? 'spinner' : 'default'}
                            onChange={onPickDate}
                        />
                    )}
                </Field>

                <Field label="Cattle Notes / Desc (optional)">
                    <TextInput
                        value={notes}
                        onChangeText={setNotes}
                        placeholder="Notes..."
                        style={[styles.input, { height: 110, textAlignVertical: 'top', paddingTop: 12 }]}
                        multiline
                    />
                </Field>
            </ScrollView>

            <TouchableOpacity
                style={[styles.fab, { bottom: 18 + insets.bottom, opacity: saving ? 0.7 : 1 }]}
                activeOpacity={0.9}
                onPress={save}
                disabled={saving}
            >
                <Icon name={saving ? 'progress-clock' : isEdit ? 'content-save' : 'check'} size={20} color="#fff" />
                <Text style={styles.fabText}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Save'}</Text>
            </TouchableOpacity>

            <Modal visible={showBreedModal} transparent animationType="fade" onRequestClose={() => setShowBreedModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>Cattle's breed (optional)</Text>
                        <View style={styles.searchRow}>
                            <Icon name="magnify" size={20} color="#777" />
                            <TextInput
                                placeholder="Cattle's breed (optional)"
                                style={styles.searchInput}
                                value={breedQuery}
                                onChangeText={setBreedQuery}
                            />
                        </View>
                        <View style={styles.modalList}>
                            {filteredBreeds.map((b) => (
                                <TouchableOpacity key={b} style={styles.modalItem} onPress={() => selectBreed(b)}>
                                    <Text style={styles.modalItemText}>{b}</Text>
                                </TouchableOpacity>
                            ))}
                            <TouchableOpacity style={styles.modalItem} onPress={createBreed}>
                                <Text style={[styles.modalItemText, { color: GREEN }]}>Create new breed...</Text>
                            </TouchableOpacity>
                        </View>
                        <TouchableOpacity style={styles.modalClose} onPress={() => setShowBreedModal(false)}>
                            <Text style={styles.modalCloseText}>CLOSE</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

function Field({ label, children }) {
    return (
        <View style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            {children}
        </View>
    );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#fff' },

    appBar: {
        backgroundColor: GREEN,
        elevation: 3,
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 3,
    },
    bottomLine: { height: 2, backgroundColor: AMBER },
    appBarRow: {
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
    },
    leftIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    rightSpacer: { width: 40, height: 40 },
    title: { flex: 1, textAlign: 'left', color: '#fff', fontSize: 18, fontWeight: '700' },

    scroll: { flex: 1 },
    scrollContent: { flexGrow: 1, padding: 14 },

    field: { marginBottom: 14 },
    label: { fontSize: 13, fontWeight: '700', color: '#4b4b4b', marginBottom: 8 },

    input: {
        backgroundColor: '#fff',
        borderRadius: 10,
        borderWidth: 1.4,
        borderColor: GREEN,
        paddingHorizontal: 14,
        height: 52,
        fontSize: 15,
        elevation: 1,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 2,
    },

    select: {
        backgroundColor: '#fff',
        borderRadius: 10,
        borderWidth: 1.4,
        borderColor: GREEN,
        paddingHorizontal: 14,
        height: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        elevation: 1,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 2,
    },
    selectText: { fontSize: 15, color: '#222' },

    dateInput: {
        backgroundColor: '#fff',
        borderRadius: 10,
        borderWidth: 1.4,
        borderColor: GREEN,
        paddingHorizontal: 14,
        height: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        elevation: 1,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 2,
    },
    dateText: { fontSize: 15, color: '#222' },

    fab: {
        position: 'absolute',
        right: 18,
        backgroundColor: ORANGE,
        height: 52,
        minWidth: 160,
        borderRadius: 26,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 4,
    },
    fabText: { color: '#fff', fontWeight: '700', marginLeft: 8 },

    /* Modal */
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.35)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
    },
    modalCard: {
        width: '100%',
        maxWidth: 520,
        borderRadius: 10,
        backgroundColor: '#fff',
        padding: 16,
    },
    modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomColor: '#ddd',
        borderBottomWidth: 1,
        paddingVertical: 6,
        gap: 8,
        marginBottom: 10,
    },
    searchInput: { flex: 1, paddingVertical: 6, fontSize: 15 },
    modalList: { maxHeight: 350 },
    modalItem: { paddingVertical: 14 },
    modalItemText: { fontSize: 16, color: '#222' },
    modalClose: { alignSelf: 'flex-end', marginTop: 8 },
    modalCloseText: { color: GREEN, fontWeight: '700', letterSpacing: 0.5 },
});