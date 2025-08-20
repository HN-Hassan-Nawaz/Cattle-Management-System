// src/screens/Auth/SignupScreen.js
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import axios from 'axios';
import Toast from 'react-native-toast-message';

const API_BASE = 'https://cattle-backend-cuoo.vercel.app/';

const GREEN = '#2e7d32';
const BG = '#f4f6f5';

export default function SignupScreen({ navigation }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const goToLogin = () => {
    const currNames = navigation.getState?.()?.routeNames || [];
    if (currNames.includes('Login')) {
      navigation.navigate('Login');
      return;
    }
    const parent = navigation.getParent?.();
    const parentNames = parent?.getState?.()?.routeNames || [];
    if (parent && parentNames.includes('Login')) {
      parent.navigate('Login');
      return;
    }
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Home');
  };

  const handleSignup = async () => {
    const n = name.trim();
    const e = email.trim();

    if (!n) {
      Toast.show({ type: 'error', text1: 'Name is required' });
      return;
    }
    if (!e || !password) {
      Toast.show({ type: 'error', text1: 'Email & password are required' });
      return;
    }

    setLoading(true);
    try {
      await axios.post(
        `${API_BASE}/api/users/signup`,
        { name: n, email: e, password },
        { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
      );

      // reset inputs after success
      setName('');
      setEmail('');
      setPassword('');
      setShowPass(false);

      Toast.show({ type: 'success', text1: 'Account created 🎉', text2: 'You can now log in.' });
      goToLogin();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Signup failed';
      Toast.show({ type: 'error', text1: 'Signup error', text2: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={GREEN} />

      {/* BIG curved green header behind the form */}
      <View style={styles.hero}>
        <View style={styles.heroDecorLarge} />
        <View style={styles.heroDecorSmall} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Centers the form vertically & horizontally */}
        <View style={styles.centerWrap}>
          <View style={styles.formCard}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>Join us in seconds</Text>

            {/* Name */}
            <View style={styles.inputRow}>
              <Icon name="account-outline" size={20} color={GREEN} />
              <TextInput
                style={styles.input}
                placeholder="Name"
                placeholderTextColor="#8aa08c"
                value={name}
                onChangeText={setName}
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            {/* Email */}
            <View style={styles.inputRow}>
              <Icon name="email-outline" size={20} color={GREEN} />
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor="#8aa08c"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
              />
            </View>

            {/* Password */}
            <View style={styles.inputRow}>
              <Icon name="lock-outline" size={20} color={GREEN} />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor="#8aa08c"
                secureTextEntry={!showPass}
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
              />
              <TouchableOpacity
                onPress={() => setShowPass((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon
                  name={showPass ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#6b6b6b"
                />
              </TouchableOpacity>
            </View>

            {/* Sign up button */}
            <TouchableOpacity
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.9}
              style={[styles.btn, loading && styles.btnDisabled]}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Icon name="account-plus" size={18} color="#fff" />
                  <Text style={styles.btnText}>Sign up</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Already have an account */}
            <View style={styles.linkRow}>
              <Text style={styles.linkTextMuted}>Already have an account? </Text>
              <TouchableOpacity onPress={goToLogin}>
                <Text style={styles.linkText}>Log in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  flex: { flex: 1 },

  /* Much taller + curvier green header (sits BEHIND the centered form) */
  hero: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360, // tall curve
    backgroundColor: GREEN,
    borderBottomLeftRadius: 72,
    borderBottomRightRadius: 72,
  },
  heroDecorLarge: {
    position: 'absolute',
    right: -60,
    top: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  heroDecorSmall: {
    position: 'absolute',
    left: -40,
    top: 60,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  /* Center the form */
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },

  /* Form Card */
  formCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    marginTop: 80,
  },
  title: { fontSize: 22, fontWeight: '900', color: GREEN },
  subtitle: { color: '#6b6b6b', marginTop: 4, marginBottom: 14 },

  /* Inputs */
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.2,
    borderColor: GREEN,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    backgroundColor: '#fff',
    marginBottom: 12,
  },
  input: {
    flex: 1,
    color: '#222',
    paddingVertical: 0,
  },

  /* Button */
  btn: {
    backgroundColor: GREEN,
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  btnDisabled: { opacity: 0.7 },

  /* Links */
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  linkTextMuted: { color: '#666' },
  linkText: { color: GREEN, fontWeight: '800' },
});