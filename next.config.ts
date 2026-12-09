import type { NextConfig } from "next";

const config: NextConfig = {
  // Lets a phone on the same Wi-Fi open the dev server (npm run dev) by its network address.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
};
export default config;
