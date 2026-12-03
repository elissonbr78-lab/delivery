import { CartItem } from './store';

export interface CustomerInfo {
    name?: string;
    phone?: string;
    deliveryType?: 'delivery' | 'pickup';
    address?: string;
    paymentMethod?: string;
    notes?: string;
}

export const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('fr-CH', {
        style: 'currency',
        currency: 'CHF',
    }).format(value);
};

export const createWhatsAppLink = (
    items: CartItem[],
    total: number,
    phoneNumber: string = '41779661285',
    customer?: CustomerInfo,
    orderId?: string
) => {
    // Numéro de commande formaté (ex: #80791e91)
    const formattedOrderId = orderId 
        ? `#${orderId.slice(0, 8)}`
        : `#${Math.random().toString(16).substring(2, 10)}`;

    let message = `🫙 *NOUVELLE COMMANDE - SAVEUR LÉGÈRE*\n`;
    message += `*Conserves Maison Genève*\n`;
    message += `🏷️ *N° de Commande:* *${formattedOrderId}*\n`;
    message += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (customer?.name) {
        message += `👤 *Client:* ${customer.name}\n`;
    }
    if (customer?.phone) {
        message += `📞 *Téléphone:* ${customer.phone}\n`;
    }
    if (customer?.deliveryType) {
        message += `🛵 *Option:* ${customer.deliveryType === 'delivery' ? 'Livraison à domicile' : 'À emporter (Retrait)'}\n`;
    }
    if (customer?.deliveryType === 'delivery' && customer?.address) {
        message += `📍 *Adresse de livraison:* ${customer.address}\n`;
    }
    if (customer?.paymentMethod) {
        message += `💳 *Mode de paiement:* ${customer.paymentMethod}\n`;
    }
    if (customer?.notes) {
        message += `📝 *Instructions:* ${customer.notes}\n`;
    }

    message += `\n🫙 *ARTICLES COMMANDÉS:*\n`;
    items.forEach((item) => {
        message += `• ${item.quantity}x ${item.name} (${formatCurrency(item.price * item.quantity)})\n`;
    });

    message += `\n💰 *MONTANT TOTAL: ${formatCurrency(total)}*\n`;
    message += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    message += `_Merci de confirmer ma commande ${formattedOrderId}. À bientôt chez Saveur Légère !_`;

    const encodedMessage = encodeURIComponent(message);
    return `https://wa.me/${phoneNumber}?text=${encodedMessage}`;
};
