/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  ShoppingBag,
  Send,
  Plus,
  Minus,
  Trash2,
  ChevronRight,
  HelpCircle,
  FileText,
  BookOpen,
  Mail,
  Phone,
  User,
  Check,
  Package,
  Printer
} from 'lucide-react';
import { collection, onSnapshot, setDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError } from '../firebase.ts';
import { Product, Service, Order, OrderItem, Inquiry, OperationType } from '../types.ts';
import { DEFAULT_PRODUCTS, DEFAULT_SERVICES } from '../initialData.ts';

interface StorefrontProps {
  products: Product[];
  services: Service[];
  onAddToast: (message: string, type: 'success' | 'error' | 'info') => void;
  onTrackOrder: (orderId: string) => void;
}

export default function Storefront({
  products,
  services,
  onAddToast,
  onTrackOrder
}: StorefrontProps) {
  // Navigation & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Shopping Cart State
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Customization States for the Cart Modal/Form
  const [customizingItem, setCustomizingItem] = useState<Product | Service | null>(null);
  const [customQty, setCustomQty] = useState(1);
  const [customSpecs, setCustomSpecs] = useState('');
  const [customPages, setCustomPages] = useState(1);

  // Customer Contact State
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Inquiry form status
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [inquiryProduct, setInquiryProduct] = useState<Product | Service | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);

  // Order Placement successes
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  // Derived Categories lists
  const svcCategories = Array.from(new Set(services.map((s) => s.category)));
  const prodCategories = Array.from(new Set(products.map((p) => p.category)));
  const allCategories = ['All', ...svcCategories, ...prodCategories];

  // Cart logic
  const removeFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
    onAddToast('Removed item from cart', 'info');
  };

  const updateCartQty = (itemId: string, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(itemId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, quantity: newQty } : item))
    );
  };

  const handleAddToCartClick = (item: Product | Service) => {
    setCustomizingItem(item);
    setCustomQty(1);
    setCustomSpecs('');
    setCustomPages(1);
  };

  const handleConfirmAddToCart = () => {
    if (!customizingItem) return;

    const isService = 'priceType' in customizingItem;
    const finalPrice = isService
      ? (customizingItem as Service).priceType === 'per_page'
        ? (customizingItem as Service).price * customPages
        : (customizingItem as Service).price
      : (customizingItem as Product).price;

    const finalSpecs = isService
      ? `Pages: ${customPages}${customSpecs ? ` | Specs: ${customSpecs}` : ''}`
      : customizingItem.id === 'envelope_printed_a4' && customSpecs
      ? `Printed Specs: ${customSpecs}`
      : customSpecs;

    const cartId = `${customizingItem.id}-${Date.now()}`; // Unique cart instance ID so multiple configs don't clash

    const newItem: OrderItem = {
      id: customizingItem.id,
      name: customizingItem.name,
      type: isService ? 'service' : 'product',
      quantity: customQty,
      price: finalPrice,
      customSpecs: finalSpecs || undefined
    };

    setCart((prev) => [...prev, newItem]);
    setCustomizingItem(null);
    setIsCartOpen(true);
    onAddToast(`Added ${customizingItem.name} to cart.`, 'success');
  };

  const cartTotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  // Submitting Order
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      onAddToast('Your cart is empty', 'error');
      return;
    }
    if (!customerName || !customerEmail || !customerPhone) {
      onAddToast('Please fill out all contact info fields', 'error');
      return;
    }

    setIsSubmittingOrder(true);
    const orderId = 'ORD-' + Math.random().toString(36).substring(2, 9).toUpperCase();

    const orderData: Order = {
      id: orderId,
      customerName,
      customerEmail,
      customerPhone,
      items: cart,
      totalPrice: cartTotal,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'orders', orderId), orderData);
      setCart([]);
      setPlacedOrderId(orderId);
      onAddToast(`Order ${orderId} placed successfully!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Submitting Inquiries
  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryName || !inquiryEmail || !inquiryPhone || !inquiryMessage) {
      onAddToast('Please fill in all inquiry details', 'error');
      return;
    }

    setIsSubmittingInquiry(true);
    const inquiryId = 'INQ-' + Math.random().toString(36).substring(2, 9).toUpperCase();

    const inquiryData: Inquiry = {
      id: inquiryId,
      customerName: inquiryName,
      customerEmail: inquiryEmail,
      customerPhone: inquiryPhone,
      productOrServiceId: inquiryProduct?.id || undefined,
      productOrServiceName: inquiryProduct?.name || undefined,
      message: inquiryMessage,
      status: 'unread',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'inquiries', inquiryId), inquiryData);
      setInquiryMessage('');
      setInquiryProduct(null);
      setIsInquiryOpen(false);
      onAddToast('Inquiry sent! We will contact you soon.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `inquiries/${inquiryId}`);
    } finally {
      setIsSubmittingInquiry(false);
    }
  };

  // Filter products and services
  const filteredServices = services.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || s.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="w-full">
      {/* Hero Banner Section */}
      <div className="relative overflow-hidden bg-slate-900 text-white rounded-3xl p-8 md:p-12 mb-10 shadow-xl border border-slate-800">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(51,65,85,0.4),transparent)]pointer-events-none" />
        <div className="relative max-w-2xl z-10 flex flex-col gap-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700 font-mono text-xs text-blue-400 font-medium w-fit">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            CYBER CAFÉ, PRINTING & SCHOOL SUPPLIES
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-bold tracking-tight text-white">
            ICON CYBER & PRINTERS
          </h1>
          <p className="text-slate-350 text-base leading-relaxed max-w-xl">
            Your single-destination hub for high-speed printing, copies, Government E-Citizen filing applications, textbook supplies, envelopes with printed headers, stationary and complete academy utilities.
          </p>
          <div className="flex flex-wrap gap-3 mt-2">
            <button
              onClick={() => {
                setInquiryProduct(null);
                setIsInquiryOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-medium text-sm transition-colors flex items-center gap-2"
            >
              <HelpCircle className="w-4 h-4" /> Send Instant Inquiry
            </button>
            <a
              href="#store-catalog"
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-705 text-white font-medium text-sm transition-colors border border-slate-700 flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" /> Browse Catalog
            </a>
          </div>
        </div>
      </div>

      {/* Catalog Search & Navigation Panel */}
      <div id="store-catalog" className="scroll-mt-6 mb-8 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5 max-w-full overflow-x-auto pb-1">
          {allCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-medium font-display tracking-wide transition-all ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Input Box */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search items, printing catalogs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 transition-all font-sans"
          />
        </div>
      </div>

      {/* Catalog Grid Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* Left main catalog items (Services + Products) */}
        <div className="lg:col-span-12 flex flex-col gap-12">
          
          {/* Services Section */}
          {filteredServices.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-6">
                <Printer className="w-5 h-5 text-slate-900" />
                <h2 className="text-xl font-display font-semibold text-slate-900">
                  Services Offered
                </h2>
                <span className="font-mono text-xs text-slate-400">({filteredServices.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredServices.map((svc) => (
                  <div key={svc.id} className="cyber-card p-6 flex flex-col justify-between group relative overflow-hidden">
                    <div className="mb-4">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] font-mono tracking-wider bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded uppercase">
                          {svc.category}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {svc.priceType === 'per_page' 
                            ? `KES ${svc.price}/page` 
                            : svc.priceType === 'range' 
                            ? `From KES ${svc.price}` 
                            : `KES ${svc.price}`}
                        </span>
                      </div>
                      <h3 className="font-display font-medium text-slate-900 text-base mb-1.5 group-hover:text-blue-600 transition-colors">
                        {svc.name}
                      </h3>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        {svc.description}
                      </p>
                    </div>

                    <div className="flex gap-2.5 mt-2 pt-4 border-t border-slate-150">
                      <button
                        onClick={() => handleAddToCartClick(svc)}
                        className="flex-1 text-xs py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-850 active:bg-black text-white font-medium transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Configure & Add
                      </button>
                      <button
                        onClick={() => {
                          setInquiryProduct(svc);
                          setIsInquiryOpen(true);
                        }}
                        className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 border border-slate-200 transition-colors"
                        title="Inquire about this service"
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Products Section */}
          {filteredProducts.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-6">
                <Package className="w-5 h-5 text-slate-900" />
                <h2 className="text-xl font-display font-semibold text-slate-900">
                  Products & Stationery supplies
                </h2>
                <span className="font-mono text-xs text-slate-400">({filteredProducts.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredProducts.map((prod) => (
                  <div key={prod.id} className="cyber-card flex flex-col md:flex-row group overflow-hidden">
                    {/* Product Image Thumbnail */}
                    <div className="md:w-32 bg-slate-100 relative shrink-0">
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-32 md:h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      {prod.stock <= 0 && (
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
                          <span className="text-white text-[10px] uppercase tracking-widest font-mono font-bold">Out of Stock</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-1.5">
                          <span className="text-[10px] font-mono tracking-wider bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded uppercase">
                            {prod.category}
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900">
                            KES {prod.price}
                          </span>
                        </div>
                        <h3 className="font-display font-medium text-slate-900 text-sm mb-1 line-clamp-1 group-hover:text-blue-600 transition-colors">
                          {prod.name}
                        </h3>
                        <p className="text-slate-500 text-[11px] leading-relaxed line-clamp-2">
                          {prod.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2.5">
                        <span className="text-[10px] font-mono text-slate-400">
                          {prod.stock > 0 ? `Stock: ${prod.stock}` : 'Draft Catalog'}
                        </span>
                        
                        <div className="flex gap-1.5">
                          <button
                            disabled={prod.stock <= 0}
                            onClick={() => handleAddToCartClick(prod)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-950 text-white hover:bg-slate-850 disabled:bg-slate-200 disabled:text-slate-400 text-[11px] font-medium transition-colors flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Add
                          </button>
                          <button
                            onClick={() => {
                              setInquiryProduct(prod);
                              setIsInquiryOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 border border-slate-200 transition-colors"
                            title="Product Quote/Inquiry"
                          >
                            <Mail className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty state catalogs search */}
          {filteredServices.length === 0 && filteredProducts.length === 0 && (
            <div className="text-center p-16 bg-white border border-slate-150 rounded-2xl">
              <Package className="w-10 h-10 text-slate-350 mx-auto mb-3" />
              <p className="text-slate-600 text-sm font-medium">No services or products found matching "{searchQuery}"</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-2 text-xs text-blue-600 hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}

        </div>
      </div>

      {/* Floating Cart Button */}
      {cart.length > 0 && (
        <button
          onClick={() => setIsCartOpen(true)}
          className="fixed bottom-6 right-6 z-40 p-4 rounded-full bg-slate-900 text-white shadow-xl hover:scale-105 transition-all flex items-center gap-2 border border-slate-800 pointer-events-auto"
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            <span className="absolute -top-2.5 -right-2.5 bg-rose-500 text-white font-mono text-[9px] font-extrabold rounded-full w-5 h-5 flex items-center justify-center font-bold">
              {cart.reduce((a, b) => a + b.quantity, 0)}
            </span>
          </div>
          <span className="text-xs font-semibold font-mono tracking-wide">
            KES {cartTotal}
          </span>
        </button>
      )}

      {/* Item Customizer Modal Dialog */}
      <AnimatePresence>
        {customizingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCustomizingItem(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 p-6 z-10"
            >
              <h3 className="text-lg font-display font-semibold text-slate-900 mb-2">
                Configure {customizingItem.name}
              </h3>
              <p className="text-xs text-slate-500 mb-5">
                {customizingItem.description}
              </p>

              <div className="space-y-4">
                {/* Dynamically adjust printed pages if item is per-page service */}
                {'priceType' in customizingItem && (customizingItem as Service).priceType === 'per_page' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 font-mono uppercase tracking-wide mb-1.5">
                      Number of Pages
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={customPages}
                      onChange={(e) => setCustomPages(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Calculated as: {customPages} page(s) x KES {(customizingItem as Service).price} = KES {customPages * (customizingItem as Service).price}
                    </p>
                  </div>
                )}

                {/* Print specs / customization instructions input */}
                {('priceType' in customizingItem || customizingItem.id === 'envelope_printed_a4') && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 font-mono uppercase tracking-wide mb-1.5">
                      {customizingItem.id === 'envelope_printed_a4' 
                        ? 'Printed text/instructions (includes printing)' 
                        : 'Specific Instructions (Color, paper thickness, E-Citizen details)'}
                    </label>
                    <textarea
                      placeholder={
                        customizingItem.id === 'envelope_printed_a4'
                          ? 'Specify envelopes headers (e.g. Return address: XYZ Ltd, Attn: Sales, Logo print)'
                          : 'e.g. Please bind with transparent plastic covers / colored print page 1 only'
                      }
                      value={customSpecs}
                      onChange={(e) => setCustomSpecs(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm h-20 resize-none"
                    />
                  </div>
                )}

                {/* Quantity modifier */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 font-mono uppercase tracking-wide mb-1.5">
                    Quantity
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setCustomQty(Math.max(1, customQty - 1))}
                      className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono font-bold text-sm">{customQty}</span>
                    <button
                      onClick={() => setCustomQty(customQty + 1)}
                      className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex gap-3">
                  <button
                    onClick={() => setCustomizingItem(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-medium text-xs hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmAddToCart}
                    className="flex-1 py-2.5 rounded-xl bg-slate-900 border border-slate-900 text-white hover:bg-slate-800 font-medium text-xs transition-all"
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Shopping Cart Drawer Side-panel */}
      <AnimatePresence>
        {isCartOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />

            <div className="absolute inset-y-0 right-0 max-w-md w-full flex">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%', transition: { type: 'tween', duration: 0.25 } }}
                className="w-full bg-white shadow-2xl flex flex-col justify-between"
              >
                {/* Cart Drawer Header */}
                <div className="p-6 border-b border-slate-150 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-slate-800" />
                    <h3 className="font-display font-medium text-slate-900 text-lg">Your Order Bag</h3>
                  </div>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>

                {/* Placed Order Confirm Page or Form */}
                {placedOrderId ? (
                  <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-4">
                      <Check className="w-8 h-8 text-emerald-600" />
                    </div>
                    <h4 className="text-xl font-display font-bold text-slate-900 mb-2">Order Confirmed!</h4>
                    <p className="text-slate-500 text-xs leading-relaxed max-w-sm mb-6">
                      Your order has been filed into the system as pending. Share your Ticket ID below with the desk clerk to proceed with payments and execution.
                    </p>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 w-full mb-6 font-mono text-center">
                      <p className="text-[10px] text-slate-400 uppercase tracking-widest mb-1">Ticket Reference ID</p>
                      <h4 className="text-lg font-bold text-slate-950 font-mono tracking-wider">{placedOrderId}</h4>
                    </div>
                    <div className="flex flex-col gap-2.5 w-full">
                      <button
                        onClick={() => {
                          const id = placedOrderId;
                          setPlacedOrderId(null);
                          setIsCartOpen(false);
                          onTrackOrder(id);
                        }}
                        className="w-full py-3 rounded-xl bg-slate-950 text-white font-semibold text-xs transition-colors hover:bg-slate-850"
                      >
                        Track Progress Live
                      </button>
                      <button
                        onClick={() => {
                          setPlacedOrderId(null);
                        }}
                        className="w-full py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold text-xs hover:bg-slate-50 transition-colors"
                      >
                        Continue Services
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Cart Body */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-5">
                      {cart.length === 0 ? (
                        <div className="text-center py-20 flex flex-col items-center justify-center">
                          <ShoppingBag className="w-10 h-10 text-slate-300 mb-3" />
                          <p className="text-slate-500 text-xs">No print specs or stationery in your bag.</p>
                          <button
                            onClick={() => setIsCartOpen(false)}
                            className="text-xs text-blue-600 font-semibold underline mt-2"
                          >
                            Explore services & folders
                          </button>
                        </div>
                      ) : (
                        cart.map((item, index) => (
                          <div key={item.id + index} className="flex gap-4 p-4 rounded-xl border border-slate-100 relative group bg-slate-50/50">
                            <div className="flex-1">
                              <span className="text-[9px] font-mono tracking-widest font-extrabold px-1.5 py-0.5 rounded uppercase bg-slate-200 text-slate-600">
                                {item.type}
                              </span>
                              <h4 className="font-display font-medium text-slate-900 text-xs mt-1.5">
                                {item.name}
                              </h4>
                              {item.customSpecs && (
                                <p className="text-[10px] text-slate-400 mt-1 pl-2 border-l-2 border-slate-200 italic line-clamp-2">
                                  {item.customSpecs}
                                </p>
                              )}
                              <p className="text-slate-900 text-xs font-semibold font-mono mt-2 text-slate-700">
                                KES {item.price} each
                              </p>
                            </div>

                            <div className="flex flex-col justify-between items-end shrink-0">
                              <button
                                onClick={() => removeFromCart(item.id)}
                                className="text-slate-350 hover:text-rose-500 rounded p-1 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <div className="flex items-center gap-2 border border-slate-200 rounded p-0.5 bg-white shadow-xs">
                                <button
                                  onClick={() => updateCartQty(item.id, item.quantity - 1)}
                                  className="p-1 text-slate-650 hover:bg-slate-100 rounded"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-mono text-xs font-bold text-slate-800">{item.quantity}</span>
                                <button
                                  onClick={() => updateCartQty(item.id, item.quantity + 1)}
                                  className="p-1 text-slate-650 hover:bg-slate-100 rounded"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Cart Footer Form (Contact + Checkout) */}
                    {cart.length > 0 && (
                      <div className="p-6 border-t border-slate-150 bg-slate-50/50">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-slate-500 text-xs font-medium">Subtotal</span>
                          <span className="font-mono font-bold text-base text-slate-900">KES {cartTotal}</span>
                        </div>

                        <form onSubmit={handlePlaceOrder} className="space-y-3.5">
                          <div className="relative">
                            <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              required
                              placeholder="Your full name"
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                            />
                          </div>
                          <div className="relative">
                            <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                            <input
                              type="email"
                              required
                              placeholder="Your email address"
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                            />
                          </div>
                          <div className="relative">
                            <Phone className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              required
                              placeholder="Your phone (e.g., 0712345678)"
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={isSubmittingOrder}
                            className="w-full py-3.5 rounded-xl bg-slate-950 hover:bg-slate-880 disabled:bg-slate-200 disabled:text-slate-400 font-semibold font-display text-white text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 mt-4"
                          >
                            {isSubmittingOrder ? (
                              <>
                                <span className="w-4 h-4 rounded-full border-2 border-slate-400 border-t-white animate-spin" />
                                Processing Order...
                              </>
                            ) : (
                              <>
                                Confirm & File Order (KES {cartTotal})
                              </>
                            )}
                          </button>
                        </form>
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Direct Inquiry Slideover Modal */}
      <AnimatePresence>
        {isInquiryOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsInquiryOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 p-6 z-10"
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-display font-semibold text-slate-900">
                    Product/Service Inquiry
                  </h3>
                  <p className="text-xs text-slate-500">
                    Need custom photocopy volumes, school syllabus bundles, or details on E-Citizen filing requirements? Write to us directly.
                  </p>
                </div>
                <button
                  onClick={() => setIsInquiryOpen(false)}
                  className="p-1 px-2.5 rounded-lg border text-xs font-mono font-medium text-slate-450 hover:bg-slate-50 transition-all"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleSendInquiry} className="space-y-4">
                {inquiryProduct && (
                  <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3 text-xs flex justify-between items-center text-blue-850">
                    <div>
                      <p className="font-semibold text-slate-650 font-mono text-[9px] uppercase tracking-wider">Associated item</p>
                      <h4 className="font-bold text-blue-950 font-display">{inquiryProduct.name}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInquiryProduct(null)}
                      className="text-xs text-rose-500 font-semibold underline hover:text-rose-600 ml-3"
                    >
                      Clear Link
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Simon Kubwa"
                      value={inquiryName}
                      onChange={(e) => setInquiryName(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Your Phone</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 0712345678"
                      value={inquiryPhone}
                      onChange={(e) => setInquiryPhone(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Your Email</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. user@gmail.com"
                    value={inquiryEmail}
                    onChange={(e) => setInquiryEmail(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase font-semibold text-slate-500 mb-1">Detailed Message / Requests</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Provide specific details about books quantity, custom printing formats, Manila paper colors, photocopy binding configs..."
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-xs resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingInquiry}
                  className="w-full py-3 rounded-xl bg-slate-950 text-white font-semibold text-xs transition-colors hover:bg-slate-850 flex items-center justify-center gap-2"
                >
                  {isSubmittingInquiry ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-slate-400 border-t-white animate-spin" />
                      Sending Inquiry...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" /> Send Inquiry to Icon cyber
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
