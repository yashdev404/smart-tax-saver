// --- LOGIC CLASSES ---

class TaxPayer {
    constructor(income, invest80c, invest80d, investNps, investHome) {
        this.income = parseFloat(income) || 0;
        this.investments = {
            '80C': parseFloat(invest80c) || 0,
            '80D': parseFloat(invest80d) || 0,
            'NPS': parseFloat(investNps) || 0,
            'HOME': parseFloat(investHome) || 0
        };
    }
    getIncome() { return this.income; }
    getInvestment(type) { return this.investments[type] || 0; }
}

class TaxRegime {
    constructor(name) { this.name = name; }
    formatCurrency(amount) {
        return "₹" + Math.round(amount).toLocaleString('en-IN');
    }
}

class OldRegime extends TaxRegime {
    constructor() { super("Old Regime"); }

    calculateTax(payer) {
        let grossIncome = payer.getIncome();
        const standardDeduction = 50000;

        const ded80c = Math.min(payer.getInvestment('80C'), 150000);
        const ded80d = Math.min(payer.getInvestment('80D'), 25000);
        const dedNps = Math.min(payer.getInvestment('NPS'), 50000);
        const dedHome = Math.min(payer.getInvestment('HOME'), 200000);

        const totalDeductions = ded80c + ded80d + dedNps + dedHome + standardDeduction;
        const taxableIncome = Math.max(0, grossIncome - totalDeductions);
        
        let tax = 0;
        if (taxableIncome > 1000000) {
            tax += (taxableIncome - 1000000) * 0.30 + 112500;
        } else if (taxableIncome > 500000) {
            tax += (taxableIncome - 500000) * 0.20 + 12500;
        } else if (taxableIncome > 250000) {
            tax += (taxableIncome - 250000) * 0.05;
        }

        if (taxableIncome <= 500000) tax = 0; // Rebate 87A

        const cess = tax * 0.04;
        return { 
            tax: tax + cess, 
            taxableIncome: taxableIncome, 
            deductionsUsed: totalDeductions 
        };
    }
}

class NewRegime extends TaxRegime {
    constructor() { super("New Regime"); }

    calculateTax(payer) {
        let taxableIncome = payer.getIncome();
        const standardDeduction = 50000;
        taxableIncome = Math.max(0, taxableIncome - standardDeduction);

        let tax = 0;
        // New Slabs  onwards I made a mistake of using fy 23-24 so keep this in mind my future self 
        if (taxableIncome > 1500000) {
            tax += (taxableIncome - 1500000) * 0.30 + 150000;
        } else if (taxableIncome > 1200000) {
            tax += (taxableIncome - 1200000) * 0.20 + 90000;
        } else if (taxableIncome > 900000) {
            tax += (taxableIncome - 900000) * 0.15 + 45000;
        } else if (taxableIncome > 600000) {
            tax += (taxableIncome - 600000) * 0.10 + 15000;
        } else if (taxableIncome > 300000) {
            tax += (taxableIncome - 300000) * 0.05;
        }

        if (taxableIncome <= 700000) tax = 0; // Rebate 87A (New)

        const cess = tax * 0.04;
        return { 
            tax: tax + cess, 
            taxableIncome: taxableIncome, 
            deductionsUsed: 0 
        };
    }
}

// --- UI MANAGER 

class App {
    constructor() {
        this.oldRegime = new OldRegime();
        this.newRegime = new NewRegime();
        this.comparisonChart = null;
        this.distributionChart = null;
    }

    resetForm() {
        document.querySelectorAll('input').forEach(i => i.value = '');
        document.getElementById('analysis').classList.add('hidden');
        document.getElementById('advisor').classList.add('hidden');
    }

    analyzeTax() {
        // 1. Gather Data
        const income = document.getElementById('incomeInput').value;
        if(!income) { alert("Please enter your income"); return; }
        
        const payer = new TaxPayer(
            income,
            document.getElementById('inv80c').value,
            document.getElementById('inv80d').value,
            document.getElementById('invNps').value,
            document.getElementById('invHome').value
        );

        // 2. Compute
        const oldRes = this.oldRegime.calculateTax(payer);
        const newRes = this.newRegime.calculateTax(payer);

        // 3. Render Dashboard
        this.renderDashboard(oldRes, newRes, payer);
        this.renderAdvisor(payer);

        // 4. Scroll to results
        document.getElementById('analysis').scrollIntoView({behavior: 'smooth'});
    }

