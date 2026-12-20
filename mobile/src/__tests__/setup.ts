/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    setItemAsync: jest.fn(async (k: string, v: string) => {
      store.set(k, v);
    }),
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    deleteItemAsync: jest.fn(async (k: string) => {
      store.delete(k);
    }),
    __resetMockStore: () => store.clear(),
  };
});

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '11111111-2222-4333-8444-555555555555'),
}));

jest.mock('expo-file-system', () => ({
  Paths: { cache: '/mock-cache' },
  File: class MockFile {
    uri: string;
    exists = false;
    constructor(_dir: string, name: string) {
      this.uri = `file:///mock-cache/${name}`;
    }
    create() {
      this.exists = true;
    }
    async write() {}
    delete() {
      this.exists = false;
    }
    async canPreview() {
      return true;
    }
    async preview() {}
  },
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, style }: { children: unknown; style?: unknown }) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, { style }, children);
  },
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => true),
}));

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return (props: Record<string, unknown>) =>
          React.createElement(View, { testID: `icon-${String(prop)}`, ...props });
      },
    }
  );
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockSvg = ({ children, ...props }: { children?: unknown }) =>
    React.createElement(View, props, children);
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Circle: MockSvg,
    Defs: MockSvg,
    LinearGradient: MockSvg,
    Path: MockSvg,
    Rect: MockSvg,
    Stop: MockSvg,
  };
});

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true })),
}));
