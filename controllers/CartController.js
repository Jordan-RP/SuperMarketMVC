const CartController = {
  addToCart(req, res) {
    const product = req.product; // middleware could set this; if not, we will fetch inside route
    const quantity = parseInt(req.body.quantity, 10) || 1;

    if (!req.session.cart) req.session.cart = [];

    const existing = req.session.cart.find(i => parseInt(i.id, 10) === parseInt(product.id, 10));
    if (existing) {
      existing.quantity += quantity;
    } else {
      req.session.cart.push({
        id: product.id,
        productName: product.productName,
        price: product.price,
        quantity,
        image: product.image
      });
    }
    return res.redirect('/cart');
  },

  viewCart(req, res) {
    const cart = req.session.cart || [];
    return res.render('cart', { cart, user: req.session.user, PAYPAL_CLIENT_ID: process.env.PAYPAL_CLIENT_ID });
  },

  update(req, res) {
    const itemId = parseInt(req.params.id, 10);
    const newQty = parseInt(req.body.quantity, 10) || 0;
    if (!req.session.cart) req.session.cart = [];
    const item = req.session.cart.find(i => parseInt(i.id, 10) === itemId);
    if (item) {
      if (newQty <= 0) req.session.cart = req.session.cart.filter(i => parseInt(i.id, 10) !== itemId);
      else item.quantity = newQty;
    }
    return res.redirect('/cart');
  },

  remove(req, res) {
    const itemId = parseInt(req.params.id, 10);
    if (!req.session.cart) req.session.cart = [];
    req.session.cart = req.session.cart.filter(i => parseInt(i.id, 10) !== itemId);
    return res.redirect('/cart');
  },

  checkoutPage(req, res) {
    const cart = req.session.cart || [];
    if (cart.length === 0) {
      req.flash('error', 'Your cart is empty.');
      return res.redirect('/cart');
    }
    let total = 0;
    cart.forEach(item => total += item.price * item.quantity);
    return res.render('checkout', {
      cart,
      user: req.session.user,
      total,
      PAYPAL_CLIENT_ID: process.env.PAYPAL_CLIENT_ID
    });
  },

  confirmCheckout(req, res) {
    const cart = req.session.cart || [];
    if (cart.length === 0) {
      req.flash('error', 'Your cart is empty.');
      return res.redirect('/cart');
    }
    let total = 0;
    cart.forEach(item => total += item.price * item.quantity);

    // Optionally insert into orders table here

    req.session.cart = [];
    req.flash('success', 'Purchase complete. Thank you.');
    return res.render('invoice', { cart, user: req.session.user, total });
  }
};

module.exports = CartController;
