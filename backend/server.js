const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();

app.use(express.json());
app.use(cors());

// ==================== CONFIG & HELPERS ====================

const DB_NAME = process.env.DB_NAME || 'FigurinesDB';
const BASE_URL = process.env.BASE_URL || 'https://mern.rgod.me';
const MIN_PASSWORD_LENGTH = 8;
const RESET_MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isStr = (v) => typeof v === 'string';
const allStrings = (...vals) => vals.every(isStr);
const normalizeEmail = (v) => v.trim().toLowerCase();
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Brevo SMTP transporter (host/port can be overridden, e.g. EMAIL_PORT=2525)
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp-relay.brevo.com',
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false,
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Sends an email and never throws. Returns true if sent (or skipped in tests).
async function sendMailSafe(options) {
  if (process.env.NODE_ENV === "test") return true;
  try {
    const rawFrom = process.env.EMAIL_FROM || process.env.EMAIL_USER || "";
    const match = rawFrom.match(/<([^>]+)>/);
    const senderEmail = match ? match[1] : rawFrom.trim();
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: "Secret Shop" },
        to: [{ email: options.to }],
        subject: options.subject,
        htmlContent: options.html
      })
    });
    if (!res.ok) {
      console.error("Brevo API failed:", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("Email send failed:", err.message);
    return false;
  }
}

function sendVerificationEmail({ email, firstName }, token) {
  const verifyUrl = `${BASE_URL}/api/verify-email?token=${token}`;
  return sendMailSafe({
    to: email,
    subject: 'Verify your Secret Shop account',
    html: `
      <h2>Welcome, ${escapeHtml(firstName)}!</h2>
      <p>Click the link below to verify your email address before logging in:</p>
      <p><a href="${verifyUrl}">Verify My Email</a></p>
    `
  });
}