    renderDashboard(oldRes, newRes, payer) {
        // Show Section
        const section = document.getElementById('analysis');
        section.classList.remove('hidden');

        // Determine Winner
        const oldWins = oldRes.tax < newRes.tax;
        const savings = Math.abs(oldRes.tax - newRes.tax);
        const winnerName = oldWins ? "Old Regime" : "New Regime";

        // Update Text
        document.getElementById('displayIncome').innerText = this.newRegime.formatCurrency(payer.getIncome());
        document.getElementById('oldTaxDisplay').innerText = this.newRegime.formatCurrency(oldRes.tax);
        document.getElementById('oldDeductionsDisplay').innerText = this.newRegime.formatCurrency(oldRes.deductionsUsed);
        document.getElementById('newTaxDisplay').innerText = this.newRegime.formatCurrency(newRes.tax);
        document.getElementById('savingsDisplay').innerText = this.newRegime.formatCurrency(savings);

        // Badge Logic
        const badge = document.getElementById('recommendationBadge');
        const badgeText = document.getElementById('recommendationText');
        badgeText.innerText = `Opt for ${winnerName}`;
        if(oldWins) {
            badge.className = "bg-amber-100 text-amber-800 px-4 py-2 rounded-full font-bold text-sm border border-amber-200 flex items-center gap-2 shadow-sm";
        } else {
            badge.className = "bg-emerald-100 text-emerald-800 px-4 py-2 rounded-full font-bold text-sm border border-emerald-200 flex items-center gap-2 shadow-sm";
        }

        // Render Charts
        this.renderCharts(oldRes, newRes, payer, oldWins);
    }

    renderCharts(oldRes, newRes, payer, oldWins) {
        // 1. Bar Chart (Comparison)
        const ctxComp = document.getElementById('comparisonChart').getContext('2d');
        if (this.comparisonChart) this.comparisonChart.destroy();

        this.comparisonChart = new Chart(ctxComp, {
            type: 'bar',
            data: {
                labels: ['Old Regime', 'New Regime'],
                datasets: [{
                    label: 'Tax Liability',
                    data: [oldRes.tax, newRes.tax],
                    backgroundColor: [
                        oldWins ? '#d97706' : '#a8a29e', // Amber if winner, else stone
                        !oldWins ? '#10b981' : '#a8a29e' // Emerald if winner, else stone
                    ],
                    borderRadius: 6,
                    barThickness: 50
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { display: false } },
                    x: { grid: { display: false } }
                }
            }
        });

        // 2.  Chart (Distribution of Money for Winning Regime)
        const ctxDist = document.getElementById('distributionChart').getContext('2d');
        if (this.distributionChart) this.distributionChart.destroy();
        
        const winningTax = oldWins ? oldRes.tax : newRes.tax;
        const takeHome = payer.getIncome() - winningTax;

        this.distributionChart = new Chart(ctxDist, {
            type: 'doughnut',
            data: {
                labels: ['Take Home', 'Tax Paid'],
                datasets: [{
                    data: [takeHome, winningTax],
                    backgroundColor: ['#e7e5e4', oldWins ? '#d97706' : '#10b981'], // Stone 200 vs Winner Color
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: { position: 'bottom' }
                }
            }
        });
    }

    renderAdvisor(payer) {
        const section = document.getElementById('advisor');
        section.classList.remove('hidden');
        const container = document.getElementById('advisorCards');
        container.innerHTML = '';

        // Helper to generate progress bar HTML
        const createCard = (title, current, max, icon, colorClass) => {
            const percent = Math.min(100, (current / max) * 100);
            const gap = max - current;
            
            return `
            <div class="bg-white p-5 rounded-xl border border-stone-200 shadow-sm flex flex-col justify-between h-full">
                <div>
                    <div class="flex justify-between items-center mb-3">
                        <h4 class="font-bold text-stone-700">${title}</h4>
                        <i class="${icon} text-stone-300"></i>
                    </div>
                    <div class="w-full bg-stone-100 rounded-full h-2.5 mb-2">
                        <div class="${colorClass} h-2.5 rounded-full" style="width: ${percent}%"></div>
                    </div>
                    <div class="flex justify-between text-xs text-stone-500 mb-4">
                        <span>Used: ₹${(current/1000).toFixed(1)}k</span>
                        <span>Limit: ₹${(max/1000).toFixed(1)}k</span>
                    </div>
                </div>
                <div class="mt-auto">
                        ${gap > 0 
                        ? `<p class="text-sm text-stone-600">Save tax on <strong class="text-emerald-600">₹${gap.toLocaleString('en-IN')}</strong> more.</p>`
                        : `<p class="text-sm text-emerald-600 font-bold"><i class="fas fa-check"></i> Fully Utilized!</p>`
                        }
                </div>
            </div>
            `;
        };

        // 80C Card
        container.innerHTML += createCard('Section 80C', payer.getInvestment('80C'), 150000, 'fas fa-piggy-bank', 'bg-blue-500');
        
        // 80D Card
        container.innerHTML += createCard('Section 80D (Health)', payer.getInvestment('80D'), 25000, 'fas fa-heartbeat', 'bg-red-500');
        
        // NPS Card
        container.innerHTML += createCard('NPS (80CCD 1B)', payer.getInvestment('NPS'), 50000, 'fas fa-shield-alt', 'bg-purple-500');
    }
}

// Initialize App
const app = new App();
