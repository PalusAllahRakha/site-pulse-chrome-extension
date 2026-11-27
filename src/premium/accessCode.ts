/**
 * Premium OTP for Full Report + Workspace + Visual Debug.
 * Static code comes from `VITE_SITEPULSE_PREMIUM_OTP` in `.env` (printed by `npm run dev`).
 */
export const PRIVATE_ACCESS_CODE = import.meta.env.VITE_SITEPULSE_PREMIUM_OTP || '123124';

/** Bumped so older unlock flags do not bypass the OTP gate. */
const STORAGE_KEY = 'premiumAccessUnlockedV3';
const OTP_KEY = 'premiumActiveOtp';
const OTP_EXPIRES_KEY = 'premiumOtpExpiresAt';
const OTP_TTL_MS = 10 * 60 * 1000;

export async function isPremiumUnlocked(): Promise<boolean> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return Boolean(result[STORAGE_KEY]);
}

function makeOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Generate + dispatch OTP (logged in the extension service worker console). */
export async function sendPremiumOtp(): Promise<{ ok: boolean; message: string; otp: string }> {
  const otp = makeOtp();
  const expiresAt = Date.now() + OTP_TTL_MS;
  await chrome.storage.local.set({
    [OTP_KEY]: otp,
    [OTP_EXPIRES_KEY]: expiresAt,
    premiumOtpSentAt: Date.now(),
  });

  try {
    await chrome.runtime.sendMessage({ type: 'SEND_PREMIUM_OTP', otp });
  } catch {
    console.log(`[sitepulse] OTP SENT: ${otp}`);
  }

  return {
    ok: true,
    otp,
    message: 'OTP sent. Check the terminal / extension service worker console.',
  };
}

export async function unlockPremium(code: string): Promise<{ ok: boolean; message: string }> {
  const normalized = code.trim();
  if (!normalized) {
    return { ok: false, message: 'Enter the OTP access code.' };
  }

  const stored = await chrome.storage.local.get([OTP_KEY, OTP_EXPIRES_KEY]);
  const activeOtp = stored[OTP_KEY] as string | undefined;
  const expiresAt = stored[OTP_EXPIRES_KEY] as number | undefined;
  const activeValid =
    Boolean(activeOtp) &&
    typeof expiresAt === 'number' &&
    Date.now() < expiresAt &&
    normalized === activeOtp;
  const staticValid = normalized === PRIVATE_ACCESS_CODE;

  if (!activeValid && !staticValid) {
    return { ok: false, message: 'Invalid OTP. Tap Send OTP or check the terminal.' };
  }

  await chrome.storage.local.set({
    [STORAGE_KEY]: true,
    premiumUnlockedAt: Date.now(),
    devPlan: 'pro',
  });
  await chrome.storage.local.remove([OTP_KEY, OTP_EXPIRES_KEY]);
  return { ok: true, message: 'Premium unlocked.' };
}

export async function lockPremium(): Promise<void> {
  await chrome.storage.local.remove([STORAGE_KEY, 'premiumUnlockedAt', OTP_KEY, OTP_EXPIRES_KEY]);
  await chrome.storage.local.set({ devPlan: 'free' });
}
