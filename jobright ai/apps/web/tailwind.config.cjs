const base = require("@jobright/config/tailwind.preset");

module.exports = {
  ...base,
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    ...(base.theme || {}),
    extend: {
      ...(base.theme?.extend || {}),
      colors: {
        ...(base.theme?.extend?.colors || {}),
        primary: '#0F172A',
        accent: '#6D28D9'
      }
    }
  }
};
