// Helpers for using the private review page as an app on a phone. Browser only.

export const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const isApp = () => window.matchMedia("(display-mode: standalone)").matches;
export const canAlert = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

type Call = (fn: string, args?: Record<string, unknown>) => Promise<unknown>;

async function newKeyPair() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const [pub, priv] = await Promise.all([crypto.subtle.exportKey("raw", pair.publicKey), crypto.subtle.exportKey("jwk", pair.privateKey)]);
  return { p_public: toBase64Url(new Uint8Array(pub)), p_private: priv.d! };
}

export const registerWorker = () => navigator.serviceWorker.register("/review-sw.js", { scope: "/review" });

export async function currentDevice() {
  const reg = await navigator.serviceWorker.getRegistration("/review");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function saveDevice(call: Call, sub: PushSubscription) {
  const { keys } = sub.toJSON();
  await call("ff_alert_on", { p_endpoint: sub.endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth });
}

// Call straight from a tap: phones only show the permission question then.
export async function turnOnAlerts(call: Call) {
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("Notifications are blocked for this app. Allow them in your phone's Settings, then try again.");
  }
  await registerWorker();
  const reg = await navigator.serviceWorker.ready;
  const key = fromBase64Url((await call("ff_alert_key", await newKeyPair())) as string);
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe();
  await saveDevice(call, await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
}

export async function turnOffAlerts(call: Call) {
  const sub = await currentDevice();
  if (!sub) return;
  await call("ff_alert_off", { p_endpoint: sub.endpoint });
  await sub.unsubscribe();
}

export function showBadge(count: number) {
  if (!("setAppBadge" in navigator)) return;
  (count ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
}