// Ensure uploads directory exists and serve uploaded PNGs statically
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, "/var/www/cards/images"),
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname) || '.png'}`);
  }
});
const upload = multer({ storage });

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('Mongoose connected to MongoDB Atlas'))
  .catch(err => console.error('Mongoose Connection Error:', err));

const client = new MongoClient(process.env.MONGO_URI);
client.connect()
  .then(() => console.log(`MongoClient connected to MongoDB Atlas: ${DB_NAME}`))
  .catch(err => console.error('MongoClient Connection Error:', err));

// Helper to normalize older DB records so frontend always gets imageUrl & stock
function normalizeFigure(doc) {
  return {
    ...doc,
    imageUrl: doc.imageUrl || doc.image || '',
    stock: doc.stock !== undefined ? Number(doc.stock) : 1
  };
}

// ==================== AUTH ROUTES ====================

app.post('/api/register', async (req, res) => {
  try {
    const { username, password, firstName, lastName, email } = req.body || {};
    const requiredMsg = 'All fields (username, password, firstName, lastName, email) are required';

    if (!allStrings(username, password, firstName, lastName, email)) {
      return res.status(400).json({ error: requiredMsg });
    }

    const cleanUsername = username.trim();
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = normalizeEmail(email);

    if (!cleanUsername || !cleanFirst || !cleanLast || !cleanEmail || !password) {
      return res.status(400).json({ error: requiredMsg });
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const db = client.db(DB_NAME);
    const existingUser = await db.collection('users').findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }]
    });
    if (existingUser) {
      return res.status(400).json({ error: 'Username or email is already taken' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const newUser = {
      username: cleanUsername,
      password: hashedPassword,
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      isVerified: false,
      verificationToken,
      verificationSentAt: Date.now()
    };

    const result = await db.collection('users').insertOne(newUser);

    // A failed email must not turn a successful registration into a 500.
    const emailSent = await sendVerificationEmail(newUser, verificationToken);

    res.status(201).json({
      id: result.insertedId,
      username: cleanUsername,
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      emailSent,
      message: emailSent
        ? 'User registered. Please check your email to verify your account.'
        : 'User registered, but the verification email could not be sent. Use "resend verification" to try again.'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

app.get('/api/verify-email', async (req, res) => {
  try {
    const { token } = req.query;
    if (!isStr(token) || !token) {
      return res.status(400).send('<h1>Invalid verification link.</h1>');
    }

    const db = client.db(DB_NAME);
    const user = await db.collection('users').findOne({ verificationToken: token });
    if (!user) {
      return res.status(400).send(
        '<h1>This verification link is invalid or was already used.</h1><p>If you already verified, just log in. Otherwise request a new link from the app.</p>'
      );
    }

    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { isVerified: true }, $unset: { verificationToken: '', verificationSentAt: '' } }
    );

    res.status(200).send(`
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 40px;">
          <h1>Email Verified!</h1>
          <p>Your account is now active. You can return to the app and log in.</p>
          <a href="${BASE_URL}">Go to Login</a>
        </body>
      </html>
    `);
  } catch (err) {
    console.error(err);
    res.status(500).send('<h1>Server error during verification.</h1>');
  }
});

app.post('/api/resend-verification', async (req, res) => {
  const generic = { message: 'If that account exists and is unverified, a new verification email has been sent.' };
  try {
    const { email } = req.body || {};
    if (!isStr(email) || !email.trim()) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const db = client.db(DB_NAME);
    const user = await db.collection('users').findOne({ email: normalizeEmail(email) });

    if (user && user.isVerified === false) {
      const last = user.verificationSentAt || 0;
      if (Date.now() - last >= RESEND_COOLDOWN_MS) {
        const verificationToken = crypto.randomBytes(32).toString('hex');
        await db.collection('users').updateOne(
          { _id: user._id },
          { $set: { verificationToken, verificationSentAt: Date.now() } }
        );
        await sendVerificationEmail(user, verificationToken);
      }
    }

    res.status(200).json(generic);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error resending verification email' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!isStr(username) || !isStr(password) || !username.trim() || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const db = client.db(DB_NAME);
    const user = await db.collection('users').findOne({ username: username.trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check the password first so unverified usernames can't be probed.
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Older accounts with no isVerified field are allowed in.
    if (user.isVerified === false) {
      return res.status(403).json({ error: 'Please verify your email before logging in.' });
    }

    res.status(200).json({
      id: user._id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role || 'user',
      error: ''
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

app.post('/api/forgot-password', async (req, res) => {
  const generic = { message: 'If that email exists, a reset code has been sent.' };
  try {
    const { email } = req.body || {};
    if (!isStr(email) || !email.trim()) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const db = client.db(DB_NAME);
    const user = await db.collection('users').findOne({ email: normalizeEmail(email) });

    if (user) {
      const resetCode = crypto.randomInt(100000, 1000000).toString();
      const resetCodeExpires = Date.now() + 15 * 60 * 1000;

      await db.collection('users').updateOne(
        { _id: user._id },
        { $set: { resetCode, resetCodeExpires, resetAttempts: 0 } }
      );

      await sendMailSafe({
        to: user.email,
        subject: 'Your Secret Shop Password Reset Code',
        html: `
          <h2>Password Reset</h2>
          <p>Your 6-digit password reset code is: <strong>${resetCode}</strong></p>
          <p>This code expires in 15 minutes.</p>
        `
      });
    }

    // Same answer whether or not the email exists, and whether or not sending worked.
    res.status(200).json(generic);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error sending reset email' });
  }
});

app.post('/api/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body || {};
    if (!allStrings(email, code, newPassword) || !email.trim() || !code || !newPassword) {
      return res.status(400).json({ error: 'Email, reset code, and new password are required' });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const db = client.db(DB_NAME);
    const user = await db.collection('users').findOne({ email: normalizeEmail(email) });

    const invalid =
      !user ||
      !user.resetCode ||
      !user.resetCodeExpires ||
      user.resetCodeExpires < Date.now() ||
      (user.resetAttempts || 0) >= RESET_MAX_ATTEMPTS;

    if (invalid) {
      return res.status(400).json({ error: 'Invalid or expired reset code' });
    }

    if (user.resetCode !== code.trim()) {
      await db.collection('users').updateOne({ _id: user._id }, { $inc: { resetAttempts: 1 } });
      return res.status(400).json({ error: 'Invalid or expired reset code' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Getting the code by email proves ownership, so the account is also marked verified.
    await db.collection('users').updateOne(
      { _id: user._id },
      {
        $set: { password: hashedPassword, isVerified: true },
        $unset: { resetCode: '', resetCodeExpires: '', resetAttempts: '', verificationToken: '', verificationSentAt: '' }
      }
    );

    res.status(200).json({ message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error resetting password' });
  }
});

// ==================== FIGURE CATALOG ROUTES ====================

app.get('/api/figures', async (req, res) => {
  try {
    const { search, category } = req.query;
    const filter = {};

    if (isStr(search) && search.trim() !== '') {
      const pattern = escapeRegex(search.trim());
      filter.$or = [
        { name: { $regex: pattern, $options: 'i' } },
        { manufacturer: { $regex: pattern, $options: 'i' } }
      ];
    }

    if (isStr(category) && category !== 'All') {
      filter.category = category;
    }

    const db = client.db(DB_NAME);
    const figures = await db.collection('figurines').find(filter).toArray();
    res.status(200).json(figures.map(normalizeFigure));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching figurines' });
  }
});

// POST /api/figures (Supports multipart FormData PNG upload AND raw JSON payloads)
app.post('/api/figures', upload.single('image'), async (req, res) => {
  try {
    const { name, manufacturer, price, category, stock, userId, description, sellerUsername } = req.body;
    const imageUrl = req.file
      ? `https://mern.rgod.me/images/${req.file.filename}`
      : (req.body.imageUrl || req.body.image || '');

    if (!name || !manufacturer || price === undefined || !category) {
      return res.status(400).json({ error: 'All fields (name, manufacturer, price, category, image) are required' });
    }
    if (!allStrings(name, manufacturer, category)) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const newFig = {
      name,
      manufacturer,
      price: Number(price),
      category,
      imageUrl,
      image: imageUrl,
      stock: stock !== undefined ? Number(stock) : 1,
      ...(isStr(description) && description ? { description } : {}),
      ...(isStr(userId) && userId ? { userId } : {}),
      ...(isStr(sellerUsername) && sellerUsername ? { sellerUsername } : {})
    };

    const db = client.db(DB_NAME);
    const result = await db.collection('figurines').insertOne(newFig);
    res.status(201).json(normalizeFigure({ _id: result.insertedId, ...newFig }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during figurine add' });
  }
});

