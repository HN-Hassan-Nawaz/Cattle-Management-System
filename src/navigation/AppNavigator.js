// src/navigation/AppNavigator.js
import React, { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import LoginScreen from '../screens/Auth/LoginScreen';
import SignupScreen from '../screens/Auth/SignupScreen';
import HomeScreen from '../screens/HomeScreen';
import Cattle_Menu from '../Components/Cattle_Menu';
import SplashScreen from '../screens/SplashScreen';
import CattleScreen from '../screens/CattleScreen';
import MilkRecordsScreen from '../screens/MilkRecordsScreen';
import TransactionsScreen from '../screens/TransactionsScreen';
import ReportsScreen from '../screens/ReportsScreen';
import Add_Cattle from '../Components/Add_Cattle';

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

/** tiny helper to render drawer icons */
const drawerIcon =
    (name) =>
        ({ color, size }) =>
            <Icon name={name} size={size} color={color} />;

/** Drawer AFTER login */
function AuthDrawer({ user, onLogin, onLogout }) {
    return (
        <Drawer.Navigator
            initialRouteName="Home"
            screenOptions={({ route }) => ({
                headerShown: false,
                // If you’re not fully replacing the drawer with Cattle_Menu,
                // these icons will show on default drawer UI.
            })}
            drawerContent={(props) => (
                <Cattle_Menu {...props} user={user} onLogout={onLogout} />
            )}
        >
            <Drawer.Screen
                name="Home"
                options={{ title: 'Home', drawerIcon: drawerIcon('home') }}
            >
                {(props) => <HomeScreen {...props} user={user} />}
            </Drawer.Screen>

            <Drawer.Screen
                name="Cattle"
                component={CattleScreen}
                options={{ title: 'Cattle', drawerIcon: drawerIcon('cow') }}
            />

            <Drawer.Screen
                name="MilkRecords"
                component={MilkRecordsScreen}
                options={{ title: 'Milk Records', drawerIcon: drawerIcon('bottle-soda') }}
            />

            <Drawer.Screen
                name="Transactions"
                component={TransactionsScreen}
                options={{ title: 'Transactions', drawerIcon: drawerIcon('currency-usd') }}
            />

            {/* >>> Reports is now a proper, visible drawer item <<< */}
            <Drawer.Screen
                name="Reports"
                component={ReportsScreen}
                options={{ title: 'Reports', drawerIcon: drawerIcon('chart-bar') }}
            />

            {/* Hidden screens (navigate programmatically) */}
            <Drawer.Screen
                name="AddCattle"
                component={Add_Cattle}
                options={{ drawerItemStyle: { display: 'none' }, headerShown: false }}
            />
            <Drawer.Screen
                name="EditCattle"
                component={Add_Cattle}
                options={{ drawerItemStyle: { display: 'none' }, headerShown: false }}
            />

            {/* Auth screens can stay hidden here */}
            <Drawer.Screen
                name="Login"
                options={{ drawerItemStyle: { display: 'none' }, headerShown: false }}
            >
                {(props) => (
                    <LoginScreen
                        {...props}
                        onLogin={async (u) => {
                            await AsyncStorage.setItem('auth_token', u.token ?? '');
                            await AsyncStorage.setItem('auth_user', JSON.stringify(u));
                            onLogin(u);
                            props.navigation.navigate('Home');
                        }}
                    />
                )}
            </Drawer.Screen>

            <Drawer.Screen
                name="Signup"
                options={{ drawerItemStyle: { display: 'none' }, headerShown: false }}
            >
                {(props) => <SignupScreen {...props} />}
            </Drawer.Screen>
        </Drawer.Navigator>
    );
}

/** Drawer BEFORE login (guest) */
function GuestDrawer({ onLogin }) {
    return (
        <Drawer.Navigator
            initialRouteName="Home"
            screenOptions={{ headerShown: false }}
            drawerContent={(props) => <Cattle_Menu {...props} user={null} />}
        >
            <Drawer.Screen name="Home">
                {(props) => <HomeScreen {...props} user={null} />}
            </Drawer.Screen>

            {/* Show Reports in the guest drawer as well (optional) */}
            <Drawer.Screen
                name="Reports"
                component={ReportsScreen}
                options={{ title: 'Reports', drawerIcon: drawerIcon('chart-bar') }}
            />

            {/* Other feature screens (visible or hidden as you prefer) */}
            <Drawer.Screen
                name="Cattle"
                component={CattleScreen}
                options={{ title: 'Cattle', drawerIcon: drawerIcon('cow') }}
            />
            <Drawer.Screen
                name="MilkRecords"
                component={MilkRecordsScreen}
                options={{ title: 'Milk Records', drawerIcon: drawerIcon('bottle-soda') }}
            />
            <Drawer.Screen
                name="Transactions"
                component={TransactionsScreen}
                options={{ title: 'Transactions', drawerIcon: drawerIcon('currency-usd') }}
            />

            {/* Hidden auth routes */}
            <Drawer.Screen
                name="Login"
                options={{ drawerItemStyle: { display: 'none' }, headerShown: false }}
            >
                {(props) => (
                    <LoginScreen
                        {...props}
                        onLogin={async (u) => {
                            await AsyncStorage.setItem('auth_token', u.token ?? '');
                            await AsyncStorage.setItem('auth_user', JSON.stringify(u));
                            onLogin(u);
                        }}
                    />
                )}
            </Drawer.Screen>

            <Drawer.Screen
                name="Signup"
                component={SignupScreen}
                options={{ drawerItemStyle: { display: 'none' }, headerShown: false }}
            />
        </Drawer.Navigator>
    );
}

export default function AppNavigator() {
    const [user, setUser] = useState(null);
    const [hydrating, setHydrating] = useState(true);
    const [splashDone, setSplashDone] = useState(false);

    useEffect(() => {
        const t = setTimeout(() => setSplashDone(true), 2000);
        return () => clearTimeout(t);
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const [token, userJson] = await Promise.all([
                    AsyncStorage.getItem('auth_token'),
                    AsyncStorage.getItem('auth_user'),
                ]);
                if (token && userJson) setUser({ ...JSON.parse(userJson), token });
            } finally {
                setHydrating(false);
            }
        })();
    }, []);

    if (!splashDone || hydrating) return <SplashScreen />;

    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            {user ? (
                <Stack.Screen name="App">
                    {(p) => (
                        <AuthDrawer
                            {...p}
                            user={user}
                            onLogin={(u) => setUser(u)}
                            onLogout={async () => {
                                await AsyncStorage.multiRemove(['auth_token', 'auth_user']);
                                setUser(null);
                            }}
                        />
                    )}
                </Stack.Screen>
            ) : (
                <Stack.Screen name="Guest">
                    {(p) => <GuestDrawer {...p} onLogin={(u) => setUser(u)} />}
                </Stack.Screen>
            )}
        </Stack.Navigator>
    );
}