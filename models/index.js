const sequelize = require('../config/database');
const User = require('./User');
const Task = require('./Task');

// Associations
User.hasMany(Task, {
  foreignKey: {
    name: 'user_id',
    allowNull: false
  },
  onDelete: 'CASCADE'
});
Task.belongsTo(User, {
  foreignKey: {
    name: 'user_id',
    allowNull: false
  }
});

module.exports = {
  sequelize,
  User,
  Task
};
