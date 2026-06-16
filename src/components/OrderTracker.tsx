/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Search, Loader2, ArrowLeft, Clock, ShoppingCart, User, Phone, CheckCircle, HelpCircle } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db, handleFirestoreError } from '../firebase.ts';
import { Order, Inquiry, OperationType } from '../types.ts';

interface OrderTrackerProps {
  initialTrackingId: string;
  onClear: () => void;
  onAddToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

export default function OrderTracker({
  initialTrackingId,
  onClear,
  onAddToast
}: OrderTrackerProps) {
  const [trackingId, setTrackingId] = useState(initialTrackingId);
  const [searchVal, setSearchVal] = useState(initialTrackingId);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [searched, setSearched] = useState(false);

  const fetchTrackingDetails = async (id: string) => {
    if (!id.trim()) return;
    setLoading(true);
    setOrder(null);
    setInquiry(null);
    setSearched(true);

    try {
      if (id.toUpperCase().startsWith('ORD-')) {
        // Query Order
        const docRef = doc(db, 'orders', id.toUpperCase().trim());
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setOrder(docSnap.data() as Order);
          onAddToast(`Order ${id} loaded!`, 'success');
        } else {
          onAddToast('No order found with that Ticket ID', 'error');
        }
      } else if (id.toUpperCase().startsWith('INQ-')) {
        // Query Inquiry
        const docRef = doc(db, 'inquiries', id.toUpperCase().trim());
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setInquiry(docSnap.data() as Inquiry);
          onAddToast(`Inquiry ${id} loaded!`, 'success');
        } else {
          onAddToast('No inquiry found with that Ticket ID', 'error');
        }
      } else {
        onAddToast('IDs must start with ORD- or INQ-', 'error');
        setSearched(false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `tracking/${id}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTrackingId) {
      fetchTrackingDetails(initialTrackingId);
    }
  }, [initialTrackingId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTrackingDetails(searchVal);
  };

  const getOrderStatusProgress = (status: Order['status']) => {
    const steps = ['pending', 'processing', 'completed'];
    if (status === 'cancelled') return -1;
    return steps.indexOf(status);
  };

  const getInquiryStatusProgress = (status: Inquiry['status']) => {
    const steps = ['unread', 'replied', 'resolved'];
    return steps.indexOf(status);
  };

  return (
    <div className="max-w-2xl mx-auto py-10">
      
      {/* Search Bar Form */}
      <div className="mb-8">
        <button
          onClick={onClear}
          className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 font-medium font-mono mb-4 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
        </button>

        <h2 className="text-2xl font-display font-bold text-slate-900 mb-2">
          Track Your Cyber Request
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Enter your order receipt ID (starts with <span className="font-mono">ORD-</span>) or inquiry ID (starts with <span className="font-mono">INQ-</span>) generated upon checkout to inspect processing steps.
        </p>

        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 w-4.5 h-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="Enter your Ticket ID (e.g., ORD-A4F7Y6, INQ-P9L0K8)..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 shadow-sm rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-slate-950 text-white hover:bg-slate-850 font-medium rounded-xl text-sm transition-all shadow-sm flex items-center justify-center gap-1.5 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
          </button>
        </form>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="w-8 h-8 text-slate-400 animate-spin mb-2" />
          <p className="text-xs text-slate-500">Querying live database records...</p>
        </div>
      )}

      {/* Render Order Tracking State */}
      {!loading && order && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-150 flex flex-wrap justify-between items-center gap-4 bg-slate-50/50">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-wider mb-1">
                <ShoppingCart className="w-3.5 h-3.5" /> Desk Order Ticket
              </div>
              <h3 className="text-lg font-bold font-mono tracking-wider text-slate-950">{order.id}</h3>
            </div>
            <span
              className={`mono-tag text-[10px] px-2.5 py-1 rounded font-bold ${
                order.status === 'completed'
                  ? 'bg-emerald-50 text-emerald-700'
                  : order.status === 'processing'
                  ? 'bg-blue-50 text-blue-700'
                  : order.status === 'cancelled'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {order.status}
            </span>
          </div>

          {/* Stepper progress */}
          {order.status !== 'cancelled' ? (
            <div className="p-6 border-b border-slate-150">
              <div className="flex justify-between items-center relative">
                {/* Connecting track lines */}
                <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-0.5 bg-slate-100 -z-1" />
                <div
                  className="absolute left-6 top-1/2 -translate-y-1/2 h-0.5 bg-slate-950 transition-all duration-500 -z-1"
                  style={{
                    width: `${(getOrderStatusProgress(order.status) / 2) * 100}%`
                  }}
                />

                {/* Step 1: Pending */}
                <div className="flex flex-col items-center text-center relative z-10">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                      getOrderStatusProgress(order.status) >= 0
                        ? 'bg-slate-950 border-slate-950 text-white'
                        : 'bg-white border-slate-200 text-slate-400'
                    }`}
                  >
                    1
                  </div>
                  <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-500 mt-2">Placed</span>
                </div>

                {/* Step 2: Processing */}
                <div className="flex flex-col items-center text-center relative z-10">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                      getOrderStatusProgress(order.status) >= 1
                        ? 'bg-slate-950 border-slate-950 text-white'
                        : 'bg-white border-slate-200 text-slate-400 animate-pulse'
                    }`}
                  >
                    2
                  </div>
                  <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-500 mt-2">Processing</span>
                </div>

                {/* Step 3: Completed */}
                <div className="flex flex-col items-center text-center relative z-10">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                      getOrderStatusProgress(order.status) >= 2
                        ? 'bg-slate-950 border-slate-950 text-white'
                        : 'bg-white border-slate-200 text-slate-400'
                    }`}
                  >
                    3
                  </div>
                  <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-500 mt-2">Ready</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-rose-50 border-b border-rose-100 text-rose-700 text-xs text-center font-medium font-mono">
              🛑 Order has been cancelled. Contact support Desk for queries (e.g. refund / incorrect uploads).
            </div>
          )}

          {/* Contact and Details */}
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="flex items-start gap-2">
                <User className="w-4 h-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-slate-400 uppercase tracking-widest text-[9px] font-semibold">Customer</p>
                  <p className="font-semibold text-slate-800">{order.customerName}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-slate-400 uppercase tracking-widest text-[9px] font-semibold">Phone Contact</p>
                  <p className="font-semibold text-slate-800 font-mono">{order.customerPhone}</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <p className="text-slate-400 uppercase tracking-widest text-[9px] font-semibold mb-3">Purchased Items</p>
              <div className="space-y-3">
                {order.items.map((item, id) => (
                  <div key={id} className="flex justify-between items-start text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                    <div>
                      <h4 className="font-semibold text-slate-900">{item.name}</h4>
                      {item.customSpecs && (
                        <p className="text-[10px] text-slate-400 mt-0.5 font-mono italic">
                          Specs: {item.customSpecs}
                        </p>
                      )}
                      <p className="text-[10px] font-mono text-slate-500 mt-1">
                        KES {item.price} &times; {item.quantity} qty
                      </p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">
                      KES {item.price * item.quantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between items-center bg-slate-50 -mx-6 -mb-6 p-6">
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4 text-slate-400" />
                <span className="text-[10px] text-slate-400 font-mono">
                  Filed: {new Date(order.createdAt).toLocaleString()}
                </span>
              </div>
              <span className="text-sm font-semibold text-slate-500">
                Total: <strong className="font-mono text-lg text-slate-950 font-bold ml-1">KES {order.totalPrice}</strong>
              </span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Render Inquiry Tracking State */}
      {!loading && inquiry && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-150 flex flex-wrap justify-between items-center gap-4 bg-slate-50/50">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-wider mb-1">
                <HelpCircle className="w-3.5 h-3.5" /> Direct Inquiry Ticket
              </div>
              <h3 className="text-lg font-bold font-mono tracking-wider text-slate-950">{inquiry.id}</h3>
            </div>
            <span
              className={`mono-tag text-[10px] px-2.5 py-1 rounded font-bold ${
                inquiry.status === 'resolved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : inquiry.status === 'replied'
                  ? 'bg-blue-50 text-blue-700'
                  : 'bg-slate-100 text-slate-650'
              }`}
            >
              {inquiry.status}
            </span>
          </div>

          {/* Stepper Progress */}
          <div className="p-6 border-b border-slate-150">
            <div className="flex justify-between items-center relative">
              <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-0.5 bg-slate-100 -z-1" />
              <div
                className="absolute left-6 top-1/2 -translate-y-1/2 h-0.5 bg-blue-500 transition-all duration-500 -z-1"
                style={{
                  width: `${(getInquiryStatusProgress(inquiry.status) / 2) * 100}%`
                }}
              />

              {/* Step 1: Unread */}
              <div className="flex flex-col items-center text-center relative z-10">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                    getInquiryStatusProgress(inquiry.status) >= 0
                      ? 'bg-slate-950 border-slate-950 text-white'
                      : 'bg-white border-slate-200 text-slate-450'
                  }`}
                >
                  1
                </div>
                <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-500 mt-2">Unread</span>
              </div>

              {/* Step 2: Replied */}
              <div className="flex flex-col items-center text-center relative z-10">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                    getInquiryStatusProgress(inquiry.status) >= 1
                      ? 'bg-slate-950 border-slate-950 text-white'
                      : 'bg-white border-slate-200 text-slate-450'
                  }`}
                >
                  2
                </div>
                <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-500 mt-2">Replied</span>
              </div>

              {/* Step 3: Resolved */}
              <div className="flex flex-col items-center text-center relative z-10">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                    getInquiryStatusProgress(inquiry.status) >= 2
                      ? 'bg-slate-950 border-slate-950 text-white'
                      : 'bg-white border-slate-200 text-slate-450'
                  }`}
                >
                  3
                </div>
                <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-500 mt-2">Resolved</span>
              </div>
            </div>
          </div>

