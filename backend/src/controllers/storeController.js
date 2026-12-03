const prisma = require('../utils/prisma');
const { broadcastStoreStatus } = require('../utils/pusher');

const getStoreStatus = async (req, res) => {
  try {
    const setting = await prisma.storeSetting.findUnique({ where: { key: 'isOpen' } });
    // No row yet means the store has never been closed: treat it as open.
    res.json({ isOpen: setting ? setting.value === 'true' : true });
  } catch (error) {
    // Previously this answered 200 { isOpen: true } even when the database
    // was down, which hid outages. Report the failure honestly.
    console.error('[Store] Error getting status:', error.message);
    res.status(503).json({ error: 'Store status is temporarily unavailable' });
  }
};

const updateStoreStatus = async (req, res) => {
  try {
    const { isOpen } = req.body;

    await prisma.storeSetting.upsert({
      where: { key: 'isOpen' },
      update: { value: String(isOpen) },
      create: { key: 'isOpen', value: String(isOpen) },
    });

    await broadcastStoreStatus(isOpen);

    res.json({ success: true, isOpen, message: `Store is now ${isOpen ? 'OPEN' : 'CLOSED'}` });
  } catch (error) {
    console.error('[Store] Error updating status:', error);
    res.status(500).json({ error: 'Failed to update store status' });
  }
};

module.exports = {
  getStoreStatus,
  updateStoreStatus,
};
