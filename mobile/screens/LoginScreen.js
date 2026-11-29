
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { postJson } from '../config';
import s from '../styles';

export default function LoginScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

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
      // Only a 200 response that includes an id counts as a successful login.
      if (res.ok && res.data && res.data.id) {
        user = res.data;
      }
    } catch (e) {
      // network error / timeout -> treated as a failed login
    }
    setLoading(false);

    if (user) {
      setPassword('');
      // reset() so the back button can't return to the login screen
      navigation.reset({ index: 0, routes: [{ name: 'Main', params: { user } }] });
    } else {
      setPassword('');
      navigation.navigate('LoginFailed'); // generic failure page (rubric)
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

            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={s.link}>New here? Register</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
