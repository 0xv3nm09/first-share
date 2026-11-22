import type { NextConfig } from "next";

// cacheComponents intentionally OFF: the club page renders at request time so the
// fixture's NAV age is honest (it grows in real time). Keep the config minimal —
// every option is a failure surface (workbook §9).
const nextConfig: NextConfig = {};

export default nextConfig;
