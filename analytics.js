// Google Analytics 4 (GA4) bootstrap for the Family Money Story Interview.
//
// The interview's Content Security Policy forbids inline <script> (script-src is
// 'self' + 'unsafe-eval' only), so the GA init that would normally sit inline in
// <head> lives here in a same-origin file instead. index.html loads this right
// after the async gtag.js loader. Measurement ID: G-4RW1Q6HN4M.

var GA_ID = 'G-4RW1Q6HN4M';
var FB_PIXEL_ID = '691714470224317';

window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
window.gtag = gtag;

// Consent Mode: default denied. GA4 loads (via the gtag.js tag in index.html) but
// stays cookieless / identifier-free until consent is granted — matching the
// marketing site so an EU/UK/CA visitor who clicks through is NOT cookie-tracked
// on this, the most sensitive page, without consent.
gtag('consent', 'default', {
  ad_storage: 'denied', ad_user_data: 'denied',
  ad_personalization: 'denied', analytics_storage: 'denied'
});
gtag('js', new Date());
// Cross-domain linker so the visitor keeps one client_id across the handoff from
// jaypbhakta.com. Config runs now (Consent Mode gates storage).
gtag('config', GA_ID, {
  linker: { domains: ['jaypbhakta.com', 'deepwork.outsmartthesystem.org'] }
});

// ── Meta Pixel (loads only after consent) — fires the real Lead at interview_start ──
var pixelLoaded = false;
function loadPixel() {
  if (pixelLoaded || !FB_PIXEL_ID) return; pixelLoaded = true;
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ?
      n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
    n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
    s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', FB_PIXEL_ID);
  window.fbq('track', 'PageView');
}

// ── Consent decision: reuse the marketing site's edge /geo (same visitor region) ──
var consentGranted = false;
function grantConsent() {
  if (consentGranted) return; consentGranted = true;
  gtag('consent', 'update', {
    ad_storage: 'granted', ad_user_data: 'granted',
    ad_personalization: 'granted', analytics_storage: 'granted'
  });
  loadPixel();
}
(function decideConsent() {
  try {
    var override = new URLSearchParams(window.location.search).get('ots_geo');
    if (override === 'none') return grantConsent();
    if (override === 'banner') return; // stay cookieless (no banner exists here)
  } catch (e) {}
  // No banner on this app: in banner regions we simply stay in cookieless Consent
  // Mode; everywhere else we grant so Pixel + full GA fire. /geo is on the marketing
  // domain (ACAO:* + same visitor), so this cross-origin read decides the region.
  fetch('https://www.jaypbhakta.com/geo', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (g) { if (!(g && g.consentRequired)) grantConsent(); })
    .catch(function () { /* fail closed: stay cookieless */ });
})();

// ── Attribution capture (UTMs + Builder-funnel params) ───────────────────────
// GA4 already attributes the automatic page_view to the session's
// source/medium/campaign. We ALSO capture these from the URL so every custom
// funnel event can carry them as event params — and so attribution survives even
// though the whole interview happens on this one page.
//
// The "carry" params arrive from the marketing funnel (jaypbhakta.com/build →
// /build-next) and let GA4 break interview start/complete down by the marketing
// A/B variant (ab_hero) and the parent's Builder Gap result (builder_gap).
// Both sets are persisted in sessionStorage so they survive later turns / resume.
function captureParams(storageKey, keys, globalName) {
  var out = {};
  try {
    var params = new URLSearchParams(window.location.search);
    keys.forEach(function (k) {
      var v = params.get(k);
      if (v) out[k] = String(v).slice(0, 200);
    });
    if (Object.keys(out).length) {
      sessionStorage.setItem(storageKey, JSON.stringify(out));
    } else {
      // No params on this URL (a later interview step or a resume) — fall back to
      // whatever we captured earlier this session.
      try { out = JSON.parse(sessionStorage.getItem(storageKey) || '{}'); } catch (e) { out = {}; }
    }
  } catch (e) { out = {}; }
  window[globalName] = out;
  return out;
}

captureParams('ots_utm', ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'], 'OTS_UTM');
captureParams('ots_carry', ['builder_gap', 'age_band', 'entry_hook', 'ab_hero', 'path_variant'], 'OTS_CARRY');

// ── otsTrack: the one safe entry point for funnel events ─────────────────────
// Merges the captured attribution params onto every event so interview starts and
// completions can be broken down by utm_campaign, ab_hero, builder_gap, etc. in
// GA4. No-ops safely if gtag was blocked (e.g. an ad blocker) so analytics can
// never break the interview itself.
function storedParams(storageKey, globalName) {
  var v = (window[globalName] && Object.keys(window[globalName]).length) ? window[globalName] : null;
  if (!v) { try { v = JSON.parse(sessionStorage.getItem(storageKey) || '{}'); } catch (e) { v = {}; } }
  return v || {};
}
window.otsTrack = function (name, params) {
  try {
    var merged = Object.assign(
      {},
      storedParams('ots_utm', 'OTS_UTM'),
      storedParams('ots_carry', 'OTS_CARRY'),
      params || {}
    );
    if (typeof window.gtag === 'function') window.gtag('event', name, merged);
  } catch (e) { /* analytics must never break the interview */ }
};

// ── Booking-link click → funnel event ────────────────────────────────────────
// The Blueprint includes an <a> to the "Family Money Story Alignment Call"
// (Google Calendar). Capture clicks on it as cta_click_blueprint_review so the
// booking step is measurable. Capture phase + delegated on document so it works
// no matter when the Blueprint renders, and even if a handler stops propagation.
// Carries the attribution params automatically via otsTrack.
document.addEventListener('click', function (e) {
  try {
    var a = (e.target && e.target.closest) ? e.target.closest('a[href]') : null;
    if (a && /api\.leadconnectorhq\.com\/widget\/booking|calendar\.google\.com\/(calendar\/)?appointments|calendar\.app\.google|calendly\.com/i.test(a.href)) {
      window.otsTrack('cta_click_blueprint_review', { cta_position: 'blueprint' });
      if (window.fbq) window.fbq('track', 'Schedule');
    }
  } catch (err) { /* never break the interview */ }
}, true);

// Funnel step 1: landing page viewed. Distinct from GA4's automatic page_view so
// it carries the attribution params explicitly as event params.
window.otsTrack('interview_landing_view');
