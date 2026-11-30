import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { postJson } from '../config';
import s from '../styles';

export default function LoginScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const [forgotVisible, setForgotVisible] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');

  const handleLogin = async () => {
    setMessage('');
    if (!username.trim() || !password) {
      setMessage('Please enter your username and password.');
      return;
    }

    setLoading(true);
    let user = null;
    try {
      const res = await postJson('/api/login', {
        username: username.trim(),
        password,
      });
      if (res.ok && res.data && res.data.id) {
        user = res.data;
      }
    } catch (e) {
      // network error / timeout -> treated as a failed login
    }
    setLoading(false);

    if (user) {
      setPassword('');
      navigation.reset({ index: 0, routes: [{ name: 'Main', params: { user } }] });
    } else {
      setPassword('');
      navigation.navigate('LoginFailed');
    }
  };

  const handleSendResetCode = async () => {
    setResetError('');
    if (!resetEmail.trim()) {
      setResetError('Please enter your account email.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await postJson('/api/forgot-password', { email: resetEmail.trim() });
      if (res.ok) {
        Alert.alert('Code Sent', res.data?.message || 'Check your email for the 6-digit reset code.');
        setResetStep(2);
      } else {
        setResetError(res.data?.error || 'Could not send reset code.');
      }
    } catch {
      setResetError('Network error. Please try again.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetError('');
    if (!resetCode.trim() || !newPassword) {
      setResetError('Enter the 6-digit code and your new password.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await postJson('/api/reset-password', {
        email: resetEmail.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      if (res.ok) {
        Alert.alert('Success', res.data?.message || 'Password updated! You can now log in.');
        setForgotVisible(false);
        setResetStep(1);
        setResetCode('');
        setNewPassword('');
      } else {
        setResetError(res.data?.error || 'Invalid or expired reset code.');
      }
    } catch {
      setResetError('Network error. Please try again.');
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={s.center} keyboardShouldPersistTaps="handled">
          <Text style={s.brand}>Secret Shop</Text>
          <Text style={[s.subtitle, { textAlign: 'center' }]}>
            Sign in to explore the collection
          </Text>

          <View style={s.card}>
            <Text style={s.title}>Login</Text>

            <Text style={s.label}>Username</Text>
            <TextInput
              style={s.input}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="username"
            />

            <Text style={s.label}>Password</Text>
            <TextInput
              style={s.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="password"
              onSubmitEditing={handleLogin}
            />

            {!!message && <Text style={s.error}>{message}</Text>}

            <TouchableOpacity
              style={[s.button, loading && s.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.buttonText}>Log in</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setResetStep(1);
                setResetError('');
                setForgotVisible(true);
              }}
            >
              <Text style={s.link}>Forgot password?</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={s.link}>New here? Register</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={forgotVisible} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 24 }}>
          <View style={s.card}>
            <Text style={s.title}>{resetStep === 1 ? 'Reset Password' : 'Enter Reset Code'}</Text>
            <Text style={[s.subtitle, { marginBottom: 12 }]}>
              {resetStep === 1
                ? 'Enter your account email to receive a 6-digit code.'
                : `Enter the 6-digit code sent to ${resetEmail} and choose a new password.`}
            </Text>

            {resetStep === 1 ? (
              <>
                <Text style={s.label}>Email</Text>
                <TextInput
                  style={s.input}
                  value={resetEmail}
                  onChangeText={setResetEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="you@example.com"
                />
              </>
            ) : (
              <>
                <Text style={s.label}>6-digit code</Text>
                <TextInput
                  style={s.input}
                  value={resetCode}
                  onChangeText={setResetCode}
                  keyboardType="number-pad"
                  placeholder="123456"
                />
                <Text style={s.label}>New password</Text>
                <TextInput
                  style={s.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  placeholder="new password"
                />
              </>
            )}

            {!!resetError && <Text style={s.error}>{resetError}</Text>}

            <TouchableOpacity
              style={[s.button, resetBusy && s.buttonDisabled]}
              onPress={resetStep === 1 ? handleSendResetCode : handleConfirmReset}
              disabled={resetBusy}
            >
              {resetBusy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.buttonText}>
                  {resetStep === 1 ? 'Send Reset Code' : 'Update Password'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setForgotVisible(false)}>
              <Text style={s.link}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
