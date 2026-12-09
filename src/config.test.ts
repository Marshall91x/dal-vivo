import { loadConfig, readConfig } from "./config";

describe("readConfig", () => {
  it("maps the public Supabase variables", () => {
    const config = readConfig({
      EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      EXPO_PUBLIC_SUPABASE_KEY: "sb_publishable_test",
    });

    expect(config).toEqual({
      supabaseUrl: "https://example.supabase.co",
      supabaseKey: "sb_publishable_test",
    });
  });

  it("names the missing variable instead of failing later with an opaque error", () => {
    expect(() =>
      readConfig({ EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co" }),
    ).toThrow("EXPO_PUBLIC_SUPABASE_KEY");
  });

  it("treats a blank value as missing", () => {
    expect(() =>
      readConfig({
        EXPO_PUBLIC_SUPABASE_URL: " ",
        EXPO_PUBLIC_SUPABASE_KEY: "sb_publishable_test",
      }),
    ).toThrow("EXPO_PUBLIC_SUPABASE_URL");
  });
});

describe("loadConfig", () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it("reads the EXPO_PUBLIC_* variables from process.env", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://env.supabase.co";
    process.env.EXPO_PUBLIC_SUPABASE_KEY = "sb_publishable_env";

    expect(loadConfig()).toEqual({
      supabaseUrl: "https://env.supabase.co",
      supabaseKey: "sb_publishable_env",
    });
  });
});
