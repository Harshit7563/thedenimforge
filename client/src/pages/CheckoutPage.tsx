import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Truck, Banknote, Loader2 } from 'lucide-react';
import { api, formatPrice, type CartItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import SafeImage from '../components/SafeImage';
import { FALLBACK_IMAGE } from '../lib/images';
import Breadcrumbs from '../components/Breadcrumbs';
import UpiMark from '../components/UpiMark';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
];

function matchState(apiState: string) {
  const raw = (apiState || '').trim();
  if (!raw) return '';
  const found = INDIAN_STATES.find((s) => s.toLowerCase() === raw.toLowerCase());
  if (found) return found;
  // common aliases
  const aliases: Record<string, string> = {
    'nct of delhi': 'Delhi',
    'delhi': 'Delhi',
    'orissa': 'Odisha',
    'pondicherry': 'Tamil Nadu',
    'jammu & kashmir': 'Jammu and Kashmir',
  };
  return aliases[raw.toLowerCase()] || raw;
}

interface ShippingForm {
  name: string;
  company: string;
  phone: string;
  email: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  pincode: string;
  payment_method: 'cod' | 'upi';
  notes: string;
}

function getImage(images: CartItem['images']) {
  if (Array.isArray(images)) return images[0] || FALLBACK_IMAGE;
  try { return JSON.parse(images as unknown as string)[0] || FALLBACK_IMAGE; } catch { return FALLBACK_IMAGE; }
}

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { refresh } = useCart();
  const navigate = useNavigate();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [upiEnabled, setUpiEnabled] = useState(false);
  const [upiProvider, setUpiProvider] = useState<string>('kmoneypay');
  const [pinStatus, setPinStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [pinHint, setPinHint] = useState('');
  const [form, setForm] = useState<ShippingForm>({
    name: '', company: '', phone: '', email: '',
    address_line1: '', address_line2: '', city: '', state: 'Maharashtra',
    pincode: '', payment_method: 'cod', notes: '',
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate('/login', { state: { from: '/checkout' } }); return; }
    Promise.all([api.getCart(), api.getMe(), api.getPaymentConfig().catch(() => ({ enabled: false, methods: ['cod'], provider: null }))])
      .then(([cart, me, payCfg]) => {
        if (!cart.length) { navigate('/cart'); return; }
        setItems(cart);
        const canUpi = Boolean(payCfg.enabled && payCfg.methods?.includes('upi'));
        setUpiEnabled(canUpi);
        setUpiProvider(payCfg.provider || 'kmoneypay');
        setForm((f) => ({
          ...f,
          name: [me.first_name, me.last_name].filter(Boolean).join(' ') || f.name,
          company: me.company_name || f.company,
          phone: me.phone || f.phone,
          email: me.email || f.email,
          payment_method: canUpi ? 'upi' : 'cod',
        }));
      })
      .catch(() => navigate('/cart'))
      .finally(() => setLoading(false));
  }, [user, authLoading, navigate]);

  useEffect(() => {
    const pin = form.pincode;
    if (!/^\d{6}$/.test(pin)) {
      setPinStatus('idle');
      setPinHint('');
      return;
    }

    let cancelled = false;
    setPinStatus('loading');
    setPinHint('Fetching city & state…');

    const t = setTimeout(() => {
      api.lookupPincode(pin)
        .then((data) => {
          if (cancelled) return;
          const state = matchState(data.state);
          setForm((f) => ({
            ...f,
            city: data.city || f.city,
            state: state || f.state,
          }));
          setPinStatus('ok');
          setPinHint(
            data.area
              ? `${data.city}, ${data.state}${data.area ? ` · ${data.area}` : ''}`
              : `${data.city}, ${data.state}`
          );
        })
        .catch(() => {
          if (cancelled) return;
          setPinStatus('error');
          setPinHint('Pincode not found — city/state manually bharo');
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [form.pincode]);

  const set = (key: keyof ShippingForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const subtotal = items.reduce((s, i) => s + parseFloat(i.wholesale_price) * i.quantity, 0);
  const totalQty = items.reduce((s, i) => s + i.quantity, 0);
  const shipping = subtotal >= 25000 ? 0 : 199;
  const total = subtotal + shipping;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.phone || !form.address_line1 || !form.city || !form.state || !form.pincode) {
      setError('Please fill all required fields.');
      return;
    }
    if (!/^\d{6}$/.test(form.pincode)) {
      setError('Please enter a valid 6-digit pincode.');
      return;
    }
    setPlacing(true);
    try {
      const method = form.payment_method === 'upi' && upiEnabled ? 'upi' : 'cod';
      const order = await api.placeOrder({
        shipping_address: { ...form, payment_method: method },
        payment_method: method,
        notes: form.notes || (method === 'upi' ? 'Payment: UPI' : 'Payment: Cash on Delivery (COD)'),
      });
      refresh();

      if (method === 'upi') {
        const hdfcPayUrl =
          order.pay_now_url ||
          order.authentication_url ||
          order.payment_page_url ||
          '';

        sessionStorage.setItem(
          'df_pending_payment',
          JSON.stringify({
            orderId: order.id,
            orderNumber: order.order_number,
            intentUrl: order.upi_intent_url || '',
            payNowUrl: hdfcPayUrl,
            provider: order.payment_provider || upiProvider,
            total,
            amount: order.amount || String(total),
          })
        );

        // KMoneyPay returns a UPI intent; stay on our QR page and poll status.
        if ((order.payment_provider || upiProvider) === 'kmoneypay' && order.upi_intent_url) {
          navigate('/payment-processing', {
            state: {
              orderId: order.id,
              orderNumber: order.order_number,
              intentUrl: order.upi_intent_url,
              payNowUrl: '',
              provider: 'kmoneypay',
              total,
              payment_method: 'upi',
            },
          });
          return;
        }

        // HDFC SmartGateway hosted page, when that rail is active
        if (hdfcPayUrl) {
          window.location.href = hdfcPayUrl;
          return;
        }

        if (order.upi_intent_url) {
          navigate('/payment-processing', {
            state: {
              orderId: order.id,
              orderNumber: order.order_number,
              intentUrl: order.upi_intent_url,
              payNowUrl: '',
              provider: order.payment_provider || upiProvider,
              total,
              payment_method: 'upi',
            },
          });
          return;
        }

        throw new Error('UPI payment link missing');
      }

      navigate('/order-success', { state: { order } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed. Please try again.');
      setPlacing(false);
    }
  };

  const submitLabel = placing
    ? (form.payment_method === 'upi' ? 'Opening UPI…' : 'Placing Order...')
    : (form.payment_method === 'upi' ? 'Pay with UPI' : 'Place Order (COD)');

  const payButton = (
    <span className="inline-flex items-center justify-center gap-2.5">
      {form.payment_method === 'upi' && !placing && (
        <span className="inline-flex items-center rounded-md bg-white px-1.5 py-0.5">
          <UpiMark height={20} />
        </span>
      )}
      {placing && form.payment_method === 'upi' ? <Loader2 size={16} className="animate-spin" /> : null}
      <span>{submitLabel}</span>
    </span>
  );

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-20 text-center text-gray-400 animate-pulse">Loading checkout...</div>;
  }

  return (
    <div className="pb-28 md:pb-10">
      <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8">
        <Breadcrumbs items={[{ label: 'Cart', path: '/cart' }, { label: 'Checkout' }]} />

        <div className="flex items-center gap-2 text-xs mb-6">
          <span className="text-gray-400">Cart</span><span className="text-gray-300">→</span>
          <span className="text-[#1a1a1a] font-semibold">Checkout</span><span className="text-gray-300">→</span>
          <span className="text-gray-400">Confirmation</span>
        </div>

        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl sm:text-2xl font-bold text-[#1a1a1a]">Checkout</h1>
          <Link to="/cart" className="text-sm text-gray-500 hover:text-[#1a1a1a] flex items-center gap-1">
            <ArrowLeft size={14} /> Back to Cart
          </Link>
        </div>

        <form id="checkout-form" onSubmit={handlePlaceOrder} className="grid lg:grid-cols-3 gap-6 lg:gap-8">
          <div className="lg:col-span-2 space-y-5">
            <section className="bg-white border border-[#f0f0f0] rounded-2xl p-5">
              <h2 className="font-semibold mb-4">Contact Information</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Full Name *</label>
                  <input required value={form.name} onChange={(e) => set('name', e.target.value)} className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Company Name</label>
                  <input value={form.company} onChange={(e) => set('company', e.target.value)} className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Phone *</label>
                  <input required type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Email *</label>
                  <input required type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
              </div>
            </section>

            <section className="bg-white border border-[#f0f0f0] rounded-2xl p-5">
              <h2 className="font-semibold mb-4 flex items-center gap-2"><Truck size={18} /> Shipping Address</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Pincode *</label>
                  <div className="relative">
                    <input
                      required
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={form.pincode}
                      onChange={(e) => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit pincode"
                      className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 pr-10 text-sm focus:outline-none focus:border-[#1a1a1a]"
                    />
                    {pinStatus === 'loading' && (
                      <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />
                    )}
                  </div>
                  {pinHint && (
                    <p className={`text-[11px] mt-1.5 ${pinStatus === 'error' ? 'text-red-500' : 'text-green-700'}`}>
                      {pinHint}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Address Line 1 *</label>
                  <input required value={form.address_line1} onChange={(e) => set('address_line1', e.target.value)} placeholder="Shop/Building, Street" className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Address Line 2</label>
                  <input value={form.address_line2} onChange={(e) => set('address_line2', e.target.value)} placeholder="Area, Landmark" className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">City *</label>
                  <input required value={form.city} onChange={(e) => set('city', e.target.value)} className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">State *</label>
                  <select required value={form.state} onChange={(e) => set('state', e.target.value)} className="w-full h-11 border border-[#e8e8e8] rounded-lg px-4 text-sm focus:outline-none focus:border-[#1a1a1a] bg-white">
                    {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            </section>

            <section className="bg-white border border-[#f0f0f0] rounded-2xl p-5">
              <h2 className="font-semibold mb-4">Payment Method</h2>
              <div className="space-y-3">
                {upiEnabled && (
                  <button
                    type="button"
                    onClick={() => set('payment_method', 'upi')}
                    className={`w-full flex items-center gap-3 p-4 border rounded-xl text-left transition ${
                      form.payment_method === 'upi' ? 'border-[#1a1a1a] bg-[#faf9f7]' : 'border-[#e8e8e8]'
                    }`}
                  >
                    <div className="shrink-0 rounded-lg border border-[#ece7df] bg-white px-2.5 py-2">
                      <UpiMark height={36} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-semibold text-[#1a1a1a]">Pay with UPI</p>
                      <p className="text-xs text-gray-500 mt-0.5">GPay · PhonePe · Paytm · BHIM</p>
                      {form.payment_method === 'upi' && (
                        <p className="text-xs text-green-700 font-medium mt-1.5">Selected</p>
                      )}
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => set('payment_method', 'cod')}
                  className={`w-full flex items-start gap-3 p-4 border rounded-xl text-left transition ${
                    form.payment_method === 'cod' ? 'border-[#1a1a1a] bg-[#faf9f7]' : 'border-[#e8e8e8]'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    form.payment_method === 'cod' ? 'bg-[#0f1724] text-white' : 'bg-[#f0f0f0] text-[#1a1a1a]'
                  }`}>
                    <Banknote size={18} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#1a1a1a]">Cash on Delivery (COD)</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Pay cash when your order arrives.
                    </p>
                    {form.payment_method === 'cod' && (
                      <p className="text-xs text-green-700 font-medium mt-2">Selected</p>
                    )}
                  </div>
                </button>
              </div>
            </section>

            <section className="bg-white border border-[#f0f0f0] rounded-2xl p-5">
              <label className="text-sm font-semibold mb-2 block">Order Notes (optional)</label>
              <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} placeholder="Special instructions, GST number, delivery preferences..." className="w-full border border-[#e8e8e8] rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#1a1a1a] resize-none" />
            </section>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-[#faf9f7] border border-[#f0f0f0] rounded-2xl p-5 sticky top-28">
              <h2 className="font-semibold mb-4">Your Order ({items.length} items)</h2>
              <div className="space-y-3 max-h-60 overflow-y-auto mb-4">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <div className="w-12 h-14 rounded-lg overflow-hidden shrink-0 bg-white">
                      <SafeImage src={getImage(item.images)} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium line-clamp-2">{item.name}</p>
                      <p className="text-[10px] text-gray-400">Size {item.size} · ×{item.quantity}</p>
                    </div>
                    <p className="text-xs font-semibold shrink-0">{formatPrice(parseFloat(item.wholesale_price) * item.quantity)}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2 text-sm border-t border-[#e8e8e8] pt-4">
                <div className="flex justify-between"><span className="text-gray-500">Subtotal ({totalQty} pcs)</span><span>{formatPrice(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Shipping</span><span>{shipping === 0 ? 'FREE' : formatPrice(shipping)}</span></div>
                <div className="flex justify-between font-bold text-base pt-2 border-t border-[#e8e8e8]">
                  <span>Total</span><span>{formatPrice(total)}</span>
                </div>
              </div>

              {error && <p className="text-sm text-red-500 mt-3">{error}</p>}

              <button
                type="submit"
                disabled={placing}
                className="mt-5 hidden md:flex w-full h-12 items-center justify-center rounded-xl bg-[#111] text-white text-sm font-semibold tracking-normal normal-case hover:bg-[#c8102e] transition disabled:opacity-50"
              >
                {payButton}
              </button>
              <p className="text-[10px] text-gray-400 text-center mt-3 hidden md:flex items-center justify-center gap-1">
                <ShieldCheck size={12} /> By placing order you agree to our Terms & Conditions
              </p>
            </div>
          </div>
        </form>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white border-t border-[#e8e8e8] px-4 py-3 safe-bottom shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-gray-500">Total ({totalQty} pcs)</p>
            <p className="text-xl font-bold text-[#1a1a1a]">{formatPrice(total)}</p>
          </div>
          <button type="submit" form="checkout-form" disabled={placing} className="flex-1 max-w-[220px] h-12 rounded-xl bg-[#111] text-white text-sm font-semibold disabled:opacity-50">
            {payButton}
          </button>
        </div>
      </div>
    </div>
  );
}
