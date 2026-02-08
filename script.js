// DOM Elements & Configuration
const updateInterval = 1000; // 1 second updates for simulation
const trafficGenInterval = 2000; // 2 seconds between random traffic additions

// App State
const state = {
    isRunning: false,
    lanes: {
        north: { count: 0, waitingTime: 0 },
        south: { count: 0, waitingTime: 0 },
        east: { count: 0, waitingTime: 0 },
        west: { count: 0, waitingTime: 0 }
    },
    activeLane: null, // 'north', 'south', 'east', 'west'
    timer: 0,
    stats: {
        totalGenerated: 0,
        totalPassed: 0,
        totalWaitTime: 0, // Cumulative seconds
        startTime: null
    }
};

// Configuration for density thresholds
const DENSITY_THRESHOLDS = {
    LOW: 10,
    MEDIUM: 20,
    HIGH: 30
};

// DOM References
const els = {
    startBtn: document.getElementById('btn-start'),
    stopBtn: document.getElementById('btn-stop'),
    resetBtn: document.getElementById('btn-reset'),
    
    // Status
    activeLaneDisplay: document.getElementById('active-lane'),
    timerDisplay: document.getElementById('timer-display'),
    
    // Stats
    totalVehiclesDisplay: document.getElementById('total-vehicles'),
    avgWaitTimeDisplay: document.getElementById('avg-wait-time'),
    simTimeDisplay: document.getElementById('sim-time'),
    efficiencyDisplay: document.getElementById('efficiency-display'),
    totalPassedDisplay: document.getElementById('total-passed'),
    detailedAvgWaitDisplay: document.getElementById('detailed-avg-wait'),
    
    // Lanes
    lanes: {
        north: { count: document.getElementById('count-north'), density: document.getElementById('density-north'), light: document.getElementById('light-north') },
        south: { count: document.getElementById('count-south'), density: document.getElementById('density-south'), light: document.getElementById('light-south') },
        east: { count: document.getElementById('count-east'), density: document.getElementById('density-east'), light: document.getElementById('light-east') },
        west: { count: document.getElementById('count-west'), density: document.getElementById('density-west'), light: document.getElementById('light-west') }
    }
};

// Intervals
let simIntervalId = null;
let trafficGenIntervalId = null;

// --- Core Logic ---

function init() {
    setupEventListeners();
    updateUI();
}

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
            document.getElementById(btn.dataset.tab).classList.remove('hidden');
        });
    });

    // Controls
    els.startBtn.addEventListener('click', startSimulation);
    els.stopBtn.addEventListener('click', stopSimulation);
    els.resetBtn.addEventListener('click', resetSimulation);
}

function startSimulation() {
    if (state.isRunning) return;
    state.isRunning = true;
    state.stats.startTime = Date.now();
    
    els.startBtn.disabled = true;
    els.stopBtn.disabled = false;
    
    // Pick initial active lane if none
    if (!state.activeLane) {
        switchSignal(decideNextLane());
    }

    // Start Loops
    simIntervalId = setInterval(simulationTick, 1000);
    trafficGenIntervalId = setInterval(generateTraffic, 2000);
}

function stopSimulation() {
    state.isRunning = false;
    els.startBtn.disabled = false;
    els.stopBtn.disabled = true;
    
    clearInterval(simIntervalId);
    clearInterval(trafficGenIntervalId);
}

function resetSimulation() {
    stopSimulation();
    
    // Reset State
    ['north', 'south', 'east', 'west'].forEach(lane => {
        state.lanes[lane].count = 0;
        state.lanes[lane].waitingTime = 0;
    });
    state.activeLane = null;
    state.timer = 0;
    state.stats = { totalGenerated: 0, totalPassed: 0, totalWaitTime: 0, startTime: null };
    
    // Reset UI
    updateUI();
    document.querySelectorAll('.light').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.light.red').forEach(l => l.classList.add('active')); // All red by default
    els.activeLaneDisplay.textContent = 'None';
    els.timerDisplay.textContent = '00s';
}

function simulationTick() {
    // 1. Decrement Timer
    if (state.timer > 0) {
        state.timer--;
        
        // Traffic Flow from Active Lane
        if (state.activeLane && state.lanes[state.activeLane].count > 0) {
            // Assume 1 vehicle passes every second roughly
            state.lanes[state.activeLane].count--;
            state.stats.totalPassed++;
        }
    } else {
        // Time is up, switch signal
        const nextLane = decideNextLane();
        switchSignal(nextLane);
    }
    
    // 2. Update Wait Times for inactive lanes
    Object.keys(state.lanes).forEach(lane => {
        if (lane !== state.activeLane) {
            // Add wait time for every vehicle in queue
            state.stats.totalWaitTime += state.lanes[lane].count; 
        }
    });

    updateUI();
}

