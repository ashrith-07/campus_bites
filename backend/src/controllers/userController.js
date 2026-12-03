const prisma = require('../utils/prisma');

const PROFILE_SELECT = { id: true, email: true, name: true, role: true, createdAt: true };

const getProfile = async (req, res) => {
  try {
    // req.user.id is what the auth middleware sets (the old code read
    // req.user.userId, which was always undefined, so profiles never loaded).
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: PROFILE_SELECT,
    });

    if (!user) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    res.status(200).json(user);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Failed to retrieve profile.' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name: req.body.name },
      select: PROFILE_SELECT,
    });

    res.status(200).json({ message: 'Profile updated successfully.', user });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User profile not found.' });
    }
    console.error('Error updating user profile:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
};
