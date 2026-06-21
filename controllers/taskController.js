const { Task } = require('../models');
const { Op } = require('sequelize');

// Create Task
exports.createTask = async (req, res) => {
  try {
    const { title, description, status } = req.body;
    const taskStatus = status || 'Pending';

    const task = await Task.create({
      title,
      description,
      status: taskStatus,
      user_id: req.user.id
    });

    res.status(201).json(task);
  } catch (error) {
    if (error.name === 'SequelizeValidationError') {
      const messages = error.errors.map(err => err.message);
      return res.status(400).json({ error: messages.join(', ') });
    }
    res.status(500).json({ error: error.message || 'Server error creating task' });
  }
};

// Get All Tasks (with search, sort, filter, pagination)
exports.getTasks = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 6, sortBy = 'created_at', order = 'DESC' } = req.query;

    const whereClause = {
      user_id: req.user.id
    };

    // Filter by status
    if (status && status !== 'All') {
      whereClause.status = status;
    }

    // Search by title or description
    if (search) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } }
      ];
    }

    // Pagination
    const limitNum = parseInt(limit);
    const pageNum = parseInt(page);
    const offset = (pageNum - 1) * limitNum;

    // Sorting
    const sortField = ['created_at', 'title', 'status'].includes(sortBy) ? sortBy : 'created_at';
    const sortOrder = ['ASC', 'DESC'].includes(order.toUpperCase()) ? order.toUpperCase() : 'DESC';

    const { count, rows } = await Task.findAndCountAll({
      where: whereClause,
      limit: limitNum,
      offset: offset,
      order: [[sortField, sortOrder]]
    });

    res.status(200).json({
      tasks: rows,
      totalCount: count,
      totalPages: Math.ceil(count / limitNum),
      currentPage: pageNum
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Server error fetching tasks' });
  }
};

// Get Dashboard Statistics
exports.getStats = async (req, res) => {
  try {
    const userId = req.user.id;

    const total = await Task.count({ where: { user_id: userId } });
    const pending = await Task.count({ where: { user_id: userId, status: 'Pending' } });
    const inProgress = await Task.count({ where: { user_id: userId, status: 'In Progress' } });
    const completed = await Task.count({ where: { user_id: userId, status: 'Completed' } });

    res.status(200).json({
      total,
      pending,
      inProgress,
      completed
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Server error fetching statistics' });
  }
};

// Update Task Status
exports.updateTaskStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, title, description } = req.body;

    const task = await Task.findOne({ where: { id, user_id: req.user.id } });
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Allow updating status, title, and/or description
    if (status !== undefined) {
      if (!['Pending', 'In Progress', 'Completed'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
      }
      task.status = status;
    }

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({ error: 'Title cannot be empty' });
      }
      task.title = title.trim();
    }

    if (description !== undefined) {
      if (description.trim().length < 20) {
        return res.status(400).json({ error: 'Description minimum 20 characters' });
      }
      task.description = description.trim();
    }

    if (status === undefined && title === undefined && description === undefined) {
      return res.status(400).json({ error: 'No fields to update provided' });
    }

    await task.save();
    res.status(200).json(task);
  } catch (error) {
    if (error.name === 'SequelizeValidationError') {
      const messages = error.errors.map(err => err.message);
      return res.status(400).json({ error: messages.join(', ') });
    }
    res.status(500).json({ error: error.message || 'Server error updating task' });
  }
};

// Delete Task
exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await Task.findOne({ where: { id, user_id: req.user.id } });
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await task.destroy();
    res.status(200).json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Server error deleting task' });
  }
};
