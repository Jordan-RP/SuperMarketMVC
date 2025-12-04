const pool = require('../db');

const CartModel = {

    getCartByUserId: function(user_id, callback) {
        pool.query(
            `SELECT oi.id AS order_item_id, p.id AS product_id, p.productName, p.price, oi.quantity
             FROM order_items oi
             JOIN orders o ON oi.order_id = o.id
             JOIN products p ON oi.product_id = p.id
             WHERE o.user_id = ? AND o.status = 'pending'`,
            [user_id],
            (err, results) => {
                if (err) return callback(err);
                callback(null, results);
            }
        );
    },

    addItem: function(user_id, product_id, quantity, callback) {
        pool.query(`SELECT * FROM orders WHERE user_id = ? AND status = 'pending'`, [user_id], (err, orders) => {
            if (err) return callback(err);

            let order_id;
            const continueAdd = () => {
                pool.query(
                    `SELECT * FROM order_items WHERE order_id = ? AND product_id = ?`,
                    [order_id, product_id],
                    (err, existing) => {
                        if (err) return callback(err);
                        if (existing.length > 0) {
                            pool.query(
                                `UPDATE order_items SET quantity = quantity + ? WHERE order_id = ? AND product_id = ?`,
                                [quantity, order_id, product_id],
                                callback
                            );
                        } else {
                            pool.query(
                                `INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, (SELECT price FROM products WHERE id = ?))`,
                                [order_id, product_id, quantity, product_id],
                                callback
                            );
                        }
                    }
                );
            };

            if (orders.length > 0) {
                order_id = orders[0].id;
                continueAdd();
            } else {
                pool.query(`INSERT INTO orders (user_id, order_date, total, status) VALUES (?, NOW(), 0, 'pending')`, [user_id], (err, result) => {
                    if (err) return callback(err);
                    order_id = result.insertId;
                    continueAdd();
                });
            }
        });
    },

    removeItem: function(order_item_id, callback) {
        pool.query(`DELETE FROM order_items WHERE id = ?`, [order_item_id], callback);
    },

    updateItem: function(order_item_id, quantity, callback) {
        pool.query(`UPDATE order_items SET quantity = ? WHERE id = ?`, [quantity, order_item_id], callback);
    }

};

module.exports = CartModel;
