import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { font, track } from '@theme/typography';

type Props = {
  title: string;
  onClose?: () => void;
};

export function SheetHeader({ title, onClose }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {onClose ? (
        <Pressable hitSlop={8} onPress={onClose}>
          <Ionicons name="close" size={22} color="#374151" />
        </Pressable>
      ) : (
        <View style={{ width: 22 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontFamily: font.emphasis,
    fontSize: 18,
    color: '#111827',
    letterSpacing: track.ui,
  },
});
