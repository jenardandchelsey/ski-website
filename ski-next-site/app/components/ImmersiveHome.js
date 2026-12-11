'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

const build = [
  { label: 'The beginning', title: 'A plan becomes a possibility.', text: 'The room is ready. Components are organized, and the first cabinets begin to find their place.', file: 'kitchen-project-three-01.jpg', alt: 'Early installation stage of a real SKI kitchen project' },
  { label: 'Taking shape', title: 'Care is in the details.', text: 'Assembly, alignment, and carefully fitted cabinetry turn individual pieces into a space that works together.', file: 'kitchen-project-three-12.jpg', alt: 'Cabinetry and work surfaces taking shape in the same kitchen' },
  { label: 'The finished room', title: 'Made for everyday life.', text: 'The finished kitchen. A real SKI installation, brought together from the first cabinet to the final details.', file: 'kitchen-project-three-25.jpg', alt: 'The completed kitchen from the same SKI installation' },
];
const rooms = [
  { title: 'Kitchens', copy: 'The heart of your home, thoughtfully installed.', image: '/images/recent-projects/robin-kitchen-main.jpg', href: '/services/ikea-kitchen-installation', alt: 'SKI kitchen installation with black cabinets and white tile' },
  { title: 'Wardrobes', copy: 'A place for everything. Room to breathe.', image: '/images/recent-projects/primary-bedroom-mirrored-wardrobes.jpg', href: '/services/closets-wardrobes', alt: 'Full-height mirrored wardrobes installed in a bedroom' },
  { title: 'Home systems', copy: 'Beautifully useful spaces, beyond the kitchen.', image: '/images/recent-projects/robin-bathroom-double-vanity.jpg', href: '/services/ikea-systems', alt: 'Completed bathroom with green double vanity cabinetry' },
];

