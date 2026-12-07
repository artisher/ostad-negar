import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "fa"],
  defaultLocale: "fa",
  localePrefix: "always",

  // The root URL always opens in Persian (the browser's language is not used).
  // /en pages still work, and the language switch moves between them.
  localeDetection: false,
});