function generateTraffic() {
    // Randomly add vehicles to non-active lanes
    const lanes = ['north', 'south', 'east', 'west'];
    lanes.forEach(lane => {
        // Higher chance to add traffic to busy roads? pure random for now
        if (Math.random() > 0.4) {
             // Add 1-3 vehicles
            const amount = Math.floor(Math.random() * 3) + 1;
            addTraffic(lane, amount);
        }
    });
}

// Exposed to global scope for manual buttons
window.addTraffic = function(lane, amount = 1) {
    state.lanes[lane].count += amount;
    state.stats.totalGenerated += amount;
    updateUI();
};

function decideNextLane() {
    // AI Logic: Find lane with max traffic
    const lanes = ['north', 'south', 'east', 'west'];
    let maxLane = lanes[0];
    let maxCount = -1;
    
    lanes.forEach(lane => {
        if (lane === state.activeLane) return; // Don't pick self if possible, unless others are empty?
        
        // Simple Heuristic: Count
        // Advanced: Count * WaitTime?
        if (state.lanes[lane].count > maxCount) {
            maxCount = state.lanes[lane].count;
            maxLane = lane;
        }
    });
    
    return maxLane;
}

function switchSignal(newLane) {
    state.activeLane = newLane;
    
    // Calculate Green Time based on density
    // Min 5s, Max 30s. approx 1s per vehicle
    const count = state.lanes[newLane].count;
    let duration = 5 + (count * 1.5); 
    duration = Math.min(Math.max(duration, 5), 30); // Clamp
    
    state.timer = Math.floor(duration);
    
    // Update Lights Visuals
    updateLights(newLane);
}

function updateLights(activeLane) {
    const lanes = ['north', 'south', 'east', 'west'];
    
    lanes.forEach(lane => {
        const lightEl = els.lanes[lane].light;
        const lights = {
            red: lightEl.querySelector('.red'),
            yellow: lightEl.querySelector('.yellow'),
            green: lightEl.querySelector('.green')
        };
        
        // Reset all
        lights.red.classList.remove('active');
        lights.yellow.classList.remove('active');
        lights.green.classList.remove('active');
        
        if (lane === activeLane) {
            lights.green.classList.add('active');
        } else {
            lights.red.classList.add('active');
        }
    });
}

function updateUI() {
    // Update Lane Counts & Density
    Object.keys(state.lanes).forEach(lane => {
        const count = state.lanes[lane].count;
        const el = els.lanes[lane];
        el.count.textContent = count;
        
        // Density Badge
        el.density.className = 'density-badge';
        if (count < DENSITY_THRESHOLDS.LOW) {
            el.density.classList.add('low');
            el.density.textContent = 'Low';
        } else if (count < DENSITY_THRESHOLDS.MEDIUM) {
            el.density.classList.add('medium');
            el.density.textContent = 'Medium';
        } else {
            el.density.classList.add('high');
            el.density.textContent = 'High';
        }
    });
    
    // Controls
    els.activeLaneDisplay.textContent = state.activeLane ? state.activeLane.toUpperCase() : 'None';
    els.activeLaneDisplay.className = 'value highlight ' + (state.activeLane || '');
    els.timerDisplay.textContent = state.timer + 's';
    
    // Stats
    els.totalVehiclesDisplay.textContent = state.stats.totalGenerated;
    els.totalPassedDisplay.textContent = state.stats.totalPassed;
    
    // Avg Wait Time = Total Wait Time / Total Passed (approx)
    // Avoid division by zero
    const avgWait = state.stats.totalPassed > 0 
        ? (state.stats.totalWaitTime / state.stats.totalPassed).toFixed(1) 
        : '0';
    els.avgWaitTimeDisplay.textContent = avgWait + 's';
    els.detailedAvgWaitDisplay.textContent = avgWait + 's';
    
    // Efficiency
    const eff = state.stats.totalGenerated > 0 
        ? ((state.stats.totalPassed / state.stats.totalGenerated) * 100).toFixed(1)
        : '100';
    els.efficiencyDisplay.textContent = eff + '%';
    
    // Simulation Time
    if (state.stats.startTime) {
        const elapsed = Math.floor((Date.now() - state.stats.startTime) / 1000);
        const mins = Math.floor(elapsed / 60).toString().padStart(2, '0');
        const secs = (elapsed % 60).toString().padStart(2, '0');
        els.simTimeDisplay.textContent = `${mins}:${secs}`;
    }
}

// Initialize
init();
