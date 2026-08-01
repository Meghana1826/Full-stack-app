const mongoose = require('mongoose');

const CardSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please add a card title'],
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  order: {
    type: Number,
    required: true,
    default: 0
  }
}, { timestamps: true });

const ColumnSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a column name'],
    trim: true
  },
  order: {
    type: Number,
    required: true,
    default: 0
  },
  cards: [CardSchema]
});

const BoardSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please add a board title'],
    trim: true
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  columns: [ColumnSchema]
}, { timestamps: true });

module.exports = mongoose.model('Board', BoardSchema);
