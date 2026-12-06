import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.doozfix.phone',
  appName: 'DooZ FIX PHONE',
  webDir: 'dist',
  android: { allowMixedContent: false },
};

export default config;
