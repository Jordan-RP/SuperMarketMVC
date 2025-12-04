const pool = require('../db');

const Product = {
  getAll(callback) {
    pool.query('SELECT id, productName, quantity, price, image FROM products ORDER BY productName', (err, rows) => {
      if (err) return callback(err);
      return callback(null, rows);
    });
  },

  getById(id, callback) {
    pool.query('SELECT id, productName, quantity, price, image FROM products WHERE id = ?', [id], (err, rows) => {
      if (err) return callback(err);
      return callback(null, rows[0]);
    });
  },

  add(data, callback) {
    const sql = 'INSERT INTO products (productName, quantity, price, image) VALUES (?, ?, ?, ?)';
    const params = [data.productName, data.quantity, data.price, data.image || null];
    pool.query(sql, params, (err, result) => {
      if (err) return callback(err);
      return callback(null, result.insertId);
    });
  },

  update(id, data, callback) {
    const sql = 'UPDATE products SET productName = ?, quantity = ?, price = ?, image = ? WHERE id = ?';
    const params = [data.productName, data.quantity, data.price, data.image || null, id];
    pool.query(sql, params, (err) => {
      if (err) return callback(err);
      return callback(null);
    });
  },

  delete(id, callback) {
    pool.query('DELETE FROM products WHERE id = ?', [id], (err) => {
      if (err) return callback(err);
      return callback(null);
    });
  }
};

module.exports = Product;
