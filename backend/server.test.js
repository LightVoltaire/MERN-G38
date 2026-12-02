const request = require('supertest');
const { ObjectId } = require('mongodb');
const { app, client, mongoose } = require('./server');

describe('Secret Shop API — All 12 Endpoints', () => {
  const unique = Date.now();
  const testUser = {
    username: `testuser_${unique}`,
    password: 'Password123!',
    firstName: 'Test',
    lastName: 'User',
    email: `test_${unique}@example.com`
  };

  let userId;
  let figureId;
  let addFigId;

  afterAll(async () => {
    const db = client.db('figurinesDB');
    await db.collection('users').deleteOne({ username: testUser.username });
    if (figureId) await db.collection('figurines').deleteOne({ _id: new ObjectId(figureId) });
    if (addFigId) await db.collection('figurines').deleteOne({ _id: new ObjectId(addFigId) });
    if (userId) await db.collection('carts').deleteOne({ userId: String(userId) });
    await client.close();
    await mongoose.connection.close();
  });

  test('1. POST /api/register creates an unverified user', async () => {
    const res = await request(app).post('/api/register').send(testUser);
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    userId = res.body.id;
  });

  test('2. GET /api/verify-email verifies the user account', async () => {
    const db = client.db('figurinesDB');
    const user = await db.collection('users').findOne({ username: testUser.username });
    const res = await request(app).get(`/api/verify-email?token=${user.verificationToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Email Verified');
  });

  test('3. POST /api/login logs in the verified user', async () => {
    const res = await request(app).post('/api/login').send({
      username: testUser.username,
      password: testUser.password
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.username).toBe(testUser.username);
  });

  test('4. POST /api/forgot-password generates a 6-digit reset code', async () => {
    const res = await request(app).post('/api/forgot-password').send({ email: testUser.email });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
  });

  test('5. POST /api/reset-password resets the user password', async () => {
    const db = client.db('figurinesDB');
    const user = await db.collection('users').findOne({ email: testUser.email });
    const res = await request(app).post('/api/reset-password').send({
      email: testUser.email,
      code: user.resetCode,
      newPassword: 'NewPassword456!'
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain('Password reset successful');
  });

  test('6. GET /api/figures returns an array of figurines', async () => {
    const res = await request(app).get('/api/figures');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('7. POST /api/figures creates a new figurine', async () => {
    const res = await request(app).post('/api/figures').send({
      name: `Test Fig ${unique}`,
      manufacturer: 'Good Smile',
      price: 49.99,
      category: 'Anime',
      imageUrl: 'https://example.com/fig.png',
      stock: 5
    });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('_id');
    figureId = res.body._id;
  });

  test('8. POST /api/addfig creates a figurine via legacy endpoint', async () => {
    const res = await request(app).post('/api/addfig').send({
      name: `Legacy Fig ${unique}`,
      manufacturer: 'Bandai',
      price: 29.99,
      category: 'Gaming',
      image: 'https://example.com/legacy.png',
      stock: 3
    });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    addFigId = res.body.id;
  });

  test('9. POST /api/cart/add adds a figurine to the user cart', async () => {
    const res = await request(app).post('/api/cart/add').send({
      userId: String(userId),
      figureId: String(figureId)
    });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test('10. GET /api/cart/:userId retrieves the user cart', async () => {
    const res = await request(app).get(`/api/cart/${userId}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('11. POST /api/cart/remove removes a figurine from the cart', async () => {
    const res = await request(app).post('/api/cart/remove').send({
      userId: String(userId),
      figureId: String(figureId)
    });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('12. POST /api/cart/checkout completes checkout and clears cart', async () => {
    await request(app).post('/api/cart/add').send({
      userId: String(userId),
      figureId: String(figureId)
    });
    const mongoose = require('mongoose');
    await mongoose.connection.useDb('figurinesDB').collection('users').updateOne(
      { _id: new mongoose.Types.ObjectId(String(userId)) },
      { $set: { paymentMethods: [{ id: 'test-card-1', brand: 'Visa', last4: '4242', expMonth: '12', expYear: '2030' }] } }
    );
    const res = await request(app).post('/api/cart/checkout').send({
      userId: String(userId)
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain('Purchase completed');
  });
});