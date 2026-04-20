import { MercadoPagoConfig, Preference } from 'mercadopago';

// Initialize with Access Token from Environment Variables
const client = new MercadoPagoConfig({ 
  accessToken: process.env.MP_ACCESS_TOKEN || '' 
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const { items, external_reference, payer } = req.body;

    const preference = new Preference(client);
    const result = await preference.create({
      body: {
        items: items.map(item => ({
          title: item.name,
          quantity: item.quantity,
          unit_price: item.cost,
          currency_id: 'MXN'
        })),
        external_reference: external_reference, // Use this to ID the user/transaction later
        payer: {
          email: payer?.email || 'test@test.com',
          name: payer?.name || 'Cliente FAEats'
        },
        back_urls: {
          success: `${req.headers.origin}/cafeteria?payment=success`,
          failure: `${req.headers.origin}/cafeteria?payment=failure`,
          pending: `${req.headers.origin}/cafeteria?payment=pending`,
        },
        auto_return: 'approved',
        notification_url: `https://${req.headers.host || req.headers.origin}/api/webhook`, // For automatic updates
      }
    });

    res.status(200).json({ id: result.id });
  } catch (error) {
    console.error('Error creating MP preference:', error);
    res.status(500).json({ message: 'Error creating payment preference', error: error.message });
  }
}
