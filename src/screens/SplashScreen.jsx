import React from 'react';
import { View, StyleSheet, Platform, Image as RNImage } from 'react-native';

// Put a square logo in assets (e.g. src/assets/splash-logo.png)
// If your file is elsewhere, adjust the path below.
// const logo = require('../assets/splash-logo.png');

export default function SplashScreen() {
    return (
        <View style={styles.container}>
            <View style={styles.card}>
                <RNImage
                    source={require('../../assets/cow.jpg')}
                    style={styles.logo}
                />
            </View>
        </View>
    );
}

const GREEN = '#2e7d32';

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: GREEN,
        alignItems: 'center',
        justifyContent: 'center',
    },
    card: {
        width: 220,
        height: 220,
        backgroundColor: '#fff',
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        // subtle elevation/shadow
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOpacity: 0.15,
                shadowOffset: { width: 0, height: 6 },
                shadowRadius: 12,
            },
            android: { elevation: 8 },
            web: {},
        }),
    },
    logo: {
        width: 140,
        height: 140,
        resizeMode: 'contain',
    },
});