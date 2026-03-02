const mongoose = require('mongoose');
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

const createRole = async (req, res) => {
  try {
    const payload = {
      name: typeof req.body.name === 'string' ? req.body.name.trim() : req.body.name,
      description: req.body.description,
    };

    const role = await Role.create(payload);
    return res.status(201).json(role);
  } catch (error) {
    return handleMongoError(error, res);
  }
};

const getAllRoles = async (req, res) => {
  try {
    const roles = await Role.find({ isDeleted: false }).sort({ createdAt: -1 });
    return res.json(roles);
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

const getRoleById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid role id' });
    }

    const role = await Role.findOne({ _id: id, isDeleted: false });

    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    return res.json(role);
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

const updateRole = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid role id' });
    }

    const updates = { ...req.body };
    delete updates.isDeleted;
    delete updates.deletedAt;
    delete updates.createdAt;
    delete updates.updatedAt;

    const role = await Role.findOneAndUpdate(
      { _id: id, isDeleted: false },
      updates,
      { new: true, runValidators: true }
    );

    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    return res.json(role);
  } catch (error) {
    return handleMongoError(error, res);
  }
};

const deleteRoleSoft = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid role id' });
    }

    const role = await Role.findOneAndUpdate(
      { _id: id, isDeleted: false },
      {
        isDeleted: true,
        deletedAt: new Date(),
      },
      { new: true }
    );

    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    return res.json({ message: 'Role deleted (soft delete) successfully' });
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

module.exports = {
  createRole,
  getAllRoles,
  getRoleById,
  updateRole,
  deleteRoleSoft,
};