// Legacy alias kept so /api/addfig tests continue working
app.post('/api/addfig', async (req, res) => {
  try {
    const { name, description, category, image, imageUrl, manufacturer, price, stock } = req.body || {};
    const resolvedImage = imageUrl || image;

    if (!name || !category || !resolvedImage || !manufacturer || price === undefined) {
      return res.status(400).json({ error: 'All fields (name, category, image, manufacturer, price) are required' });
    }
    if (!allStrings(name, category, resolvedImage, manufacturer)) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const newFig = {
      name,
      description: isStr(description) ? description : '',
      category,
      image: resolvedImage,
      imageUrl: resolvedImage,
      manufacturer,
      price: Number(price),
      stock: stock !== undefined ? Number(stock) : 1
    };

    const db = client.db(DB_NAME);
    const result = await db.collection('figurines').insertOne(newFig);
    res.status(201).json({ id: result.insertedId, message: 'Figurine added successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during figurine add' });
  }
});

// ==================== SHOPPING CART ROUTES ====================

async function buildPopulatedCart(db, userId) {
  const cart = await db.collection('carts').findOne({ userId });
  if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
    return [];
  }

  const populated = [];
  for (const item of cart.items) {
    if (!ObjectId.isValid(item.figureId)) continue;
    const fig = await db.collection('figurines').findOne({ _id: new ObjectId(item.figureId) });
    if (fig) {
      populated.push({
        figure: normalizeFigure(fig),
        quantity: item.quantity
      });
    }
  }
  return populated;
}

