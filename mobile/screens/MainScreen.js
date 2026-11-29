import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../styles';
import { useCart } from '../context/CartContext';

import ShopScreen from './ShopScreen';
import ScanScreen from './ScanScreen';
import CartScreen from './CartScreen';
import ProfileScreen from './ProfileScreen';

const Tab = createBottomTabNavigator();

export default function MainScreen({ route, navigation }) {
  const user = route.params?.user || {};
  const { totalCount } = useCart();

  const handleLogout = () =>
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });

  return (
    <Tab.Navigator
      screenOptions={({ route: r }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size, focused }) => {
          const icons = {
            Shop: focused ? 'grid' : 'grid-outline',
            Scan: focused ? 'scan' : 'scan-outline',
            Cart: focused ? 'bag' : 'bag-outline',
            Profile: focused ? 'person' : 'person-outline',
          };
          return <Ionicons name={icons[r.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Shop">
        {() => <ShopScreen user={user} />}
      </Tab.Screen>
      <Tab.Screen name="Scan" component={ScanScreen} />
      <Tab.Screen
        name="Cart"
        component={CartScreen}
        options={{
          tabBarBadge: totalCount > 0 ? totalCount : undefined,
          tabBarBadgeStyle: { backgroundColor: COLORS.accent, color: '#000', fontWeight: '800' },
        }}
      />
      <Tab.Screen name="Profile">
        {() => <ProfileScreen user={user} onLogout={handleLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}