// src/screens/Cattle_Menu.js
import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Image as RNImage,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const GREEN = '#2e7d32';

export default function Cattle_Menu({ navigation, user, onLogout }) {
    const [displayName, setDisplayName] = useState('');

    // same name logic as HomeScreen
    useEffect(() => {
        const fromProp =
            user?.name ??
            user?.fullName ??
            user?.username ??
            user?.email?.split('@')[0] ??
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
    }, [user]);

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 16 }}>
            {/* Green hero header (straight edges) */}
            <View style={styles.header}>
                <View style={styles.heroDecor} />
                <View style={styles.headerRow}>
                    <RNImage source={require('../../assets/cow.jpg')} style={styles.logo} />
                    <Text style={styles.title}>My Cattle Manager</Text>
                </View>

                {/* username chip (bottom-right) */}
                <View style={styles.heroNameBox}>
                    <Icon name="account" size={18} color="#e8f5e9" />
                    <Text numberOfLines={1} style={styles.heroNameText}>
                        {displayName || 'Guest'}
                    </Text>
                </View>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionLabel}>Want more features?</Text>
                <TouchableOpacity style={styles.item}>
                    <Icon name="star" size={20} />
                    <Text style={styles.itemText}>Create Your Farm Account</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionLabel}>Farm Account Only</Text>
                <MenuItem icon="cup-water" text="Milk Reports" />
                <MenuItem icon="clipboard-text" text="Events Report" />
                <MenuItem icon="scale" text="Weight Report" />
                <MenuItem icon="needle" text="Breeding Reports" />
                <MenuItem icon="lock" text="All Other Features" />
                <MenuItem icon="cloud" text="Web Version" />
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionLabel}>Farm Account</Text>

                <MenuItem
                    icon="account"
                    text="Login Or Create Account"
                    onPress={() => {
                        navigation.closeDrawer();
                        navigation.navigate('Signup');
                    }}
                />

                <MenuItem
                    icon="logout"
                    text="Logout"
                    onPress={async () => {
                        await onLogout?.();
                        navigation.closeDrawer();
                        setTimeout(() => {
                            const root = navigation.getParent?.();
                            root?.navigate('GuestHome');
                        }, 0);
                    }}
                />
            </View>
        </ScrollView>
    );
}

function MenuItem({ icon, text, onPress }) {
    return (
        <TouchableOpacity style={styles.item} onPress={onPress}>
            <Icon name={icon} size={20} />
            <Text style={styles.itemText}>{text}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        width: 305,
        backgroundColor: '#fff',
        borderRadius: 0, // straight drawer edges
    },

    /* HERO (reused look from HomeScreen, but straight bottom) */
    header: {
        backgroundColor: GREEN,
        padding: 16,
        paddingTop: 22,
        position: 'relative',
        borderRadius: 0, // keep straight
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logo: { width: 42, height: 42, marginRight: 10, resizeMode: 'cover', borderRadius: 6 },
    title: { color: '#fff', fontSize: 18, fontWeight: '900' },

    // subtle lighter shape
    heroDecor: {
        position: 'absolute',
        right: -40,
        top: -28,
        width: 180,
        height: 180,
        borderRadius: 90,
        backgroundColor: 'rgba(255,255,255,0.10)',
    },

    // username chip
    heroNameBox: {
        position: 'absolute',
        right: 12,
        bottom: 10,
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
    heroNameText: { color: '#fff', fontWeight: '800', maxWidth: 200 },

    /* sections */
    section: { padding: 12, borderBottomWidth: 3, borderBottomColor: '#eee' },
    sectionLabel: { fontSize: 12, fontWeight: '700', color: 'gray', marginBottom: 8 },
    item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
    itemText: { marginLeft: 10, fontSize: 15 },
});
