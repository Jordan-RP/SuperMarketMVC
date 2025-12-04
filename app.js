require('dotenv').config();
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const multer = require('multer');

const ProductsController = require('./controllers/productsController');
const UsersController = require('./controllers/usersController');
const CartController = require('./controllers/CartController');
const ProductModel = require('./models/product');

const app = express();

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

const checkAuthenticated = (req, res, next) => {
  if (req.session && req.session.user) return next();
  req.flash('error', 'Please log in to view this resource');
  return res.redirect('/login');
};

const checkAdmin = (req, res, next) => {
  if (req.session && req.session.user && req.session.user.role === 'admin') return next();
  req.flash('error', 'Access denied');
  return res.redirect('/shopping');
};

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
app.post('/login', (req, res) => UsersController.login(req, res));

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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
