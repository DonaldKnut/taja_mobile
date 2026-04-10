import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'taja_profile_photo_uri';

export async function getProfilePhotoUri(): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return v?.trim() || null;
  } catch {
    return null;
  }
}

export async function setProfilePhotoUri(uri: string): Promise<void> {
  await AsyncStorage.setItem(KEY, uri);
}

export async function clearProfilePhotoUri(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
