import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/header';
import HariRayaPopup from './components/HariRayapopup';
import MainContent from './components/body';
import Footer from './components/footer';
import ChatWidget from './components/ChatWidget';
import AdminDashboard from './components/AdminDashboard';
import NewsPage from './components/NewsPage';
import FlightDeal from './components/FlightDeal';
import ComparePage from './components/ComparePage';
import { initCurrency, useCurrency } from './lib/currency';
import { useLanguage } from './lib/i18n';
import About from './components/about';
import Services from './components/services';
import ReturnFlights from './components/return';
import Payment from './components/payment';
import PaymentMethodPage from './components/paymentmethod';
import TicketPage from './components/ticketpage';
import Hotel from './components/Hotel';
import Hotelselected from './components/Hotelselected';
import HotelForm from './components/hotelform';
import HotelPaymentMethod from './components/hotelpaymentmethod';
import HotelPaymentDone from './components/Hotelpaymentdone';
import Maps from './components/map';
import Contact from './components/contact';
import Signin from './components/signin';
import Signup from './components/signup';
import AppSignIn from './components/AppSignIn';
import { listenForAppSignIn } from './lib/appSignIn';
import { ThemeProvider, useTheme } from './components/themeprovider';
import FlightResults from './components/flightresults';
import FormPage from './components/fillform'
import TrainPaymentMethod from './components/trainpayment'
import TrainConfirmation from './components/trainconfirmation';
import ForgotPassword from './components/forgotpassword';
import ResetPassword from './components/resetpassword';
import TrackPage from './components/TrackPage';
import TrainPage from './components/train';
import Hub from './components/hub/Hub';
import InvitePage from './components/hub/InvitePage';
import './App.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import "mdb-react-ui-kit/dist/css/mdb.min.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import './components/hotel-modern.css';
import './components/modern.css';
import './components/bf2026.css';
import { Link } from 'react-router-dom';

// The phone app listens for the browser handing back a Google sign-in.
listenForAppSignIn();

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function AppContent() {
  const { isDarkMode } = useTheme();
  // Prices everywhere re-render in the new currency when it changes.
  useCurrency();
  useLanguage(); // all text re-renders in the chosen language
  useEffect(() => {
    initCurrency();
  }, []);
  const [showRaya, setShowRaya] = useState(false); // controls popup

  return (
    <div className={`app ${isDarkMode ? 'dark-mode' : 'light-mode'}`}>
      <ScrollToTop />
      <Header openRayaPopup={() => setShowRaya(true)} />
      <HariRayaPopup show={showRaya} onClose={() => setShowRaya(false)} />

      <main>
        <Routes>
          <Route path="/" element={<MainContent />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/signin" element={<Signin />} />
          <Route path="/app-signin" element={<AppSignIn />} />
          <Route path="/flight-results" element={<FlightResults />} />
          <Route path="/flight-deal" element={<FlightDeal />} />
          <Route path="/return" element={<ReturnFlights />} />
          <Route path="/payment" element={<Payment />} />
          <Route path="/paymentmethod" element={<PaymentMethodPage />} />
          <Route path="/ticketpage" element={<TicketPage />} />
          <Route path="/Hotel" element={<Hotel />} />
          <Route path="/Hotelselected" element={<Hotelselected />} />
          <Route path="/Hotelform" element={<HotelForm />} />
          <Route path="/Hotelpaymentmethod" element={<HotelPaymentMethod />} />
          <Route path="/Hotelpaymentdone" element={<HotelPaymentDone />} />
          <Route path="/Maps" element={<Maps/>} />
          <Route path="/train" element={<TrainPage />} />
          <Route path="/fillform" element={<FormPage />} />
          <Route path="/trainpayment" element={<TrainPaymentMethod />} />
          <Route path="/trainconfirmation" element={<TrainConfirmation />} />
          <Route path="/forgotpassword" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/FlightStatus" element={<TrackPage defaultTab="flights" />} />
          <Route path="/dashboard" element={<Hub />} />
          <Route path="/invite/:token" element={<InvitePage />} />
          {/* One profile page: the Profile tab under My trips. Old links still work. */}
          <Route path="/profile" element={<Navigate to="/dashboard?tab=profile" replace />} />
          <Route path="/profile-maintenance" element={<Navigate to="/dashboard?tab=profile" replace />} />
          <Route path="*" element={<section className="bf-empty"><h1>Let’s get you back on your way.</h1><p>This page could not be found.</p><Link className="bf-primary" to="/">Find your next trip</Link></section>} />
        </Routes>
      </main>
      <Footer />
      <ChatWidget />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <Router>
        <AppContent />
      </Router>
    </ThemeProvider>
  );
}

export default App;