app.get('/api/cart/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const db = client.db(DB_NAME);
    const items = await buildPopulatedCart(db, userId);
    res.status(200).json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching cart' });
  }
});

app.post('/api/cart/add', async (req, res) => {
  try {
    const { userId, figureId } = req.body || {};
    if (!userId || !figureId || !allStrings(userId, figureId)) {
      return res.status(400).json({ error: 'userId and figureId are required' });
    }
    if (!ObjectId.isValid(figureId)) {
      return res.status(400).json({ error: 'Invalid figureId' });
    }

    const db = client.db(DB_NAME);
    const figure = await db.collection('figurines').findOne({ _id: new ObjectId(figureId) });
    if (!figure) {
      return res.status(404).json({ error: 'Figurine not found' });
    }

    const currentStock = figure.stock !== undefined ? Number(figure.stock) : 1;
    if (currentStock <= 0) {
      return res.status(400).json({ error: 'This figure is out of stock' });
    }

    await db.collection('figurines').updateOne(
      { _id: new ObjectId(figureId) },
      { $set: { stock: currentStock - 1 } }
    );

    const cart = await db.collection('carts').findOne({ userId });
    if (!cart) {
      await db.collection('carts').insertOne({
        userId,
        items: [{ figureId, quantity: 1 }]
      });
    } else {
      const existingIndex = cart.items.findIndex(i => i.figureId === figureId);
      if (existingIndex > -1) {
        cart.items[existingIndex].quantity += 1;
      } else {
        cart.items.push({ figureId, quantity: 1 });
      }
      await db.collection('carts').updateOne(
        { userId },
        { $set: { items: cart.items } }
      );
    }

    const updatedCart = await buildPopulatedCart(db, userId);
    res.status(200).json(updatedCart);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error adding to cart' });
  }
});

app.post('/api/cart/remove', async (req, res) => {
  try {
    const { userId, figureId } = req.body || {};
    if (!userId || !figureId || !allStrings(userId, figureId)) {
      return res.status(400).json({ error: 'userId and figureId are required' });
    }

    const db = client.db(DB_NAME);
    const cart = await db.collection('carts').findOne({ userId });
    if (!cart) {
      return res.status(200).json([]);
    }

    const removedItem = cart.items.find(i => i.figureId === figureId);
    const remainingItems = cart.items.filter(i => i.figureId !== figureId);

    await db.collection('carts').updateOne(
      { userId },
      { $set: { items: remainingItems } }
    );

    if (removedItem && ObjectId.isValid(figureId)) {
      await db.collection('figurines').updateOne(
        { _id: new ObjectId(figureId) },
        { $inc: { stock: removedItem.quantity } }
      );
    }

    const updatedCart = await buildPopulatedCart(db, userId);
    res.status(200).json(updatedCart);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error removing from cart' });
  }
});

