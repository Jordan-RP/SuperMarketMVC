const pool = require('../db');

const User = {

  add(data, callback) {
    const sql = `
      INSERT INTO users (username, email, password, address, contact, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const params = [
      data.username,
      data.email.toLowerCase(),       // always lowercase
      data.password,
      data.address,
      data.contact,
      data.role || 'user'
    ];

    pool.query(sql, params, callback);
  },

  getByEmail(email, callback) {
    pool.query(
      'SELECT * FROM users WHERE email = ?',
      [email.toLowerCase()],          // normalize
      (err, rows) => callback(err, rows ? rows[0] : null)
    );
  },

  getById(id, callback) {
    pool.query(
      'SELECT id, username, email, address, contact, role FROM users WHERE id = ?',
      [id],
      (err, rows) => callback(err, rows ? rows[0] : null)
    );
  },

  list(callback) {
    pool.query(
      'SELECT id, username, email, address, contact, role FROM users ORDER BY username',
      callback
    );
  },

  update(id, data, callback) {
    const sql = `
      UPDATE users
      SET username = ?, email = ?, address = ?, contact = ?, role = ?
      WHERE id = ?
    `;
    const params = [
      data.username,
      data.email.toLowerCase(),
      data.address,
      data.contact,
      data.role,
      id
    ];

    pool.query(sql, params, callback);
  },

  delete(id, callback) {
    pool.query('DELETE FROM users WHERE id = ?', [id], callback);
  }
};

module.exports = User;
