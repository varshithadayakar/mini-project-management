const request = require('supertest');
const app = require('../server');
const { sequelize } = require('../models');

beforeAll(async () => {
  // Sync the database (creates tables)
  await sequelize.sync({ force: true });
});

afterAll(async () => {
  // Close database connection
  await sequelize.close();
});

describe('Mini Project Management Portal API Tests', () => {
  let token;
  let taskId;
  const username = 'testuser_' + Date.now();
  const password = 'Password123!';

  // --- Auth Tests ---
  describe('Auth API', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username, password });
      
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toHaveProperty('username', username);
      token = res.body.token;
    });

    it('should fail to register a duplicate username', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username, password });
      
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Username already exists');
    });

    it('should login successfully with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username, password });
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toHaveProperty('username', username);
      token = res.body.token;
    });

    it('should fail to login with wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username, password: 'wrongpassword' });
      
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Invalid credentials');
    });
  });

  // --- Task Tests ---
  describe('Task API', () => {
    it('should deny access to tasks without token', async () => {
      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(401);
    });

    it('should fail task creation if description is less than 20 characters', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Short Desc Task',
          description: 'Too short',
          status: 'Pending'
        });
      
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Description minimum 20 characters');
    });

    it('should create a task successfully when valid details are provided', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Design UI layout',
          description: 'Create a clean responsive design containing glassmorphic styling cards.',
          status: 'Pending'
        });
      
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.title).toBe('Design UI layout');
      expect(res.body.status).toBe('Pending');
      taskId = res.body.id;
    });

    it('should fetch tasks with statistics', async () => {
      // 1. Fetch tasks list
      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('tasks');
      expect(res.body.tasks.length).toBeGreaterThan(0);
      expect(res.body).toHaveProperty('totalCount');
      
      // 2. Fetch stats
      const statsRes = await request(app)
        .get('/api/tasks/stats')
        .set('Authorization', `Bearer ${token}`);
      
      expect(statsRes.status).toBe(200);
      expect(statsRes.body).toHaveProperty('total', 1);
      expect(statsRes.body).toHaveProperty('pending', 1);
    });

    it('should update task status successfully', async () => {
      const res = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'Completed' });
      
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('Completed');
    });

    it('should delete a task successfully', async () => {
      const res = await request(app)
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`);
      
      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Task deleted successfully');

      // Verify it is gone
      const checkRes = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);
      expect(checkRes.body.tasks.length).toBe(0);
    });
  });
});
