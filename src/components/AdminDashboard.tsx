/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  Clock,
  CheckCircle,
  HelpCircle,
  LogIn,
  LogOut,
  FolderPlus,
  Edit3,
  Trash2,
  ListFilter,
  Package,
  Printer,
  Grid,
  FileSpreadsheet,
  Plus,
  ShieldAlert,
  Save,
  Loader2,
  XSquare,
  FileText
} from 'lucide-react';
import { setDoc, deleteDoc, updateDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, loginWithGoogle, loginWithGoogleRedirect, handleRedirectResult, logoutUser, loginWithEmailAndPassword, registerWithEmailAndPassword, resetPasswordForEmail } from '../firebase.ts';
import { Product, Service, Order, Inquiry, OperationType } from '../types.ts';
import { DEFAULT_PRODUCTS, DEFAULT_SERVICES } from '../initialData.ts';

interface AdminDashboardProps {
  products: Product[];
  services: Service[];
  orders: Order[];
  inquiries: Inquiry[];
  user: any; // Firebase User object
  onAddToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

export default function AdminDashboard({
  products,
  services,
  orders,
  inquiries,
  user,
  onAddToast
}: AdminDashboardProps) {
  // Navigation
  const [activeTab, setActiveTab] = useState<'overview' | 'services' | 'products' | 'orders' | 'inquiries'>('overview');

  // Search/Filters
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [inquiryFilter, setInquiryFilter] = useState<string>('all');

  // Loader state
  const [scaffolding, setScaffolding] = useState(false);

  // Auth roles check
  const isAdminUser = user && user.email === 'kubwasimon@gmail.com';

  // Modal controls for Adding / Editing items
  const [serviceModal, setServiceModal] = useState<{ open: boolean; item?: Service | null }>({ open: false });
  const [productModal, setProductModal] = useState<{ open: boolean; item?: Product | null }>({ open: false });

  // Add/Edit Service states
  const [svcName, setSvcName] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPriceType, setSvcPriceType] = useState<'fixed' | 'per_page' | 'range'>('fixed');
  const [svcPrice, setSvcPrice] = useState(0);
  const [svcCategory, setSvcCategory] = useState('Printing');

  // Add/Edit Product states
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState(0);
  const [prodStock, setProdStock] = useState(0);
  const [prodCategory, setProdCategory] = useState('Stationery');
  const [prodImageUrl, setProdImageUrl] = useState('');

  // Sign In / Sign out flows
  const [authError, setAuthError] = useState<string | null>(null);

  // Email/Password login fallback states
  const [loginMethod, setLoginMethod] = useState<'google' | 'email'>('google');
  const [emailInp, setEmailInp] = useState('kubwasimon@gmail.com');
  const [passwordInp, setPasswordInp] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [isResetSending, setIsResetSending] = useState(false);
  const [isRedirectChecking, setIsRedirectChecking] = useState(false);

  // Check for successful Google Redirect Login on mount
  React.useEffect(() => {
    const checkRedirect = async () => {
      try {
        setIsRedirectChecking(true);
        const u = await handleRedirectResult();
        if (u) {
          if (u.email === 'kubwasimon@gmail.com') {
            onAddToast(`Logged in successfully via redirect!`, 'success');
          } else {
            onAddToast(`Logged in as ${u.email}. (Not the authorized admin)`, 'info');
          }
        }
      } catch (err: any) {
        console.error("Redirect check error:", err);
        let errMsg = err?.message || err?.toString() || '';
        if (errMsg.includes('auth/unauthorized-domain')) {
          errMsg = `Unauthorized Domain Error: The domain "${window.location.hostname}" is not authorized under your Firebase Console. Please add "${window.location.hostname}" to your Authorized Domains!`;
        }
        setAuthError(errMsg);
        onAddToast('Redirect authentication failed.', 'error');
      } finally {
        setIsRedirectChecking(false);
      }
    };
    checkRedirect();
  }, []);

