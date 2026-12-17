type Env = Record<string, string | undefined>;

export type AppConfig = {
  supabaseUrl: string;
  supabaseKey: string;
};

function required(env: Env, name: string): string {
  const value = env[name]?.trim();
  if (!value)
    throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
}

// Expo inlines EXPO_PUBLIC_* only when accessed literally, so callers pass them explicitly.
export function readConfig(env: Env): AppConfig {
  return {
    supabaseUrl: required(env, "EXPO_PUBLIC_SUPABASE_URL"),
    supabaseKey: required(env, "EXPO_PUBLIC_SUPABASE_KEY"),
  };
}

export const loadConfig = () =>
  readConfig({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_KEY: process.env.EXPO_PUBLIC_SUPABASE_KEY,
  });
