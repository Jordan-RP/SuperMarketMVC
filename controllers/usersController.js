const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../models/user');

const saltRounds = 10;

const UsersController = {

  // ------------------------
  // REGISTER
  // ------------------------
  add(req, res) {
    let { username, email, password, address, contact } = req.body;

    if (!username || !email || !password || !address || !contact) {
      req.flash('error', 'All fields are required');
      req.flash('formData', req.body);
      return res.redirect('/register');
    }

    // ALWAYS lowercase email
    email = email.toLowerCase();

    bcrypt.hash(password, saltRounds, (err, hashed) => {
      if (err) {
        console.error('bcrypt error', err);
        req.flash('error', 'Server error');
        return res.redirect('/register');
      }

      const payload = {
        username,
        email,
        password: hashed,
        address,
        contact,
        role: 'user'  // force user role only
      };

      User.add(payload, (err) => {
        if (err) {
          console.error('DB error creating user', err);
          req.flash('error', 'Unable to create user');
          req.flash('formData', req.body);
          return res.redirect('/register');
        }

        req.flash('success', 'Registration successful. Please login.');
        return res.redirect('/login');
      });
    });
  },

  // ------------------------
  // LIST USERS (admin)
  // ------------------------
  list(req, res) {
    User.list((err, users) => {
      if (err) {
        console.error('Error listing users', err);
        req.flash('error', 'Unable to load users');
        return res.redirect('/inventory');
      }
      return res.render('users', { users, user: req.session.user });
    });
  },

  // ------------------------
  // SHOW USER
  // ------------------------
  show(req, res) {
    const id = req.params.id;
    User.getById(id, (err, user) => {
      if (err) {
        console.error('Error fetching user', err);
        return res.status(500).send('Server error');
      }
      if (!user) return res.status(404).send('User not found');
      return res.render('user', { user, current: req.session.user });
    });
  },

  // ------------------------
  // UPDATE USER
  // ------------------------
  update(req, res) {
    const id = req.params.id;

    const payload = {
      username: req.body.username,
      email: req.body.email.toLowerCase(),   // normalize
      address: req.body.address,
      contact: req.body.contact,
      role: req.body.role || 'user'
    };

    User.update(id, payload, (err) => {
      if (err) {
        console.error('Error updating user', err);
        req.flash('error', 'Unable to update user');
        return res.redirect('/users');
      }
      req.flash('success', 'User updated');
      return res.redirect('/users');
    });
  },

  // ------------------------
  // DELETE USER
  // ------------------------
  delete(req, res) {
    const id = req.params.id;
    User.delete(id, (err) => {
      if (err) {
        console.error('Error deleting user', err);
        req.flash('error', 'Unable to delete user');
      } else {
        req.flash('success', 'User deleted');
      }
      return res.redirect('/users');
    });
  },

  // ------------------------
  // LOGIN
  // ------------------------
  login(req, res) {
    if (!req.body.email || !req.body.password) {
      req.flash('error', 'All fields are required.');
      return res.redirect('/login');
    }

    const email = req.body.email.toLowerCase();
    const password = req.body.password;

    User.getByEmail(email, (err, user) => {
      if (err) {
        console.error('DB error on login', err);
        req.flash('error', 'Server error');
        return res.redirect('/login');
      }

      if (!user) {
        req.flash('error', 'Invalid email or password.');
        return res.redirect('/login');
      }

      // Compare using bcrypt
      bcrypt.compare(password, user.password, (bcryptErr, match) => {
        if (bcryptErr) {
          console.error('bcrypt compare error', bcryptErr);
          req.flash('error', 'Server error');
          return res.redirect('/login');
        }

        if (match) {
          req.session.user = user;
          req.flash('success', 'Login successful');
          return user.role === 'admin'
            ? res.redirect('/inventory')
            : res.redirect('/shopping');
        }

        // --- Support old SHA1 hashes ---
        const sha1 = crypto.createHash('sha1').update(password).digest('hex');

        if (user.password === sha1) {
          bcrypt.hash(password, saltRounds, (errHash, newHash) => {
            if (!errHash) {
              const pool = require('../db');
              pool.query('UPDATE users SET password = ? WHERE id = ?', [newHash, user.id], (upErr) => {
                if (upErr) console.error('Error updating legacy password', upErr);

                user.password = newHash;
                req.session.user = user;
                req.flash('success', 'Login successful');

                return user.role === 'admin'
                  ? res.redirect('/inventory')
                  : res.redirect('/shopping');
              });
            } else {
              req.flash('error', 'Server error');
              return res.redirect('/login');
            }
          });
        } else {
          req.flash('error', 'Invalid email or password.');
          return res.redirect('/login');
        }
      });
    });
  }
};

module.exports = UsersController;