export default function ImmersiveHome({ children }) {
  const root = useRef(null);
  const hero = useRef(null);
  const [active, setActive] = useState(0);
  const motion = true;
  const [reduced, setReduced] = useState(false);
  const animated = motion && !reduced;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(preference.matches);
    sync(); preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!animated || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: .1 });
    root.current.querySelectorAll('.homeReveal').forEach(element => observer.observe(element));
    let frame = 0;
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!hero.current) return;
        const rect = hero.current.getBoundingClientRect();
        const offset = Math.min(40, Math.max(-20, -rect.top * .085));
        hero.current.style.setProperty('--home-depth', `${offset}px`);
      });
    }
    window.addEventListener('scroll', scroll, { passive: true }); scroll();
    return () => { observer.disconnect(); window.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); };
  }, [animated]);

  useEffect(() => {
    let frame = 0;
    function updateStage() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const story = root.current.querySelector('.homeTransformation').getBoundingClientRect();
        if (story.top >= window.innerHeight || story.bottom <= 0) return;
        const marker = window.innerHeight * (window.matchMedia('(max-width: 760px)').matches ? .82 : .55);
        let next = 0;
        root.current.querySelectorAll('[data-build-step]').forEach((element, index) => {
          if (element.getBoundingClientRect().top <= marker) next = index;
        });
        setActive(next);
      });
    }
    window.addEventListener('scroll', updateStage, { passive: true });
    window.addEventListener('resize', updateStage); updateStage();
    return () => { window.removeEventListener('scroll', updateStage); window.removeEventListener('resize', updateStage); cancelAnimationFrame(frame); };
  }, []);

  return <main className="skiImmersiveHome" ref={root} data-home-motion={animated ? 'on' : 'off'}>
    <header className="motionHeader">
      <Link href="/" aria-label="SKI home"><Image src="/images/ski-logo-transparent.png" alt="SKI Swedish Kitchen Installers" width={216} height={80} priority /></Link>
      <nav aria-label="Main navigation"><a href="#home-services">Services</a><a href="#home-transformation">Our process</a><Link href="/gallery">Gallery</Link><Link href="/about">About SKI</Link></nav>
      <Link className="motionButton motionGold" href="/quote">Upload your plan</Link>
    </header>

    <section className="homeImmersiveHero" ref={hero} aria-labelledby="home-preview-title">
      <div className="homeHeroImage"><Image src="/images/recent-projects/robin-kitchen-main.jpg" alt="Completed SKI kitchen with black cabinetry, white tile, and warm hardwood floors" fill priority sizes="100vw" quality={85} /></div>
      <div className="homeHeroOverlay" />
      <div className="homeHeroWords"><p className="homeKicker">IKEA installation · Kansas City & Lawrence</p><h1 id="home-preview-title">Your plan.<br />Beautifully<br /><em>brought to life.</em></h1><p>Expert kitchen, wardrobe, and home system installation. Thoughtfully coordinated. Carefully finished.</p><Link className="motionButton motionGold" href="/quote">Upload your plan for a free quote</Link></div>
      <div className="homeHeroFoot"><span>Swedish Kitchen Installers</span><a href="#home-services">Discover what’s possible</a></div>
    </section>

    <div className="homeTrustLine" aria-label="SKI approach"><span>Focused on IKEA systems</span><span>Organized from the start</span><span>Local to Kansas City</span></div>

    <section id="home-services" className="homeRooms">
      <div className="homeSectionHeading homeReveal"><p className="homeKicker">Room for possibility.</p><h2>Make more of<br /><span>the space you call home.</span></h2><p>From the kitchen where everyone gathers to the storage that simplifies your day.</p></div>
      <div className="homeRoomGrid">{rooms.map(room => <Link href={room.href} className="homeRoom homeReveal" key={room.title}><div className="homeRoomImage"><Image src={room.image} alt={room.alt} fill sizes="(max-width: 760px) 100vw, 33vw" /></div><div className="homeRoomWords"><h3>{room.title}</h3><p>{room.copy}</p><span>Explore {room.title.toLowerCase()}</span></div></Link>)}</div>
      <div className="homeMoreServices"><Link href="/services/full-service-kitchen-prep">Full-service kitchen prep</Link><Link href="/services/design-inventory-management">Design & inventory</Link><Link href="/services">Explore all services</Link></div>
    </section>

    <section className="homeTransformation" id="home-transformation" aria-labelledby="home-build-title">
      <div className="homeBuildHeading homeReveal"><p className="homeKicker">One kitchen. A real transformation.</p><h2 id="home-build-title">Watch the room<br />come together.</h2><p>Scroll through three moments from the same SKI installation.</p></div>
      <div className="homeBuildGrid">
        <div className="homeBuildVisual"><div className="homeBuildPhoto">{build.map((step, index) => <div className={`homeBuildLayer ${active === index ? 'is-current' : ''}`} key={step.file} aria-hidden={active !== index}><Image src={`/images/gallery/work-in-progress/${step.file}`} alt={active === index ? step.alt : ''} fill sizes="(max-width: 760px) 100vw, 65vw" loading="eager" /></div>)}<span className="homeRealLabel">Real SKI installation</span></div><div className="homeBuildButtons" aria-label="Kitchen transformation stage">{build.map((step, index) => <button key={step.label} type="button" aria-pressed={active === index} onClick={() => setActive(index)}>{step.label}</button>)}</div><p className="homeStageStatus" aria-live="polite">{build[active].label}</p></div>
        <div className="homeBuildSteps">{build.map((step, index) => <article className={`homeBuildStep ${active === index ? 'is-current' : ''}`} key={step.label} data-build-step={index}><p className="homeKicker">{step.label}</p><h3>{step.title}</h3><p>{step.text}</p>{index === 2 && <Link className="homeUnderlined" href="/gallery/work-in-progress">See the full installation</Link>}</article>)}</div>
      </div>
    </section>

    <section className="homeCoordination homeReveal"><p className="homeKicker">The pieces. The plan. The people.</p><h2>More than installation.<br /><span>A project brought together.</span></h2><p>SKI project management can coordinate procurement, design, delivery, inventory, assembly, and installation around your project’s needs.</p><div className="homeScope" aria-label="Project management services">{['Procurement', 'Design', 'Delivery', 'Inventory', 'Assembly', 'Installation'].map(item => <span key={item}>{item}</span>)}</div><Link href="/process" className="homeUnderlined">Get to know our process</Link></section>

    <section className="homeProjectFeature homeReveal" aria-labelledby="home-project-title"><div className="homeFeaturePhoto"><Image src="/images/recent-projects/walkers-kitchen-wide.jpg" alt="Finished gray SKI kitchen with integrated handles, lighting, and stainless appliances" fill sizes="100vw" /></div><div className="homeFeatureShade" /><div className="homeFeatureWords"><p className="homeKicker">The details make the difference.</p><h2 id="home-project-title">Real spaces.<br />Thoughtfully finished.</h2><p>Take a closer look at the cabinetry, storage, and finishing details in our project gallery.</p><Link className="motionButton motionGold" href="/gallery">Explore the project gallery</Link></div></section>

    <div className="homeExistingTools">{children}</div>
  </main>;
}
