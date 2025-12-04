const Product = require('../models/product');

const ProductsController = {
  list(req, res) {
    Product.getAll((err, products) => {
      if (err) {
        console.error('Error fetching products', err);
        req.flash('error', 'Unable to load products');
        return res.redirect('/');
      }

      if (req.session.user && req.session.user.role === 'admin') {
        return res.render('inventory', { products, user: req.session.user });
      }

      return res.render('shopping', { products, user: req.session.user });
    });
  },

  show(req, res) {
    const id = req.params.id;
    Product.getById(id, (err, product) => {
      if (err) {
        console.error('Error fetching product', err);
        return res.status(500).send('Server error');
      }
      if (!product) return res.status(404).send('Product not found');
      return res.render('product', { product, user: req.session.user });
    });
  },

  add(req, res) {
    const payload = {
      productName: req.body.productName,
      quantity: parseInt(req.body.quantity, 10) || 0,
      price: parseFloat(req.body.price) || 0,
      image: req.file ? `/images/${req.file.filename}` : null
    };

    Product.add(payload, (err) => {
      if (err) {
        console.error('Error adding product', err);
        req.flash('error', 'Unable to add product');
        return res.redirect('/addProduct');
      }
      req.flash('success', 'Product added');
      return res.redirect('/inventory');
    });
  },

  update(req, res) {
    const id = req.params.id;
    const payload = {
      productName: req.body.productName,
      quantity: parseInt(req.body.quantity, 10) || 0,
      price: parseFloat(req.body.price) || 0,
      image: req.file ? `/images/${req.file.filename}` : req.body.currentImage || null
    };

    Product.update(id, payload, (err) => {
      if (err) {
        console.error('Error updating product', err);
        req.flash('error', 'Unable to update product');
        return res.redirect(`/updateProduct/${id}`);
      }
      req.flash('success', 'Product updated');
      return res.redirect('/inventory');
    });
  },

  delete(req, res) {
    const id = req.params.id;
    Product.delete(id, (err) => {
      if (err) {
        console.error('Error deleting product', err);
        req.flash('error', 'Unable to delete product');
      } else {
        req.flash('success', 'Product deleted');
      }
      return res.redirect('/inventory');
    });
  }
};

module.exports = ProductsController;