app.post('/api/cart/checkout', async (req, res) => {
  try {
    const { userId, paymentMethodId } = req.body || {};
    if (!userId || !isStr(userId)) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const db = client.db(DB_NAME);

    // Require an active/registered payment method
    let buyer = null;
    if (AdminObjectId.isValid(userId)) {
      buyer = await db.collection("users").findOne({ _id: new AdminObjectId(userId) });
    }
    const methods = Array.isArray(buyer?.paymentMethods) ? buyer.paymentMethods : [];
    if (methods.length === 0) {
      return res.status(400).json({
        error: 'A registered payment method is required. Please add a card in your Profile first.'
      });
    }
    const chosenCard = methods.find((c) => c.id === paymentMethodId) || methods[0];

    const cart = await db.collection('carts').findOne({ userId });
    const cartItems = Array.isArray(cart?.items) ? cart.items : [];

    let subtotal = 0;
    let merchantFee = 0;
    let total = 0;

    if (cartItems.length > 0) {
      const buyerUsername = buyer?.username || "Collector";
      const orderItems = [];

      for (const item of cartItems) {
        const rawId = item.figureId || item.figure?._id || item._id;
        const fig = rawId && AdminObjectId.isValid(String(rawId))
          ? await db.collection("figurines").findOne({ _id: new AdminObjectId(String(rawId)) })
          : null;
        const qty = Number(item.quantity) || 1;
        const unitPrice = Number(fig?.price ?? item.price ?? 0);
        subtotal += unitPrice * qty;
        orderItems.push({
          figureId: String(rawId || ""),
          name: fig?.name || item.name || "Figure",
          price: unitPrice,
          quantity: qty,
          imageUrl: fig?.imageUrl || item.imageUrl || "",
          sellerId: fig?.userId ? String(fig.userId) : "vault",
          sellerUsername: fig?.sellerUsername || "Secret Shop Vault"
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      merchantFee = Number((subtotal * 0.15).toFixed(2));
      total = Number((subtotal + merchantFee).toFixed(2));

      await db.collection("orders").insertOne({
        buyerId: String(userId),
        buyerUsername,
        items: orderItems,
        subtotal,
        merchantFee,
        total,
        paymentMethod: { brand: chosenCard.brand, last4: chosenCard.last4 },
        createdAt: new Date().toISOString()
      });

      // Remove listings whose last unit was just purchased
      for (const item of orderItems) {
        if (item.figureId && AdminObjectId.isValid(item.figureId)) {
          await db.collection("figurines").deleteOne({
            _id: new AdminObjectId(item.figureId),
            stock: { $lte: 0 }
          });
        }
      }
    }

    await db.collection('carts').updateOne(
      { userId },
      { $set: { items: [] } },
      { upsert: true }
    );

    res.status(200).json({
      message: 'Purchase completed! Thank you for shopping at Secret Shop.',
      subtotal,
      merchantFee,
      total
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during checkout' });
  }
});

const PORT = process.env.PORT || 5000;

// === ADMIN ROUTES ===
const { ObjectId: AdminObjectId } = require("mongodb");

async function requireAdmin(req, res, next) {
  try {
    const adminId = req.headers["x-admin-id"];
    if (!adminId || !AdminObjectId.isValid(adminId)) {
      return res.status(403).json({ error: "Admin access required" });
    }
    const db = client.db(DB_NAME);
    const adminUser = await db.collection("users").findOne({ _id: new AdminObjectId(adminId) });
    if (!adminUser || (adminUser.role !== "admin" && adminUser.username !== "admin")) {
      return res.status(403).json({ error: "Admin access required" });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Admin verification failed" });
  }
}

app.get("/api/admin/users", requireAdmin, async (_req, res) => {
  try {
    const db = client.db(DB_NAME);
    const users = await db.collection("users")
      .find({}, { projection: { password: 0, resetCode: 0 } })
      .toArray();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: "Failed to load users" });
  }
});

app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
  try {
    if (!AdminObjectId.isValid(req.params.id)) return res.status(400).json({ error: "Invalid user id" });
    const db = client.db(DB_NAME);
    await db.collection("users").deleteOne({ _id: new AdminObjectId(req.params.id) });
    res.json({ message: "User deleted" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete user" });
  }
});

app.put("/api/admin/users/:id/password", requireAdmin, async (req, res) => {
  try {
    const { newPassword } = req.body || {};
    if (!AdminObjectId.isValid(req.params.id) || !newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: "Valid user id and password (min 4 chars) required" });
    }
    const db = client.db(DB_NAME);
    const hash = await bcrypt.hash(newPassword, 10);
    await db.collection("users").updateOne(
      { _id: new AdminObjectId(req.params.id) },
      { $set: { password: hash } }
    );
    res.json({ message: "Password updated" });
  } catch (err) {
    res.status(500).json({ error: "Failed to update password" });
  }
});

app.delete("/api/admin/figures/:id", requireAdmin, async (req, res) => {
  try {
    if (!AdminObjectId.isValid(req.params.id)) return res.status(400).json({ error: "Invalid figure id" });
    const db = client.db(DB_NAME);
    await db.collection("figurines").deleteOne({ _id: new AdminObjectId(req.params.id) });
    res.json({ message: "Figure deleted" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete figure" });
  }
});
// === END ADMIN ROUTES ===

// === MARKETPLACE & PROFILE ROUTES ===
app.delete("/api/figures/:id", async (req, res) => {
  try {
    const requesterId = req.headers["x-user-id"] || req.headers["x-admin-id"];
    if (!requesterId || !AdminObjectId.isValid(requesterId) || !AdminObjectId.isValid(req.params.id)) {
      return res.status(403).json({ error: "Not authorized" });
    }
    const db = client.db(DB_NAME);
    const [user, fig] = await Promise.all([
      db.collection("users").findOne({ _id: new AdminObjectId(requesterId) }),
      db.collection("figurines").findOne({ _id: new AdminObjectId(req.params.id) })
    ]);
    if (!fig) return res.status(404).json({ error: "Figure not found" });
    const isAdmin = user && (user.role === "admin" || user.username === "admin");
    const isOwner = fig.userId && String(fig.userId) === String(requesterId);
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: "You can only delete your own listings" });
    }
    await db.collection("figurines").deleteOne({ _id: fig._id });
    res.json({ message: "Listing deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete listing" });
  }
});

app.get("/api/orders/:userId", async (req, res) => {
  try {
    const uid = String(req.params.userId);
    const db = client.db(DB_NAME);
    const purchases = await db.collection("orders")
      .find({ buyerId: uid })
      .sort({ createdAt: -1 })
      .toArray();

    const sellerOrders = await db.collection("orders")
      .find({ "items.sellerId": uid })
      .sort({ createdAt: -1 })
      .toArray();

    const sales = [];
    for (const order of sellerOrders) {
      for (const item of order.items || []) {
        if (String(item.sellerId) === uid) {
          sales.push({
            orderId: order._id,
            buyerUsername: order.buyerUsername || "Collector",
            createdAt: order.createdAt,
            ...item
          });
        }
      }
    }
    res.json({ purchases, sales });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load order history" });
  }
});

app.put("/api/change-password", async (req, res) => {
  try {
    const { userId, currentPassword, newPassword } = req.body || {};
    if (!userId || !AdminObjectId.isValid(userId) || !currentPassword || !newPassword) {
      return res.status(400).json({ error: "All fields are required" });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ error: "New password must be at least 4 characters" });
    }
    const db = client.db(DB_NAME);
    const user = await db.collection("users").findOne({ _id: new AdminObjectId(userId) });
    if (!user) return res.status(404).json({ error: "User not found" });

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) return res.status(401).json({ error: "Current password is incorrect" });

    const hash = await bcrypt.hash(newPassword, 10);
    await db.collection("users").updateOne({ _id: user._id }, { $set: { password: hash } });
    res.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update password" });
  }
});

