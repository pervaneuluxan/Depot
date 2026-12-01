import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import AppProviders from './context/AppProviders';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import { ScrollToTop, Toast } from './components/layout/Chrome';

import Home from './pages/Home';

// Every page but the home page is its own download, fetched when first visited.
const Shop = lazy(() => import('./pages/Shop'));
const Product = lazy(() => import('./pages/Product'));
const Cart = lazy(() => import('./pages/Cart'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Journal = lazy(() => import('./pages/Journal'));
const JournalPost = lazy(() => import('./pages/JournalPost'));
const About = lazy(() => import('./pages/About'));
const Gallery = lazy(() => import('./pages/Gallery'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));

import './styles/fonts.css';
import './styles/global.css';
import './styles/layout.css';
import './styles/pages.css';
import './styles/menu.css';

// The admin panel is its own bundle, so shoppers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={<p className="loading state wrap">Loading…</p>}>
                <AdminApp />
              </Suspense>
            }
          />
          <Route element={<StoreLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop/:page?" element={<Shop />} />
            <Route path="/shop_item/:item_link" element={<Product />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/blog/:page?" element={<Journal />} />
            <Route path="/read_blog/:blog_link" element={<JournalPost />} />
            <Route path="/about" element={<About />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/galery" element={<Navigate to="/gallery" replace />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProviders>
  );
}

function StoreLayout() {
  return (
    <>
      <a href="#main" className="visually-hidden skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Suspense fallback={<p className="wrap loading state">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <Toast />
    </>
  );
}
