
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
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { postJson } from '../config';
import s from '../styles';

export default function RegisterScreen({ navigation }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleRegister = async () => {
    setMessage('');
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !username.trim() || !password) {
      setMessage('All fields are required.');
      return;
    }
    if (!email.includes('@')) {
      setMessage('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await postJson('/api/register', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        username: username.trim(),
        password,
      });
      setLoading(false);

      if (res.status === 201) {
        Alert.alert('Account created', 'You can now log in.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        setMessage(res.data.error || 'Registration failed. Please try again.');
      }
    } catch (e) {
      setLoading(false);
      setMessage('Could not reach the server. Check your connection and try again.');
    }
  };

  const field = (label, value, setter, extra = {}) => (
    <>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={setter}
        autoCorrect={false}
        {...extra}
      />
    </>
  );

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={s.center} keyboardShouldPersistTaps="handled">
          <View style={s.card}>
            <Text style={s.title}>Create account</Text>
            <Text style={s.subtitle}>Fill in your details to register.</Text>

            {field('First name', firstName, setFirstName)}
            {field('Last name', lastName, setLastName)}
            {field('Email', email, setEmail, {
              keyboardType: 'email-address',
              autoCapitalize: 'none',
            })}
            {field('Username', username, setUsername, { autoCapitalize: 'none' })}
            {field('Password', password, setPassword, {
              secureTextEntry: true,
              autoCapitalize: 'none',
            })}

            {!!message && <Text style={s.error}>{message}</Text>}

            <TouchableOpacity
              style={[s.button, loading && s.buttonDisabled]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.buttonText}>Register</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={s.link}>Back to login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
