const axios = require('axios');
require('dotenv').config();

const PAYPAL_CLIENT = process.env.PAYPAL_CLIENT_ID;
const PAYPAL_SECRET = process.env.PAYPAL_CLIENT_SECRET;
const PAYPAL_API = process.env.PAYPAL_API;

async function getAccessToken() {
  const response = await axios.post(`${PAYPAL_API}/v1/oauth2/token`, 'grant_type=client_credentials', {
    headers: {
      'Authorization': 'Basic ' + Buffer.from(PAYPAL_CLIENT + ':' + PAYPAL_SECRET).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  });
  return response.data.access_token;
}

async function createOrder(amount) {
  console.log('paypal.createOrder called with amount:', amount, typeof amount);  // Key log!
  if (!amount || typeof amount !== 'string' || isNaN(parseFloat(amount))) {
    throw new Error(`Invalid amount: ${amount}`);
  }
  const accessToken = await getAccessToken();
  const response = await axios.post(`${PAYPAL_API}/v2/checkout/orders`, {
    intent: 'CAPTURE',
    purchase_units: [{
      amount: {
        currency_code: 'SGD',
        value: amount
      }
    }]
  }, {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    }
  });
  const data = response.data;
  if (response.status !== 201) {
    console.error('PayPal createOrder failed:', data);
    throw new Error(`PayPal API error: ${data.details?.[0]?.issue || response.status}`);
  }
  console.log('PayPal order created:', data.id);
  return data;
}


async function captureOrder(orderId) {
  const accessToken = await getAccessToken();
  const response = await axios.post(`${PAYPAL_API}/v2/checkout/orders/${orderId}/capture`, {}, {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    }
  });
  const data = response.data;
  console.log('PayPal captureOrder response:', data);
  return data;
}

module.exports = { createOrder, captureOrder };