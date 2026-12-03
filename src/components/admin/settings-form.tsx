'use client';

import { updateSettings } from '@/app/admin/actions';
import { useState } from 'react';
import { Loader2, Save, CheckCircle2, Smartphone, CreditCard, Coins, QrCode } from 'lucide-react';

interface SettingsFormProps {
    initialData: {
        whatsapp: string;
        display_name: string;
        twint_enabled?: boolean;
        twint_phone?: string;
        twint_qr_url?: string;
        card_enabled?: boolean;
        cash_enabled?: boolean;
    };
}

export function SettingsForm({ initialData }: SettingsFormProps) {
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [twintActive, setTwintActive] = useState(initialData?.twint_enabled ?? true);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setSuccess(false);
        const formData = new FormData(event.currentTarget);

        try {
            await updateSettings(formData);
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        } catch (error) {
            console.error(error);
            alert('Erreur lors de la mise à jour des paramètres');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl text-[#221E1B]">
            {/* Informations Générales */}
            <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs p-6 sm:p-8 space-y-4">
                <h3 className="font-bold text-base font-serif text-[#221E1B] border-b border-[#E8E1D5] pb-2">
                    Coordonnées de l&apos;Établissement
                </h3>
                
                <div className="space-y-1.5">
                    <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                        Nom de l&apos;établissement
                    </label>
                    <input
                        type="text"
                        name="name"
                        id="name"
                        required
                        defaultValue={initialData?.display_name || 'Saveur Légère'}
                        className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="whatsapp" className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]">
                        Numéro WhatsApp de réception des commandes (Suisse +41)
                    </label>
                    <input
                        type="text"
                        name="whatsapp"
                        id="whatsapp"
                        required
                        defaultValue={initialData?.whatsapp || '41779661285'}
                        placeholder="Ex: 41779661285"
                        className="w-full px-4 py-2.5 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                    />
                    <p className="text-xs text-[#857B74]">
                        Ce numéro recevra automatiquement les notifications et le récapitulatif détaillé des commandes.
                    </p>
                </div>
            </div>

            {/* Méthodes de Paiement et Encaissement */}
            <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs p-6 sm:p-8 space-y-5">
                <div>
                    <h3 className="font-bold text-base font-serif text-[#221E1B]">
                        Modes de Paiement & Réception
                    </h3>
                    <p className="text-xs text-[#6F665E] mt-0.5">
                        Configurez les options de règlement proposées aux clients lors du passage de commande.
                    </p>
                </div>

                {/* TWINT Section */}
                <div className="p-4 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#4A5D28]/10 text-[#4A5D28] flex items-center justify-center">
                                <Smartphone className="w-4 h-4" />
                            </div>
                            <div>
                                <span className="font-bold text-sm text-[#221E1B] block">TWINT (Suisse)</span>
                                <span className="text-xs text-[#6F665E]">Paiement instantané mobile sans contact</span>
                            </div>
                        </div>
                        <input
                            type="checkbox"
                            name="twint_enabled"
                            id="twint_enabled"
                            defaultChecked={initialData?.twint_enabled ?? true}
                            onChange={(e) => setTwintActive(e.target.checked)}
                            className="w-5 h-5 accent-[#4A5D28] rounded cursor-pointer"
                        />
                    </div>

                    {twintActive && (
                        <div className="pt-2 border-t border-[#E8E1D5] space-y-3">
                            <div className="space-y-1">
                                <label htmlFor="twint_phone" className="block text-xs font-semibold text-[#5B5550]">
                                    Numéro de Téléphone TWINT de l&apos;entreprise
                                </label>
                                <input
                                    type="text"
                                    name="twint_phone"
                                    id="twint_phone"
                                    defaultValue={initialData?.twint_phone || '+41 77 966 12 85'}
                                    placeholder="+41 79 123 45 67"
                                    className="w-full px-3.5 py-2 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                />
                                <p className="text-[11px] text-[#857B74]">
                                    Le client pourra copier ce numéro en un clic pour envoyer le paiement TWINT.
                                </p>
                            </div>

                            <div className="space-y-1">
                                <label htmlFor="twint_qr_url" className="block text-xs font-semibold text-[#5B5550] flex items-center gap-1.5">
                                    <QrCode className="w-3.5 h-3.5 text-[#4A5D28]" />
                                    <span>Lien / URL du QR Code TWINT (Optionnel)</span>
                                </label>
                                <input
                                    type="text"
                                    name="twint_qr_url"
                                    id="twint_qr_url"
                                    defaultValue={initialData?.twint_qr_url || ''}
                                    placeholder="https://... ou /twint-qr.png"
                                    className="w-full px-3.5 py-2 bg-white border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                />
                                <p className="text-[11px] text-[#857B74]">
                                    Si renseigné, le QR Code officiel sera affiché sur l&apos;écran de paiement du client.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Carte Bancaire */}
                <div className="p-4 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
                            <CreditCard className="w-4 h-4" />
                        </div>
                        <div>
                            <span className="font-bold text-sm text-[#221E1B] block">Carte Bancaire (Terminal de Paiement)</span>
                            <span className="text-xs text-[#6F665E]">Maestro, Visa, Mastercard à la livraison ou retrait</span>
                        </div>
                    </div>
                    <input
                        type="checkbox"
                        name="card_enabled"
                        id="card_enabled"
                        defaultChecked={initialData?.card_enabled ?? true}
                        className="w-5 h-5 accent-[#4A5D28] rounded cursor-pointer"
                    />
                </div>

                {/* Espèces (Cash) */}
                <div className="p-4 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#B88339]/10 text-[#B88339] flex items-center justify-center">
                            <Coins className="w-4 h-4" />
                        </div>
                        <div>
                            <span className="font-bold text-sm text-[#221E1B] block">Espèces (Cash)</span>
                            <span className="text-xs text-[#6F665E]">Règlement en liquide (avec indication de monnaie si nécessaire)</span>
                        </div>
                    </div>
                    <input
                        type="checkbox"
                        name="cash_enabled"
                        id="cash_enabled"
                        defaultChecked={initialData?.cash_enabled ?? true}
                        className="w-5 h-5 accent-[#4A5D28] rounded cursor-pointer"
                    />
                </div>
            </div>

            <div className="flex items-center gap-4 pt-2">
                <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center px-6 py-3 text-sm font-bold text-white bg-[#4A5D28] hover:bg-[#3E4F21] rounded-xl shadow-xs disabled:opacity-50 transition-all cursor-pointer"
                >
                    {loading ? (
                        <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Enregistrement...
                        </>
                    ) : (
                        <>
                            <Save className="w-4 h-4 mr-2" />
                            Enregistrer les Paramètres
                        </>
                    )}
                </button>

                {success && (
                    <span className="inline-flex items-center text-sm text-emerald-700 font-medium">
                        <CheckCircle2 className="w-4 h-4 mr-1.5" />
                        Modifications enregistrées avec succès !
                    </span>
                )}
            </div>
        </form>
    );
}
