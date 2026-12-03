import { useState } from 'react';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Deals from '../components/Deals';
import HowItWorks from '../components/HowItWorks';
import BookingBanner from '../components/BookingBanner';
import Destinations from '../components/Destinations';
import IncludedBand from '../components/IncludedBand';
import DayTrips from '../components/DayTrips';
import House from '../components/House';
import Rhythm from '../components/Rhythm';
import Footer from '../components/Footer';
import MenuOverlay from '../components/MenuOverlay';
import ActionBar from '../components/ActionBar';

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-sand">
      <Header onOpenMenu={() => setMenuOpen(true)} />
      <main>
        <Hero />
        <Deals />
        <HowItWorks />
        <BookingBanner />
        <Destinations />
        <IncludedBand />
        <DayTrips />
        <House />
        <Rhythm />
      </main>
      <Footer />
      <ActionBar />
      <MenuOverlay open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
}
