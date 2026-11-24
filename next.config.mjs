import { fileURLToPath } from 'node:url';
const switchLoader = fileURLToPath(new URL('./scripts/loaders/input-switch.cjs', import.meta.url));
export default {
  turbopack: { rules: { 'input-switch-polyfill.js': { loaders: [switchLoader], as: '*.js' } } },
  webpack(config) {
    config.module.rules.push({ test: /input-switch-polyfill\.js$/, use: [switchLoader] });
    return config;
  },
};
