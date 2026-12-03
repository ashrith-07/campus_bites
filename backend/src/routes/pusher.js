const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { authorizeChannel, isConfigured } = require('../utils/pusher');

const router = express.Router();

// pusher-js POSTs socket_id + channel_name (form-encoded or JSON).
router.post('/auth', authenticateToken, (req, res) => {
  const socketId = req.body?.socket_id;
  const channelName = req.body?.channel_name;

  if (!socketId || !channelName) {
    return res.status(400).json({ error: 'socket_id and channel_name are required' });
  }

  if (!isConfigured()) {
    return res.status(503).json({ error: 'Real-time updates are not configured on this server' });
  }

  const auth = authorizeChannel(socketId, channelName, req.user);
  if (!auth) {
    return res.status(403).json({ error: 'Not allowed to join this channel' });
  }
  res.json(auth);
});

module.exports = router;