  const handleSendResetEmail = async () => {
    setAuthError(null);
    setIsResetSending(true);
    try {
      await resetPasswordForEmail('kubwasimon@gmail.com');
      onAddToast('Reset link sent! Please check your spam folder too.', 'success');
      setAuthError('✨ Password reset link sent! Please check your email inbox (and spam folder) for kubwasimon@gmail.com to set a secure password. Once set, return to this tab, disable "Create Credentials" or stay on "Sign In with Password", and log in using your new password.');
    } catch (err: any) {
      console.error("Reset error:", err);
      const errMsg = err?.message || err?.toString() || 'Unknown error sending password reset';
      setAuthError(`Password reset error: ${errMsg}`);
      onAddToast('Failed to send reset email.', 'error');
    } finally {
      setIsResetSending(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInp || !passwordInp) return;
    
    if (emailInp.trim() !== 'kubwasimon@gmail.com') {
      onAddToast('Unauthorized Admin Email address.', 'error');
      setAuthError('Unauthorized Admin Email. Fastening access restricted strictly to matches with kubwasimon@gmail.com.');
      return;
    }

    setAuthError(null);
    setIsAuthSubmitting(true);
    try {
      if (isRegisterMode) {
        await registerWithEmailAndPassword(emailInp.trim(), passwordInp);
        onAddToast(`Owner credentials created & logged in!`, 'success');
      } else {
        await loginWithEmailAndPassword(emailInp.trim(), passwordInp);
        onAddToast(`Logged in successfully as Admin!`, 'success');
      }
    } catch (err: any) {
      console.error("Email auth error:", err);
      let errMsg = err?.message || err?.toString() || 'Unknown authentication error';
      if (errMsg.includes('auth/operation-not-allowed') || errMsg.includes('Email/Password provider is disabled')) {
        errMsg = "Auth Provider Disabled: You MUST enable 'Email/Password' under Firebase Console > Authentication > Sign-in method first!";
      } else if (errMsg.includes('auth/invalid-credential') || errMsg.includes('auth/wrong-password') || errMsg.includes('auth/user-not-found')) {
        errMsg = "Invalid password/credential. If you haven't created your password login yet, click 'Send Password Reset link' below to set a password for your email first.";
      } else if (errMsg.includes('auth/weak-password')) {
        errMsg = "Password is too weak. Firebase requires password to be at least 6 characters.";
      } else if (errMsg.includes('auth/email-already-in-use')) {
        errMsg = "This email is already registered (likely via Google Sign-In previously). To sign in with a password fallback, you must associate a password credentials set to it. Click the 'Send Password Reset Link' button below to receive an email allowing you to configure a password first!";
      }
      setAuthError(errMsg);
      onAddToast('Authentication failed.', 'error');
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const u = await loginWithGoogle();
      if (u.email === 'kubwasimon@gmail.com') {
        onAddToast(`Logged in successfully as Admin!`, 'success');
      } else {
        onAddToast(`Logged in as ${u.email}. (Not the authorized business manager)`, 'info');
      }
    } catch (e: any) {
      console.error("Auth error:", e);
      let errMsg = e?.message || e?.toString() || 'Unknown authentication error';
      if (errMsg.includes('auth/unauthorized-domain')) {
        errMsg = `Unauthorized Domain: The current domain "${window.location.hostname}" is not authorized in your Firebase console. Please add "${window.location.hostname}" and your Vercel domains to "Authorized Domains" inside Firebase Console!`;
      }
      setAuthError(errMsg);
      onAddToast('Failed to sign in. See troubleshooting guide.', 'error');
    }
  };

  const handleSignInRedirect = async () => {
    setAuthError(null);
    try {
      await loginWithGoogleRedirect();
    } catch (e: any) {
      console.error("Redirect auth init error:", e);
      let errMsg = e?.message || e?.toString() || 'Unknown redirect authentication error';
      if (errMsg.includes('auth/unauthorized-domain')) {
        errMsg = `Unauthorized Domain: The current domain "${window.location.hostname}" is not authorized in your Firebase console. Please add "${window.location.hostname}" and your Vercel domains to "Authorized Domains" inside Firebase Console!`;
      }
      setAuthError(errMsg);
      onAddToast('Failed to start Google redirect login.', 'error');
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
      onAddToast('Signed out of executive panel', 'info');
    } catch (e) {
      onAddToast('Failed to sign out.', 'error');
    }
  };

  // Seeding default catalogs helper if DB list is empty
  const handleSeedDatabase = async () => {
    if (!isAdminUser) return;
    setScaffolding(true);
    let countSvc = 0;
    let countProd = 0;

    try {
      // Seed default services
      if (services.length === 0) {
        for (const item of DEFAULT_SERVICES) {
          const svcDoc: Service = {
            ...item,
            ownerId: user.uid,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          await setDoc(doc(db, 'services', item.id), svcDoc);
          countSvc++;
        }
      }

      // Seed default products
      if (products.length === 0) {
        for (const item of DEFAULT_PRODUCTS) {
          const prodDoc: Product = {
            ...item,
            ownerId: user.uid,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          await setDoc(doc(db, 'products', item.id), prodDoc);
          countProd++;
        }
      }

      onAddToast(`Database seeded. Added ${countSvc} services & ${countProd} products!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seeding');
    } finally {
      setScaffolding(false);
    }
  };

  // Service CRUD operations
  const openServiceModal = (item?: Service) => {
    if (item) {
      setServiceModal({ open: true, item });
      setSvcName(item.name);
      setSvcDesc(item.description);
      setSvcPriceType(item.priceType);
      setSvcPrice(item.price);
      setSvcCategory(item.category);
    } else {
      setServiceModal({ open: true, item: null });
      setSvcName('');
      setSvcDesc('');
      setSvcPriceType('fixed');
      setSvcPrice(0);
      setSvcCategory('Printing');
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcName || svcPrice < 0) return;

    const id = serviceModal.item
      ? serviceModal.item.id
      : 'SVC-' + Math.random().toString(36).substring(2, 9).toUpperCase();

    const payload: Service = {
      id,
      name: svcName,
      description: svcDesc,
      priceType: svcPriceType,
      price: svcPrice,
      category: svcCategory,
      ownerId: user.uid,
      createdAt: serviceModal.item ? serviceModal.item.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'services', id), payload);
      setServiceModal({ open: false });
      onAddToast(`Service "${svcName}" saved successfully!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `services/${id}`);
    }
  };

  const handleDeleteService = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service from the catalog?')) return;
    try {
      await deleteDoc(doc(db, 'services', id));
      onAddToast('Service deleted from database', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `services/${id}`);
    }
  };

  // Product CRUD operations
  const openProductModal = (item?: Product) => {
    if (item) {
      setProductModal({ open: true, item });
      setProdName(item.name);
      setProdDesc(item.description);
      setProdPrice(item.price);
      setProdStock(item.stock);
      setProdCategory(item.category);
      setProdImageUrl(item.imageUrl);
    } else {
      setProductModal({ open: true, item: null });
      setProdName('');
      setProdDesc('');
      setProdPrice(0);
      setProdStock(0);
      setProdCategory('Stationery');
      setProdImageUrl('https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=400&q=80');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName || prodPrice < 0 || prodStock < 0) return;

    const id = productModal.item
      ? productModal.item.id
      : 'PRD-' + Math.random().toString(36).substring(2, 9).toUpperCase();

    const payload: Product = {
      id,
      name: prodName,
      description: prodDesc,
      price: prodPrice,
      stock: prodStock,
      category: prodCategory,
      imageUrl: prodImageUrl || 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=400&q=80',
      ownerId: user.uid,
      createdAt: productModal.item ? productModal.item.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'products', id), payload);
      setProductModal({ open: false });
      onAddToast(`Product "${prodName}" saved successfully!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product from the shelves?')) return;
    try {
      await deleteDoc(doc(db, 'products', id));
      onAddToast('Product deleted from database', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  // Order workflow state modifiers
  const handleUpdateOrderStatus = async (id: string, newStatus: Order['status']) => {
    try {
      await updateDoc(doc(db, 'orders', id), {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
      onAddToast(`Order ${id} marked as ${newStatus}`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${id}`);
    }
  };