app.post("/api/support", async (req, res) => {
  try {
    const { userId, username, email, topic, message } = req.body || {};
    if (!topic || !message || !String(message).trim()) {
      return res.status(400).json({ error: "Topic and message are required" });
    }
    const db = client.db(DB_NAME);

    // Look up the user in MongoDB so we always have their real email & name
    let resolvedEmail = email || "";
    let resolvedName = username || "Guest";
    if (userId && AdminObjectId.isValid(userId)) {
      const u = await db.collection("users").findOne({ _id: new AdminObjectId(userId) });
      if (u) {
        if (!resolvedEmail && u.email) resolvedEmail = u.email;
        if (u.username) resolvedName = u.username;
      }
    } else if (username) {
      const u = await db.collection("users").findOne({ username });
      if (u && !resolvedEmail && u.email) resolvedEmail = u.email;
    }

    const cleanMsg = String(message).trim();
    const now = new Date();
    const ticketDoc = await db.collection("support_tickets").insertOne({
      userId: userId || "",
      username: resolvedName,
      email: resolvedEmail,
      topic,
      message: cleanMsg,
      createdAt: now.toISOString()
    });

    const ticketId = String(ticketDoc.insertedId).slice(-6).toUpperCase();
    const supportTo = "merng38proj@gmail.com";
    const safeMsg = cleanMsg.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>");

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #f8f9fa; padding: 24px;">
        <div style="background: #14121f; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0; border-bottom: 3px solid #f4b942;">
          <h2 style="margin: 0; font-size: 20px; color: #f4b942;">Secret Shop Support</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: #b8b5c6;">New Support Ticket #${ticketId}</p>
        </div>
        <div style="background: #ffffff; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb; border-top: none;">
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
            <tr>
              <td style="padding: 8px 0; color: #6b7280; width: 110px;"><strong>Topic</strong></td>
              <td style="padding: 8px 0; color: #111827;"><span style="background: #fef3c7; color: #92400e; padding: 3px 8px; border-radius: 6px; font-weight: 600;">${topic}</span></td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>User</strong></td>
              <td style="padding: 8px 0; color: #111827;">@${resolvedName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Reply Email</strong></td>
              <td style="padding: 8px 0; color: #111827;">${resolvedEmail ? `<a href="mailto:${resolvedEmail}" style="color: #2563eb;">${resolvedEmail}</a>` : "Not provided"}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Submitted</strong></td>
              <td style="padding: 8px 0; color: #111827;">${now.toUTCString()}</td>
            </tr>
          </table>
          <div style="background: #f9fafb; border-left: 4px solid #f4b942; padding: 14px 16px; border-radius: 6px; color: #1f2937; font-size: 14px; line-height: 1.6;">
            ${safeMsg}
          </div>
        </div>
      </div>
    `;

    if (typeof sendMailSafe === "function") {
      await sendMailSafe({
        to: supportTo,
        subject: `[Secret Shop #${ticketId}] ${topic} — @${resolvedName}`,
        html
      });
    }
    res.json({ message: "Support request sent! Our team will follow up shortly." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send support request" });
  }
});

// === END MARKETPLACE & PROFILE ROUTES ===

// === PAYMENT METHODS ROUTES ===
app.get("/api/payment-methods/:userId", async (req, res) => {
  try {
    const uid = req.params.userId;
    if (!AdminObjectId.isValid(uid)) return res.json([]);
    const db = client.db(DB_NAME);
    const user = await db.collection("users").findOne({ _id: new AdminObjectId(uid) });
    res.json(Array.isArray(user?.paymentMethods) ? user.paymentMethods : []);
  } catch (err) {
    res.status(500).json({ error: "Failed to load payment methods" });
  }
});

app.post("/api/payment-methods/:userId", async (req, res) => {
  try {
    const uid = req.params.userId;
    const { brand, cardNumber, expiry, holderName } = req.body || {};
    if (!AdminObjectId.isValid(uid) || !cardNumber || !expiry) {
      return res.status(400).json({ error: "Card number and expiry are required" });
    }
    const digits = String(cardNumber).replace(/\D/g, "");
    if (digits.length < 4) {
      return res.status(400).json({ error: "Enter a valid card number" });
    }
    const card = {
      id: String(Date.now()),
      brand: brand || (digits.startsWith("4") ? "Visa" : digits.startsWith("5") ? "Mastercard" : "Card"),
      last4: digits.slice(-4),
      expiry: String(expiry).trim(),
      holderName: String(holderName || "Collector").trim()
    };
    const db = client.db(DB_NAME);
    await db.collection("users").updateOne(
      { _id: new AdminObjectId(uid) },
      { $push: { paymentMethods: card } }
    );
    res.status(201).json(card);
  } catch (err) {
    res.status(500).json({ error: "Failed to save payment method" });
  }
});

app.delete("/api/payment-methods/:userId/:cardId", async (req, res) => {
  try {
    const { userId, cardId } = req.params;
    if (!AdminObjectId.isValid(userId)) return res.status(400).json({ error: "Invalid userId" });
    const db = client.db(DB_NAME);
    await db.collection("users").updateOne(
      { _id: new AdminObjectId(userId) },
      { $pull: { paymentMethods: { id: cardId } } }
    );
    res.json({ message: "Payment method removed" });
  } catch (err) {
    res.status(500).json({ error: "Failed to remove payment method" });
  }
});
// === END PAYMENT METHODS ROUTES ===



if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = { app, client, mongoose };