
const bcrypt = require('bcrypt');
const User = require('./models/user');

// ------------------------
// CHECK LOGGED IN
// ------------------------
const checkAuthenticated = (req, res, next) => {
  if (req.session && req.session.user) {
    return next();
  }
  if (req.flash) {
    req.flash('error', 'Please log in to view this resource');
  }
  return res.redirect('/login');
};

// ------------------------
// CHECK ADMIN
// ------------------------
const checkAdmin = (req, res, next) => {
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  if (req.flash) {
    req.flash('error', 'Access denied');
  }
  return res.redirect('/shopping');
};

// ------------------------
// LOGIN MIDDLEWARE
// ------------------------
const loginMiddleware = (req, res, next) => {
  const email = req.body.email.toLowerCase();
  const password = req.body.password;

  User.getByEmail(email, (err, user) => {
    if (err || !user) {
      req.flash('error', 'Invalid email or password');
      return res.redirect('/login');
    }

    // Compare hashed password
    bcrypt.compare(password, user.password, (err, isMatch) => {
      if (err || !isMatch) {
        req.flash('error', 'Invalid email or password');
        return res.redirect('/login');
      }

      req.session.user = user;
      return next();
    });
  });
};

module.exports = {
  checkAuthenticated,
  checkAdmin,
  loginMiddleware
};
