// The released Android app uses the standard Android System WebView user agent.
const userAgent = globalThis.navigator?.userAgent || "";
export const isAndroidWebView = /Android/i.test(userAgent) && /; wv\)/i.test(userAgent);
