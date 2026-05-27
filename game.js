// game.js - Advanced Organic Game Engine

const CELL_SIZE = 64;
const GRID_SIZE = 64; // Massive map

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.state = {
            player: { x: 0, y: 0, renderX: 0, renderY: 0, dir: 0, lungeX: 0, lungeY: 0 },
            health: 100,
            hunger: 100,
            oxygen: 100,
            turn: 0,
            inventory: {},
            recipes: [
                { name: 'Костер (Campfire)', requires: {'Дерево': 3, 'Камень': 2}, result: 'Костер' },
                { name: 'Топор (Axe)', requires: {'Дерево': 2, 'Металлолом': 2}, result: 'Топор' },
                { name: 'Очиститель', requires: {'Энергоячейка': 1, 'Металлолом': 2}, result: 'Очиститель воды' },
                { name: 'Стальная стена (Wall)', requires: {'Камень': 1, 'Металлолом': 1}, result: 'Стальная стена' },
                { name: 'Стальной пол (Floor)', requires: {'Камень': 1}, result: 'Стальной пол' },
                { name: 'Жареное мясо жука (Food)', requires: {'Мясо жука': 1, 'Дерево': 1}, result: 'Жареное мясо жука' },
                { name: 'Кислородный баллон (Oxygen)', requires: {'Металлолом': 1, 'Энергоячейка': 1}, result: 'Кислородный баллон' },
                { name: 'Аптечка (Medkit)', requires: {'Биоматериал': 2, 'Инопланетные ягоды': 2}, result: 'Аптечка' },
                { name: 'Лазерный резак (Laser)', requires: {'Энергоячейка': 1, 'Металлолом': 3}, result: 'Лазерный резак' },
                { name: 'Энергетическая ловушка (Trap)', requires: {'Металлолом': 2, 'Энергоячейка': 1}, result: 'Энергетическая ловушка' },
                { name: 'Авто-турель (Turret)', requires: {'Металлолом': 4, 'Энергоячейка': 2, 'Камень': 2}, result: 'Авто-турель' },
                { name: 'Плазменная винтовка (Rifle)', requires: {'Металлолом': 3, 'Энергоячейка': 3}, result: 'Плазменная винтовка' }
            ],
            buildMode: null // 'wall', 'floor', etc.
        };

        this.grid = [];
        this.floors = []; // Separate array for floors (rendered under shadows)
        this.npcs = [];
        this.decorations = [];
        this.camera = { x: 0, y: 0 };
        this.screenShake = 0;
        this.fct = []; 
        this.particles = [];
        this.clouds = [];
        
        window.addEventListener('contextmenu', e => e.preventDefault());
        
        this.initOrganicWorld();
        this.bindEvents();
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        requestAnimationFrame((t) => this.loop(t));
    }

    initOrganicWorld() {
        // 1. Cellular Automata Generation
        let caGrid = new Array(GRID_SIZE).fill(0).map(() => new Array(GRID_SIZE).fill(0));
        
        // Random seed
        for(let x=0; x<GRID_SIZE; x++) {
            for(let y=0; y<GRID_SIZE; y++) {
                if(Math.abs(x - GRID_SIZE/2) < 3 && Math.abs(y - GRID_SIZE/2) < 3) continue; // Clear start area
                const r = Math.random();
                if(r > 0.68) caGrid[x][y] = 1; // Tree
                else if(r > 0.45) caGrid[x][y] = 2; // Rock
            }
        }

        // Run Automata Simulation (4 passes)
        for(let pass=0; pass<4; pass++) {
            let nextGrid = new Array(GRID_SIZE).fill(0).map(() => new Array(GRID_SIZE).fill(0));
            for(let x=1; x<GRID_SIZE-1; x++) {
                for(let y=1; y<GRID_SIZE-1; y++) {
                    if(Math.abs(x - GRID_SIZE/2) < 3 && Math.abs(y - GRID_SIZE/2) < 3) continue;
                    
                    let treeNeighbors = 0;
                    let rockNeighbors = 0;
                    
                    for(let dx=-1; dx<=1; dx++) {
                        for(let dy=-1; dy<=1; dy++) {
                            if(dx===0 && dy===0) continue;
                            if(caGrid[x+dx][y+dy] === 1) treeNeighbors++;
                            if(caGrid[x+dx][y+dy] === 2) rockNeighbors++;
                        }
                    }
                    
                    let current = caGrid[x][y];
                    if(current === 1 && treeNeighbors >= 3) nextGrid[x][y] = 1;
                    else if(current === 0 && treeNeighbors >= 5) nextGrid[x][y] = 1;
                    else if(current === 2 && rockNeighbors >= 3) nextGrid[x][y] = 2;
                    else if(current === 0 && rockNeighbors >= 5) nextGrid[x][y] = 2;
                    else nextGrid[x][y] = 0;
                }
            }
            caGrid = nextGrid;
        }

        // Map CA to actual game objects
        for(let x=0; x<GRID_SIZE; x++) {
            for(let y=0; y<GRID_SIZE; y++) {
                const mapX = x - GRID_SIZE/2;
                const mapY = y - GRID_SIZE/2;
                
                if(caGrid[x][y] === 1) {
                    this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'alien_tree', solid: true, hp: 3, id: Math.random() });
                } else if(caGrid[x][y] === 2) {
                    this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'crystal', solid: true, hp: 4, id: Math.random() });
                } else {
                    // Empty space: chance for artifacts, crates, or ground clutter
                    const rand = Math.random();
                    if (rand > 0.98) this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'alien_artifact', solid: true, hp: 1, id: Math.random() });
                    else if (rand > 0.97) this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'crate', solid: true, pushable: true, id: Math.random() });
                    else if (rand > 0.96) this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'alien_berry_bush', solid: true, hp: 1, id: Math.random() });
                    else if (rand > 0.95) this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'oxygen_geyser', solid: false, id: Math.random() });
                    else if (rand > 0.94) this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'crashed_drone', solid: true, hp: 2, id: Math.random() });
                    else if (rand > 0.93) this.grid.push({ x: mapX, y: mapY, renderX: mapX, renderY: mapY, type: 'spore_pod', solid: true, hp: 1, id: Math.random() });
                    else if (Math.random() > 0.7) this.decorations.push({
                        x: mapX + (Math.random()-0.5)*0.8, y: mapY + (Math.random()-0.5)*0.8,
                        type: Math.floor(Math.random() * 4), rot: Math.random() * Math.PI * 2, scale: 0.5 + Math.random() * 0.8
                    });
                }
            }
        }

        // The Secret
        const secretX = 20; const secretY = -22;
        // Clear area for secret
        this.grid = this.grid.filter(c => Math.abs(c.x - secretX) > 1 || Math.abs(c.y - secretY) > 1);
        this.grid.push({ x: secretX, y: secretY, renderX: secretX, renderY: secretY, type: 'strange_mound', solid: true, hp: 5, id: 9999 });

        // NPCs
        for(let i=0; i<8; i++) {
            const rx = Math.floor(Math.random() * GRID_SIZE - GRID_SIZE/2);
            const ry = Math.floor(Math.random() * GRID_SIZE - GRID_SIZE/2);
            if(!this.grid.find(c => c.x===rx && c.y===ry) && Math.abs(rx)>5 && Math.abs(ry)>5) {
                this.npcs.push({ x: rx, y: ry, renderX: rx, renderY: ry, type: 'bug', hostile: true, hp: 6, id: Math.random(), lungeX: 0, lungeY: 0 });
            }
        }
        this.npcs.push({ x: 3, y: 3, renderX: 3, renderY: 3, type: 'cosmonaut', hostile: false, hp: 10, id: Math.random(), lungeX: 0, lungeY: 0 });

        // Environment
        for(let i = 0; i < 150; i++) this.particles.push({ x: (Math.random() - 0.5) * GRID_SIZE * CELL_SIZE, y: (Math.random() - 0.5) * GRID_SIZE * CELL_SIZE, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, life: Math.random() * Math.PI * 2 });
        for(let i = 0; i < 40; i++) this.clouds.push({ x: (Math.random() - 0.5) * GRID_SIZE * CELL_SIZE, y: (Math.random() - 0.5) * GRID_SIZE * CELL_SIZE, size: 300 + Math.random() * 500, speed: 0.1 + Math.random() * 0.2 });
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    addFCT(text, x, y, color) {
        this.fct.push({ text, x, y, color, life: 1.0 });
    }

    bindEvents() {
        window.addEventListener('keydown', (e) => {
            if (this.state.health <= 0) return;
            if (document.activeElement.tagName === 'TEXTAREA') return;
            
            // Build mode toggles
            if (e.key === '1') {
                this.state.buildMode = this.state.buildMode === 'Стальная стена' ? null : 'Стальная стена';
                window.ui.log(this.state.buildMode ? "Выбран режим стройки: Стена" : "Режим стройки отменен");
                if(window.sfx) window.sfx.uiClick();
                return;
            }
            if (e.key === '2') {
                this.state.buildMode = this.state.buildMode === 'Стальной пол' ? null : 'Стальной пол';
                window.ui.log(this.state.buildMode ? "Выбран режим стройки: Пол" : "Режим стройки отменен");
                if(window.sfx) window.sfx.uiClick();
                return;
            }
            if (e.key === '3') {
                this.state.buildMode = this.state.buildMode === 'Энергетическая ловушка' ? null : 'Энергетическая ловушка';
                window.ui.log(this.state.buildMode ? "Выбран режим стройки: Ловушка" : "Режим стройки отменен");
                if(window.sfx) window.sfx.uiClick();
                return;
            }
            if (e.key === '4') {
                this.state.buildMode = this.state.buildMode === 'Авто-турель' ? null : 'Авто-турель';
                window.ui.log(this.state.buildMode ? "Выбран режим стройки: Турель" : "Режим стройки отменен");
                if(window.sfx) window.sfx.uiClick();
                return;
            }

            if (document.getElementById('craftingOverlay').classList.contains('hidden') === false) return;
            if (document.getElementById('notebookOverlay').classList.contains('hidden') === false) return;
            
            let dx = 0, dy = 0;
            if (e.key.toLowerCase() === 'w') { dy = -1; this.state.player.dir = 0; }
            if (e.key.toLowerCase() === 's') { dy = 1; this.state.player.dir = 2; }
            if (e.key.toLowerCase() === 'a') { dx = -1; this.state.player.dir = 3; }
            if (e.key.toLowerCase() === 'd') { dx = 1; this.state.player.dir = 1; }
            
            if (dx !== 0 || dy !== 0) this.movePlayer(dx, dy);
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (this.state.health <= 0) return;
            if (document.getElementById('craftingOverlay').classList.contains('hidden') === false) return;
            if (document.getElementById('notebookOverlay').classList.contains('hidden') === false) return;
            
            const rect = this.canvas.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const clickY = e.clientY - rect.top;
            
            const cx = this.canvas.width / 2;
            const cy = this.canvas.height / 2;
            
            const gridX = Math.floor((clickX - cx + this.camera.x * CELL_SIZE) / CELL_SIZE + 0.5);
            const gridY = Math.floor((clickY - cy + this.camera.y * CELL_SIZE) / CELL_SIZE + 0.5);
            
            const dist = Math.abs(this.state.player.x - gridX) + Math.abs(this.state.player.y - gridY);
            
            if (gridX > this.state.player.x) this.state.player.dir = 1;
            else if (gridX < this.state.player.x) this.state.player.dir = 3;
            else if (gridY > this.state.player.y) this.state.player.dir = 2;
            else if (gridY < this.state.player.y) this.state.player.dir = 0;

            if (e.button === 0) {
                if (dist <= 1 && dist >= 0) {
                    if (this.state.buildMode) {
                        this.buildStructure(gridX, gridY);
                    } else if (dist > 0) {
                        this.interactGrid(gridX, gridY);
                    }
                } else {
                    window.ui.log("Слишком далеко. (Too far)");
                    if (window.sfx) window.sfx.uiError();
                }
            } else if (e.button === 2) {
                this.inspectGrid(gridX, gridY);
                if (window.sfx) window.sfx.uiClick();
            }
        });
    }

    getCell(x, y) { return this.grid.find(c => c.x === x && c.y === y); }
    getFloor(x, y) { return this.floors.find(f => f.x === x && f.y === y); }
    getNPC(x, y) { return this.npcs.find(n => n.x === x && n.y === y && n.hp > 0); }

    buildStructure(x, y) {
        if (this.state.player.x === x && this.state.player.y === y && this.state.buildMode === 'Стальная стена') {
            window.ui.log("Вы не можете построить стену на себе!");
            if(window.sfx) window.sfx.uiError();
            return;
        }
        if (this.getCell(x, y) || this.getNPC(x, y)) {
            window.ui.log("Здесь уже что-то есть.");
            if(window.sfx) window.sfx.uiError();
            return;
        }

        const requiredItem = this.state.buildMode;
        if ((this.state.inventory[requiredItem] || 0) <= 0) {
            window.ui.log(`Недостаточно: ${requiredItem}`);
            if(window.sfx) window.sfx.uiError();
            return;
        }

        // Consume item & place
        this.state.inventory[requiredItem]--;
        if (window.sfx) window.sfx.push();
        this.screenShake = 2;

        if (this.state.buildMode === 'Стальная стена') {
            this.grid.push({ x, y, renderX: x, renderY: y, type: 'steel_wall', solid: true, hp: 10, id: Math.random() });
        } else if (this.state.buildMode === 'Стальной пол') {
            if (this.getFloor(x, y)) {
                window.ui.log("Здесь уже есть пол.");
                this.state.inventory[requiredItem]++; // refund
                return;
            }
            this.floors.push({ x, y, type: 'steel_floor', id: Math.random() });
        } else if (this.state.buildMode === 'Энергетическая ловушка') {
            this.grid.push({ x, y, renderX: x, renderY: y, type: 'energy_trap', solid: false, hp: 1, id: Math.random() });
        } else if (this.state.buildMode === 'Авто-турель') {
            this.grid.push({ x, y, renderX: x, renderY: y, type: 'auto_turret', solid: true, hp: 5, id: Math.random(), lungeX: 0, lungeY: 0 });
        }
        
        // Trigger lunge animation down
        this.state.player.lungeX = 0;
        this.state.player.lungeY = 0.5;
        this.endTurn();
        if (window.ui) window.ui.renderCrafting(this.state);
    }

    movePlayer(dx, dy) {
        const nx = this.state.player.x + dx;
        const ny = this.state.player.y + dy;
        
        if (nx < -GRID_SIZE/2 || nx >= GRID_SIZE/2 || ny < -GRID_SIZE/2 || ny >= GRID_SIZE/2) return;
        
        const cell = this.getCell(nx, ny);
        const npc = this.getNPC(nx, ny);
        
        if (npc) {
            if (npc.type === 'bug') {
                const px = nx + dx; const py = ny + dy;
                if (!this.getCell(px, py) && !this.getNPC(px, py)) {
                    npc.x = px; npc.y = py;
                    window.ui.log("Вы оттолкнули жука!");
                    if (window.sfx) window.sfx.push();
                    this.state.hunger -= 2; this.screenShake = 3;
                    this.state.player.lungeX = dx * 0.5; this.state.player.lungeY = dy * 0.5;
                    this.endTurn();
                } else {
                    window.ui.log("Жук уперся в стену!");
                    if (window.sfx) window.sfx.uiError();
                }
            } else {
                window.ui.log("Путь заблокирован союзником.");
                if (window.sfx) window.sfx.uiError();
            }
            return;
        }

        if (cell && cell.solid) {
            if (cell.pushable) {
                const px = nx + dx; const py = ny + dy;
                if (!this.getCell(px, py) && !this.getNPC(px, py)) {
                    cell.x = px; cell.y = py;
                    window.ui.log("Вы протолкнули ящик.");
                    if (window.sfx) window.sfx.push();
                    this.state.hunger -= 2; this.screenShake = 3;
                    this.state.player.lungeX = dx * 0.5; this.state.player.lungeY = dy * 0.5;
                    this.endTurn();
                } else {
                    window.ui.log("Что-то мешает сдвинуть ящик.");
                    if (window.sfx) window.sfx.uiError();
                }
            } else {
                window.ui.log("Путь заблокирован.");
                if (window.sfx) window.sfx.uiError();
            }
            return;
        }
        
        this.state.player.x = nx;
        this.state.player.y = ny;
        this.state.hunger = Math.max(0, this.state.hunger - 0.25);
        this.state.oxygen = Math.max(0, this.state.oxygen - 0.25);
        
        const floorCell = this.getCell(nx, ny);
        if (floorCell && floorCell.type === 'oxygen_geyser') {
            this.state.oxygen = Math.min(100, this.state.oxygen + 20);
            this.addFCT("+20 O2", nx, ny - 0.5, "#0abde3");
            window.ui.log("Вы дышите чистым газом из гейзера.");
        }

        if (window.sfx) window.sfx.step();

        if (this.state.hunger <= 0 || this.state.oxygen <= 0) {
            this.state.health = Math.max(0, this.state.health - 5);
            window.ui.log("СИСТЕМЫ ОТКАЗЫВАЮТ! КРИТИЧЕСКИЙ УРОН.");
            this.screenShake = 8;
            this.addFCT("-5", this.state.player.x, this.state.player.y - 0.5, "#ff4757");
        }
        
        this.endTurn();
    }

    interactGrid(x, y) {
        const cell = this.getCell(x, y);
        const npc = this.getNPC(x, y);
        
        const dx = x - this.state.player.x;
        const dy = y - this.state.player.y;
        this.state.player.lungeX = dx * 0.5;
        this.state.player.lungeY = dy * 0.5;

        if (npc) {
            if (npc.hostile) {
                npc.hp -= 2;
                window.ui.log("Вы нанесли удар по монстру!");
                this.addFCT("-2", npc.x, npc.y - 0.5, "#ff4757");
                if (window.sfx) window.sfx.hit();
                this.screenShake = 5;
                if (npc.hp <= 0) {
                    window.ui.log("Монстр повержен.");
                    this.addItem('Мясо жука', 1);
                    this.addItem('Металлолом', 1); // bugs drop scrap now
                }
            } else {
                window.ui.log("Космонавт: Эй, полегче!");
                this.addFCT("АУЧ!", npc.x, npc.y - 0.5, "#fff");
                if (window.sfx) window.sfx.uiError();
            }
            this.endTurn();
            return;
        }

        if (!cell) return;

        if (window.sfx) window.sfx.gather();
        this.screenShake = 2;

        let dmg = ((this.state.inventory['Лазерный резак'] || 0) > 0) ? 10 : 1;
        if (cell.type === 'alien_tree') {
            cell.hp -= dmg;
            this.addFCT("-" + dmg, cell.x, cell.y - 0.5, "#10ac84");
            this.addItem('Дерево', 1);
            if (cell.hp <= 0) { this.grid = this.grid.filter(c => c !== cell); if (dmg>1) this.addItem('Дерево', 2); }
            window.ui.log("Добыта древесина.");
        } else if (cell.type === 'crystal') {
            cell.hp -= dmg;
            this.addFCT("-" + dmg, cell.x, cell.y - 0.5, "#3498db");
            this.addItem('Камень', 1);
            if (cell.hp <= 0) { this.grid = this.grid.filter(c => c !== cell); if (dmg>1) this.addItem('Камень', 3); }
            window.ui.log("Сколот кусок породы.");
        } else if (cell.type === 'alien_artifact') {
            cell.hp -= dmg;
            this.addFCT("-" + dmg, cell.x, cell.y - 0.5, "#ff9ff3");
            this.addItem('Энергоячейка', 1);
            if (cell.hp <= 0) this.grid = this.grid.filter(c => c !== cell);
            window.ui.log("Извлечена энергоячейка.");
        } else if (cell.type === 'alien_berry_bush') {
            this.grid = this.grid.filter(c => c !== cell);
            this.addItem('Инопланетные ягоды', 1);
            window.ui.log("Вы собрали странные красные ягоды.");
            if(window.sfx) window.sfx.gather();
        } else if (cell.type === 'crashed_drone') {
            cell.hp -= dmg;
            this.addFCT("-" + dmg, cell.x, cell.y - 0.5, "#f1c40f");
            if (cell.hp <= 0) {
                this.grid = this.grid.filter(c => c !== cell);
                this.addItem('Металлолом', 2);
                this.addItem('Энергоячейка', 1);
                window.ui.log("Дрон разобран на запчасти.");
            } else window.ui.log("Вы бьете корпус дрона...");
        } else if (cell.type === 'spore_pod') {
            cell.hp -= dmg;
            if (cell.hp <= 0) {
                this.grid = this.grid.filter(c => c !== cell);
                this.addItem('Биоматериал', 1);
                if (Math.random() > 0.5) {
                    this.state.health -= 10;
                    this.addFCT("ТОКСИН -10", cell.x, cell.y - 0.5, "#ff4757");
                    window.ui.log("Капсула лопнула и обдала вас ядом!");
                    this.screenShake = 5;
                } else {
                    window.ui.log("Вы аккуратно извлекли биоматериал.");
                }
            }
        } else if (cell.type === 'strange_mound') {
            if ((this.state.inventory['Топор'] || 0) > 0 || dmg > 1) {
                cell.hp -= dmg;
                this.addFCT("-1", cell.x, cell.y - 0.5, "#a29bfe");
                this.screenShake = 6;
                if (cell.hp <= 0) {
                    this.grid = this.grid.filter(c => c !== cell);
                    // Spawn the secret
                    this.grid.push({ x: cell.x, y: cell.y, renderX: cell.x, renderY: cell.y, type: 'sputnik', solid: true, hp: 1, id: Math.random() });
                    window.ui.log("Вы раскопали древний советский спутник!");
                    if(window.sfx) window.sfx.alien(); // epic sound
                } else {
                    window.ui.log("Вы рубите курган топором...");
                }
            } else {
                window.ui.log("Курган слишком твердый. Нужен Топор.");
                if(window.sfx) window.sfx.uiError();
            }
        } else if (cell.type === 'sputnik') {
            cell.hp--;
            this.grid = this.grid.filter(c => c !== cell);
            this.addItem('Ядро бесконечности (Infinite Core)', 1);
            this.state.health = 999; this.state.oxygen = 999; this.state.hunger = 999;
            window.ui.log("ЯДРО ИЗВЛЕЧЕНО. СИСТЕМЫ ПЕРЕГРУЖЕНЫ. (Max Stats)");
            this.screenShake = 20;
            if(window.sfx) window.sfx.alien();
        } else if (cell.type === 'crate') {
            window.ui.log("Просто идите на ящик, чтобы толкать его.");
            if (window.sfx) window.sfx.uiError();
            return; 
        } else if (cell.type === 'steel_wall') {
            cell.hp--;
            this.addFCT("-1", cell.x, cell.y - 0.5, "#fff");
            if (cell.hp <= 0) this.grid = this.grid.filter(c => c !== cell);
            window.ui.log("Стена повреждена.");
        }
        
        this.endTurn();
    }

    inspectGrid(x, y) {
        const cell = this.getCell(x, y);
        const npc = this.getNPC(x, y);

        if (npc) {
            if (npc.type === 'cosmonaut') window.ui.log("Космонавт: «Я ищу запчасти для рации...»");
            if (npc.type === 'bug') window.ui.log("Оно хищно щелкает жвалами. Фиолетовый панцирь выглядит прочным.");
            return;
        }

        if (cell) {
            switch(cell.type) {
                case 'alien_tree': window.ui.log("Странная биолюминесцентная флора."); break;
                case 'crystal': window.ui.log("Острая скальная порода. Содержит минералы."); break;
                case 'alien_artifact': window.ui.log("Реликт древней цивилизации. Слегка вибрирует."); break;
                case 'strange_mound': window.ui.log("Под грязью блестит красный металл... (Red metal gleams beneath...)"); break;
                case 'sputnik': window.ui.log("Советский спутник «Искра-9». Он излучает чистую энергию."); break;
                case 'crate': window.ui.log("Тяжелый грузовой контейнер Экспедиции."); break;
                case 'steel_wall': window.ui.log("Прочная стальная преграда."); break;
                case 'alien_berry_bush': window.ui.log("Светящиеся красные ягоды. Съедобно?"); break;
                case 'crashed_drone': window.ui.log("Разбитый дрон разведки. Содержит полезный лом."); break;
                case 'oxygen_geyser': window.ui.log("Из трещины бьет чистый кислород."); break;
                case 'spore_pod': window.ui.log("Пульсирующий нарост. Выглядит опасно."); break;
                case 'auto_turret': window.ui.log("Автоматическая плазменная турель."); break;
                case 'energy_trap': window.ui.log("Смертоносная ловушка для незваных гостей."); break;
            }
        } else {
            if (this.getFloor(x, y)) window.ui.log("Построенный вами стальной пол.");
            else window.ui.log("Только холодная пустошь.");
        }
    }

    useItem(name) {
        if ((this.state.inventory[name] || 0) <= 0) return;
        let used = false;
        if (name === 'Инопланетные ягоды') {
            this.state.hunger = Math.min(100, this.state.hunger + 10);
            window.ui.log("Вы съели инопланетные ягоды. Неплохо.");
            used = true;
        } else if (name === 'Жареное мясо жука') {
            this.state.hunger = Math.min(100, this.state.hunger + 50);
            window.ui.log("Жареное мясо хрустит на зубах. Очень сытно!");
            used = true;
        } else if (name === 'Кислородный баллон') {
            this.state.oxygen = Math.min(100, this.state.oxygen + 50);
            window.ui.log("Вы вдохнули чистый кислород из баллона.");
            used = true;
        } else if (name === 'Аптечка') {
            this.state.health = Math.min(100, this.state.health + 50);
            window.ui.log("Вы применили аптечку. Раны затягиваются.");
            used = true;
        }
        if (used) {
            this.state.inventory[name]--;
            if (window.sfx) window.sfx.gather(); // generic sound
            window.ui.updateStats(this.state.health, this.state.hunger, this.state.oxygen);
            if (window.ui && !document.getElementById('craftingOverlay').classList.contains('hidden')) {
                window.ui.renderCrafting(this.state);
            }
        }
    }

    addItem(name, qty) {
        if (!this.state.inventory[name]) this.state.inventory[name] = 0;
        this.state.inventory[name] += qty;
        if (window.ui && !document.getElementById('craftingOverlay').classList.contains('hidden')) {
            window.ui.renderCrafting(this.state);
        }
    }

    craftItem(recipe) {
        for (const [item, qty] of Object.entries(recipe.requires)) {
            this.state.inventory[item] -= qty;
        }
        this.addItem(recipe.result, 1);
        window.ui.log(`Скрафчено: ${recipe.result}`);
        if (window.sfx) window.sfx.gather();
    }

    endTurn() {
        this.state.turn++;
        window.ui.updateStats(this.state.health, this.state.hunger, this.state.oxygen);
        
        // Player Plasma Rifle
        if ((this.state.inventory['Плазменная винтовка'] || 0) > 0) {
            for (let npc of this.npcs) {
                if (npc.hp > 0 && npc.hostile) {
                    const dist = Math.abs(this.state.player.x - npc.x) + Math.abs(this.state.player.y - npc.y);
                    if (dist <= 4) {
                        npc.hp -= 3;
                        this.addFCT("-3 (Плазма)", npc.x, npc.y - 0.5, "#0abde3");
                        window.ui.log("Ваша винтовка автоматически стреляет в жука!");
                        if (window.sfx) window.sfx.alien();
                        if (npc.hp <= 0) {
                            this.addItem('Мясо жука', 1);
                            this.addItem('Металлолом', 1);
                        }
                        break; // fire once per turn
                    }
                }
            }
        }

        // Auto-Turrets
        this.grid.filter(c => c.type === 'auto_turret').forEach(turret => {
            for (let npc of this.npcs) {
                if (npc.hp > 0 && npc.hostile) {
                    const dist = Math.abs(turret.x - npc.x) + Math.abs(turret.y - npc.y);
                    if (dist <= 5) {
                        npc.hp -= 4;
                        this.addFCT("-4 (Турель)", npc.x, npc.y - 0.5, "#e1b12c");
                        if (window.sfx) window.sfx.alien();
                        if (npc.hp <= 0) {
                            this.addItem('Мясо жука', 1);
                            this.addItem('Металлолом', 1);
                        }
                        break;
                    }
                }
            }
        });

        this.npcs.forEach(npc => {
            if (npc.hp <= 0) return;
            
            const dist = Math.abs(this.state.player.x - npc.x) + Math.abs(this.state.player.y - npc.y);
            
            if (npc.hostile && dist === 1) {
                this.state.health -= 12;
                window.ui.log("Тварь вонзает в вас когти!");
                this.addFCT("-12", this.state.player.x, this.state.player.y - 0.5, "#ff4757");
                if (window.sfx) window.sfx.alien();
                this.screenShake = 15;
                
                // Lunge animation towards player
                npc.lungeX = (this.state.player.x - npc.x) * 0.5;
                npc.lungeY = (this.state.player.y - npc.y) * 0.5;

                window.ui.updateStats(this.state.health, this.state.hunger, this.state.oxygen);
                return;
            }

            if (npc.hostile && dist < 8) {
                if (Math.random() < 0.8) {
                    let dx = Math.sign(this.state.player.x - npc.x);
                    let dy = Math.sign(this.state.player.y - npc.y);
                    
                    let moved = false;
                    if (dx !== 0 && !this.getNPC(npc.x + dx, npc.y) && (this.state.player.x !== npc.x + dx || this.state.player.y !== npc.y)) {
                        const cell = this.getCell(npc.x + dx, npc.y);
                        if (!cell || !cell.solid) { npc.x += dx; moved = true; }
                        else if (cell.type === 'steel_wall' || cell.type === 'auto_turret') { cell.hp--; this.addFCT("-1", cell.x, cell.y - 0.5, "#fff"); if(cell.hp<=0) this.grid = this.grid.filter(c=>c!==cell); }
                    }
                    if (!moved && dy !== 0 && !this.getNPC(npc.x, npc.y + dy) && (this.state.player.x !== npc.x || this.state.player.y !== npc.y + dy)) {
                        const cell = this.getCell(npc.x, npc.y + dy);
                        if (!cell || !cell.solid) { npc.y += dy; moved = true; }
                        else if (cell.type === 'steel_wall' || cell.type === 'auto_turret') { cell.hp--; this.addFCT("-1", cell.x, cell.y - 0.5, "#fff"); if(cell.hp<=0) this.grid = this.grid.filter(c=>c!==cell); }
                    }
                    
                    // Trap check
                    const trap = this.getCell(npc.x, npc.y);
                    if (trap && trap.type === 'energy_trap') {
                        npc.hp -= 15;
                        this.addFCT("-15 (ЛОВУШКА)", npc.x, npc.y - 0.5, "#f1c40f");
                        this.grid = this.grid.filter(c => c !== trap);
                        window.ui.log("Жук наступил на ловушку!");
                        this.screenShake = 8;
                        if(window.sfx) window.sfx.alien();
                        if (npc.hp <= 0) {
                            this.addItem('Мясо жука', 1);
                            this.addItem('Металлолом', 1);
                        }
                    }
                }
            } else if (!npc.hostile) {
                const dirs = [[0,1], [0,-1], [1,0], [-1,0]];
                const dir = dirs[Math.floor(Math.random() * dirs.length)];
                if (!this.getCell(npc.x + dir[0], npc.y + dir[1]) && !this.getNPC(npc.x + dir[0], npc.y + dir[1]) && (this.state.player.x !== npc.x + dir[0] || this.state.player.y !== npc.y + dir[1])) {
                    npc.x += dir[0];
                    npc.y += dir[1];
                }
            }
        });
    }

    loop(time) {
        // Smooth Lerp Movement
        this.state.player.renderX += (this.state.player.x - this.state.player.renderX) * 0.15;
        this.state.player.renderY += (this.state.player.y - this.state.player.renderY) * 0.15;
        
        // Decay lunge animations
        this.state.player.lungeX *= 0.7;
        this.state.player.lungeY *= 0.7;

        this.grid.forEach(c => {
            if (c.renderX !== undefined) {
                c.renderX += (c.x - c.renderX) * 0.2;
                c.renderY += (c.y - c.renderY) * 0.2;
            }
        });

        this.npcs.forEach(n => {
            n.renderX += (n.x - n.renderX) * 0.15;
            n.renderY += (n.y - n.renderY) * 0.15;
            n.lungeX *= 0.7;
            n.lungeY *= 0.7;
        });

        // Camera follow
        this.camera.x += (this.state.player.renderX - this.camera.x) * 0.15;
        this.camera.y += (this.state.player.renderY - this.camera.y) * 0.15;

        if (this.screenShake > 0) this.screenShake *= 0.8;
        if (this.screenShake < 0.5) this.screenShake = 0;

        this.particles.forEach(p => {
            p.x += p.vx; p.y += p.vy; p.life += 0.03;
            if (p.x < -2000) p.x = 2000; if (p.x > 2000) p.x = -2000;
            if (p.y < -2000) p.y = 2000; if (p.y > 2000) p.y = -2000;
        });

        this.clouds.forEach(c => {
            c.x += c.speed;
            if (c.x > 4000) { c.x = -4000; c.y = (Math.random() - 0.5) * 4000; }
        });

        this.fct.forEach(f => {
            f.y -= 0.03; f.life -= 0.02;
        });
        this.fct = this.fct.filter(f => f.life > 0);

        this.render(time);
        requestAnimationFrame((t) => this.loop(t));
    }

    drawCharacter(time, isPlayer, id) {
        const bob = Math.sin(time / 250 + id) * 3;
        this.ctx.translate(0, bob);
        
        this.ctx.fillStyle = 'rgba(0,0,0,0.5)';
        this.ctx.beginPath(); this.ctx.ellipse(0, 8, 20, 15, 0, 0, Math.PI*2); this.ctx.fill();

        this.ctx.fillStyle = '#2c3e50';
        this.ctx.beginPath(); this.ctx.roundRect(-15, -18, 30, 14, 4); this.ctx.fill();
        this.ctx.strokeStyle = '#1e272e'; this.ctx.lineWidth = 2; this.ctx.stroke();

        this.ctx.fillStyle = isPlayer ? '#ecf0f1' : '#c23616';
        this.ctx.beginPath(); this.ctx.roundRect(-16, -10, 32, 20, 8); this.ctx.fill();
        this.ctx.strokeStyle = isPlayer ? '#bdc3c7' : '#8c2610'; this.ctx.stroke();

        this.ctx.beginPath(); this.ctx.roundRect(-22, -6, 8, 20, 4); this.ctx.fill(); this.ctx.stroke();
        this.ctx.beginPath(); this.ctx.roundRect(14, -6, 8, 20, 4); this.ctx.fill(); this.ctx.stroke();

        this.ctx.fillStyle = '#95a5a6';
        this.ctx.beginPath(); this.ctx.arc(0, -5, 14, 0, Math.PI*2); this.ctx.fill();
        this.ctx.strokeStyle = '#7f8c8d'; this.ctx.stroke();
        
        if (isPlayer) {
            this.ctx.fillStyle = '#00a8ff';
            this.ctx.shadowBlur = 12; this.ctx.shadowColor = '#00a8ff';
            this.ctx.beginPath(); this.ctx.ellipse(0, -10, 10, 5, 0, 0, Math.PI*2); this.ctx.fill();
            this.ctx.shadowBlur = 0;
        } else {
            this.ctx.fillStyle = '#2f3640';
            this.ctx.beginPath(); this.ctx.ellipse(0, -10, 10, 5, 0, 0, Math.PI*2); this.ctx.fill();
        }
    }

    drawBug(time, id) {
        const bob = Math.sin(time / 200 + id) * 2;
        this.ctx.translate(0, bob);
        
        this.ctx.shadowColor = 'rgba(0,0,0,0.6)';
        this.ctx.shadowBlur = 8; this.ctx.shadowOffsetY = 6;

        this.ctx.strokeStyle = '#8e44ad';
        this.ctx.lineWidth = 3;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.beginPath();
        const legAnim = Math.sin(time / 150 + id) * 6;
        
        this.ctx.moveTo(-6, -8); this.ctx.lineTo(-20, -14 + legAnim);
        this.ctx.moveTo(-8, 2);  this.ctx.lineTo(-24, 2 - legAnim);
        this.ctx.moveTo(-6, 12); this.ctx.lineTo(-18, 16 + legAnim);
        this.ctx.moveTo(6, -8);  this.ctx.lineTo(20, -14 - legAnim);
        this.ctx.moveTo(8, 2);   this.ctx.lineTo(24, 2 + legAnim);
        this.ctx.moveTo(6, 12);  this.ctx.lineTo(18, 16 - legAnim);
        this.ctx.stroke();

        this.ctx.shadowColor = 'transparent';

        this.ctx.fillStyle = '#2c3e50';
        this.ctx.beginPath(); this.ctx.ellipse(0, 8, 12, 16, 0, 0, Math.PI*2); this.ctx.fill();
        this.ctx.strokeStyle = '#8e44ad'; this.ctx.stroke();

        this.ctx.fillStyle = '#34495e';
        this.ctx.beginPath(); this.ctx.ellipse(0, -8, 10, 10, 0, 0, Math.PI*2); this.ctx.fill();
        this.ctx.stroke();

        this.ctx.strokeStyle = '#c0392b';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath(); this.ctx.moveTo(-4, -16); this.ctx.bezierCurveTo(-10, -22, -14, -12, -4, -26); this.ctx.stroke();
        this.ctx.beginPath(); this.ctx.moveTo(4, -16);  this.ctx.bezierCurveTo(10, -22, 14, -12, 4, -26); this.ctx.stroke();

        this.ctx.fillStyle = '#e74c3c';
        this.ctx.shadowBlur = 10; this.ctx.shadowColor = '#e74c3c';
        this.ctx.beginPath(); this.ctx.arc(-4, -12, 2.5, 0, Math.PI*2); this.ctx.fill();
        this.ctx.beginPath(); this.ctx.arc(4, -12, 2.5, 0, Math.PI*2); this.ctx.fill();
        this.ctx.shadowBlur = 0;
    }

    drawWall() {
        this.ctx.shadowColor = 'rgba(0,0,0,0.6)';
        this.ctx.shadowBlur = 8; this.ctx.shadowOffsetY = 6;
        
        // Isometric Block
        this.ctx.fillStyle = '#7f8fa6'; // Top
        this.ctx.beginPath(); this.ctx.moveTo(0, -28); this.ctx.lineTo(24, -12); this.ctx.lineTo(0, 4); this.ctx.lineTo(-24, -12); this.ctx.closePath(); this.ctx.fill();
        
        this.ctx.fillStyle = '#353b48'; // Left
        this.ctx.beginPath(); this.ctx.moveTo(-24, -12); this.ctx.lineTo(0, 4); this.ctx.lineTo(0, 24); this.ctx.lineTo(-24, 8); this.ctx.closePath(); this.ctx.fill();
        
        this.ctx.fillStyle = '#2f3640'; // Right
        this.ctx.beginPath(); this.ctx.moveTo(0, 4); this.ctx.lineTo(24, -12); this.ctx.lineTo(24, 8); this.ctx.lineTo(0, 24); this.ctx.closePath(); this.ctx.fill();

        this.ctx.strokeStyle = '#dcdde1'; this.ctx.lineWidth = 1;
        this.ctx.stroke();
        this.ctx.shadowColor = 'transparent';
    }

    render(time) {
        let cx = this.canvas.width / 2;
        let cy = this.canvas.height / 2;

        if (this.screenShake > 0) {
            cx += (Math.random() - 0.5) * this.screenShake;
            cy += (Math.random() - 0.5) * this.screenShake;
        }

        this.ctx.fillStyle = '#11141a'; 
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.save();
        this.ctx.translate(cx, cy);

        // Floors (Base Layer)
        for (let f of this.floors) {
            const px = (f.x - this.camera.x) * CELL_SIZE;
            const py = (f.y - this.camera.y) * CELL_SIZE;
            if (px < -cx - CELL_SIZE || px > cx + CELL_SIZE || py < -cy - CELL_SIZE || py > cy + CELL_SIZE) continue;
            
            this.ctx.save();
            this.ctx.translate(px, py);
            this.ctx.fillStyle = '#2f3542';
            this.ctx.strokeStyle = '#57606f';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath(); this.ctx.roundRect(-30, -30, 60, 60, 4); this.ctx.fill(); this.ctx.stroke();
            this.ctx.fillStyle = '#1e242c';
            this.ctx.fillRect(-20, -20, 40, 40);
            this.ctx.restore();
        }

        // Ground Clutter
        for (let d of this.decorations) {
            const px = (d.x - this.camera.x) * CELL_SIZE;
            const py = (d.y - this.camera.y) * CELL_SIZE;
            if (px < -cx - CELL_SIZE || px > cx + CELL_SIZE || py < -cy - CELL_SIZE || py > cy + CELL_SIZE) continue;
            
            this.ctx.save();
            this.ctx.translate(px, py);
            this.ctx.rotate(d.rot);
            this.ctx.scale(d.scale, d.scale);
            this.ctx.globalAlpha = 0.4;
            if (d.type === 0) {
                this.ctx.fillStyle = '#2d3436';
                this.ctx.beginPath(); this.ctx.arc(0,0, 4, 0, Math.PI*2); this.ctx.fill();
            } else if (d.type === 1) {
                this.ctx.strokeStyle = '#00b894'; this.ctx.lineWidth = 1;
                this.ctx.beginPath(); this.ctx.moveTo(0,0); this.ctx.lineTo(-4,-6); this.ctx.stroke();
                this.ctx.beginPath(); this.ctx.moveTo(2,0); this.ctx.lineTo(6,-8); this.ctx.stroke();
            } else if (d.type === 2) {
                this.ctx.fillStyle = '#1e272e'; this.ctx.fillRect(-6, -2, 12, 4);
            } else {
                this.ctx.strokeStyle = '#1e272e'; this.ctx.lineWidth = 1;
                this.ctx.beginPath(); this.ctx.arc(0,0, 6, 0, Math.PI); this.ctx.stroke();
            }
            this.ctx.restore();
        }

        let renderables = [
            ...this.grid.map(g => ({...g, isEnt: false})),
            ...this.npcs.filter(n => n.hp > 0).map(n => ({...n, isNPC: true})),
            { renderX: this.state.player.renderX, renderY: this.state.player.renderY, isPlayer: true, id: 999, lungeX: this.state.player.lungeX, lungeY: this.state.player.lungeY }
        ];

        renderables.sort((a, b) => a.renderY - b.renderY);

        for (const item of renderables) {
            const px = (item.renderX - this.camera.x + (item.lungeX || 0)) * CELL_SIZE;
            const py = (item.renderY - this.camera.y + (item.lungeY || 0)) * CELL_SIZE;
            
            if (px < -cx - CELL_SIZE * 2 || px > cx + CELL_SIZE * 2 || py < -cy - CELL_SIZE * 2 || py > cy + CELL_SIZE * 2) continue;

            this.ctx.save();
            this.ctx.translate(px, py);
            
            if (item.isPlayer || item.type === 'cosmonaut') {
                if (item.isPlayer) {
                    if (this.state.player.dir === 1) this.ctx.rotate(Math.PI / 2);
                    if (this.state.player.dir === 2) this.ctx.rotate(Math.PI);
                    if (this.state.player.dir === 3) this.ctx.rotate(-Math.PI / 2);
                }
                this.drawCharacter(time, item.isPlayer, item.id);
            } 
            else if (item.type === 'bug') {
                this.drawBug(time, item.id);
            }
            else {
                const bob = Math.sin(time / 600 + (item.id || 0)) * 1.5;
                const sway = Math.sin(time / 1000 + (item.id || 0)) * 0.05;
                
                this.ctx.translate(0, bob);
                if (item.type === 'alien_tree') this.ctx.rotate(sway);

                switch(item.type) {
                    case 'steel_wall': this.drawWall(); break;
                    case 'alien_tree':
                        this.ctx.shadowColor = 'rgba(0,0,0,0.6)'; this.ctx.shadowBlur = 10; this.ctx.shadowOffsetY = 8;
                        this.ctx.fillStyle = '#3e2723'; this.ctx.beginPath(); this.ctx.arc(0, 0, 10, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.lineWidth=4; this.ctx.strokeStyle='#3e2723';
                        this.ctx.beginPath(); this.ctx.moveTo(0,0); this.ctx.lineTo(-14, 12); this.ctx.stroke();
                        this.ctx.beginPath(); this.ctx.moveTo(0,0); this.ctx.lineTo(16, 6); this.ctx.stroke();
                        this.ctx.shadowColor = 'transparent';
                        const canopies = [{x: -10, y: -10, r: 16, c: '#00b894'}, {x: 12, y: -6, r: 14, c: '#00cec9'}, {x: -4, y: 12, r: 18, c: '#55efc4'}, {x: 0, y: 0, r: 24, c: '#00b894'}];
                        // Breathing canopy scale
                        const canScale = 1 + Math.sin(time/400 + item.id)*0.05;
                        this.ctx.scale(canScale, canScale);
                        for(let c of canopies) {
                            this.ctx.fillStyle = c.c; this.ctx.beginPath(); this.ctx.arc(c.x, c.y, c.r, 0, Math.PI*2); this.ctx.fill();
                            this.ctx.fillStyle = 'rgba(255,255,255,0.25)'; this.ctx.beginPath(); this.ctx.arc(c.x - c.r*0.3, c.y - c.r*0.3, c.r*0.4, 0, Math.PI*2); this.ctx.fill();
                        }
                        break;
                    case 'crystal':
                        this.ctx.shadowColor = 'rgba(0,0,0,0.6)'; this.ctx.shadowBlur = 10; this.ctx.shadowOffsetY = 6;
                        this.ctx.fillStyle = '#2d3436'; this.ctx.beginPath(); this.ctx.moveTo(-16, -8); this.ctx.lineTo(8, -14); this.ctx.lineTo(22, 6); this.ctx.lineTo(6, 18); this.ctx.lineTo(-18, 12); this.ctx.closePath(); this.ctx.fill();
                        this.ctx.shadowColor = 'transparent';
                        const drawPillar = (x, y, w, h, cTop, cLeft, cRight) => {
                            this.ctx.save(); this.ctx.translate(x, y);
                            this.ctx.fillStyle = cTop; this.ctx.beginPath(); this.ctx.moveTo(0, -h); this.ctx.lineTo(w, -h+w*0.5); this.ctx.lineTo(0, -h+w); this.ctx.lineTo(-w, -h+w*0.5); this.ctx.closePath(); this.ctx.fill();
                            this.ctx.fillStyle = cLeft; this.ctx.beginPath(); this.ctx.moveTo(-w, -h+w*0.5); this.ctx.lineTo(0, -h+w); this.ctx.lineTo(0, 0); this.ctx.lineTo(-w, -w*0.5); this.ctx.closePath(); this.ctx.fill();
                            this.ctx.fillStyle = cRight; this.ctx.beginPath(); this.ctx.moveTo(0, -h+w); this.ctx.lineTo(w, -h+w*0.5); this.ctx.lineTo(w, -w*0.5); this.ctx.lineTo(0, 0); this.ctx.closePath(); this.ctx.fill();
                            this.ctx.restore();
                        }
                        const cryPulse = 1 + Math.sin(time/300 + item.id)*0.02;
                        this.ctx.scale(1, cryPulse);
                        drawPillar(-6, 6, 8, 22, '#81ecec', '#00cec9', '#00b894');
                        drawPillar(8, -2, 6, 16, '#74b9ff', '#0984e3', '#0097e6');
                        drawPillar(-2, -6, 10, 26, '#a29bfe', '#6c5ce7', '#4834d4');
                        break;
                    case 'strange_mound':
                        this.ctx.fillStyle = '#596275';
                        this.ctx.beginPath(); this.ctx.ellipse(0, 0, 26, 16, 0, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.fillStyle = '#303952';
                        this.ctx.beginPath(); this.ctx.ellipse(4, -4, 18, 10, 0, 0, Math.PI*2); this.ctx.fill();
                        // Glow peeking through
                        this.ctx.fillStyle = 'rgba(234, 32, 39, 0.5)';
                        this.ctx.shadowBlur = 10; this.ctx.shadowColor = '#ea2027';
                        this.ctx.beginPath(); this.ctx.arc(-8, 4, 4, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.arc(10, 2, 2, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.shadowBlur = 0;
                        break;
                    case 'sputnik':
                        this.ctx.fillStyle = '#c23616';
                        this.ctx.beginPath(); this.ctx.arc(0, 0, 16, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.strokeStyle = '#e1b12c'; this.ctx.lineWidth = 4;
                        this.ctx.beginPath(); this.ctx.moveTo(-20, -20); this.ctx.lineTo(20, 20); this.ctx.stroke();
                        this.ctx.beginPath(); this.ctx.moveTo(-20, 20); this.ctx.lineTo(20, -20); this.ctx.stroke();
                        this.ctx.fillStyle = '#fbc531';
                        this.ctx.shadowBlur = 30; this.ctx.shadowColor = '#fbc531';
                        this.ctx.beginPath(); this.ctx.arc(0, 0, 8 + Math.sin(time/100)*4, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.shadowBlur = 0;
                        break;
                    case 'alien_artifact':
                        this.ctx.shadowColor = 'rgba(0,0,0,0.6)'; this.ctx.shadowBlur = 8; this.ctx.shadowOffsetY = 6;
                        this.ctx.fillStyle = '#1e272e'; this.ctx.beginPath(); this.ctx.moveTo(-14, -22); this.ctx.lineTo(14, -22); this.ctx.lineTo(18, 22); this.ctx.lineTo(-18, 22); this.ctx.closePath(); this.ctx.fill();
                        this.ctx.shadowColor = 'transparent';
                        this.ctx.strokeStyle = '#f1c40f'; this.ctx.lineWidth = 2;
                        this.ctx.beginPath(); this.ctx.moveTo(-8, -16); this.ctx.lineTo(-8, 16); this.ctx.stroke();
                        this.ctx.beginPath(); this.ctx.moveTo(8, -16); this.ctx.lineTo(8, 16); this.ctx.stroke();
                        this.ctx.fillStyle = '#f39c12'; this.ctx.shadowBlur = 25; this.ctx.shadowColor = '#f39c12';
                        const pulse = Math.sin(time / 200 + item.id) * 4;
                        this.ctx.beginPath(); this.ctx.arc(0, 0, 8 + pulse, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.shadowBlur = 0;
                        break;
                    case 'crate':
                        this.ctx.fillStyle = '#7f8fa6'; this.ctx.beginPath(); this.ctx.roundRect(-24, -24, 48, 48, 4); this.ctx.fill();
                        this.ctx.strokeStyle = '#2f3640'; this.ctx.lineWidth = 4; this.ctx.stroke();
                        this.ctx.fillStyle = '#dcdde1';
                        this.ctx.beginPath(); this.ctx.roundRect(-20, -20, 18, 18, 2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.roundRect(2, -20, 18, 18, 2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.roundRect(-20, 2, 18, 18, 2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.roundRect(2, 2, 18, 18, 2); this.ctx.fill();
                        this.ctx.fillStyle = '#e1b12c'; this.ctx.beginPath(); this.ctx.arc(0, 0, 6, 0, Math.PI*2); this.ctx.fill();
                        break;
                    case 'alien_berry_bush':
                        this.ctx.fillStyle = '#1e272e'; this.ctx.beginPath(); this.ctx.arc(0, 4, 12, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.fillStyle = '#2d3436'; this.ctx.beginPath(); this.ctx.arc(-6, -2, 10, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.arc(8, -4, 14, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.fillStyle = '#ff4757';
                        this.ctx.beginPath(); this.ctx.arc(-8, -6, 3, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.arc(6, -8, 4, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.arc(2, 2, 3, 0, Math.PI*2); this.ctx.fill();
                        break;
                    case 'oxygen_geyser':
                        this.ctx.fillStyle = '#353b48'; this.ctx.beginPath(); this.ctx.ellipse(0, 0, 16, 8, 0, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.fillStyle = '#0abde3'; this.ctx.globalAlpha = 0.5 + Math.sin(time/200)*0.2;
                        this.ctx.beginPath(); this.ctx.ellipse(0, -4, 10, 5, 0, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.globalAlpha = 1.0;
                        break;
                    case 'crashed_drone':
                        this.ctx.fillStyle = '#f1f2f6'; this.ctx.beginPath(); this.ctx.moveTo(-16, -16); this.ctx.lineTo(0, -24); this.ctx.lineTo(16, -8); this.ctx.lineTo(8, 16); this.ctx.lineTo(-8, 8); this.ctx.closePath(); this.ctx.fill();
                        this.ctx.strokeStyle = '#2f3542'; this.ctx.lineWidth=2; this.ctx.stroke();
                        this.ctx.fillStyle = '#ff4757'; this.ctx.beginPath(); this.ctx.arc(-4, -12, 4, 0, Math.PI*2); this.ctx.fill();
                        break;
                    case 'spore_pod':
                        this.ctx.fillStyle = '#9b59b6'; this.ctx.beginPath(); this.ctx.ellipse(0, 0, 14 + Math.sin(time/150)*2, 12, 0, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.strokeStyle = '#8e44ad'; this.ctx.lineWidth=3; this.ctx.stroke();
                        this.ctx.fillStyle = '#1abc9c'; this.ctx.beginPath(); this.ctx.arc(-4, -4, 2, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.beginPath(); this.ctx.arc(6, 2, 3, 0, Math.PI*2); this.ctx.fill();
                        break;
                    case 'auto_turret':
                        this.ctx.fillStyle = '#2f3640'; this.ctx.beginPath(); this.ctx.roundRect(-16, -16, 32, 32, 4); this.ctx.fill();
                        this.ctx.fillStyle = '#fbc531'; this.ctx.beginPath(); this.ctx.arc(0, 0, 10, 0, Math.PI*2); this.ctx.fill();
                        this.ctx.strokeStyle = '#e1b12c'; this.ctx.lineWidth=4; this.ctx.beginPath(); this.ctx.moveTo(0,0); this.ctx.lineTo(0, -20); this.ctx.stroke();
                        break;
                    case 'energy_trap':
                        this.ctx.strokeStyle = '#ff4757'; this.ctx.lineWidth = 2;
                        this.ctx.beginPath(); this.ctx.arc(0, 0, 14, 0, Math.PI*2); this.ctx.stroke();
                        this.ctx.fillStyle = 'rgba(255, 71, 87, 0.3)'; this.ctx.fill();
                        this.ctx.fillStyle = '#ff4757'; this.ctx.beginPath(); this.ctx.arc(0, 0, 4, 0, Math.PI*2); this.ctx.fill();
                        break;
                }
            }
            
            this.ctx.restore();
        }

        // Spores
        this.ctx.fillStyle = 'rgba(85, 230, 193, 0.6)';
        for (let p of this.particles) {
            const px = p.x - this.camera.x * CELL_SIZE;
            const py = p.y - this.camera.y * CELL_SIZE;
            if (px < -cx || px > cx || py < -cy || py > cy) continue;
            const size = (Math.sin(p.life) + 1.5) * 2;
            this.ctx.beginPath(); this.ctx.arc(px, py, size, 0, Math.PI*2); this.ctx.fill();
        }

        // Lighting overlay
        this.ctx.fillStyle = '#0a0a0c'; 
        this.ctx.globalCompositeOperation = 'hard-light';
        
        const pScreenX = (this.state.player.renderX - this.camera.x) * CELL_SIZE;
        const pScreenY = (this.state.player.renderY - this.camera.y) * CELL_SIZE;
        
        const grad = this.ctx.createRadialGradient(pScreenX, pScreenY, 60, pScreenX, pScreenY, 500);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.98)');
        this.ctx.fillStyle = grad;
        this.ctx.fillRect(-cx, -cy, this.canvas.width, this.canvas.height);

        this.ctx.save();
        this.ctx.translate(pScreenX, pScreenY);
        if (this.state.player.dir === 1) this.ctx.rotate(Math.PI / 2);
        if (this.state.player.dir === 2) this.ctx.rotate(Math.PI);
        if (this.state.player.dir === 3) this.ctx.rotate(-Math.PI / 2);
        const coneGrad = this.ctx.createLinearGradient(0, 0, 0, -400);
        coneGrad.addColorStop(0, 'rgba(255,255,255,0.15)');
        coneGrad.addColorStop(1, 'rgba(255,255,255,0)');
        this.ctx.fillStyle = coneGrad;
        this.ctx.beginPath(); this.ctx.moveTo(0, 0); this.ctx.lineTo(-150, -400); this.ctx.lineTo(150, -400); this.ctx.closePath(); this.ctx.fill();
        this.ctx.restore();

        this.grid.forEach(cell => {
            if (cell.type === 'alien_artifact' || cell.type === 'sputnik' || cell.type === 'strange_mound') {
                const lx = (cell.renderX - this.camera.x) * CELL_SIZE;
                const ly = (cell.renderY - this.camera.y) * CELL_SIZE;
                const artifactGrad = this.ctx.createRadialGradient(lx, ly, 0, lx, ly, 200);
                if(cell.type === 'strange_mound') artifactGrad.addColorStop(0, 'rgba(234, 32, 39, 0.4)');
                else artifactGrad.addColorStop(0, 'rgba(234, 181, 67, 0.4)');
                artifactGrad.addColorStop(1, 'rgba(0,0,0,0)');
                this.ctx.fillStyle = artifactGrad;
                this.ctx.fillRect(lx - 200, ly - 200, 400, 400);
            }
        });

        this.ctx.globalCompositeOperation = 'source-over';

        // High-altitude Fog
        this.ctx.fillStyle = 'rgba(20, 25, 35, 0.3)';
        for(let c of this.clouds) {
            const cx_screen = (c.x - this.camera.x * CELL_SIZE * 0.3) % 4000 - 2000;
            const cy_screen = (c.y - this.camera.y * CELL_SIZE * 0.3) % 4000 - 2000;
            this.ctx.beginPath(); this.ctx.arc(cx_screen, cy_screen, c.size, 0, Math.PI*2); this.ctx.fill();
        }

        // FCT
        this.ctx.font = 'bold 24px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        for (let f of this.fct) {
            this.ctx.fillStyle = f.color;
            this.ctx.strokeStyle = '#000'; this.ctx.lineWidth = 4;
            this.ctx.globalAlpha = Math.max(0, f.life);
            const px = (f.x - this.camera.x) * CELL_SIZE;
            const py = (f.y - this.camera.y) * CELL_SIZE;
            this.ctx.strokeText(f.text, px, py - 40);
            this.ctx.fillText(f.text, px, py - 40);
        }
        this.ctx.globalAlpha = 1.0;

        // Build Mode UI Overlay
        if (this.state.buildMode) {
            this.ctx.fillStyle = '#f1c40f';
            this.ctx.fillText(`СТРОИТЕЛЬСТВО: ${this.state.buildMode} (ЛКМ чтобы строить)`, 0, cy - 40);
        }

        const vigGrad = this.ctx.createRadialGradient(0, 0, this.canvas.height*0.3, 0, 0, this.canvas.height*0.8);
        vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
        vigGrad.addColorStop(1, 'rgba(0,0,0,0.6)');
        this.ctx.fillStyle = vigGrad;
        this.ctx.fillRect(-cx, -cy, this.canvas.width, this.canvas.height);

        this.ctx.restore();
    }
}

window.addEventListener('load', () => {
    window.game = new Game();
});
