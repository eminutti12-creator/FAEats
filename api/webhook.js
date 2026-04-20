import admin from 'firebase-admin';
import { MercadoPagoConfig, Payment } from 'mercadopago';

// 1. Initialize Firebase Admin (Only once)
if (!admin.apps.length) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } catch (e) {
    console.error('Firebase Admin initialization error:', e);
  }
}

const db = admin.firestore();

// 2. Initialize Mercado Pago
const client = new MercadoPagoConfig({ 
  accessToken: process.env.MP_ACCESS_TOKEN || '' 
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method not allowed');
  }

  const { query } = req;
  const topic = query.topic || query.type;

  // We only care about payments
  if (topic === 'payment') {
    try {
      const paymentId = query.id || req.body?.data?.id;
      
      const payment = new Payment(client);
      const data = await payment.get({ id: paymentId });

      if (data.status === 'approved') {
        const userId = data.external_reference; // We passed this during preference creation
        const amount = data.transaction_amount;

        if (userId) {
          // Update Firestore: Add payment transaction and subtract from balance
          const userRef = db.collection('users').doc(userId);
          
          await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            if (userDoc.exists) {
              const currentBalance = userDoc.data().balance || 0;
              const newBalance = Math.max(0, currentBalance - amount);
              
              // 1. Add the payment transaction
              const txRef = db.collection('transactions').doc();
              t.set(txRef, {
                id: txRef.id,
                userId: userId,
                amount: amount,
                date: new Date().toISOString(),
                type: 'payment',
                method: 'Mercado Pago',
                mp_id: paymentId
              });

              // 2. Update user balance
              t.update(userRef, { balance: newBalance });
            }
          });
          
          console.log(`Payment approved and balance updated for user ${userId}`);
        }
      }
    } catch (error) {
      console.error('Webhook Error:', error);
      return res.status(500).send('Error processing webhook');
    }
  }

  res.status(200).send('OK');
}
