const prisma = require('../utils/prisma');
const { serializeMenuItem } = require('../utils/serialize');

// Public: available items only. Vendors can pass ?all=true to also see items
// they have switched off (otherwise those vanish from the dashboard and can
// never be re-enabled).
const getAllMenuItems = async (req, res) => {
  try {
    const includeHidden = req.query?.all === 'true' && req.user?.role === 'VENDOR';
    const menuItems = await prisma.menuItem.findMany({
      where: includeHidden ? {} : { isAvailable: true },
      orderBy: [{ popular: 'desc' }, { createdAt: 'desc' }],
    });
    res.status(200).json(menuItems.map(serializeMenuItem));
  } catch (error) {
    console.error('Error fetching menu items:', error);
    res.status(500).json({ error: 'Failed to retrieve menu items.' });
  }
};

const getMenuItemById = async (req, res) => {
  const itemId = parseInt(req.params.id, 10);

  if (isNaN(itemId)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  try {
    const menuItem = await prisma.menuItem.findUnique({
      where: { id: itemId },
    });

    if (!menuItem || (!menuItem.isAvailable && req.user?.role !== 'VENDOR')) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }

    res.status(200).json(serializeMenuItem(menuItem));
  } catch (error) {
    console.error('Error fetching menu item:', error);
    res.status(500).json({ error: 'Failed to retrieve menu item.' });
  }
};

const pickFields = (body) => {
  const fields = ['name', 'description', 'price', 'category', 'imageUrl', 'stock', 'isAvailable', 'popular'];
  return Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
};

// Postgres compares text case-sensitively, so "Burger" and "burger" would
// both pass the unique index. Check case-insensitively before writing.
const nameTaken = async (name, excludeId) => {
  if (!name) return false;
  const existing = await prisma.menuItem.findFirst({
    where: {
      name: { equals: name, mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  return Boolean(existing);
};

const DUPLICATE_NAME = { error: 'Menu item with this name already exists.' };

const createMenuItem = async (req, res) => {
  try {
    if (await nameTaken(req.body.name)) {
      return res.status(409).json(DUPLICATE_NAME);
    }
    const menuItem = await prisma.menuItem.create({ data: pickFields(req.body) });
    res.status(201).json({ success: true, menuItem: serializeMenuItem(menuItem) });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json(DUPLICATE_NAME);
    }
    console.error('Error creating menu item:', error);
    res.status(500).json({ error: 'Failed to create menu item.' });
  }
};

const updateMenuItem = async (req, res) => {
  const itemId = parseInt(req.params.id, 10);

  if (isNaN(itemId)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  try {
    if (await nameTaken(req.body.name, itemId)) {
      return res.status(409).json(DUPLICATE_NAME);
    }
    // Only the fields that were sent are changed.
    const menuItem = await prisma.menuItem.update({
      where: { id: itemId },
      data: pickFields(req.body),
    });
    res.status(200).json({ success: true, menuItem: serializeMenuItem(menuItem) });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Menu item not found.' });
    }
    if (error.code === 'P2002') {
      return res.status(409).json(DUPLICATE_NAME);
    }
    console.error('Error updating menu item:', error);
    res.status(500).json({ error: 'Failed to update menu item.' });
  }
};

// Items that appear in past orders are archived (hidden from the menu)
// instead of deleted, so order history stays intact.
const deleteMenuItem = async (req, res) => {
  const itemId = parseInt(req.params.id, 10);

  if (isNaN(itemId)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  try {
    const orderCount = await prisma.orderItem.count({ where: { menuItemId: itemId } });

    if (orderCount > 0) {
      const menuItem = await prisma.menuItem.update({
        where: { id: itemId },
        data: { isAvailable: false },
      });
      return res.status(200).json({
        success: true,
        archived: true,
        menuItem: serializeMenuItem(menuItem),
        message: 'This item is part of past orders, so it was hidden from the menu instead of deleted.',
      });
    }

    await prisma.menuItem.delete({ where: { id: itemId } });
    res.status(200).json({ success: true, message: 'Menu item deleted successfully.' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Menu item not found.' });
    }
    console.error('Error deleting menu item:', error);
    res.status(500).json({ error: 'Failed to delete menu item.' });
  }
};

module.exports = {
  getAllMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
};
