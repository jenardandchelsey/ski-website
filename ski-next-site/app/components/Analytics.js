'use client';
import Script from 'next/script';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ADS_ID, MEASUREMENT_ID, analyticsUrl, trackEvent } from '../lib/analytics';
import { readHomeVariant } from '../lib/homepage-experiment';

export default function Analytics() {
  const pathname = usePathname();
  const previousPage = useRef(null);
  useEffect(() => {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    if (!window.__skiAnalyticsInitialized) {
      window.gtag('js', new Date());
      window.gtag('config', ADS_ID, {
        allow_ad_personalization_signals: false,
        page_location: analyticsUrl(window.location.href),
        page_referrer: analyticsUrl(document.referrer),
      });
      window.__skiAnalyticsInitialized = true;
    }
    const location = analyticsUrl(window.location.href);
    if (previousPage.current !== location) {
      window.gtag('config', MEASUREMENT_ID, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: analyticsUrl(window.location.href),
        page_referrer: analyticsUrl(document.referrer),
        ...(new URLSearchParams(window.location.search).get('ski_tracking_test') === '1' ? { debug_mode: true, test_event: true } : {}),
      });
      trackEvent('page_view', { page_title: document.title, page_referrer: previousPage.current || analyticsUrl(document.referrer) });
      const variant = readHomeVariant(document.cookie);
      if (pathname === '/' && variant) trackEvent(`homepage_view_${variant}`);
      previousPage.current = location;
    }
  }, [pathname]);
  useEffect(() => {
    function contactClick(event) {
      const anchor = event.target.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      const type = href.startsWith('tel:') ? 'phone' : href.startsWith('mailto:') ? 'email' : href.startsWith('sms:') ? 'sms' : '';
      if (type) trackEvent(`${type}_click`, { contact_method: type });
      if (href === '/quote' || href === '#quote-request') trackEvent('quote_start', { form_id: 'quote_request' });
    }
    document.addEventListener('click', contactClick);
    return () => document.removeEventListener('click', contactClick);
  }, []);
  return <Script id="ski-google-analytics" src={`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`} strategy="afterInteractive" />;
}
