const User = require('../models/user');
const bcrypt = require('bcrypt');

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

    email = email.toLowerCase();

    // Hash the password before saving
    bcrypt.hash(password, 10, (err, hashedPassword) => {
      if (err) {
        req.flash('error', 'Error processing password');
        req.flash('formData', req.body);
        return res.redirect('/register');
      }

      const payload = {
        username,
        email,
        password: hashedPassword,
        address,
        contact,
        role: 'user'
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
      if (!user) {
        return res.status(404).send('User not found');
      }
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
      email: req.body.email.toLowerCase(),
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
  // LOGIN (middleware handles auth)
  // ------------------------
  

};

module.exports = UsersController;
