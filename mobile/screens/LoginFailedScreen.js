
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import s from '../styles';

// Deliberately generic: never says whether the username or the password was wrong.
export default function LoginFailedScreen({ navigation }) {
  return (
    <SafeAreaView style={s.screen}>
      <View style={s.center}>
        <View style={s.card}>
          <Text style={[s.title, { color: '#b00020' }]}>Login failed</Text>
          <Text style={s.subtitle}>
            We couldn't sign you in with those details. Please check your credentials and try again.
          </Text>
          <TouchableOpacity style={s.button} onPress={() => navigation.goBack()}>
            <Text style={s.buttonText}>Try again</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