  // Inquiry workflow state modifiers
  const handleUpdateInquiryStatus = async (id: string, newStatus: Inquiry['status']) => {
    try {
      await updateDoc(doc(db, 'inquiries', id), {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
      onAddToast(`Inquiry marked as ${newStatus}`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
    }
  };

  // Calculations for overview stats
  const completedOrders = orders.filter((o) => o.status === 'completed');
  const totalRevenue = completedOrders.reduce((acc, curr) => acc + curr.totalPrice, 0);
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const processingOrdersCount = orders.filter((o) => o.status === 'processing').length;
  const unreadInquiriesCount = inquiries.filter((i) => i.status === 'unread').length;

  // Unsigned-in Admin view
  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <div className="cyber-card p-10 flex flex-col items-center">
          <ShieldAlert className="w-12 h-12 text-slate-550 mb-4" />
          <h2 className="text-2xl font-display font-bold text-slate-900 mb-2">Executive Portal</h2>
          <p className="text-xs text-slate-550 leading-relaxed mb-6 max-w-xs">
            Authenticate to access product catalog adjustments, customer ticket pipelines, and business parameters.
          </p>

          {/* Fallback Switcher Tabs */}
          <div className="flex border-b border-slate-200 w-full mb-6">
            <button
              onClick={() => { setLoginMethod('google'); setAuthError(null); }}
              className={`flex-1 pb-2.5 text-xs font-semibold border-b-2 text-center transition duration-150 ${
                loginMethod === 'google' ? 'border-slate-900 text-slate-900 font-bold' : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Google Auth
            </button>
            <button
              onClick={() => { setLoginMethod('email'); setAuthError(null); }}
              className={`flex-1 pb-2.5 text-xs font-semibold border-b-2 text-center transition duration-150 ${
                loginMethod === 'email' ? 'border-slate-900 text-slate-900 font-bold' : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Password Fallback
            </button>
          </div>

          {loginMethod === 'google' ? (
            <div className="w-full space-y-4">
              <button
                onClick={handleSignIn}
                className="w-full flex justify-center items-center gap-2 py-3 bg-slate-950 text-white rounded-xl text-xs font-semibold hover:bg-slate-850 duration-200"
              >
                <LogIn className="w-4 h-4" /> Sign In with Google Popup
              </button>

              <button
                onClick={handleSignInRedirect}
                disabled={isRedirectChecking}
                className="w-full flex justify-center items-center gap-2 py-3 bg-indigo-950 text-white hover:bg-indigo-900 rounded-xl text-xs font-semibold duration-200"
              >
                {isRedirectChecking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                Sign In with Google (Redirect Mode - Bulletproof)
              </button>

              <div className="space-y-3 text-left bg-slate-50 border border-slate-200 p-4.5 rounded-xl text-[11px] text-slate-650 leading-relaxed">
                <span className="font-semibold text-slate-900 text-[11px] block">💡 Exact Authorized Domains Needed:</span>
                <p>
                  To fix the <strong>auth/unauthorized-domain</strong> error, you must explicitly copy and add these two specific domains to your Authorized Domains inside <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 font-bold hover:underline">Firebase Console</a> &gt; Authentication &gt; Settings &gt; Authorized Domains:
                </p>
                <div className="space-y-1.5 font-mono text-[10px] bg-white p-2.5 rounded border border-slate-200 select-all">
                  <div className="flex justify-between items-center bg-slate-50 p-1 px-2 rounded">
                    <span>1. {window.location.hostname}</span>
                  </div>
                  <div className="flex justify-between items-center bg-slate-50 p-1 px-2 rounded">
                    <span>2. icon-manage.vercel.app</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  <em>Note: After adding the domains, please refresh your browser tab so Firebase registers the update!</em>
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEmailAuthSubmit} className="w-full text-left space-y-4 animate-fade-in">
              <div>
                <label className="block text-[10px] font-mono uppercase font-semibold text-slate-400 mb-1">
                  Owner Email Address
                </label>
                <input
                  type="email"
                  required
                  disabled
                  value={emailInp}
                  className="w-full px-3 py-2 border rounded-xl bg-slate-50 text-slate-400 text-xs font-mono select-none"
                  title="Admin login is strictly locked to kubwasimon@gmail.com"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">
                  Password {isRegisterMode ? "(Choose password, min. 6 chars)" : "(Password credentials)"}
                </label>
                <input
                  type="password"
                  required
                  placeholder={isRegisterMode ? "Choose secure password" : "••••••••"}
                  value={passwordInp}
                  onChange={(e) => setPasswordInp(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={isAuthSubmitting}
                className="w-full h-11 flex justify-center items-center gap-2 bg-slate-950 text-white rounded-xl text-xs font-semibold hover:bg-slate-850 duration-150 disabled:bg-slate-400 transition-all cursor-pointer"
              >
                {isAuthSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isRegisterMode ? (
                  <>Create Owner Password Credentials</>
                ) : (
                  <>Sign In with Password</>
                )}
              </button>

              <div className="flex flex-col gap-2 text-center pt-1.5 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(!isRegisterMode);
                    setAuthError(null);
                  }}
                  className="text-[11px] text-blue-600 hover:underline font-semibold"
                >
                  {isRegisterMode ? "Already registered? Sign In" : "First time using password? Create Password Credentials"}
                </button>

                <div className="border-t border-slate-100 my-1"></div>

                <button
                  type="button"
                  disabled={isResetSending}
                  onClick={handleSendResetEmail}
                  className="text-[11px] text-emerald-600 hover:underline font-semibold flex items-center justify-center gap-1 disabled:text-slate-400"
                >
                  {isResetSending ? (
                    <Loader2 className="w-3 h-3 animate-spin inline-block mr-1" />
                  ) : null}
                  🔑 Signed in with Google previously? Set Owner Password via Email Reset
                </button>
              </div>

              <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 leading-normal space-y-1">
                <span className="font-bold text-amber-900 block font-sans">🔧 Quick Firebase Prerequisite:</span>
                <p className="text-amber-800">
                  Before using the password option, you must enable <strong>Email/Password</strong> inside your Google Firebase project:
                </p>
                <ol className="list-decimal pl-4.5 space-y-0.5 text-[10.5px]">
                  <li>Go to your <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 font-bold hover:underline">Firebase Console</a>.</li>
                  <li>Click <strong>Authentication</strong> &gt; <strong>Sign-in method</strong>.</li>
                  <li>Click <strong>Add new provider</strong>, select <strong>Email/Password</strong>, check <strong>Enable</strong>, and click <strong>Save</strong>.</li>
                </ol>
              </div>
            </form>
          )}

          {authError && (
            <div className="mt-4 p-4 text-left bg-rose-50 border border-slate-200 rounded-xl text-xs text-rose-850 leading-relaxed w-full">
              <span className="font-bold block mb-1 text-rose-900">Sign-in Error/Notice:</span>
              <p className="font-mono text-[10px] break-all leading-normal bg-white/80 p-2.5 rounded border border-rose-100">{authError}</p>
            </div>
          )}

          <div className="mt-6 text-[11px] text-orange-600 bg-orange-50 p-3 rounded-lg border border-orange-200 leading-normal max-w-xs w-full">
            📢 Authorized Owner email is: <strong>kubwasimon@gmail.com</strong>
          </div>
        </div>
      </div>
    );
  }

  // Signed in but not the designated Admin User (`kubwasimon@gmail.com`)
  if (!isAdminUser) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <div className="cyber-card p-8 flex flex-col items-center">
          <ShieldAlert className="w-12 h-12 text-amber-500 mb-4" />
          <h2 className="text-base font-display font-bold text-slate-900 mb-2">Strict Authorized Access</h2>
          <p className="text-xs text-slate-500 mb-6 max-w-xs leading-normal">
            You are authenticated as <strong>{user.email}</strong>. This email is unauthorized as the desk administrator for Icon Cyber & Printers.
          </p>
          <button
            onClick={handleSignOut}
            className="w-full py-3 border border-slate-250 text-slate-650 hover:bg-slate-50 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Render Admin Dashboard
  return (
    <div className="w-full">
      {/* Dashboard Top Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            Administrative Desk Panel
          </h1>
          <p className="text-xs text-slate-450 font-mono">
            Triage Desk: kubwasimon@gmail.com | Status: Verified Administrator
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {scaffolding ? (
            <button disabled className="px-4 py-2 border rounded-xl text-xs flex items-center gap-1.5 font-semibold text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Seeding Shelves...
            </button>
          ) : (
            (products.length === 0 || services.length === 0) && (
              <button
                onClick={handleSeedDatabase}
                className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-1.5 font-semibold transition"
              >
                <FolderPlus className="w-4 h-4" /> Preload Default Catalogs
              </button>
            )
          )}
          <button
            onClick={handleSignOut}
            className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-center gap-1.5 font-semibold transition text-slate-600"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Admin Module Tabs */}
      <div className="flex flex-wrap border-b border-slate-200 pb-px mb-8 gap-1.5">
        {[
          { id: 'overview', label: 'Overview Metrics', icon: TrendingUp },
          { id: 'services', label: 'Services Catalogue', icon: Printer },
          { id: 'products', label: 'Products & Stationery', icon: Package },
          { id: 'orders', label: `Orders (${orders.length})`, icon: FileSpreadsheet },
          { id: 'inquiries', label: `Inquiries (${unreadInquiriesCount})`, icon: HelpCircle }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 text-xs font-medium font-display tracking-wide border-b-2 flex items-center gap-2 transition-all ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* RENDER ACTIVE TUB VIEWS */}

      {/* 1. OVERVIEW VIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8 animate-fade-in">
          {/* Quick Widgets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="cyber-card p-6 bg-slate-900 text-white border-none">
              <span className="text-[10px] font-mono uppercase text-slate-400 font-bold tracking-widest block mb-1">Delivered Revenue</span>
              <h3 className="text-3xl font-display font-extrabold tracking-tight">KES {totalRevenue}</h3>
              <p className="text-[10px] text-slate-400 font-mono mt-1.5">Accumulated from completed checkout tickets</p>
            </div>
            
            <div className="cyber-card p-6">
              <span className="text-[10px] font-mono uppercase text-slate-500 font-bold tracking-widest block mb-1">Pending Processing</span>
              <h3 className="text-3xl font-display font-extrabold text-slate-950 tracking-tight">{pendingOrdersCount}</h3>
              <p className="text-[10px] text-slate-400 font-mono mt-1.5">{processingOrdersCount} currently in preparation</p>
            </div>

            <div className="cyber-card p-6">
              <span className="text-[10px] font-mono uppercase text-slate-500 font-bold tracking-widest block mb-1">Unread Inquiries</span>
              <h3 className="text-3xl font-display font-extrabold text-slate-950 tracking-tight">{unreadInquiriesCount}</h3>
              <p className="text-[10px] text-slate-400 font-mono mt-1.5">Requires callback or reply updates</p>
            </div>

            <div className="cyber-card p-6">
              <span className="text-[10px] font-mono uppercase text-slate-500 font-bold tracking-widest block mb-1">Shelves Items</span>
              <h3 className="text-3xl font-display font-extrabold text-slate-950 tracking-tight">{products.length + services.length}</h3>
              <p className="text-[10px] text-slate-400 font-mono mt-1.5">Cataloged items in current ERP</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Quick Pending orders list */}
            <div className="cyber-card p-6">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-display font-bold text-slate-900 text-sm">Action Required: Orders</h4>
                <button
                  onClick={() => setActiveTab('orders')}
                  className="text-xs text-blue-600 hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="space-y-3">
                {orders.filter((o) => o.status === 'pending' || o.status === 'processing').slice(0, 4).map((order) => (
                  <div key={order.id} className="p-3 bg-slate-50 border rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <span className="font-mono text-slate-400 font-bold">{order.id}</span>
                      <h5 className="font-semibold text-slate-800">{order.customerName}</h5>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-extrabold block text-slate-900">KES {order.totalPrice}</span>
                      <span className="text-[10px] text-slate-400">{order.items.length} items</span>
                    </div>
                  </div>
                ))}
                {orders.filter((o) => o.status === 'pending' || o.status === 'processing').length === 0 && (
                  <p className="text-center text-slate-400 py-6 text-xs font-medium">All incoming order streams are completed!</p>
                )}
              </div>
            </div>

            {/* Quick Unread Inquiries list */}
            <div className="cyber-card p-6">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-display font-bold text-slate-900 text-sm">Unresolved Store Inquiries</h4>
                <button
                  onClick={() => setActiveTab('inquiries')}
                  className="text-xs text-blue-600 hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="space-y-3">
                {inquiries.filter((i) => i.status === 'unread').slice(0, 4).map((inq) => (
                  <div key={inq.id} className="p-3 bg-slate-50 border rounded-xl text-xs flex justify-between items-center">
                    <div>
                      <h5 className="font-semibold text-slate-800">{inq.customerName}</h5>
                      <p className="text-slate-500 truncate max-w-xs">{inq.message}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{inq.id}</span>
                  </div>
                ))}
                {inquiries.filter((i) => i.status === 'unread').length === 0 && (
                  <p className="text-center text-slate-400 py-6 text-xs font-medium">No pending customer questions currently.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SERVICES CATALOGUE MANAGEMENT */}
      {activeTab === 'services' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="font-display font-bold text-slate-900 text-sm uppercase tracking-wide">Printing & E-Citizen Catalogs</h3>
            <button
              onClick={() => openServiceModal()}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" /> Add New Service
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((svc) => (
              <div key={svc.id} className="cyber-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] font-mono bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded uppercase">
                      {svc.category}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-slate-900">
                      {svc.priceType === 'per_page' 
                        ? `KES ${svc.price}/page` 
                        : svc.priceType === 'range' 
                        ? `From KES ${svc.price}` 
                        : `KES ${svc.price}`}
                    </span>
                  </div>
                  <h4 className="font-display font-semibold text-slate-900 text-sm mb-1">{svc.name}</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed line-clamp-3">{svc.description}</p>
                </div>

                <div className="flex gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => openServiceModal(svc)}
                    className="flex-1 py-1 px-3 border border-slate-205 rounded hover:bg-slate-50 text-slate-650 text-xs font-semibold flex items-center justify-center gap-1 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDeleteService(svc.id)}
                    className="py-1 px-2.5 border border-rose-200 text-rose-500 rounded hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. PRODUCTS CATALOGUE MANAGEMENT */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="font-display font-medium text-slate-900 text-sm uppercase tracking-wide">School Supplies & Stationery Stock</h3>
            <button
              onClick={() => openProductModal()}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" /> Add New Product
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((prod) => (
              <div key={prod.id} className="cyber-card overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="aspect-[4/2] bg-slate-50 border-b relative">
                    <img src={prod.imageUrl} alt={prod.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    <span className="absolute top-3 left-3 text-[9px] font-mono font-bold uppercase tracking-widest bg-white/90 text-slate-800 px-2.5 py-1 rounded shadow-xs">
                      {prod.category}
                    </span>
                    <span className="absolute top-3 right-3 font-mono font-bold text-xs bg-slate-950 text-white px-2 py-1 rounded">
                      KES {prod.price}
                    </span>
                  </div>
                  <div className="p-5">
                    <h4 className="font-display font-semibold text-slate-950 text-sm mb-1 line-clamp-1">{prod.name}</h4>
                    <p className="text-slate-500 text-[11px] leading-relaxed line-clamp-2">{prod.description}</p>
                    <div className="mt-3 flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-400">Available Stock</span>
                      <strong className={`font-bold ${prod.stock <= 10 ? 'text-rose-500' : 'text-slate-800'}`}>{prod.stock} units</strong>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 p-5 border-t border-slate-50 bg-slate-50/20">
                  <button
                    onClick={() => openProductModal(prod)}
                    className="flex-1 py-1 px-3 border border-slate-205 rounded hover:bg-slate-50 text-slate-650 text-xs font-semibold flex items-center justify-center gap-1 transition-all"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDeleteProduct(prod.id)}
                    className="py-1 px-2.5 border border-rose-200 text-rose-500 rounded hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. ORDERS PIPELINE TABLE */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-display font-bold text-slate-900 text-sm uppercase tracking-wide">Processing Pipeline</h3>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Filter Status</span>
              <select
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value)}
                className="px-3 py-1.5 bg-white border rounded-lg text-xs font-semibold"
              >
                <option value="all">All ({orders.length})</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="cyber-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b font-mono uppercase tracking-wider text-slate-450 text-[10px]">
                    <th className="py-3 px-4">Ticket ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Phone / Contact</th>
                    <th className="py-3 px-4 text-center">Spec Items</th>
                    <th className="py-3 px-4 text-right">Receipt Price</th>
                    <th className="py-3 px-4 text-right">Live Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {orders
                    .filter((o) => orderFilter === 'all' || o.status === orderFilter)
                    .map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/50 transition duration-150">
                        <td className="py-4.5 px-4 font-mono font-bold text-slate-900">{order.id}</td>
                        <td className="py-4.5 px-4 font-medium text-slate-800">{order.customerName}</td>
                        <td className="py-4.5 px-4">
                          <p className="font-semibold text-slate-700 font-mono">{order.customerPhone}</p>
                          <p className="text-[10px] text-slate-400">{order.customerEmail}</p>
                        </td>
                        <td className="py-4.5 px-4 text-center">
                          <div className="inline-block p-1 bg-slate-100 rounded text-[10px] font-mono text-slate-650 max-w-[200px] truncate leading-normal" title={order.items.map(i => `${i.name} (${i.quantity})`).join(', ')}>
                            {order.items.length} Category Items
                          </div>
                        </td>
                        <td className="py-4.5 px-4 text-right font-mono font-bold text-slate-950">
                          KES {order.totalPrice}
                        </td>
                        <td className="py-4.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <select
                              value={order.status}
                              onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value as any)}
                              className={`px-2.5 py-1.5 rounded text-[11px] font-mono font-bold border ${
                                order.status === 'completed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : order.status === 'processing'
                                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                                  : order.status === 'cancelled'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-slate-100 text-slate-800 border-slate-200'
                              }`}
                            >
                              <option value="pending">Pending</option>
                              <option value="processing">Processing</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {orders.filter((o) => orderFilter === 'all' || o.status === orderFilter).length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-slate-400 font-medium">No order tickets recorded here.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. INQUIRIES LIST VIEW */}
      {activeTab === 'inquiries' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-display font-bold text-slate-900 text-sm uppercase tracking-wide">Customer Inquiries</h3>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Filter Stage</span>
              <select
                value={inquiryFilter}
                onChange={(e) => setInquiryFilter(e.target.value)}
                className="px-3 py-1.5 bg-white border rounded-lg text-xs font-semibold"
              >
                <option value="all">All ({inquiries.length})</option>
                <option value="unread">Unread</option>
                <option value="replied">Replied</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {inquiries
              .filter((i) => inquiryFilter === 'all' || i.status === inquiryFilter)
              .map((inq) => (
                <div key={inq.id} className="cyber-card p-6 flex flex-col justify-between relative bg-white">
                  <div>
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 font-semibold uppercase">{inq.id}</span>
                        <h4 className="font-display font-bold text-slate-900 text-base">{inq.customerName}</h4>
                      </div>
                      <select
                        value={inq.status}
                        onChange={(e) => handleUpdateInquiryStatus(inq.id, e.target.value as any)}
                        className={`text-[10px] font-mono font-bold px-2 py-1 rounded border uppercase ${
                          inq.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-250'
                            : inq.status === 'replied'
                            ? 'bg-blue-50 text-blue-800 border-blue-250'
                            : 'bg-amber-50 text-amber-800 border-amber-250'
                        }`}
                      >
                        <option value="unread">Unread</option>
                        <option value="replied">Replied</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="flex gap-4 text-[11px] text-slate-500 font-mono">
                        <span className="flex items-center gap-1">📞 {inq.customerPhone}</span>
                        <span className="flex items-center gap-1">✉️ {inq.customerEmail}</span>
                      </div>
                      {inq.productOrServiceName && (
                        <div className="p-2 border rounded-lg bg-blue-50/20 text-blue-900 text-[10px] font-medium leading-normal">
                          📍 Catalog Ref: {inq.productOrServiceName}
                        </div>
                      )}
                    </div>

                    <p className="text-slate-700 text-xs bg-slate-50 p-4 border rounded-xl leading-relaxed whitespace-pre-wrap">
                      {inq.message}
                    </p>
                  </div>
                  
                  <div className="text-[10px] text-slate-400 font-mono mt-4 text-right">
                    Inquired on: {new Date(inq.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            {inquiries.filter((i) => inquiryFilter === 'all' || i.status === inquiryFilter).length === 0 && (
              <div className="col-span-2 text-center py-16 bg-white border rounded-2xl">
                <p className="text-slate-450 text-xs font-medium">No customer inquiries match this filter.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SERVICE DIALOG MODAL (ADD / EDIT) */}
      <AnimatePresence>
        {serviceModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setServiceModal({ open: false })}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border z-10"
            >
              <h3 className="text-lg font-display font-bold text-slate-900 mb-4">
                {serviceModal.item ? 'Edit Service' : 'AddNew Service'}
              </h3>
              <form onSubmit={handleSaveService} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Service Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. A4 Certificate Photocopy"
                    value={svcName}
                    onChange={(e) => setSvcName(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Description</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Service steps, expected waiting duration, configurations..."
                    value={svcDesc}
                    onChange={(e) => setSvcDesc(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Price Unit</label>
                    <select
                      value={svcPriceType}
                      onChange={(e) => setSvcPriceType(e.target.value as any)}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                    >
                      <option value="fixed">Fixed Price</option>
                      <option value="per_page">Per Page Print</option>
                      <option value="range">Starting Range</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Price (KES)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={svcPrice}
                      onChange={(e) => setSvcPrice(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Service Category</label>
                  <select
                    value={svcCategory}
                    onChange={(e) => setSvcCategory(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs"
                  >
                    <option value="Printing">Printing</option>
                    <option value="Photocopy">Photocopy</option>
                    <option value="E-Citizen Assistance">E-Citizen Assistance</option>
                    <option value="Binding & General">Binding & General</option>
                  </select>
                </div>

                <div className="pt-4 border-t flex gap-3">
                  <button
                    type="button"
                    onClick={() => setServiceModal({ open: false })}
                    className="flex-1 py-2 rounded-lg border text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-slate-950 text-white rounded-lg text-xs font-semibold hover:bg-slate-850 flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-4 h-4" /> Save Service
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PRODUCT DIALOG MODAL (ADD / EDIT) */}
      <AnimatePresence>
        {productModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setProductModal({ open: false })}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border z-10"
            >
              <h3 className="text-lg font-display font-bold text-slate-900 mb-4">
                {productModal.item ? 'Edit Product' : 'Add New Product'}
              </h3>
              <form onSubmit={handleSaveProduct} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ruled Exercise Book (120 Pages)"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Description</label>
                  <textarea
                    required
                    rows={2}
                    placeholder="Technical specs, paper width, pencil core HB strength..."
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Price (KES)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={prodPrice}
                      onChange={(e) => setProdPrice(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Initially Stocked</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={prodStock}
                      onChange={(e) => setProdStock(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Stock Category</label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs"
                  >
                    <option value="Books">Books</option>
                    <option value="Stationery">Stationery</option>
                    <option value="Manila Papers">Manila Papers</option>
                    <option value="Envelopes">Envelopes</option>
                    <option value="General School Supplies">General School Supplies</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Illustration/Image Link</label>
                  <input
                    type="text"
                    placeholder="Placeholder image URL (optional)"
                    value={prodImageUrl}
                    onChange={(e) => setProdImageUrl(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs font-mono"
                  />
                </div>

                <div className="pt-4 border-t flex gap-3">
                  <button
                    type="button"
                    onClick={() => setProductModal({ open: false })}
                    className="flex-1 py-2 rounded-lg border text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-slate-950 text-white rounded-lg text-xs font-semibold hover:bg-slate-850 flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-4 h-4" /> Save Product
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
