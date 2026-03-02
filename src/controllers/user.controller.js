const mongoose = require('mongoose');
const User = require('../models/user.model');
const Role = require('../models/role.model');

const handleMongoError = (error, res) => {
  if (error && error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'field';
    return res.status(409).json({ message: `${field} already exists` });
  }

  if (error && error.name === 'ValidationError') {
    const firstError = Object.values(error.errors || {})[0];
    return res.status(400).json({ message: firstError?.message || 'Validation failed' });
  }

  if (error && error.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid data format' });
  }

  return res.status(500).json({ message: 'Internal server error' });
};

const normalizeUserPayload = (payload) => {
  const normalized = { ...payload };

  if (typeof normalized.email === 'string') {
    normalized.email = normalized.email.trim().toLowerCase();
  }

  if (typeof normalized.username === 'string') {
    normalized.username = normalized.username.trim();
  }

  return normalized;
};

const ensureRoleExists = async (roleId) => {
  if (!roleId) {
    return true;
  }

  if (!mongoose.Types.ObjectId.isValid(roleId)) {
    return false;
  }

  const role = await Role.findOne({ _id: roleId, isDeleted: false });
  return Boolean(role);
};

const createUser = async (req, res) => {
  try {
    const payload = normalizeUserPayload(req.body);

    if (!(await ensureRoleExists(payload.role))) {
      return res.status(400).json({ message: 'Role does not exist or was deleted' });
    }

    const user = await User.create(payload);
    const result = await User.findById(user._id).populate('role');
    return res.status(201).json(result);
  } catch (error) {
    return handleMongoError(error, res);
  }
};

const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ isDeleted: false })
      .populate('role')
      .sort({ createdAt: -1 });
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await User.findOne({ _id: id, isDeleted: false }).populate('role');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(user);
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const updates = normalizeUserPayload({ ...req.body });
    delete updates.isDeleted;
    delete updates.deletedAt;
    delete updates.createdAt;
    delete updates.updatedAt;

    if (!(await ensureRoleExists(updates.role))) {
      return res.status(400).json({ message: 'Role does not exist or was deleted' });
    }

    const user = await User.findOneAndUpdate(
      { _id: id, isDeleted: false },
      updates,
      { new: true, runValidators: true }
    ).populate('role');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(user);
  } catch (error) {
    return handleMongoError(error, res);
  }
};

const deleteUserSoft = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await User.findOneAndUpdate(
      { _id: id, isDeleted: false },
      {
        isDeleted: true,
        deletedAt: new Date(),
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({ message: 'User deleted (soft delete) successfully' });
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

const enableUser = async (req, res) => {
  try {
    const { email, username } = req.body;

    if (!email || !username) {
      return res
        .status(400)
        .json({ message: 'email and username are required' });
    }

    const user = await User.findOneAndUpdate(
      {
        email: String(email).trim().toLowerCase(),
        username: String(username).trim(),
        isDeleted: false,
      },
      { status: true },
      { new: true }
    ).populate('role');

    if (!user) {
      return res
        .status(404)
        .json({ message: 'User not found with given email and username' });
    }

    return res.json({ message: 'User enabled successfully', data: user });
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

const disableUser = async (req, res) => {
  try {
    const { email, username } = req.body;

    if (!email || !username) {
      return res
        .status(400)
        .json({ message: 'email and username are required' });
    }

    const user = await User.findOneAndUpdate(
      {
        email: String(email).trim().toLowerCase(),
        username: String(username).trim(),
        isDeleted: false,
      },
      { status: false },
      { new: true }
    ).populate('role');

    if (!user) {
      return res
        .status(404)
        .json({ message: 'User not found with given email and username' });
    }

    return res.json({ message: 'User disabled successfully', data: user });
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

module.exports = {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUserSoft,
  enableUser,
  disableUser,
};
