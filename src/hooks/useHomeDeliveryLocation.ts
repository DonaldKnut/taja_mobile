import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const STORAGE_KEY = 'taja_home_delivery_location_label';

function formatFromGeocode(place: Location.LocationGeocodedAddress): string {
  const city = place.city || place.district || place.subregion || place.name;
  const region = place.region || place.country;
  if (city && region) return `${city}, ${region}`;
  return city || region || 'Current location';
}

export function useHomeDeliveryLocation() {
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && stored?.trim()) {
          setLocationLabel(stored.trim());
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const resolveFromDevice = useCallback(async (): Promise<'ok' | 'denied' | 'error'> => {
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setBusy(false);
        return 'denied';
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const results = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });

      const geo = results[0];
      const text = geo ? formatFromGeocode(geo) : 'Current location';
      setLocationLabel(text);
      await AsyncStorage.setItem(STORAGE_KEY, text);
      setBusy(false);
      return 'ok';
    } catch {
      setBusy(false);
      return 'error';
    }
  }, []);

  return { locationLabel, busy, resolveFromDevice };
}
