require('dotenv').config();
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const multer = require('multer');
const paypal = require('./services/paypal');

const ProductsController = require('./controllers/productsController');
const UsersController = require('./controllers/usersController');
const CartController = require('./controllers/CartController');
const ProductModel = require('./models/product');
const netsQr = require('./services/nets');
const {checkAuthenticated,checkAdmin,loginMiddleware} = require('./middleware');

const app = express();

// Add JSON body parser middleware
app.use(express.json());

// Invoice page after PayPal payment
app.get('/invoice', checkAuthenticated, (req, res) => {
  // Optionally, you can fetch payment details from session or query params
  const cart = req.session.cart || [];
  const user = req.session.user;
  let total = 0;
  cart.forEach(item => total += item.price * item.quantity);
  // Optionally, you can clear the cart here if not already done
  // req.session.cart = [];
  // If you want to show PayPal payment details, you can pass them here
  const payment = req.session.payment || null;
  res.render('invoice', { cart, user, total, payment });
});

const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, 'public/images');
  },
  filename(req, file, cb) {
    cb(null, file.originalname);
  }
});
const upload = multer({ storage });

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'secret',
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 }
}));
app.use(flash());

app.get('/', (req, res) => res.render('index', { user: req.session.user }));

app.get('/inventory', checkAuthenticated, checkAdmin, (req, res) => ProductsController.list(req, res));
app.get('/shopping', checkAuthenticated, (req, res) => ProductsController.list(req, res));

app.get('/register', (req, res) => res.render('register', { messages: req.flash('error'), formData: req.flash('formData')[0] }));
app.post('/register', (req, res) => UsersController.add(req, res));

app.get('/users', checkAuthenticated, checkAdmin, (req, res) => UsersController.list(req, res));
app.get('/users/:id', checkAuthenticated, checkAdmin, (req, res) => UsersController.show(req, res));
app.post('/users/:id', checkAuthenticated, checkAdmin, (req, res) => UsersController.update(req, res));
app.get('/deleteUser/:id', checkAuthenticated, checkAdmin, (req, res) => UsersController.delete(req, res));

app.get('/login', (req, res) => res.render('login', { messages: req.flash('success'), errors: req.flash('error') }));
app.post('/login', loginMiddleware, (req, res) => res.redirect('/shopping'));

app.post('/add-to-cart/:id', checkAuthenticated, (req, res) => {
  const productId = req.params.id;
  ProductModel.getById(productId, (err, product) => {
    if (err || !product) {
      console.error('DB error or no product', err);
      req.flash('error', 'Product not found');
      return res.redirect('/shopping');
    }
    req.product = product;
    return CartController.addToCart(req, res);
  });
});

app.get('/cart', checkAuthenticated, (req, res) => CartController.viewCart(req, res));
app.post('/cart/update/:id', checkAuthenticated, (req, res) => CartController.update(req, res));
app.get('/cart/remove/:id', checkAuthenticated, (req, res) => CartController.remove(req, res));

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

app.get('/product/:id', checkAuthenticated, (req, res) => ProductsController.show(req, res));
app.get('/addProduct', checkAuthenticated, checkAdmin, (req, res) => res.render('addProduct', { user: req.session.user }));
app.post('/addProduct', checkAuthenticated, checkAdmin, upload.single('image'), (req, res) => ProductsController.add(req, res));
app.get('/updateProduct/:id', checkAuthenticated, checkAdmin, (req, res) => {
  const id = req.params.id;
  ProductModel.getById(id, (err, product) => {
    if (err) {
      req.flash('error', 'Server error');
      return res.redirect('/inventory');
    }
    if (!product) {
      req.flash('error', 'Product not found');
      return res.redirect('/inventory');
    }
    return res.render('updateProduct', { product, user: req.session.user });
  });
});
app.post('/updateProduct/:id', checkAuthenticated, checkAdmin, upload.single('image'), (req, res) => ProductsController.update(req, res));
app.get('/deleteProduct/:id', checkAuthenticated, checkAdmin, (req, res) => ProductsController.delete(req, res));

app.get('/checkout', checkAuthenticated, (req, res) => CartController.checkoutPage(req, res));
app.post('/checkout', checkAuthenticated, (req, res) => CartController.confirmCheckout(req, res));

// PayPal: Create Order
app.post('/api/paypal/create-order', async (req, res) => {
  console.log('Full req.body:', req.body);  // Add this – check server console
  try {
    const { amount } = req.body || {};
    if (!amount || isNaN(parseFloat(amount))) {
      console.error('Invalid amount:', amount);
      return res.status(400).json({ error: 'Invalid or missing amount' });
    }
    const order = await paypal.createOrder(amount);  // Pass string "123.45"
    res.json({ id: order.id });
  } catch (err) {
    console.error('PayPal createOrder error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PayPal: Capture Order
app.post('/api/paypal/capture-order', async (req, res) => {
  try {
    const { orderID } = req.body;
    const details = await paypal.captureOrder(orderID);
    // Store payment details in session for invoice page
    req.session.payment = details;
    res.json(details);
  } catch (err) {
    console.error('PayPal captureOrder error:', err);
    res.status(500).json({ error: 'Failed to capture PayPal order' });
  }
});


// NETS QR Payment Routes
app.post('/generateNETSQR', netsQr.generateQrCode);

app.get('/nets-qr/success', (req, res) => {
  res.render('netsTxnSuccessStatus', { message: 'Transaction Successful!' });
});

app.get('/nets-qr/fail', (req, res) => {
  res.render('netsTxnFailStatus', { message: 'Transaction Failed. Please try again.' });
});

// Server-Sent Events (SSE) endpoint for real-time payment status
app.get('/sse/payment-status/:txnRetrievalRef', async (req, res) => {
  const axios = require('axios');
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  const txnRetrievalRef = req.params.txnRetrievalRef;
  let pollCount = 0;
  const maxPolls = 60;
  let frontendTimeoutStatus = 0;

  const interval = setInterval(async () => {
    pollCount++;

    try {
      const response = await axios.post(
        'https://sandbox.nets.openapipaas.com/api/v1/common/payments/nets-qr/query',
        { txn_retrieval_ref: txnRetrievalRef, frontend_timeout_status: frontendTimeoutStatus },
        {
          headers: {
            'api-key': process.env.API_KEY,
            'project-id': process.env.PROJECT_ID,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('Polling response:', response.data);
      res.write(`data: ${JSON.stringify(response.data)}\n\n`);
    
      const resData = response.data.result.data;

      if (resData.response_code == "00" && resData.txn_status === 1) {
        res.write(`data: ${JSON.stringify({ success: true })}\n\n`);
        clearInterval(interval);
        res.end();
      } else if (frontendTimeoutStatus == 1 && resData && (resData.response_code !== "00" || resData.txn_status === 2)) {
        res.write(`data: ${JSON.stringify({ fail: true, ...resData })}\n\n`);
        clearInterval(interval);
        res.end();
      }
    } catch (err) {
      clearInterval(interval);
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }

    if (pollCount >= maxPolls) {
      clearInterval(interval);
      frontendTimeoutStatus = 1;
      res.write(`data: ${JSON.stringify({ fail: true, error: 'Timeout' })}\n\n`);
      res.end();
    }
  }, 5000);

  req.on('close', () => {
    clearInterval(interval);
  });
});


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