          {/* Details */}
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-450 uppercase tracking-widest text-[9px] font-semibold">Sender</span>
                <p className="font-semibold text-slate-800">{inquiry.customerName}</p>
                <p className="text-slate-500 font-mono text-[11px]">{inquiry.customerEmail}</p>
              </div>
              <div>
                <span className="text-slate-450 uppercase tracking-widest text-[9px] font-semibold">Phone</span>
                <p className="font-semibold text-slate-800 font-mono">{inquiry.customerPhone}</p>
              </div>
            </div>

            {inquiry.productOrServiceName && (
              <div className="p-3.5 rounded-xl border bg-blue-50/20 text-xs border-blue-10/40">
                <span className="text-[9px] font-mono text-slate-400 font-semibold uppercase tracking-wider block mb-0.5">Linked Catalog Reference</span>
                <p className="text-slate-900 font-semibold">{inquiry.productOrServiceName}</p>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100">
              <span className="text-slate-450 uppercase tracking-widest text-[9px] font-semibold block mb-2">Message Body</span>
              <p className="text-slate-700 text-xs bg-slate-50 p-4 rounded-xl leading-relaxed whitespace-pre-wrap border border-slate-100">
                {inquiry.message}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between items-center -mx-6 -mb-6 p-6 bg-slate-50">
              <div className="flex items-center gap-1 text-[11px]">
                <Clock className="w-4 h-4 text-slate-400" />
                <span className="text-[10px] text-slate-400 font-mono">
                  Sought: {new Date(inquiry.createdAt).toLocaleString()}
                </span>
              </div>
              <span className="text-[10px] font-semibold text-blue-600 font-mono italic">
                {inquiry.status === 'unread' ? 'Pending Store Review' : 'Addressed by Tech Clerk'}
              </span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Empty / Not yet matching state */}
      {!loading && searched && !order && !inquiry && (
        <div className="text-center p-12 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <HelpCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h4 className="font-semibold font-display text-slate-900 mb-1">Ticket Not Found</h4>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            We couldn't locate any records for ID "{trackingId}". Ensure your ID is prefixed as <strong className="font-mono">ORD-</strong> or <strong className="font-mono">INQ-</strong> and exactly matches the receipt copy.
          </p>
        </div>
      )}

    </div>
  );
}
