// ui.js - Handles DOM updates and UI interactions

class UIManager {
    constructor() {
        this.healthBar = document.getElementById('healthBar');
        this.hungerBar = document.getElementById('hungerBar');
        this.oxygenBar = document.getElementById('oxygenBar');
        this.actionLog = document.getElementById('actionLog');
        this.inventoryDisplay = document.getElementById('inventoryDisplay');
        this.recipeList = document.getElementById('recipeList');
        
        this.craftingOverlay = document.getElementById('craftingOverlay');
        this.notebookOverlay = document.getElementById('notebookOverlay');
        this.gameOverOverlay = document.getElementById('gameOverOverlay');
        
        this.bindEvents();
    }

    bindEvents() {
        document.getElementById('craftBtn').addEventListener('click', () => this.toggleCrafting());
        document.getElementById('closeCrafting').addEventListener('click', () => this.toggleCrafting());
        
        document.getElementById('notebookBtn').addEventListener('click', () => this.toggleNotebook());
        document.getElementById('closeNotebook').addEventListener('click', () => this.toggleNotebook());

        document.getElementById('restartBtn').addEventListener('click', () => {
            if (window.sfx) window.sfx.uiClick();
            location.reload();
        });

        // Keyboard shortcuts
        window.addEventListener('keydown', (e) => {
            if (this.gameOverOverlay.classList.contains('hidden') === false) return;
            // Only trigger if not typing in the notebook
            if (document.activeElement.tagName === 'TEXTAREA') return;
            
            if (e.key.toLowerCase() === 'c') {
                this.toggleCrafting();
            }
            if (e.key.toLowerCase() === 'n') {
                this.toggleNotebook();
            }
            if (e.key === 'Escape') {
                if (!this.craftingOverlay.classList.contains('hidden')) {
                    if (window.sfx) window.sfx.uiClick();
                    this.craftingOverlay.classList.add('hidden');
                }
                if (!this.notebookOverlay.classList.contains('hidden')) {
                    if (window.sfx) window.sfx.uiClick();
                    this.notebookOverlay.classList.add('hidden');
                }
            }
        });
    }

    updateStats(health, hunger, oxygen) {
        this.healthBar.style.width = `${health}%`;
        this.hungerBar.style.width = `${hunger}%`;
        this.oxygenBar.style.width = `${oxygen}%`;
        
        if (health <= 0) {
            this.showGameOver();
        }
    }

    showGameOver() {
        if (this.gameOverOverlay.classList.contains('hidden')) {
            this.gameOverOverlay.classList.remove('hidden');
        }
    }

    log(message) {
        const p = document.createElement('p');
        p.textContent = message;
        this.actionLog.appendChild(p);
        
        // Keep only last 5 messages
        while (this.actionLog.children.length > 5) {
            this.actionLog.removeChild(this.actionLog.firstChild);
        }
        
        // Fade out older messages
        Array.from(this.actionLog.children).forEach((child, index, array) => {
            const opacity = 1 - ((array.length - 1 - index) * 0.2);
            child.style.opacity = Math.max(0.2, opacity);
        });
    }

    toggleCrafting() {
        if (window.sfx) window.sfx.uiClick();
        this.craftingOverlay.classList.toggle('hidden');
        if (!this.craftingOverlay.classList.contains('hidden')) {
            // If we have access to the global game state, update the view
            if (window.game) this.renderCrafting(window.game.state);
        }
    }

    toggleNotebook() {
        if (window.sfx) window.sfx.uiClick();
        this.notebookOverlay.classList.toggle('hidden');
        // Let the notebook script know it was opened to resize canvas if needed
        if (!this.notebookOverlay.classList.contains('hidden')) {
            window.dispatchEvent(new Event('notebookOpened'));
        }
    }

    renderCrafting(state) {
        // Render Inventory
        this.inventoryDisplay.innerHTML = '';
        if (Object.keys(state.inventory).length === 0) {
            this.inventoryDisplay.innerHTML = '<div class="inv-item" style="opacity:0.5">Пусто (Empty)</div>';
        } else {
            for (const [item, count] of Object.entries(state.inventory)) {
                if (count > 0) {
                    const div = document.createElement('div');
                    div.className = 'inv-item';
                    div.textContent = `${item}: ${count}`;
                    
                    // Allow clicking to use consumables
                    if (['Инопланетные ягоды', 'Жареное мясо жука', 'Кислородный баллон', 'Аптечка'].includes(item)) {
                        div.style.cursor = 'pointer';
                        div.style.border = '1px solid #2ed573';
                        div.title = "Нажмите, чтобы использовать";
                        div.onclick = () => {
                            if (window.game) window.game.useItem(item);
                        };
                    }
                    
                    this.inventoryDisplay.appendChild(div);
                }
            }
        }

        // Render Recipes
        this.recipeList.innerHTML = '';
        state.recipes.forEach(recipe => {
            // Check if craftable
            let canCraft = true;
            let reqText = [];
            for (const [reqItem, reqCount] of Object.entries(recipe.requires)) {
                const have = state.inventory[reqItem] || 0;
                reqText.push(`${reqItem}: ${have}/${reqCount}`);
                if (have < reqCount) canCraft = false;
            }

            const div = document.createElement('div');
            div.className = 'recipe';
            
            const infoDiv = document.createElement('div');
            infoDiv.innerHTML = `<strong>${recipe.name}</strong><div class="recipe-req">${reqText.join(' | ')}</div>`;
            
            const btn = document.createElement('button');
            btn.className = 'craft-btn';
            btn.textContent = 'Создать';
            btn.disabled = !canCraft;
            btn.onclick = () => {
                if (canCraft) {
                    if (window.sfx) window.sfx.gather();
                    window.game.craftItem(recipe);
                    this.renderCrafting(state); // re-render
                } else {
                    if (window.sfx) window.sfx.uiError();
                }
            };
            
            div.appendChild(infoDiv);
            div.appendChild(btn);
            this.recipeList.appendChild(div);
        });
    }
}

// Initialize globally so game.js can use it
window.ui = new UIManager();
