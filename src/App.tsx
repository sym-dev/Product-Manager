/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db, auth, handleFirestoreError } from './firebase.ts';
import { Product, Service, Order, Inquiry, OperationType } from './types.ts';
import { DEFAULT_PRODUCTS, DEFAULT_SERVICES } from './initialData.ts';
import Storefront from './components/Storefront.tsx';
import AdminDashboard from './components/AdminDashboard.tsx';
import OrderTracker from './components/OrderTracker.tsx';
import Notification, { ToastMessage } from './components/Notification.tsx';
import { Printer, ShoppingBag, Search, Settings, ShieldCheck, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Navigation
  const [activeView, setActiveView] = useState<'store' | 'track' | 'admin'>('store');
  const [selectedTrackingId, setSelectedTrackingId] = useState<string>('');

  // Sourced states
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Toast System
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Sync catalogs (resilient snapshots with fallback to local static data)
  useEffect(() => {
    // Sync Products
    const prodQuery = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsubscribeProds = onSnapshot(
      prodQuery,
      (snapshot) => {
        const prodList: Product[] = [];
        snapshot.forEach((doc) => {
          prodList.push(doc.data() as Product);
        });
        // If empty in DB, fallback to initial default, but once seeded, DB wins
        setProducts(prodList.length > 0 ? prodList : DEFAULT_PRODUCTS as Product[]);
      },
      (error) => {
        console.warn("Product sync failed (likely security rule restrictions for public query):", error.message);
        // Fallback gracefully to default list
        if (products.length === 0) {
          setProducts(DEFAULT_PRODUCTS as Product[]);
        }
      }
    );

    // Sync Services
    const svcQuery = query(collection(db, 'services'), orderBy('createdAt', 'desc'));
    const unsubscribeSvcs = onSnapshot(
      svcQuery,
      (snapshot) => {
        const svcList: Service[] = [];
        snapshot.forEach((doc) => {
          svcList.push(doc.data() as Service);
        });
        setServices(svcList.length > 0 ? svcList : DEFAULT_SERVICES as Service[]);
      },
      (error) => {
        console.warn("Service sync failed (likely security rules):", error.message);
        if (services.length === 0) {
          setServices(DEFAULT_SERVICES as Service[]);
        }
      }
    );

    return () => {
      unsubscribeProds();
      unsubscribeSvcs();
    };
  }, []);

  // 3. Sync orders and inquiries (restricted to Admin email or single-get queries)
  // Let's only attach listeners if the currently logged-in user is indeed the admin (kubwasimon@gmail.com).
  // This avoids rule-denied console spam for standard customer users.
  useEffect(() => {
    if (!user || user.email !== 'kubwasimon@gmail.com') {
      setOrders([]);
      setInquiries([]);
      return;
    }

    const orderQuery = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubscribeOrders = onSnapshot(
      orderQuery,
      (snapshot) => {
        const oList: Order[] = [];
        snapshot.forEach((doc) => {
          oList.push(doc.data() as Order);
        });
        setOrders(oList);
      },
      (error) => {
        console.error("Orders sync failed for admin:", error);
      }
    );

    const inquiryQuery = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'));
    const unsubscribeInquiries = onSnapshot(
      inquiryQuery,
      (snapshot) => {
        const iList: Inquiry[] = [];
        snapshot.forEach((doc) => {
          iList.push(doc.data() as Inquiry);
        });
        setInquiries(iList);
      },
      (error) => {
        console.error("Inquiries sync failed for admin:", error);
      }
    );

    return () => {
      unsubscribeOrders();
      unsubscribeInquiries();
    };
  }, [user]);

  const handleTrackRequestRedirect = (id: string) => {
    setSelectedTrackingId(id);
    setActiveView('track');
  };

  return (
    <div className="min-h-screen flex flex-col justify-between">
      
      {/* Primary Sticky Header Navigation */}
      <header className="sticky top-0 z-35 bg-white/80 backdrop-blur-md border-b border-slate-150">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div 
            onClick={() => setActiveView('store')}
            className="flex items-center gap-2 cursor-pointer select-none group"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold shadow-md group-hover:scale-105 transition-transform">
              IC
            </div>
            <div>
              <h1 className="font-display font-bold text-sm tracking-tight text-slate-900 leading-none">
                ICON CYBER
              </h1>
              <span className="text-[10px] font-mono font-semibold tracking-wider text-slate-400">
                &amp; PRINTERS
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1">
            <button
              onClick={() => setActiveView('store')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium font-display transition<sup>-all</sup> ${
                activeView === 'store'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Store catalog
            </button>
            <button
              onClick={() => setActiveView('track')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium font-display transition-all ${
                activeView === 'track'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Track Order
            </button>
            <button
              onClick={() => setActiveView('admin')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium font-display transition-all flex items-center gap-1.5 ${
                activeView === 'admin'
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {user && user.email === 'kubwasimon@gmail.com' && (
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              )}
              Manager Desk
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Stage with transition boundaries */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
            className="w-full"
          >
            {activeView === 'store' && (
              <Storefront
                products={products}
                services={services}
                onAddToast={addToast}
                onTrackOrder={handleTrackRequestRedirect}
              />
            )}

            {activeView === 'track' && (
              <OrderTracker
                initialTrackingId={selectedTrackingId}
                onClear={() => {
                  setSelectedTrackingId('');
                  setActiveView('store');
                }}
                onAddToast={addToast}
              />
            )}

            {activeView === 'admin' && (
              <AdminDashboard
                products={products}
                services={services}
                orders={orders}
                inquiries={inquiries}
                user={user}
                onAddToast={addToast}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Elegant Swiss/Minimalist Footer */}
      <footer className="border-t border-slate-150 py-10 bg-white">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-sm text-slate-900 tracking-tight">ICON CYBER &amp; PRINTERS</span>
            <span className="text-slate-300 font-extralight text-sm">|</span>
            <span className="text-[10px] font-mono text-slate-400 font-semibold tracking-wide uppercase">Your Desk Hub</span>
          </div>

          <p className="text-[11px] text-slate-400 font-mono text-center md:text-right">
            &copy; 2026 Icon Cyber &amp; Printers. All files dynamically synchronized with secure enterprise storage.
          </p>
        </div>
      </footer>

      {/* Floating Notifications Toaster */}
      <Notification toasts={toasts} onClose={removeToast} />

    </div>
  );
}

