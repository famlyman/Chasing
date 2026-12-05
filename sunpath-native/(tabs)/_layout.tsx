import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ColorValue } from 'react-native';

const INACTIVE_COLOR = '#6a7a94';

function getIconColor(color: ColorValue | null | undefined): string {
  if (typeof color === 'string') return color
  return INACTIVE_COLOR
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#ffb44d',
        tabBarInactiveTintColor: INACTIVE_COLOR,
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="sun"
        options={{
          title: 'Sun',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="sunny-outline" size={size} color={getIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'Plan',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="map-outline" size={size} color={getIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="stops"
        options={{
          title: 'Stops',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pin-outline" size={size} color={getIconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="track"
        options={{
          title: 'Track',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="location-outline" size={size} color={getIconColor(color)} />
          ),
        }}
      />
    </Tabs>
  );
}