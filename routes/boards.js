const express = require('express');
const router = express.Router();
const Board = require('../models/Board');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// @route   GET /api/boards
// @desc    Get all boards for logged in user
router.get('/', async (req, res) => {
  try {
    const boards = await Board.find({ owner: req.user.id }).sort('-updatedAt');
    res.json({ success: true, data: boards });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   POST /api/boards
// @desc    Create new board with default columns
router.post('/', async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: 'Please provide a board title' });
    }

    const defaultColumns = [
      { name: 'To Do', order: 0, cards: [] },
      { name: 'In Progress', order: 1, cards: [] },
      { name: 'Done', order: 2, cards: [] }
    ];

    const board = await Board.create({
      title,
      owner: req.user.id,
      columns: defaultColumns
    });

    res.status(201).json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   GET /api/boards/:id
// @desc    Get single board by ID (scoped to owner)
router.get('/:id', async (req, res) => {
  try {
    const board = await Board.findOne({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }
    res.json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   PUT /api/boards/:id
// @desc    Update board title
router.put('/:id', async (req, res) => {
  try {
    const { title } = req.body;
    const board = await Board.findOneAndUpdate(
      { _id: req.params.id, owner: req.user.id },
      { title },
      { new: true, runValidators: true }
    );
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }
    res.json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   DELETE /api/boards/:id
// @desc    Delete board
router.delete('/:id', async (req, res) => {
  try {
    const board = await Board.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }
    res.json({ success: true, message: 'Board removed' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   POST /api/boards/:id/columns
// @desc    Add a new column
router.post('/:id/columns', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Please provide column name' });
    }

    const board = await Board.findOne({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }

    const newOrder = board.columns.length;
    board.columns.push({ name, order: newOrder, cards: [] });
    await board.save();

    res.status(201).json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   DELETE /api/boards/:id/columns/:columnId
// @desc    Delete a column
router.delete('/:id/columns/:columnId', async (req, res) => {
  try {
    const board = await Board.findOne({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }

    board.columns = board.columns.filter(col => col._id.toString() !== req.params.columnId);
    // Re-index column order
    board.columns.forEach((col, idx) => { col.order = idx; });
    await board.save();

    res.json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   POST /api/boards/:id/columns/:columnId/cards
// @desc    Add card to column
router.post('/:id/columns/:columnId/cards', async (req, res) => {
  try {
    const { title, description } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: 'Please provide card title' });
    }

    const board = await Board.findOne({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }

    const column = board.columns.id(req.params.columnId);
    if (!column) {
      return res.status(404).json({ success: false, message: 'Column not found' });
    }

    const newCardOrder = column.cards.length;
    column.cards.push({ title, description: description || '', order: newCardOrder });
    await board.save();

    res.status(201).json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   DELETE /api/boards/:id/columns/:columnId/cards/:cardId
// @desc    Delete card from column
router.delete('/:id/columns/:columnId/cards/:cardId', async (req, res) => {
  try {
    const board = await Board.findOne({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }

    const column = board.columns.id(req.params.columnId);
    if (!column) {
      return res.status(404).json({ success: false, message: 'Column not found' });
    }

    column.cards = column.cards.filter(c => c._id.toString() !== req.params.cardId);
    column.cards.forEach((c, idx) => { c.order = idx; });
    await board.save();

    res.json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   PATCH /api/boards/:id/move
// @desc    Move a card between columns or within the same column and persist order
router.patch('/:id/move', async (req, res) => {
  try {
    const { cardId, sourceColumnId, destinationColumnId, destinationIndex } = req.body;

    if (!cardId || !sourceColumnId || !destinationColumnId || destinationIndex === undefined) {
      return res.status(400).json({ success: false, message: 'Missing drag and drop parameters' });
    }

    const board = await Board.findOne({ _id: req.params.id, owner: req.user.id });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }

    const sourceCol = board.columns.id(sourceColumnId);
    const destCol = board.columns.id(destinationColumnId);

    if (!sourceCol || !destCol) {
      return res.status(404).json({ success: false, message: 'Source or destination column not found' });
    }

    const cardIndex = sourceCol.cards.findIndex(c => c._id.toString() === cardId);
    if (cardIndex === -1) {
      return res.status(404).json({ success: false, message: 'Card not found in source column' });
    }

    // Extract moving card
    const [movingCard] = sourceCol.cards.splice(cardIndex, 1);

    // Insert into destination column at target index
    destCol.cards.splice(destinationIndex, 0, movingCard);

    // Re-index orders for affected columns
    sourceCol.cards.forEach((c, idx) => { c.order = idx; });
    if (sourceColumnId !== destinationColumnId) {
      destCol.cards.forEach((c, idx) => { c.order = idx; });
    }

    await board.save();

    res.json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
