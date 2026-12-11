import { headers, cookies } from 'next/headers';
import ImmersiveHome from './components/ImmersiveHome';
import { HOME_COOKIE, validHomeVariant } from './lib/homepage-experiment';
import './immersive-home.css';
import Link from 'next/link';
import { UploadCloud, Check } from 'lucide-react';
import HeroMedia from './components/HeroMedia';
import { Stats, ServicesGrid, GalleryPreview, ProcessSection, QuoteSection, AreasPreview, FAQPreview, WhySKI } from './components/Sections';

export const metadata = {
  title: { absolute: 'Swedish Kitchen Installers | IKEA Kitchen & PAX Installation' },
  description: 'Professional IKEA kitchen, cabinet, and PAX wardrobe installation across Kansas City and Lawrence. Upload your plan for a free quote.',
  alternates: { canonical: '/' },
};

export const dynamic = 'force-dynamic';

export default function Home() {
  const variant = validHomeVariant(headers().get('x-ski-home-variant')) || validHomeVariant(cookies().get(HOME_COOKIE)?.value);
  if (variant === 'immersive') return <ImmersiveHome><AreasPreview /><FAQPreview /><QuoteSection /></ImmersiveHome>;
  return <main>
    <section className="hero" id="home">
      <div className="heroText">
        <h1 style={{ textTransform: 'uppercase' }}>Expert IKEA<sup className="trademarkMark">&reg;</sup> Kitchen<br />Installation in<br />Kansas City</h1>
        <p className="tagline">From flat packs to beautiful spaces.</p>
        <ul><li><Check size={18}/> IKEA Kitchen Installation</li><li><Check size={18}/> Closets &amp; Wardrobes</li><li><Check size={18}/> IKEA Systems &amp; More</li><li><Check size={18}/> Design &amp; Inventory Management</li><li><Check size={18}/> Organized | Local | Professional</li></ul>
        <Link className="cta heroCta" href="/quote">UPLOAD YOUR KITCHEN PLAN<br />FOR A FREE QUOTE <UploadCloud size={26}/></Link>
      </div>
      <HeroMedia />
    </section>
    <Stats /><ServicesGrid /><WhySKI /><GalleryPreview /><ProcessSection /><AreasPreview /><FAQPreview /><QuoteSection />
  </main>;
}
