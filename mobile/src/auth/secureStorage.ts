import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'pearl_society_refresh_cookie';
const SELECTED_MEMBERSHIP_KEY = 'pearl_society_selected_membership_id';

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export async function saveRefreshCookie(value: string | null): Promise<void> {
  if (!value) {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_OPTIONS).catch(() => {});
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, value, SECURE_OPTIONS);
}

export async function loadRefreshCookie(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_OPTIONS);
  } catch {
    return null;
  }
}

export async function saveSelectedMembershipId(membershipId: number | null): Promise<void> {
  if (membershipId === null) {
    await SecureStore.deleteItemAsync(SELECTED_MEMBERSHIP_KEY, SECURE_OPTIONS).catch(() => {});
    return;
  }
  await SecureStore.setItemAsync(SELECTED_MEMBERSHIP_KEY, String(membershipId), SECURE_OPTIONS);
}

export async function loadSelectedMembershipId(): Promise<number | null> {
  try {
    const raw = await SecureStore.getItemAsync(SELECTED_MEMBERSHIP_KEY, SECURE_OPTIONS);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isInteger(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export async function clearAllSessionSecrets(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_OPTIONS).catch(() => {}),
    SecureStore.deleteItemAsync(SELECTED_MEMBERSHIP_KEY, SECURE_OPTIONS).catch(() => {}),
  ]);
}
