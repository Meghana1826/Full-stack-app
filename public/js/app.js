const API_BASE = '/api';

let state = {
  token: localStorage.getItem('liveboard_token') || null,
  user: null,
  boards: [],
  currentBoard: null
};

// DOM Elements
const authSection = document.getElementById('auth-section');
const boardSection = document.getElementById('board-section');
const userNav = document.getElementById('user-nav');
const userName = document.getElementById('user-name');
const btnLogout = document.getElementById('btn-logout');
const boardSelectContainer = document.getElementById('board-select-container');
const boardSelect = document.getElementById('board-select');
const btnNewBoard = document.getElementById('btn-new-board');

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');
const loginError = document.getElementById('login-error');
const regError = document.getElementById('reg-error');

const currentBoardTitle = document.getElementById('current-board-title');
const kanbanCanvas = document.getElementById('kanban-canvas');
const btnAddColumn = document.getElementById('btn-add-column');
const btnDeleteBoard = document.getElementById('btn-delete-board');

const modalBoard = document.getElementById('modal-board');
const formNewBoard = document.getElementById('form-new-board');
const modalColumn = document.getElementById('modal-column');
const formNewColumn = document.getElementById('form-new-column');
const modalCard = document.getElementById('modal-card');
const formNewCard = document.getElementById('form-new-card');

// API Helper
async function apiCall(endpoint, method = 'GET', data = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  const options = { method, headers };
  if (data) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, options);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'API request failed');
  }
  return result;
}

// App Initialization
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  if (state.token) {
    try {
      const res = await apiCall('/auth/me');
      state.user = res.user;
      showApp();
    } catch (err) {
      logout();
    }
  } else {
    showAuth();
  }
});

// Switch Views
function showAuth() {
  authSection.classList.remove('hidden');
  boardSection.classList.add('hidden');
  userNav.querySelector('.user-greeting').textContent = '';
  btnLogout.classList.add('hidden');
  boardSelectContainer.classList.add('hidden');
}

function showApp() {
  authSection.classList.add('hidden');
  boardSection.classList.remove('hidden');
  userName.textContent = `Hi, ${state.user.name}`;
  btnLogout.classList.remove('hidden');
  boardSelectContainer.classList.remove('hidden');
  loadBoards();
}

function logout() {
  state.token = null;
  state.user = null;
  state.boards = [];
  state.currentBoard = null;
  localStorage.removeItem('liveboard_token');
  showAuth();
}

// Auth Handlers
tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  formLogin.classList.remove('hidden');
  formRegister.classList.add('hidden');
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  formRegister.classList.remove('hidden');
  formLogin.classList.add('hidden');
});

formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  try {
    const res = await apiCall('/auth/login', 'POST', {
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value
    });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('liveboard_token', res.token);
    showApp();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

formRegister.addEventListener('submit', async (e) => {
  e.preventDefault();
  regError.textContent = '';
  try {
    const res = await apiCall('/auth/register', 'POST', {
      name: document.getElementById('reg-name').value,
      email: document.getElementById('reg-email').value,
      password: document.getElementById('reg-password').value
    });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('liveboard_token', res.token);
    showApp();
  } catch (err) {
    regError.textContent = err.message;
  }
});

btnLogout.addEventListener('click', logout);

// Boards Logic
async function loadBoards() {
  try {
    const res = await apiCall('/boards');
    state.boards = res.data;

    if (state.boards.length === 0) {
      // Auto-create a default board if user has none
      const newBoardRes = await apiCall('/boards', 'POST', { title: 'My First Kanban Board' });
      state.boards = [newBoardRes.data];
    }

    renderBoardSelect();
    selectBoard(state.boards[0]._id);
  } catch (err) {
    console.error('Error loading boards:', err);
  }
}

function renderBoardSelect() {
  boardSelect.innerHTML = state.boards.map(b => 
    `<option value="${b._id}" ${state.currentBoard && state.currentBoard._id === b._id ? 'selected' : ''}>${b.title}</option>`
  ).join('');
}

boardSelect.addEventListener('change', (e) => {
  selectBoard(e.target.value);
});

async function selectBoard(boardId) {
  try {
    const res = await apiCall(`/boards/${boardId}`);
    state.currentBoard = res.data;
    currentBoardTitle.textContent = state.currentBoard.title;
    renderBoard();
  } catch (err) {
    console.error('Error selecting board:', err);
  }
}

// Render Kanban Canvas & Columns
function renderBoard() {
  if (!state.currentBoard) return;
  kanbanCanvas.innerHTML = '';

  state.currentBoard.columns.sort((a, b) => a.order - b.order).forEach(column => {
    const colEl = document.createElement('div');
    colEl.className = 'kanban-column';
    colEl.dataset.columnId = column._id;

    colEl.innerHTML = `
      <div class="column-header">
        <div class="column-title">
          ${column.name}
          <span class="card-count">${column.cards.length}</span>
        </div>
        <button class="btn-icon-danger btn-delete-column" data-id="${column._id}">&times;</button>
      </div>
      <div class="column-cards" data-column-id="${column._id}"></div>
      <button class="btn-add-card-inline" data-column-id="${column._id}">+ Add Card</button>
    `;

    const cardsContainer = colEl.querySelector('.column-cards');
    column.cards.sort((a, b) => a.order - b.order).forEach(card => {
      const cardEl = createCardElement(card, column._id);
      cardsContainer.appendChild(cardEl);
    });

    // Add dragover and drop listeners to column cards container
    cardsContainer.addEventListener('dragover', handleDragOver);
    cardsContainer.addEventListener('dragleave', handleDragLeave);
    cardsContainer.addEventListener('drop', handleDrop);

    kanbanCanvas.appendChild(colEl);
  });
}

function createCardElement(card, columnId) {
  const cardEl = document.createElement('div');
  cardEl.className = 'kanban-card';
  cardEl.draggable = true;
  cardEl.dataset.cardId = card._id;
  cardEl.dataset.columnId = columnId;

  cardEl.innerHTML = `
    <div class="card-header">
      <div class="card-title">${card.title}</div>
      <button class="btn-icon-danger btn-delete-card" data-card-id="${card._id}" data-column-id="${columnId}">&times;</button>
    </div>
    ${card.description ? `<div class="card-description">${card.description}</div>` : ''}
  `;

  cardEl.addEventListener('dragstart', handleDragStart);
  cardEl.addEventListener('dragend', handleDragEnd);

  return cardEl;
}

// Drag and Drop Logic
let draggedCard = null;

function handleDragStart(e) {
  draggedCard = {
    cardId: this.dataset.cardId,
    sourceColumnId: this.dataset.columnId
  };
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
  this.classList.remove('dragging');
  document.querySelectorAll('.column-cards').forEach(el => el.classList.remove('drag-over'));
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  this.classList.add('drag-over');
}

function handleDragLeave(e) {
  this.classList.remove('drag-over');
}

async function handleDrop(e) {
  e.preventDefault();
  this.classList.remove('drag-over');
  if (!draggedCard) return;

  const destinationColumnId = this.dataset.columnId;
  const cardsInCol = Array.from(this.children);
  
  // Calculate destination index based on drop cursor position
  let destinationIndex = cardsInCol.length;
  for (let i = 0; i < cardsInCol.length; i++) {
    const box = cardsInCol[i].getBoundingClientRect();
    const offset = e.clientY - box.top - box.height / 2;
    if (offset < 0) {
      destinationIndex = i;
      break;
    }
  }

  try {
    const res = await apiCall(`/boards/${state.currentBoard._id}/move`, 'PATCH', {
      cardId: draggedCard.cardId,
      sourceColumnId: draggedCard.sourceColumnId,
      destinationColumnId,
      destinationIndex
    });
    state.currentBoard = res.data;
    renderBoard();
  } catch (err) {
    console.error('Error moving card:', err);
  } finally {
    draggedCard = null;
  }
}

// Event Delegation & Modals
function setupEventListeners() {
  // Global modal closes
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  // Open New Board Modal
  btnNewBoard.addEventListener('click', () => {
    formNewBoard.reset();
    modalBoard.classList.remove('hidden');
  });

  // Submit New Board
  formNewBoard.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('board-title-input').value;
    try {
      const res = await apiCall('/boards', 'POST', { title });
      state.boards.unshift(res.data);
      renderBoardSelect();
      selectBoard(res.data._id);
      modalBoard.classList.add('hidden');
    } catch (err) {
      alert(err.message);
    }
  });

  // Delete Current Board
  btnDeleteBoard.addEventListener('click', async () => {
    if (!state.currentBoard || !confirm(`Delete board "${state.currentBoard.title}"?`)) return;
    try {
      await apiCall(`/boards/${state.currentBoard._id}`, 'DELETE');
      loadBoards();
    } catch (err) {
      alert(err.message);
    }
  });

  // Open New Column Modal
  btnAddColumn.addEventListener('click', () => {
    formNewColumn.reset();
    modalColumn.classList.remove('hidden');
  });

  // Submit New Column
  formNewColumn.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('column-name-input').value;
    try {
      const res = await apiCall(`/boards/${state.currentBoard._id}/columns`, 'POST', { name });
      state.currentBoard = res.data;
      renderBoard();
      modalColumn.classList.add('hidden');
    } catch (err) {
      alert(err.message);
    }
  });

  // Column & Card Action Clicks
  kanbanCanvas.addEventListener('click', async (e) => {
    // Delete column
    if (e.target.classList.contains('btn-delete-column')) {
      const colId = e.target.dataset.id;
      if (confirm('Delete this column and all its cards?')) {
        try {
          const res = await apiCall(`/boards/${state.currentBoard._id}/columns/${colId}`, 'DELETE');
          state.currentBoard = res.data;
          renderBoard();
        } catch (err) {
          alert(err.message);
        }
      }
    }

    // Add Card Inline button
    if (e.target.classList.contains('btn-add-card-inline')) {
      formNewCard.reset();
      document.getElementById('card-column-id').value = e.target.dataset.columnId;
      modalCard.classList.remove('hidden');
    }

    // Delete Card button
    if (e.target.classList.contains('btn-delete-card')) {
      const cardId = e.target.dataset.cardId;
      const colId = e.target.dataset.columnId;
      try {
        const res = await apiCall(`/boards/${state.currentBoard._id}/columns/${colId}/cards/${cardId}`, 'DELETE');
        state.currentBoard = res.data;
        renderBoard();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  // Submit New Card
  formNewCard.addEventListener('submit', async (e) => {
    e.preventDefault();
    const colId = document.getElementById('card-column-id').value;
    const title = document.getElementById('card-title-input').value;
    const description = document.getElementById('card-desc-input').value;

    try {
      const res = await apiCall(`/boards/${state.currentBoard._id}/columns/${colId}/cards`, 'POST', {
        title,
        description
      });
      state.currentBoard = res.data;
      renderBoard();
      modalCard.classList.add('hidden');
    } catch (err) {
      alert(err.message);
    }
  });
}
