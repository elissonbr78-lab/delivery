'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCartStore } from '@/lib/store';
import { formatCurrency } from '@/lib/whatsapp';
import { generateQRCodeSVG } from '@/lib/qrcode';
import {
    ShoppingBag,
    X,
    Plus,
    Minus,
    Trash2,
    ArrowRight,
    ArrowLeft,
    Bike,
    Store,
    CreditCard,
    User,
    Phone,
    MapPin,
    MessageSquare,
    Send,
    Smartphone,
    Coins,
    Copy,
    Check,
    QrCode,
    CheckCircle2,
    Printer,
    AlertTriangle
} from 'lucide-react';

interface PaymentSettings {
    twintEnabled: boolean;
    twintPhone: string;
    twintQrUrl?: string;
    cardEnabled: boolean;
    cashEnabled: boolean;
    businessName: string;
}

interface CartDrawerProps {
    whatsappNumber: string;
    paymentSettings?: PaymentSettings;
}

export function CartDrawer({ whatsappNumber, paymentSettings }: CartDrawerProps) {
    const router = useRouter();
    const isCartOpen = useCartStore((state) => state.isCartOpen);
    const toggleCart = useCartStore((state) => state.toggleCart);
    const items = useCartStore((state) => state.items);
    const updateQuantity = useCartStore((state) => state.updateQuantity);
    const removeItem = useCartStore((state) => state.removeItem);
    const clearCart = useCartStore((state) => state.clearCart);
    const stockWarnings = useCartStore((state) => state.stockWarnings);
    const applyStockConflicts = useCartStore((state) => state.applyStockConflicts);
    const clearStockWarnings = useCartStore((state) => state.clearStockWarnings);

    // 4 Étapes fluides: cart -> customer -> payment -> receipt
    const [step, setStep] = useState<'cart' | 'customer' | 'payment' | 'receipt'>('cart');
    const [submitting, setSubmitting] = useState(false);
    const [copiedPhone, setCopiedPhone] = useState(false);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);

    // Données Client
    const [customer, setCustomer] = useState({
        name: '',
        phone: '',
        address: '',
        deliveryType: 'delivery' as 'delivery' | 'pickup',
        notes: '',
    });

    // Données Paiement
    const [selectedPayment, setSelectedPayment] = useState<'TWINT' | 'Carte' | 'Espèces'>('TWINT');
    const [cashChangeNeeded, setCashChangeNeeded] = useState('');

    // Données du reçu après validation
    const [completedOrder, setCompletedOrder] = useState<{
        orderId: string;
        date: string;
        items: typeof items;
        total: number;
        customer: typeof customer;
        paymentMethod: string;
    } | null>(null);

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const twintPhone = paymentSettings?.twintPhone || '+41 77 966 12 85';

    // Génération automatique du QR Code TWINT dynamique avec le montant et numéro
    const generatedTwintQRSVG = useMemo(() => {
        const cleanNumber = twintPhone.replace(/[^0-9+]/g, '');
        // Payload de paiement TWINT standard / Deep-link format
        const payload = `twint://pay?amount=${total.toFixed(2)}&currency=CHF&recipient=${cleanNumber}&ref=SaveurLegere`;
        return generateQRCodeSVG(payload, 160);
    }, [twintPhone, total]);

    const handleCopyTwintNumber = () => {
        navigator.clipboard.writeText(twintPhone.replace(/\s+/g, ''));
        setCopiedPhone(true);
        setTimeout(() => setCopiedPhone(false), 2000);
    };

    // Passage à l'étape Paiement
    const handleProceedToPayment = (e: React.FormEvent) => {
        e.preventDefault();
        setStep('payment');
    };

    // Validation finale de la commande et génération du reçu
    const handleFinalCheckout = async () => {
        setSubmitting(true);
        setCheckoutError(null);

        const paymentNotes = selectedPayment === 'Espèces' && cashChangeNeeded
            ? `Paiement: Espèces (Monnaie demandée pour: ${cashChangeNeeded} CHF)`
            : `Paiement: ${selectedPayment}`;

        const fullNotes = customer.notes
            ? `${customer.notes} | ${paymentNotes}`
            : paymentNotes;

        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    customer_name: customer.name,
                    customer_phone: customer.phone,
                    delivery_address: customer.deliveryType === 'delivery' ? customer.address : 'Retrait en boutique (À emporter)',
                    delivery_type: customer.deliveryType,
                    payment_method: selectedPayment,
                    notes: fullNotes,
                    items: items.map((i) => ({
                        id: i.id,
                        quantity: i.quantity,
                    })),
                }),
            });

            const orderData = await response.json();

            if (response.status === 409 && Array.isArray(orderData?.conflicts)) {
                applyStockConflicts(orderData.conflicts);
                setStep('cart');
                router.refresh();
                return;
            }

            if (!response.ok || !orderData?.success) {
                setCheckoutError(
                    orderData?.error || 'Une erreur est survenue lors de la validation de votre commande.'
                );
                return;
            }

            const orderId = String(orderData.orderId);
            const confirmedItems = Array.isArray(orderData.items)
                ? orderData.items.map((srvItem: { id: string; name: string; price: number; quantity: number }) => {
                      const localItem = items.find((i) => i.id === srvItem.id);
                      return {
                          ...srvItem,
                          image_url: localItem?.image_url ?? null,
                      };
                  })
                : [...items];

            // Création du reçu avec les montants validés par le serveur
            setCompletedOrder({
                orderId: orderId.slice(0, 8),
                date: new Date().toLocaleString('fr-CH'),
                items: confirmedItems,
                total: Number(orderData.total ?? total),
                customer: { ...customer },
                paymentMethod: selectedPayment,
            });

            clearCart();
            setStep('receipt');
            router.refresh();
        } catch (err) {
            console.error('Erreur checkout:', err);
            setCheckoutError('Une erreur réseau est survenue lors de la validation. Veuillez réessayer.');
        } finally {
            setSubmitting(false);
        }
    };

    // Envoi du reçu sur WhatsApp
    const handleSendReceiptToWhatsApp = () => {
        if (!completedOrder) return;

        const typeLabel = completedOrder.customer.deliveryType === 'delivery' ? '🛵 Livraison à domicile' : '🛍️ Retrait en boutique';
        
        let msg = `🫙 *REÇU OFFICIEL DE COMMANDE #${completedOrder.orderId}*\n`;
        msg += `*${paymentSettings?.businessName || 'Saveur Légère'} - Conserves Maison Genève*\n`;
        msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
        msg += `👤 *Client:* ${completedOrder.customer.name}\n`;
        msg += `📞 *Téléphone:* ${completedOrder.customer.phone}\n`;
        msg += `📦 *Type:* ${typeLabel}\n`;
        if (completedOrder.customer.deliveryType === 'delivery') {
            msg += `📍 *Adresse:* ${completedOrder.customer.address}\n`;
        }
        msg += `💳 *Mode de Paiement:* ${completedOrder.paymentMethod}\n`;
        if (completedOrder.customer.notes) {
            msg += `📝 *Remarques:* ${completedOrder.customer.notes}\n`;
        }
        msg += `\n*DÉTAIL DES ARTICLES:*\n`;

        completedOrder.items.forEach((item) => {
            msg += `• ${item.quantity}x ${item.name} - ${formatCurrency(item.price * item.quantity)}\n`;
        });

        msg += `\n💰 *TOTAL PAYÉ / À RÉGLER: ${formatCurrency(completedOrder.total)}*\n`;
        msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        msg += `_Merci pour votre commande chez Saveur Légère. Nous préparons vos bocaux avec soin !_`;

        const encodedMsg = encodeURIComponent(msg);
        const targetPhone = whatsappNumber.replace(/[^0-9]/g, '');
        window.open(`https://wa.me/${targetPhone}?text=${encodedMsg}`, '_blank');
    };

    if (!isCartOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div 
                className="fixed inset-0 bg-[#221E1B]/50 backdrop-blur-xs z-50 transition-opacity"
                onClick={toggleCart}
            />

            {/* Drawer */}
            <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#FAF7F2] shadow-2xl flex flex-col border-l border-[#E8E1D5] animate-in slide-in-from-right duration-300">
                
                {/* En-tête */}
                <div className="flex items-center justify-between p-4 border-b border-[#E8E1D5] bg-white">
                    <div className="flex items-center gap-2.5">
                        {step === 'customer' && (
                            <button
                                onClick={() => setStep('cart')}
                                className="p-1.5 -ml-1 text-[#5B5550] hover:text-[#4A5D28] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
                                title="Retour au panier"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        )}
                        {step === 'payment' && (
                            <button
                                onClick={() => setStep('customer')}
                                className="p-1.5 -ml-1 text-[#5B5550] hover:text-[#4A5D28] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
                                title="Retour aux coordonnées"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        )}

                        <div className="p-2 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] border border-[#4A5D28]/20">
                            {step === 'receipt' ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <ShoppingBag className="w-5 h-5" />}
                        </div>

                        <div>
                            <span className="font-bold text-base text-[#221E1B] block font-serif">
                                {step === 'cart' && 'Votre Panier'}
                                {step === 'customer' && 'Coordonnées & Livraison'}
                                {step === 'payment' && 'Mode de Règlement'}
                                {step === 'receipt' && 'Reçu de Commande'}
                            </span>
                            <span className="text-xs text-[#6F665E]">
                                {step === 'cart' && `${items.reduce((acc, item) => acc + item.quantity, 0)} article(s)`}
                                {step === 'customer' && 'Étape 2 sur 3 • Genève'}
                                {step === 'payment' && 'Étape 3 sur 3 • Paiement'}
                                {step === 'receipt' && 'Commande validée'}
                            </span>
                        </div>
                    </div>

                    <button
                        onClick={toggleCart}
                        className="p-2 text-[#5B5550] hover:text-[#221E1B] hover:bg-[#FAF7F2] rounded-full transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* ======================= ÉTAPE 1: PANIER ======================= */}
                {step === 'cart' && (
                    <>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            {stockWarnings.length > 0 && (
                                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold flex items-center gap-1.5">
                                            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                                            Stock mis à jour
                                        </span>
                                        <button
                                            type="button"
                                            onClick={clearStockWarnings}
                                            className="text-amber-700 hover:text-amber-900 cursor-pointer"
                                            aria-label="Fermer l'alerte"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                                        {stockWarnings.map((w, idx) => (
                                            <li key={idx}>{w}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {items.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 text-[#857B74] py-16">
                                    <ShoppingBag className="w-16 h-16 opacity-20 text-[#4A5D28]" />
                                    <p className="text-sm">Votre panier est actuellement vide.</p>
                                    <button
                                        onClick={toggleCart}
                                        className="text-[#4A5D28] font-medium hover:underline text-sm cursor-pointer"
                                    >
                                        Découvrir nos conserves et spécialités
                                    </button>
                                </div>
                            ) : (
                                items.map((item) => (
                                    <div key={item.id} className="flex gap-3 p-3 bg-white rounded-2xl border border-[#E8E1D5] shadow-xs">
                                        <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[#FAF7F2] flex-shrink-0 border border-[#E8E1D5]">
                                            {item.image_url ? (
                                                <Image
                                                    src={item.image_url}
                                                    alt={item.name}
                                                    fill
                                                    className="object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-[#998E84] text-xs font-semibold">
                                                    Saveur
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex-1 flex flex-col justify-between">
                                            <div className="flex justify-between items-start gap-2">
                                                <h4 className="font-medium text-sm text-[#221E1B] line-clamp-1">{item.name}</h4>
                                                <button
                                                    onClick={() => removeItem(item.id)}
                                                    className="text-[#857B74] hover:text-red-500 transition-colors p-1 cursor-pointer"
                                                    title="Supprimer l'article"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>

                                            <div className="flex items-center justify-between mt-2">
                                                <span className="text-sm font-bold text-[#4A5D28]">
                                                    {formatCurrency(item.price * item.quantity)}
                                                </span>

                                                <div className="flex items-center gap-2 bg-[#FAF7F2] rounded-full px-2 py-1 border border-[#E8E1D5]">
                                                    <button
                                                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                        className="w-5 h-5 flex items-center justify-center rounded-full bg-white text-[#5B5550] hover:text-[#4A5D28] hover:bg-[#FAF7F2] active:scale-95 transition-all cursor-pointer border border-[#E8E1D5]"
                                                        disabled={item.quantity <= 1}
                                                    >
                                                        <Minus className="w-2.5 h-2.5" />
                                                    </button>
                                                    <span className="text-xs font-semibold w-4 text-center text-[#221E1B]">{item.quantity}</span>
                                                    <button
                                                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                        disabled={
                                                            Boolean(item.track_stock) &&
                                                            item.stock_quantity !== undefined &&
                                                            item.quantity >= item.stock_quantity
                                                        }
                                                        title={
                                                            Boolean(item.track_stock) &&
                                                            item.stock_quantity !== undefined &&
                                                            item.quantity >= item.stock_quantity
                                                                ? `Stock maximum atteint (${item.stock_quantity})`
                                                                : 'Augmenter la quantité'
                                                        }
                                                        className="w-5 h-5 flex items-center justify-center rounded-full bg-white text-[#5B5550] hover:text-[#4A5D28] hover:bg-[#FAF7F2] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer border border-[#E8E1D5]"
                                                    >
                                                        <Plus className="w-2.5 h-2.5" />
                                                    </button>
                                                </div>
                                            </div>
                                            {Boolean(item.track_stock) && item.stock_quantity !== undefined && item.quantity >= item.stock_quantity && (
                                                <span className="text-[10px] font-semibold text-amber-700 mt-1">
                                                    Maximum en stock atteint ({item.stock_quantity})
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {items.length > 0 && (
                            <div className="p-4 bg-white border-t border-[#E8E1D5] space-y-3">
                                <div className="space-y-1.5 text-xs text-[#5B5550]">
                                    <div className="flex justify-between">
                                        <span>Sous-total</span>
                                        <span className="text-[#221E1B] font-medium">{formatCurrency(total)}</span>
                                    </div>
                                    <div className="flex justify-between text-base font-extrabold text-[#221E1B] pt-2 border-t border-[#E8E1D5]">
                                        <span>Total</span>
                                        <span className="text-[#4A5D28] text-lg font-black">{formatCurrency(total)}</span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setStep('customer')}
                                    className="w-full py-3.5 px-4 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-bold rounded-xl shadow-md shadow-[#4A5D28]/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
                                >
                                    <span>Passer à la livraison</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </>
                )}

                {/* ======================= ÉTAPE 2: COORDONNÉES ======================= */}
                {step === 'customer' && (
                    <form onSubmit={handleProceedToPayment} className="flex-1 flex flex-col justify-between overflow-hidden bg-[#FAF7F2]">
                        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                            <div className="space-y-3.5">
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                        Nom & Prénom *
                                    </label>
                                    <div className="relative">
                                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74] pointer-events-none" />
                                        <input
                                            type="text"
                                            required
                                            autoComplete="name"
                                            placeholder="Ex: Jean Dupont"
                                            value={customer.name}
                                            onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/25 focus:border-[#4A5D28] transition-all shadow-xs"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                        Numéro de Téléphone (Suisse) *
                                    </label>
                                    <div className="relative">
                                        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74] pointer-events-none" />
                                        <input
                                            type="tel"
                                            required
                                            autoComplete="tel"
                                            placeholder="Ex: +41 79 123 45 67 ou 079..."
                                            value={customer.phone}
                                            onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/25 focus:border-[#4A5D28] transition-all shadow-xs"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                    Option de Commande
                                </label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setCustomer({ ...customer, deliveryType: 'delivery' })}
                                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                            customer.deliveryType === 'delivery'
                                                ? 'bg-[#4A5D28]/15 border-[#4A5D28] text-[#4A5D28] shadow-xs'
                                                : 'bg-white border-[#E8E1D5] text-[#5B5550] hover:text-[#221E1B] hover:bg-[#F3EDE2]'
                                        }`}
                                    >
                                        <Bike className="w-4 h-4" />
                                        <span>Livraison</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setCustomer({ ...customer, deliveryType: 'pickup' })}
                                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                            customer.deliveryType === 'pickup'
                                                ? 'bg-[#4A5D28]/15 border-[#4A5D28] text-[#4A5D28] shadow-xs'
                                                : 'bg-white border-[#E8E1D5] text-[#5B5550] hover:text-[#221E1B] hover:bg-[#F3EDE2]'
                                        }`}
                                    >
                                        <Store className="w-4 h-4" />
                                        <span>À emporter</span>
                                    </button>
                                </div>
                            </div>

                            {customer.deliveryType === 'delivery' && (
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                        Adresse de livraison à Genève *
                                    </label>
                                    <div className="relative">
                                        <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-[#857B74] pointer-events-none" />
                                        <textarea
                                            rows={2}
                                            required
                                            autoComplete="street-address"
                                            placeholder="Rue, numéro, code postal, ville, n° d'étage..."
                                            value={customer.address}
                                            onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/25 focus:border-[#4A5D28] transition-all resize-none shadow-xs"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                                    Remarques (Optionnel)
                                </label>
                                <div className="relative">
                                    <MessageSquare className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74] pointer-events-none" />
                                    <input
                                        type="text"
                                        placeholder="Ex: Code porte, sans sac plastique..."
                                        value={customer.notes}
                                        onChange={(e) => setCustomer({ ...customer, notes: e.target.value })}
                                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/25 focus:border-[#4A5D28] transition-all shadow-xs"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 sm:p-5 bg-white border-t border-[#E8E1D5] space-y-3">
                            <div className="flex justify-between items-baseline text-base font-extrabold text-[#221E1B]">
                                <span className="text-sm font-semibold text-[#5B5550]">Total de la commande</span>
                                <span className="text-[#4A5D28] text-xl font-black">{formatCurrency(total)}</span>
                            </div>

                            <button
                                type="submit"
                                className="w-full py-3.5 px-4 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-extrabold rounded-xl shadow-md shadow-[#4A5D28]/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
                            >
                                <span>Choisir le mode de paiement</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </form>
                )}

                {/* ======================= ÉTAPE 3: PAIEMENT (TWINT / CARTE / CASH) ======================= */}
                {step === 'payment' && (
                    <div className="flex-1 flex flex-col justify-between overflow-hidden bg-[#FAF7F2]">
                        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                            <div>
                                <h3 className="font-bold text-sm text-[#221E1B] font-serif">
                                    Comment souhaitez-vous régler ?
                                </h3>
                                <p className="text-xs text-[#6F665E] mt-0.5">
                                    Sélectionnez le mode de paiement disponible pour votre commande.
                                </p>
                            </div>

                            {/* Options de Paiement */}
                            <div className="space-y-3">
                                {/* Option TWINT */}
                                {paymentSettings?.twintEnabled !== false && (
                                    <div
                                        onClick={() => setSelectedPayment('TWINT')}
                                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                                            selectedPayment === 'TWINT'
                                                ? 'bg-white border-[#4A5D28] ring-2 ring-[#4A5D28]/20 shadow-xs'
                                                : 'bg-white/70 border-[#E8E1D5] hover:bg-white'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] flex items-center justify-center">
                                                    <Smartphone className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <span className="font-bold text-sm text-[#221E1B] block">TWINT</span>
                                                    <span className="text-[11px] text-[#6F665E]">Paiement instantané suisse par smartphone</span>
                                                </div>
                                            </div>
                                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                                                selectedPayment === 'TWINT' ? 'border-[#4A5D28] bg-[#4A5D28]' : 'border-[#D8CEC0]'
                                            }`}>
                                                {selectedPayment === 'TWINT' && <Check className="w-3 h-3 text-white" />}
                                            </div>
                                        </div>

                                        {selectedPayment === 'TWINT' && (
                                            <div className="mt-3.5 pt-3.5 border-t border-[#E8E1D5] space-y-3">
                                                <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#E8E1D5] space-y-2">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-semibold text-[#5B5550]">Numéro TWINT :</span>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleCopyTwintNumber();
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#4A5D28] bg-white border border-[#E8E1D5] rounded-lg hover:bg-[#FAF7F2] transition-all cursor-pointer shadow-2xs"
                                                        >
                                                            {copiedPhone ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                                            <span>{copiedPhone ? 'Copié !' : 'Copier'}</span>
                                                        </button>
                                                    </div>
                                                    <p className="text-base font-extrabold text-[#221E1B] font-mono tracking-wide">
                                                        {twintPhone}
                                                    </p>
                                                </div>

                                                {/* QR Code TWINT automatique ou personnalisé */}
                                                <div className="text-center p-3.5 bg-white rounded-xl border border-[#E8E1D5] space-y-2">
                                                    <p className="text-xs font-semibold text-[#5B5550] flex items-center justify-center gap-1.5">
                                                        <QrCode className="w-4 h-4 text-[#4A5D28]" />
                                                        <span>Scannez pour payer avec TWINT :</span>
                                                    </p>
                                                    
                                                    {paymentSettings?.twintQrUrl ? (
                                                        <div className="relative w-40 h-40 mx-auto rounded-lg overflow-hidden border border-[#E8E1D5]">
                                                            <Image
                                                                src={paymentSettings.twintQrUrl}
                                                                alt="QR Code TWINT"
                                                                fill
                                                                className="object-contain"
                                                            />
                                                        </div>
                                                    ) : (
                                                        <div 
                                                            className="flex items-center justify-center mx-auto p-1 bg-white rounded-xl shadow-2xs border border-[#E8E1D5] w-[168px] h-[168px]"
                                                            dangerouslySetInnerHTML={{ __html: generatedTwintQRSVG }}
                                                        />
                                                    )}

                                                    <span className="inline-block text-[11px] font-bold text-[#4A5D28] bg-[#4A5D28]/10 px-2.5 py-0.5 rounded-full">
                                                        Montant : {formatCurrency(total)}
                                                    </span>
                                                </div>

                                                <p className="text-[11px] text-[#6F665E]">
                                                    💡 Vous pourrez valider le virement TWINT via votre application bancaire avec le montant exact ({formatCurrency(total)}).
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Option Carte Bancaire */}
                                {paymentSettings?.cardEnabled !== false && (
                                    <div
                                        onClick={() => setSelectedPayment('Carte')}
                                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                                            selectedPayment === 'Carte'
                                                ? 'bg-white border-[#4A5D28] ring-2 ring-[#4A5D28]/20 shadow-xs'
                                                : 'bg-white/70 border-[#E8E1D5] hover:bg-white'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                                                    <CreditCard className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <span className="font-bold text-sm text-[#221E1B] block">Carte Bancaire</span>
                                                    <span className="text-[11px] text-[#6F665E]">Maestro, Visa, Mastercard, Apple/Google Pay</span>
                                                </div>
                                            </div>
                                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                                                selectedPayment === 'Carte' ? 'border-[#4A5D28] bg-[#4A5D28]' : 'border-[#D8CEC0]'
                                            }`}>
                                                {selectedPayment === 'Carte' && <Check className="w-3 h-3 text-white" />}
                                            </div>
                                        </div>

                                        {selectedPayment === 'Carte' && (
                                            <div className="mt-3 pt-3 border-t border-[#E8E1D5]">
                                                <p className="text-xs text-[#5B5550]">
                                                    💳 Le livreur disposera d&apos;un terminal de paiement sans contact au moment de la livraison.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Option Espèces (Cash) */}
                                {paymentSettings?.cashEnabled !== false && (
                                    <div
                                        onClick={() => setSelectedPayment('Espèces')}
                                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                                            selectedPayment === 'Espèces'
                                                ? 'bg-white border-[#4A5D28] ring-2 ring-[#4A5D28]/20 shadow-xs'
                                                : 'bg-white/70 border-[#E8E1D5] hover:bg-white'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-[#B88339]/10 text-[#B88339] flex items-center justify-center">
                                                    <Coins className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <span className="font-bold text-sm text-[#221E1B] block">Espèces (Cash)</span>
                                                    <span className="text-[11px] text-[#6F665E]">Paiement en liquide à la réception</span>
                                                </div>
                                            </div>
                                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                                                selectedPayment === 'Espèces' ? 'border-[#4A5D28] bg-[#4A5D28]' : 'border-[#D8CEC0]'
                                            }`}>
                                                {selectedPayment === 'Espèces' && <Check className="w-3 h-3 text-white" />}
                                            </div>
                                        </div>

                                        {selectedPayment === 'Espèces' && (
                                            <div className="mt-3.5 pt-3.5 border-t border-[#E8E1D5] space-y-2">
                                                <label className="block text-xs font-semibold text-[#5B5550]">
                                                    Avez-vous besoin de monnaie ? (Optionnel)
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="Ex: J'ai un billet de 100 CHF..."
                                                    value={cashChangeNeeded}
                                                    onChange={(e) => setCashChangeNeeded(e.target.value)}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/25"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Bouton de confirmation finale */}
                        <div className="p-4 sm:p-5 bg-white border-t border-[#E8E1D5] space-y-3">
                            {checkoutError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2">
                                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                                    <span>{checkoutError}</span>
                                </div>
                            )}

                            <div className="flex justify-between items-baseline text-base font-extrabold text-[#221E1B]">
                                <span className="text-sm font-semibold text-[#5B5550]">Montant à régler</span>
                                <span className="text-[#4A5D28] text-xl font-black">{formatCurrency(total)}</span>
                            </div>

                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleFinalCheckout}
                                className="w-full py-3.5 px-4 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-extrabold rounded-xl shadow-md shadow-[#4A5D28]/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer text-sm disabled:opacity-50"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>{submitting ? 'Validation en cours...' : 'Confirmer et Générer le Reçu'}</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* ======================= ÉTAPE 4: REÇU DIGITAL (TICKET) ======================= */}
                {step === 'receipt' && completedOrder && (
                    <div className="flex-1 flex flex-col justify-between overflow-hidden bg-[#FAF7F2]">
                        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                            
                            {/* Alerte succès */}
                            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-1">
                                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                                    <Check className="w-5 h-5 stroke-[2.5]" />
                                </div>
                                <h3 className="font-bold text-base text-emerald-900 font-serif">
                                    Commande Confirmée avec Succès !
                                </h3>
                                <p className="text-xs text-emerald-700">
                                    Votre ticket a été envoyé à notre atelier de préparation.
                                </p>
                            </div>

                            {/* Ticket de caisse / Reçu officiel */}
                            <div id="print-receipt" className="bg-white border border-[#E8E1D5] rounded-2xl p-5 shadow-xs space-y-4 relative">
                                <div className="text-center pb-3 border-b border-dashed border-[#D8CEC0] space-y-1">
                                    <h4 className="font-extrabold text-base text-[#221E1B] font-serif">
                                        {paymentSettings?.businessName || 'Saveur Légère'}
                                    </h4>
                                    <p className="text-[11px] text-[#6F665E]">Conserves Maison • Genève (Suisse)</p>
                                    <span className="inline-block px-2.5 py-0.5 mt-1 rounded-full text-xs font-mono font-bold bg-[#4A5D28]/10 text-[#4A5D28]">
                                        TICKET #{completedOrder.orderId}
                                    </span>
                                    <p className="text-[10px] text-[#857B74]">{completedOrder.date}</p>
                                </div>

                                {/* Données Client */}
                                <div className="text-xs space-y-1 text-[#5B5550] pb-3 border-b border-dashed border-[#D8CEC0]">
                                    <p><strong>Client :</strong> {completedOrder.customer.name}</p>
                                    <p><strong>Téléphone :</strong> {completedOrder.customer.phone}</p>
                                    <p>
                                        <strong>Mode :</strong> {completedOrder.customer.deliveryType === 'delivery' ? '🛵 Livraison à domicile' : '🛍️ À emporter'}
                                    </p>
                                    {completedOrder.customer.deliveryType === 'delivery' && (
                                        <p><strong>Adresse :</strong> {completedOrder.customer.address}</p>
                                    )}
                                    <p><strong>Règlement :</strong> {completedOrder.paymentMethod}</p>
                                </div>

                                {/* Liste des Articles */}
                                <div className="space-y-2 py-1">
                                    <span className="text-xs font-bold text-[#221E1B] block uppercase tracking-wider">
                                        Articles
                                    </span>
                                    {completedOrder.items.map((item, idx) => (
                                        <div key={idx} className="flex justify-between text-xs py-0.5">
                                            <span className="text-[#221E1B]">
                                                {item.quantity}x {item.name}
                                            </span>
                                            <span className="font-mono font-medium text-[#221E1B]">
                                                {formatCurrency(item.price * item.quantity)}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                {/* Total */}
                                <div className="pt-3 border-t border-dashed border-[#D8CEC0] flex justify-between items-baseline">
                                    <span className="font-bold text-sm text-[#221E1B]">TOTAL PAYÉ</span>
                                    <span className="font-black text-lg text-[#4A5D28]">
                                        {formatCurrency(completedOrder.total)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Actions du Reçu */}
                        <div className="p-4 sm:p-5 bg-white border-t border-[#E8E1D5] space-y-2.5">
                            <button
                                type="button"
                                onClick={handleSendReceiptToWhatsApp}
                                className="w-full py-3.5 px-4 bg-[#4A5D28] hover:bg-[#3E4F21] text-white font-extrabold rounded-xl shadow-md shadow-[#4A5D28]/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
                            >
                                <Send className="w-4 h-4" />
                                <span>Envoyer le reçu sur WhatsApp</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="w-full py-2.5 px-4 bg-white border border-[#E8E1D5] hover:bg-[#FAF7F2] text-[#5B5550] hover:text-[#221E1B] font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer text-xs"
                            >
                                <Printer className="w-4 h-4" />
                                <span>Imprimer / Sauvegarder le Reçu (PDF)</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
