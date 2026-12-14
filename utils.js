/**
 * @file utils.js
 * @description Contém scripts utilitários centralizados.
 * @version 14.1 (Correção imagem avatar pdf circular e com contorno)
 */
 
// =================================================================================
// MÓDULO CENTRALIZADO: Formatador de Datas
// =================================================================================
const DateFormatter = {
    format(dateInput) {
        if (!dateInput) return '';
        const date = new Date(dateInput);
        const lang = window.currentLang || 'pt';
        const locale = lang === 'pt' ? 'pt-BR' : (lang === 'es' ? 'es-ES' : 'en-US');

        return date.toLocaleDateString(locale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    },
    formatWithLabel(dateInput, translationKey) {
        const lang = window.currentLang || 'pt';
        const trans = (typeof translations !== 'undefined') ? translations[lang] : {};
        const label = trans[translationKey] || '';
        const formattedDate = this.format(dateInput);
        return `${label} ${formattedDate}`;
    }
};

// =================================================================================
// Módulo: Configurações Gerais da Página
// --- ALTERAÇÃO (Bug Fix 2: Data Privacidade) ---
// Garante que updateDates seja chamado de forma confiável após a carga inicial.
// Adicionado log para depuração.
// =================================================================================
const PageSetup = {
    init() {
        // A atualização inicial de datas AGORA É CHAMADA AQUI de forma segura,
        // pois init() só roda depois que os JSONs são carregados.
        this.updateDates();
        this.updateTimelineButtonsText(); // Atualiza botões da timeline também

        // --- NOVO: Inicializa o Observador de Scroll ---
        if (typeof ScrollObserver !== 'undefined') {
            ScrollObserver.init();
        }

        window.pageSetupScript = {
            renderAll: this.updateDates.bind(this),
            updateTimelineButtons: this.updateTimelineButtonsText.bind(this)
        };

        // Continua escutando mudanças de idioma para atualizações futuras
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', () => {
                this.updateDates();
                this.updateTimelineButtonsText();
            });
        }
    },
    updateTimelineButtonsText() {
        document.querySelectorAll('.toggle-details-btn').forEach(button => {
            const item = button.closest('.timeline-item');
            if (!item || typeof translations === 'undefined' || typeof window.currentLang === 'undefined') return;

            const isExpanded = item.classList.contains('expanded');
            const lang = window.currentLang;

            const key = isExpanded ? 'toggle-details-less' : 'toggle-details-more';
            button.textContent = translations[lang][key];
            button.dataset.key = key;
        });
    },
    updateDates() {
        if (typeof translations === 'undefined' || typeof window.currentLang === 'undefined') {
            console.warn("PageSetup.updateDates: translations ou currentLang não definidos ainda.");
            return;
        }
        // console.log("PageSetup.updateDates: Função executada."); // Log reduzido

        // data-updated: data da publicação, gravada por scripts/build.mjs
        const lastModifiedDate = new Date(document.documentElement.dataset.updated || document.lastModified || Date.now());

        const copyrightYearEl = document.getElementById('copyright-year');
        if (copyrightYearEl) {
            copyrightYearEl.textContent = new Date().getFullYear();
        }

        const footerLastUpdatedEl = document.getElementById('last-updated-date');
        if (footerLastUpdatedEl) {
            footerLastUpdatedEl.textContent = DateFormatter.formatWithLabel(lastModifiedDate, 'footer-update-text');
        }

        // Atualização específica para a página de privacidade
        const privacyUpdateEl = document.getElementById('privacy-update-date');
        if (privacyUpdateEl) {
            const formattedDate = DateFormatter.format(lastModifiedDate);
            privacyUpdateEl.textContent = formattedDate;
        } 
    }
};

// =================================================================================
// MÓDULO: Observador de Scroll (Animações ao rolar)
// =================================================================================
const ScrollObserver = {
    observer: null,
    
    init() {
        // Configurações do IntersectionObserver
        const options = {
            root: null, // viewport
            rootMargin: '0px',
            threshold: 0.1 // 10% do elemento visível dispara a ação
        };

        this.observer = new IntersectionObserver(this.handleIntersect, options);

        // Seleciona todos os elementos com a classe .reveal
        const revealElements = document.querySelectorAll('.reveal');
        revealElements.forEach(el => this.observer.observe(el));
    },

    handleIntersect(entries, observer) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Opcional: Parar de observar após animar (melhor performance)
                observer.unobserve(entry.target);
            }
        });
    }
};
// --- FIM ALTERAÇÃO ---

// =================================================================================
// Módulo: Manipulador da Navegação Móvel
// ... (código inalterado) ...
// =================================================================================
const MobileNavHandler = {
    init() {
        const navToggle = document.getElementById('nav-toggle');
        const navLinks = document.querySelectorAll('.nav-col-center a');

        if (!navToggle || !navLinks.length) {
            return;
        }

        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                if (navToggle.checked) {
                    navToggle.checked = false;
                }
            });
        });
    }
};

// =================================================================================
// Módulo: Fundo com Bolhas Flutuantes (Repulsão)
// =================================================================================
const ParticleBackground = {
    canvas: null,
    ctx: null,
    particles: [],
    config: {
        MAX_PARTICLES: 15,           // Número máximo de bolhas grandes e lentas
        PARTICLE_DENSITY: 50000,
        REPULSION_DISTANCE: 250,     // Distância máxima para a repulsão começar
        REPULSION_FORCE: 0.1,       // Força da repulsão (baixa para movimento suave)
        ALPHA: 0.05,                  // Transparência EXATA de 10% para todas as bolhas
        
        // Cores do seu Design System (pega do CSS via JS)
        COLOR_PRIMARY: getComputedStyle(document.documentElement).getPropertyValue('--primary') || '#10b981',
        COLOR_SECONDARY: getComputedStyle(document.documentElement).getPropertyValue('--secondary') || '#3b82f6',
        COLOR_DARK: getComputedStyle(document.documentElement).getPropertyValue('--dark') || '#0f172a',
    },
    
    init() {
        this.canvas = document.getElementById('particle-canvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        
        // Otimização: Adiciona o estilo do canvas no JS para garantir
        this.canvas.style.position = 'fixed';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.zIndex = '-1';
        this.canvas.style.pointerEvents = 'none';

        this.setCanvasSize();
        this.createParticles();

        // Respect "reduce motion" and stop the loop while the tab is hidden
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.running = false;
        this.start();
        document.addEventListener('visibilitychange', () => document.hidden ? this.stop() : this.start());

        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                this.setCanvasSize();
                this.createParticles();
                if (this.reducedMotion) this.drawFrame();
            }, 200);
        });
    },

    start() {
        if (this.reducedMotion) { this.drawFrame(); return; }
        if (this.running) return;
        this.running = true;
        this.lastFrame = 0;
        const loop = (t) => {
            if (!this.running) return;
            // ~30 fps is plenty for slow ambient motion and halves the CPU/GPU cost
            if (t - this.lastFrame >= 33) { this.lastFrame = t; this.animate(); }
            this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
    },

    stop() {
        this.running = false;
        if (this.rafId) cancelAnimationFrame(this.rafId);
    },

    drawFrame() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.particles.forEach(p => p.draw());
        this.ctx.globalAlpha = 1;
    },
    
    setCanvasSize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    },
    
    createParticles() {
        this.particles = [];
        const density = (this.canvas.width * this.canvas.height) / this.config.PARTICLE_DENSITY;
        const particleCount = Math.min(Math.ceil(density), this.config.MAX_PARTICLES);
        
        for (let i = 0; i < particleCount; i++) {
            // Alterna as cores
            const color = (i % 2 === 0) ? this.config.COLOR_PRIMARY : this.config.COLOR_SECONDARY;
            this.particles.push(new Bubble(this.canvas, color));
        }
    },

    repulseParticles() {
        const distSq = this.config.REPULSION_DISTANCE * this.config.REPULSION_DISTANCE;

        for (let a = 0; a < this.particles.length; a++) {
            for (let b = a + 1; b < this.particles.length; b++) {
                const pA = this.particles[a];
                const pB = this.particles[b];
                
                const dx = pA.x - pB.x;
                const dy = pA.y - pB.y;
                const distanceSquared = dx * dx + dy * dy;
                
                // Se estiver dentro da distância de repulsão
                if (distanceSquared < distSq && distanceSquared > 1) { 
                    const distance = Math.sqrt(distanceSquared);
                    
                    // Cálculo da força de repulsão
                    const force = (1 - distance / this.config.REPULSION_DISTANCE) * this.config.REPULSION_FORCE;
                    
                    // Normaliza o vetor (direção)
                    const normalizedX = dx / distance;
                    const normalizedY = dy / distance;
                    
                    // Aplica a força de repulsão (velocidades opostas)
                    pA.dX += normalizedX * force;
                    pA.dY += normalizedY * force;
                    pB.dX -= normalizedX * force;
                    pB.dY -= normalizedY * force;
                }
            }
        }
    },

    animate() {
        // Limpa a tela com uma opacidade baixa para um efeito de "rastro" (trailing)
        this.ctx.fillStyle = this.config.COLOR_DARK; 
        this.ctx.globalAlpha = 0.2; // Opacidade baixa para o rastro/blur
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.globalAlpha = 1; // Restaura a opacidade para o desenho das bolhas

        // The soft "plasma" look comes from radial gradients in Bubble.draw():
        // much cheaper than a canvas blur filter applied to every frame
        this.repulseParticles(); // Aplica a repulsão
        this.particles.forEach(p => p.update()); // Move e desenha
        this.ctx.globalAlpha = 1;
    }
};

class Bubble {
    constructor(canvas, color) {
        this.canvas = canvas;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        
        // Movimento MUITO lento
        this.dX = Math.random() * 0.3 - 0.15; 
        this.dY = Math.random() * 0.3 - 0.15;
        
        // Tamanho maior (Bolhas)
        this.size = Math.random() * 60 + 40; 
        
        this.color = color;
    }
    
    draw() {
        const ctx = this.canvas.getContext('2d');
        const r = this.size * 1.25;
        // soft-edged bubble (radial gradient) instead of a blurred hard circle
        const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r);
        g.addColorStop(0, this.color.trim());
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = ParticleBackground.config.ALPHA * 1.6;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
        ctx.fill();
        
        // A opacidade global é restaurada no loop 'animate'
    }
    
    update() {
        // Limita a velocidade máxima para evitar aceleração infinita pela repulsão
        const maxSpeed = 1.0; 
        this.dX = Math.min(Math.max(this.dX, -maxSpeed), maxSpeed);
        this.dY = Math.min(Math.max(this.dY, -maxSpeed), maxSpeed);
        
        this.x += this.dX;
        this.y += this.dY;
        
        // Lógica de "wrap" (se a bolha sai, ela reentra pelo lado oposto)
        if (this.x > this.canvas.width + this.size) this.x = -this.size;
        if (this.x < -this.size) this.x = this.canvas.width + this.size;
        if (this.y > this.canvas.height + this.size) this.y = -this.size;
        if (this.y < -this.size) this.y = this.canvas.height + this.size;
        
        this.draw();
    }
}

class Particle {
    constructor(canvas) {
        this.canvas = canvas;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.dX = Math.random() * 0.4 - 0.2;
        this.dY = Math.random() * 0.4 - 0.2;
        this.size = Math.random() * 2 + 1;
    }
    draw() {
        const ctx = this.canvas.getContext('2d');
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = ParticleBackground.config.PARTICLE_COLOR;
        ctx.fill();
    }
    update() {
        if (this.x > this.canvas.width || this.x < 0) this.dX = -this.dX;
        if (this.y > this.canvas.height || this.y < 0) this.dY = -this.dY;
        this.x += this.dX;
        this.y += this.dY;
        this.draw();
    }
}

// =================================================================================
// Módulo: Formulário de Contato
// =================================================================================
const ContactForm = {
    form: null,
    statusElement: null,
    fields: ['name', 'email', 'subject', 'message'],
    init() {
        this.form = document.getElementById("contact-form");
        if (!this.form) return;
        this.statusElement = document.getElementById("form-status");
        this.form.addEventListener("submit", this.handleSubmit.bind(this));
    },
    showError(input, message) {
        const formGroup = input.parentElement;
        const errorElement = formGroup.querySelector('.error-message');
        if (errorElement) {
            errorElement.textContent = message;
            errorElement.style.display = 'block';
        }
        input.classList.add('error');
    },
    clearError(input) {
        const formGroup = input.parentElement;
        const errorElement = formGroup.querySelector('.error-message');
        if (errorElement) {
            errorElement.style.display = 'none';
        }
        input.classList.remove('error');
    },
    validate() {
        let isValid = true;
        if (typeof translations === 'undefined' || typeof currentLang === 'undefined') {
            console.error("Variáveis de tradução (translations, currentLang) não encontradas.");
            return false;
        }
        this.fields.forEach(id => {
            const input = document.getElementById(id);
            if (!input) return;
            const isEmailInvalid = (id === 'email' && !/^\S+@\S+\.\S+$/.test(input.value));
            const isEmpty = input.value.trim() === '';
            if (isEmpty || isEmailInvalid) {
                const errorKey = `form-${id}-error`;
                this.showError(input, translations[currentLang][errorKey] || 'Campo inválido.');
                isValid = false;
            } else {
                this.clearError(input);
            }
        });
        return isValid;
    },
    async handleSubmit(event) {
        event.preventDefault();
        if (!this.statusElement) return;
        if (!this.validate()) {
            this.statusElement.textContent = '';
            return;
        }
        this.updateStatus(translations[currentLang].formSending, 'var(--accent)');
        const data = new FormData(event.target);
        try {
            // Netlify Forms: URL-encoded POST; a resposta é HTML, só o status importa
            const response = await fetch('/__forms.html', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams(data).toString()
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            this.handleSuccess();
        } catch (error) {
            console.error("Erro ao enviar formulário:", error);
            this.updateStatus(translations[currentLang].formError, 'var(--error)');
        }
    },
    handleSuccess() {
        this.updateStatus(translations[currentLang].formSuccess, 'var(--primary)');
        this.form.reset();
        this.fields.forEach(id => {
            const input = document.getElementById(id);
            if(input) this.clearError(input);
        });
    },
    updateStatus(message, color) {
        if (this.statusElement) {
            this.statusElement.textContent = message;
            this.statusElement.style.color = color;
        }
    }
};

// =================================================================================
// Módulo: Repositórios do GitHub 
// --- ALTERAÇÃO (CORREÇÃO DO BUG) ---
// Função updateMetaText corrigida para usar string.replace()
// =================================================================================
const GithubReposModule = {
    state: { allRepos: [], filteredRepos: [], showingCount: 0, currentFilter: '' },
    config: {},
    titleCase: (str) => !str ? '' : str.replace(/[-_]/g, ' ').replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()),
    debounce: (fn, wait = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), wait); }; },
    
    createCard(repo) {
        const card = document.createElement('div');
        card.className = 'project-card card';
        card.setAttribute('role', 'listitem');
        
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        
        // the data file stores missing GitHub fields as the string "null"
        const clean = (v) => (v && v !== 'null') ? v : null;
        const lang = window.currentLang || 'pt';
        const ov = repo._ov || {};
        const homepage = clean(ov.url) || clean(repo.homepage);
        // text edited in the admin panel (projects.json) wins over GitHub's
        const description = clean(ov[`description_${lang}`]) || clean(ov.description_pt) || clean(ov.description_en) || clean(repo.description);
        const language = clean(ov.language) || clean(repo.language);
        const title = clean(ov[`title_${lang}`]) || clean(ov.title) || this.titleCase(repo.name);
        const siteUrl = homepage || (repo.has_pages ? `https://tiagoolivoto.github.io/${repo.name}/` : null);
    
        let actionsHtml = '';
        if (siteUrl) actionsHtml += `<a class="link-btn" href="${siteUrl}" target="_blank" rel="noopener" data-key="repo-live-site">${trans['repo-live-site'] || 'Ver Site'}</a>`;
        if (clean(repo.html_url)) actionsHtml += `<a class="link-btn ${siteUrl ? 'secondary' : ''}" href="${repo.html_url}" target="_blank" rel="noopener" data-key="repo-view-repo">${trans['repo-view-repo'] || 'Repositório'}</a>`;

        let languageTag = language ? `<span class="meta-badge language-badge" aria-label="Linguagem">${language}</span>` : '';
    
        const metaBottomHtml = repo.updated_at
            ? `<span class="update-date">${DateFormatter.formatWithLabel(repo.updated_at, 'repo-last-update')}</span>` : '';
        const topics = (ov.topics && ov.topics.length) ? ov.topics : (repo.topics || []);
        const counts = repo._custom ? '' :
            `<span class="meta-badge" aria-label="${repo.stargazers_count} estrelas">⭐ ${repo.stargazers_count}</span>
             <span class="meta-badge" aria-label="${repo.forks_count} forks">🍴 ${repo.forks_count}</span>`;
        if (ov.featured) card.classList.add('is-featured');

        card.innerHTML = `
            <div class="project-top"><h3>${title}</h3>${ov.featured ? `<span class="featured-badge">★ ${trans['project-featured'] || 'Destaque'}</span>` : ''}</div>
            <p class="project-desc">${description || (trans.no_description || 'Sem descrição.')}</p>
            ${topics.length ? `<div class="project-topics">${topics.slice(0, 4).map(t => `<span class="topic-tag">${t}</span>`).join('')}</div>` : ''}
            ${(counts || languageTag) ? `<div class="project-meta">${counts}${languageTag}</div>` : ''}
            ${metaBottomHtml ? `<div class="project-updated">${metaBottomHtml}</div>` : ''}
            <div class="actions">${actionsHtml}</div>`;
        return card;
    },

    // --- CORREÇÃO AQUI ---
    updateMetaText() {
        if (!this.config.metaEl) return;
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        // Usa a chave correta 'showing_repos_template' e replace()
        const template = trans.showing_repos_template || "Exibindo {shown} de {total} repositórios."; 
    },
    // --- FIM CORREÇÃO ---

    // featured projects first (admin panel), then repositories with a description,
    // then by stars, forks and last update
    sortRepos: (arr) => {
        const feat = r => (r._ov && r._ov.featured) ? 1 : 0;
        const hasDesc = r => ((r.description && r.description !== 'null') || (r._ov && (r._ov.description_pt || r._ov.description_en))) ? 1 : 0;
        return [...arr].sort((a, b) => feat(b) - feat(a) || hasDesc(b) - hasDesc(a) ||
            (b.stargazers_count || 0) - (a.stargazers_count || 0) || (b.forks_count || 0) - (a.forks_count || 0) ||
            new Date(b.updated_at || 0) - new Date(a.updated_at || 0));
    },

    // Applies projects.json (edited in admin.html): hides/features/re-describes
    // GitHub repositories and adds projects that are not on GitHub.
    mergeProjects(repos, extra) {
        const overrides = (extra && extra.overrides) || {};
        const out = [];
        (repos || []).forEach(r => {
            const ov = overrides[r.name];
            if (ov && ov.hidden) return;
            out.push(ov ? { ...r, _ov: ov } : r);
        });
        ((extra && extra.custom) || []).forEach(c => {
            out.push({
                name: c.id, html_url: c.repo || null, homepage: c.url || null, language: c.language || null,
                topics: c.topics || [], stargazers_count: 0, forks_count: 0, updated_at: c.date || null,
                description: null, _custom: true, _ov: c
            });
        });
        return out;
    },
    render() {
        if (!this.config.listEl) return;
        this.config.listEl.innerHTML = '';

        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
                      
        const reposToDisplay = this.state.filteredRepos.slice(0, this.state.showingCount);

        if (reposToDisplay.length === 0) {
            this.config.listEl.innerHTML = `<div class="project-card"><p data-key="no_repos_found">${trans.no_repos_found || 'Nenhum repositório encontrado.'}</p></div>`;
        } else {
            reposToDisplay.forEach(repo => this.config.listEl.appendChild(this.createCard(repo)));
        }
        
        if (this.config.clearBtnEl) {
             this.config.clearBtnEl.textContent = trans['clear-btn'] || 'Limpar';
             this.config.clearBtnEl.dataset.key = 'clear-btn'; // Garante que a chave está presente
        }
        if (this.config.loadMoreBtnEl) {
             this.config.loadMoreBtnEl.textContent = trans['show-more'] || 'Mostrar mais';
             this.config.loadMoreBtnEl.dataset.key = 'show-more'; // Garante que a chave está presente
        }

        if (this.config.shownCountEl) {
            const template = trans.showing_repos_template || "Exibindo {shown} de {total}"; 
            this.config.shownCountEl.textContent = template
                .replace("{shown}", reposToDisplay.length)
                .replace("{total}", this.state.filteredRepos.length);
        }

        if (this.config.loadMoreBtnEl) {
            const hasMore = this.state.showingCount < this.state.filteredRepos.length;
            this.config.loadMoreBtnEl.classList.toggle('hidden', !hasMore || this.state.currentFilter.trim() !== '');
        }
    },
    filterAndRender() {
        const filter = this.state.currentFilter.trim().toLowerCase();
        let filtered = this.state.allRepos;
        if (filter) {
            filtered = this.state.allRepos.filter(r =>
                r.name.toLowerCase().includes(filter) || (r.description || '').toLowerCase().includes(filter) ||
                (r.language || '').toLowerCase().includes(filter) || r.topics.some(t => t.toLowerCase().includes(filter))
            );
        }
        this.state.filteredRepos = this.sortRepos(filtered);

        if (this.config.isPaginated && !filter) {
            this.state.showingCount = Math.min(this.config.initialCount, this.state.filteredRepos.length);
        } else {
            // Se houver filtro ou não for paginado, mostra todos os resultados filtrados
            this.state.showingCount = this.state.filteredRepos.length; 
        }

        // --- CORREÇÃO AQUI ---
        // updateMetaText deve ser chamado APÓS calcular filteredRepos
        this.updateMetaText(); 
        // --- FIM CORREÇÃO ---

        this.render();
    },
    reRenderWithCurrentLang() {
        // Atualiza textos estáticos dos controles
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        if (this.config.clearBtnEl) this.config.clearBtnEl.textContent = trans['clear-btn'] || 'Limpar';
        if (this.config.loadMoreBtnEl) this.config.loadMoreBtnEl.textContent = trans['show-more'] || 'Mostrar mais';
        
        // Re-renderiza a lista com base nos filtros atuais
        this.filterAndRender(); 
    },
    init(userConfig) {
        const listEl = document.querySelector(userConfig.listSelector);
        if (!listEl) return;

        this.config = {
            listEl,
            metaEl: document.querySelector(userConfig.metaSelector),
            searchEl: document.querySelector(userConfig.searchSelector),
            clearBtnEl: document.querySelector(userConfig.clearBtnSelector),
            loadMoreBtnEl: document.querySelector(userConfig.loadMoreBtnSelector),
            shownCountEl: document.querySelector(userConfig.shownCountSelector),
            isPaginated: userConfig.isPaginated || false,
            initialCount: userConfig.initialCount || 3,
            incrementCount: userConfig.incrementCount || 3
        };

        this.state.allRepos = window.fallbackData?.githubRepos || [];
        // Chama filterAndRender AQUI para a renderização inicial
        this.filterAndRender();
        // projects.json (admin edits) is optional: render again once it arrives
        fetch('/projects.json', { cache: 'no-cache' })
            .then(r => r.ok ? r.json() : null)
            .then(extra => {
                if (!extra) return;
                this.state.allRepos = this.mergeProjects(window.fallbackData?.githubRepos || [], extra);
                this.filterAndRender();
            })
            .catch(() => {});

        if (this.config.searchEl) this.config.searchEl.addEventListener('input', this.debounce(e => { this.state.currentFilter = e.target.value; this.filterAndRender(); }));
        if (this.config.clearBtnEl) this.config.clearBtnEl.addEventListener('click', () => { if (this.config.searchEl) this.config.searchEl.value = ''; this.state.currentFilter = ''; this.filterAndRender(); if (this.config.searchEl) this.config.searchEl.focus(); });
        if (this.config.loadMoreBtnEl && this.config.isPaginated) this.config.loadMoreBtnEl.addEventListener('click', () => { this.state.showingCount = Math.min(this.state.showingCount + this.config.incrementCount, this.state.filteredRepos.length); this.render(); }); // Render simples aqui é ok
        
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', this.reRenderWithCurrentLang.bind(this));
        }
    }
};

// =================================================================================
// MÓDULO: GOOGLE SCHOLAR E PUBLICAÇÕES (MODO FALLBACK)
// =================================================================================
const scholarScript = (function() {
    'use strict';
    // --- Variáveis e UI cache ---
    const initialPubsToShow = 3;
    const pubsPerLoad = 3;
    let allArticles = [];
    let citationGraphData = [];
    let showingPubsCount = 0;
    let isIndexPage = false;
    let activeYearFilter = null;

    // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
    // A UI agora é um objeto de cache, não um mapa de funções.
    // Será populado no init().
    const UI = {
        citTotal: null,
        citPeriod: null,
        hTotal: null,
        hPeriod: null,
        i10Total: null,
        i10Period: null,
        scholarMetrics: null,
        chartContainer: null,
        pubsGrid: null,
        pubSearchInput: null,
        pubClearBtn: null,
        pubsShownCount: null,
        pubsLoadMoreBtn: null,
    };
    // --- FIM ALTERAÇÃO ---

    const normalizeTitle = (str) => {
        if (!str) return '';
        return str.replace(/<[^>]+>/g, '').toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "").replace(/\s\s+/g, ' ').trim();
    };

    function animateCountUp(el) {
        if (!el) return;
        const target = parseInt(el.dataset.target, 10);
        if (isNaN(target)) {
            el.textContent = el.dataset.target || '0';
            return;
        }
        const duration = 2000;
        const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
        let startTime = null;

        function animationStep(timestamp) {
            if (!startTime) startTime = timestamp;
            const elapsed = timestamp - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easedProgress = easeOutQuint(progress);
            const currentValue = Math.floor(easedProgress * target);
            const loc = window.currentLang === 'pt' ? 'pt-BR' : (window.currentLang === 'es' ? 'es-ES' : 'en-US');
            el.textContent = currentValue.toLocaleString(loc);
            if (progress < 1) {
                requestAnimationFrame(animationStep);
            } else {
                el.textContent = target.toLocaleString(loc);
            }
        }
        requestAnimationFrame(animationStep);
    }

    // The "since" key depends on the language/year of the SerpAPI query
    // (e.g. "since_2020", "desde_2021"): take whatever key is not "all".
    const sinceValue = (obj) => {
        if (!obj) return undefined;
        const key = Object.keys(obj).find(k => k !== 'all');
        return key ? obj[key] : undefined;
    };
    let sinceYear = null;

    function updateSinceLabels() {
        if (!sinceYear) return;
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined')
                      ? translations[currentLang] : {};
        const base = trans['metric-since'] || 'DESDE 2020';
        document.querySelectorAll('[data-key="metric-since"]').forEach(el => {
            el.textContent = /\d{4}/.test(base) ? base.replace(/\d{4}/, sinceYear) : `${base} ${sinceYear}`;
        });
    }

    function setScholarMetrics() {
        if (window.fallbackData?.scholarData?.profile) {
            const { table, graph } = window.fallbackData.scholarData.profile.cited_by;
            const cit = table[0]?.citations, h = table[1]?.h_index, i10 = table[2]?.i10_index;
            UI.citTotal.dataset.target = cit?.all;
            UI.citPeriod.dataset.target = sinceValue(cit);
            UI.hTotal.dataset.target = h?.all;
            UI.hPeriod.dataset.target = sinceValue(h);
            UI.i10Total.dataset.target = i10?.all;
            UI.i10Period.dataset.target = sinceValue(i10);
            const sinceKey = cit ? Object.keys(cit).find(k => k !== 'all') : null;
            sinceYear = sinceKey ? (sinceKey.match(/\d{4}/) || [null])[0] : null;
            updateSinceLabels();
            citationGraphData = graph || [];
        } else {
             console.error("Dados de fallback para métricas não encontrados.");
        }
    }

    function startMetricsAnimation() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        UI.scholarMetrics.forEach(animateCountUp);
        // --- FIM ALTERAÇÃO ---
    }
    
    function renderPublications() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const grid = UI.pubsGrid;
        if (!grid) return;
        // --- FIM ALTERAÇÃO ---
        
        // --- CORREÇÃO DE BUG ---
        // Garante que 'translations' e 'currentLang' existam antes de tentar acessá-los.
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        // --- FIM CORREÇÃO ---
                      
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const searchFilter = (UI.pubSearchInput?.value || '').trim().toLowerCase();
        // --- FIM ALTERAÇÃO ---
        
        let baseList = activeYearFilter ? allArticles.filter(art => art.year === activeYearFilter.toString()) : allArticles;
        const filteredArticles = searchFilter ? baseList.filter(art => normalizeTitle(art.title).includes(searchFilter) || (art.journalTitle || '').toLowerCase().includes(searchFilter) || (art.year || '').includes(searchFilter)) : baseList;

        const articlesToShow = filteredArticles.slice(0, showingPubsCount);
        grid.innerHTML = "";
        if (articlesToShow.length === 0) {
            grid.innerHTML = `<div class="card" style="grid-column: 1 / -1;"><p data-key="no_pubs_found">${trans.no_pubs_found || 'Nenhuma publicação encontrada.'}</p></div>`;
        } else {
            articlesToShow.forEach(art => grid.appendChild(createPublicationCard(art)));
        }
        updatePubsCount(articlesToShow.length, filteredArticles.length);
        updateLoadMoreButton(articlesToShow.length, filteredArticles.length);
    }
    
    function createPublicationCard(art) {
        const card = document.createElement("div");
        card.className = "card publication-card";
        
        // --- CORREÇÃO DE BUG ---
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        // --- FIM CORREÇÃO ---
        
        const citationText = art.cited_by?.value ? `${trans['pub-cited-by'] || 'Citado'} ${art.cited_by.value} ${trans['pub-cited-by-times'] || 'vezes'}` : (trans['pub-no-citation'] || 'Nenhuma citação');
        const publishedText = `${trans['pub-published'] || 'Publicado'}: ${art.year} ${trans['pub-in'] || 'em'} <em>${art.journalTitle || 'N/A'}</em>`;
        const readText = trans['pub-read'] || 'Ler publicação';
        
        const doiHtml = art.doi ? `<div class="publication-doi"><a href="${art.doiLink}" target="_blank" rel="noopener" title="DOI: ${art.doi}"><img src="https://upload.wikimedia.org/wikipedia/commons/1/11/DOI_logo.svg" alt="DOI logo"/></a><a href="${art.doiLink}" target="_blank" rel="noopener">${art.doi}</a></div>` : '';
        const publicationLink = art.doiLink || art.link;
        
        card.innerHTML = `<h3>${art.title.replace(/<[^>]+>/g, '')}</h3> 
            ${doiHtml} 
            <p class="publication-meta">${publishedText}</p>
            <p class="citations">${citationText}</p>
            <a href="${publicationLink}" target="_blank" rel="noopener" class="publication-link" data-key="pub-read">${readText}</a>`;
        return card;
    }

    // ---------------------------------------------------------------------------
    // Citations/publications chart: dependency-free SVG with two aligned panels
    // (citations per year on top, publications per year below, same x axis).
    // Hover shows the values of the year; click filters the publication list.
    // ---------------------------------------------------------------------------
    const niceStep = (max, ticks = 4) => {
        if (max <= 0) return 1;
        const raw = max / ticks;
        const mag = Math.pow(10, Math.floor(Math.log10(raw)));
        const norm = raw / mag;
        const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
        return nice * mag;
    };

    function buildChartData(graphData, articles) {
        const years = {};
        (graphData || []).forEach(g => { years[g.year] = { c: g.citations || 0, p: 0 }; });
        (articles || []).forEach(a => {
            const y = parseInt(a.year, 10);
            if (y && years[y]) years[y].p++;
        });
        return Object.keys(years).map(Number).sort((a, b) => a - b)
            .map(y => ({ year: y, c: years[y].c, p: years[y].p }));
    }

    function renderSvgChart(graphData, articles) {
        const container = UI.chartContainer;
        if (!container) return;
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined')
                      ? translations[currentLang] : {};
        const data = buildChartData(graphData, articles);
        if (!data.length) {
            container.innerHTML = `<p class="chart-empty">${trans['chart-no-data'] || 'Dados para o gráfico não disponíveis.'}</p>`;
            return;
        }
        const locale = currentLang === 'pt' ? 'pt-BR' : (currentLang === 'es' ? 'es-ES' : 'en-US');
        const fmt = v => Number(v).toLocaleString(locale);

        // Drawn at the container's real width (text stays ~12px on phones
        // instead of a 760px drawing scaled down); redrawn on resize.
        const W = Math.round(Math.max(300, Math.min(760, container.clientWidth || 760)));
        const compact = W < 520;
        const padL = compact ? 42 : 52, padR = compact ? 8 : 16;
        const topC = 34, hC = compact ? 150 : 190;  // citations panel
        const topP = topC + hC + 46, hP = compact ? 52 : 64;  // publications panel
        const H = topP + hP + 30;
        const n = data.length, plotW = W - padL - padR, step = plotW / n;
        const bw = Math.min(44, step * 0.64);
        const yearText = y => (step < 42 ? `'${String(y).slice(2)}` : y);
        const maxC = Math.max(...data.map(d => d.c), 1);
        const stepC = niceStep(maxC);
        const topValC = Math.ceil(maxC / stepC) * stepC;
        const maxP = Math.max(...data.map(d => d.p), 1);
        const yC = v => topC + hC - (v / topValC) * hC;
        const yP = v => topP + hP - (v / maxP) * hP;
        const xMid = i => padL + step * i + step / 2;

        let grid = '';
        for (let v = 0; v <= topValC + 1e-9; v += stepC) {
            grid += `<line class="chart-grid" x1="${padL}" x2="${W - padR}" y1="${yC(v)}" y2="${yC(v)}"/>` +
                    `<text class="chart-tick" x="${padL - 8}" y="${yC(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
        }
        grid += `<line class="chart-axis" x1="${padL}" x2="${W - padR}" y1="${topP + hP}" y2="${topP + hP}"/>`;

        let bars = '';
        data.forEach((d, i) => {
            const x = xMid(i) - bw / 2;
            const hc = Math.max(1, topC + hC - yC(d.c));
            const hp = Math.max(d.p ? 2 : 0, topP + hP - yP(d.p));
            const active = activeYearFilter === d.year ? ' is-active' : '';
            bars += `<g class="chart-year${active}" data-year="${d.year}" tabindex="0" role="button"
                        aria-label="${d.year}: ${fmt(d.c)} ${trans['chart-hover-citations'] || 'citações'}, ${d.p} ${trans['chart-hover-pubs'] || 'publicações'}">
                <rect class="chart-hit" x="${padL + step * i}" y="${topC - 10}" width="${step}" height="${H - topC}"/>
                <rect class="chart-bar-c" x="${x}" y="${topC + hC - hc}" width="${bw}" height="${hc}" rx="4"/>
                <rect class="chart-bar-p" x="${x}" y="${topP + hP - hp}" width="${bw}" height="${hp}" rx="3"/>
                ${d.p ? `<text class="chart-value" x="${xMid(i)}" y="${topP + hP - hp - 6}" text-anchor="middle">${d.p}</text>` : ''}
                <text class="chart-year-label" x="${xMid(i)}" y="${topP + hP + 20}" text-anchor="middle">${yearText(d.year)}</text>
            </g>`;
        });
        // direct label on the most recent citation bar
        const last = data[data.length - 1];
        const lastLabel = `<text class="chart-value chart-value-strong" x="${xMid(n - 1)}" y="${yC(last.c) - 8}" text-anchor="middle">${fmt(last.c)}</text>`;

        const titleC = trans['chart-citations-per-year'] || 'Citações por ano';
        const titleP = trans['chart-pubs-per-year'] || 'Publicações por ano';
        const hint = trans['chart-click-hint'] || 'Clique em um ano para filtrar as publicações';

        container.innerHTML = `
            <svg class="scholar-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${titleC}; ${titleP}">
                <text class="chart-panel-title" x="${padL}" y="${topC - 16}">${titleC}</text>
                <text class="chart-panel-title" x="${padL}" y="${topP - 14}">${titleP}</text>
                ${grid}${bars}${lastLabel}
            </svg>
            <div class="chart-tooltip" role="status" aria-live="polite"></div>
            <p class="chart-hint">${hint}</p>`;

        const svg = container.querySelector('svg');
        const tip = container.querySelector('.chart-tooltip');
        const showTip = (g) => {
            const d = data.find(x => x.year === Number(g.dataset.year));
            if (!d) return;
            tip.innerHTML = `<strong>${d.year}</strong><span><i class="dot dot-c"></i>${fmt(d.c)} ${trans['chart-hover-citations'] || 'citações'}</span>` +
                            `<span><i class="dot dot-p"></i>${d.p} ${trans['chart-hover-pubs'] || 'publicações'}</span>`;
            const box = container.getBoundingClientRect();
            const r = g.querySelector('.chart-bar-c').getBoundingClientRect();
            let left = r.left - box.left + r.width / 2;
            left = Math.max(70, Math.min(box.width - 70, left));
            tip.style.left = `${left}px`;
            tip.style.top = `${Math.max(0, r.top - box.top - 12)}px`;
            tip.classList.add('show');
        };
        const hideTip = () => tip.classList.remove('show');
        const select = (g) => {
            const year = Number(g.dataset.year);
            activeYearFilter = (activeYearFilter === year) ? null : year;
            if (UI.pubSearchInput) UI.pubSearchInput.value = '';
            showingPubsCount = initialPubsToShow;
            renderPublications();
            updateFilterUI();
            svg.querySelectorAll('.chart-year').forEach(el =>
                el.classList.toggle('is-active', Number(el.dataset.year) === activeYearFilter));
        };
        svg.querySelectorAll('.chart-year').forEach(g => {
            g.addEventListener('mouseenter', () => showTip(g));
            g.addEventListener('focus', () => showTip(g));
            g.addEventListener('mouseleave', hideTip);
            g.addEventListener('blur', hideTip);
            g.addEventListener('click', () => select(g));
            g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(g); } });
        });
        // grow animation (skipped when the user prefers reduced motion)
        requestAnimationFrame(() => svg.classList.add('is-drawn'));

        if (!container.dataset.resizeBound) {
            container.dataset.resizeBound = '1';
            let lastW = container.clientWidth, timer;
            window.addEventListener('resize', () => {
                clearTimeout(timer);
                timer = setTimeout(() => {
                    if (Math.abs(container.clientWidth - lastW) < 24) return;
                    lastW = container.clientWidth;
                    renderSvgChart(citationGraphData, allArticles);
                    container.querySelector('svg')?.classList.add('is-drawn');
                }, 200);
            });
        }
    }
    function renderInteractiveChart(graphData, articles) {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const container = UI.chartContainer;
        // --- FIM ALTERAÇÃO ---
        if (!container) return;
        renderSvgChart(graphData, articles);
    }
    
    function updateFilterUI() {
        const controlsContainer = document.querySelector('#publicacoes .controls');
        if (!controlsContainer) return;
        let filterChip = document.getElementById('year-filter-chip');
        if (activeYearFilter) {
            if (!filterChip) {
                filterChip = document.createElement('div');
                filterChip.id = 'year-filter-chip';
                filterChip.style.cssText = 'background: var(--primary); color: var(--dark); padding: 8px 12px; border-radius: 20px; font-size: 0.9rem; display: flex; align-items: center; gap: 8px; margin-top: 10px;';
                controlsContainer.appendChild(filterChip);
            }
            filterChip.innerHTML = `<span>${translations[currentLang].filtering_by || 'Filtrando por'}: ${activeYearFilter}</span><button style="background:none;border:none;color:var(--dark);font-size:1.2rem;cursor:pointer;line-height:1;">&times;</button>`;
            filterChip.querySelector('button').onclick = () => {
                activeYearFilter = null;
                showingPubsCount = initialPubsToShow;
                renderPublications();
                updateFilterUI();
            };
        } else {
            if (filterChip) filterChip.remove();
        }
        // keep the chart highlight in sync with the year filter
        document.querySelectorAll('.scholar-chart .chart-year').forEach(el =>
            el.classList.toggle('is-active', Number(el.dataset.year) === activeYearFilter));
    }

    // VERSÃO CORRIGIDA (Opção 1: Corrigindo o JS)
    function updatePubsCount(count, total) {
        const metaEl = UI.pubsShownCount; 
        if (!metaEl) return;
    
        const lang = window.currentLang;
        const trans = (typeof translations !== 'undefined' && typeof lang !== 'undefined') 
                      ? translations[lang] 
                      : {};
        
        // Usando a chave que você definiu
        const template = trans['showing_pubs_template']; 
    
        if (template && typeof template === 'string') {
            metaEl.innerHTML = template
                // CORREÇÃO:
                // Substitui {shown} (que está no seu JSON) pela variável count (que vem do JS)
                .replace('{shown}', count) 
                .replace('{total}', total)
                .replace('{link_all}', ''); 
        } else {
            console.error("A chave 'showing_pubs_template' não foi encontrada.");
            metaEl.innerHTML = `Exibindo ${count} de ${total}`;
        }
    }
    
    function updateLoadMoreButton(shown, total) {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const loadMoreBtn = UI.pubsLoadMoreBtn;
        // --- FIM ALTERAÇÃO ---
        if (loadMoreBtn) {
            const hasMore = shown < total;
            const trans = translations[currentLang] || {};
            loadMoreBtn.style.display = hasMore ? 'inline-block' : 'none';
            loadMoreBtn.textContent = trans['show-more'] || 'Ver mais';
        }
    }
    
    function attachEventListeners() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const searchInput = UI.pubSearchInput;
        // --- FIM ALTERAÇÃO ---
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                showingPubsCount = initialPubsToShow;
                renderPublications();
            });
        }
        
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const clearBtn = UI.pubClearBtn;
        // --- FIM ALTERAÇÃO ---
        if (clearBtn && searchInput) {
            clearBtn.addEventListener('click', () => { 
                searchInput.value = '';
                showingPubsCount = initialPubsToShow;
                if (activeYearFilter) {
                    activeYearFilter = null;
                    updateFilterUI();
                }
                renderPublications(); 
            });
        }
        
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const loadMoreBtn = UI.pubsLoadMoreBtn;
        // --- FIM ALTERAÇÃO ---
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => { 
                // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
                const searchFilter = (UI.pubSearchInput?.value || '').trim().toLowerCase();
                // --- FIM ALTERAÇÃO ---
                let baseList = activeYearFilter ? allArticles.filter(art => art.year === activeYearFilter.toString()) : allArticles;
                const filteredTotal = searchFilter ? baseList.filter(art => normalizeTitle(art.title).includes(searchFilter) || (art.journalTitle || '').toLowerCase().includes(searchFilter) || (art.year || '').includes(searchFilter)).length : baseList.length;

                showingPubsCount = Math.min(showingPubsCount + pubsPerLoad, filteredTotal);
                renderPublications(); 
            });
        }
    }

    function reRenderWithCurrentLang() {
        const trans = translations[currentLang] || {};
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const clearBtn = UI.pubClearBtn;
        // --- FIM ALTERAÇÃO ---
        if (clearBtn) clearBtn.textContent = trans['clear-btn'] || 'Limpar';
        updateSinceLabels();
        // re-format the metric numbers for the new locale (6.119 -> 6,119)
        if (UI.scholarMetrics) {
            const loc = currentLang === 'pt' ? 'pt-BR' : (currentLang === 'es' ? 'es-ES' : 'en-US');
            UI.scholarMetrics.forEach(el => {
                const v = parseInt(el.dataset.target, 10);
                if (!isNaN(v)) el.textContent = v.toLocaleString(loc);
            });
        }

        if (isIndexPage && citationGraphData.length) {
            renderInteractiveChart(citationGraphData, allArticles);
        }
        
        renderPublications();
        updateFilterUI(); 
    }

    function init() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        // Popula o objeto UI com os elementos do DOM
        UI.citTotal = document.getElementById("cit-total");
        UI.citPeriod = document.getElementById("cit-period");
        UI.hTotal = document.getElementById("h-total");
        UI.hPeriod = document.getElementById("h-period");
        UI.i10Total = document.getElementById("i10-total");
        UI.i10Period = document.getElementById("i10-period");
        UI.scholarMetrics = document.querySelectorAll('.scholar-metrics .metric-value, .scholar-metrics .metric-value-period');
        UI.chartContainer = document.getElementById('interactive-scholar-chart-container');
        UI.pubsGrid = document.getElementById("publicacoes-grid");
        UI.pubSearchInput = document.getElementById('publication-search');
        UI.pubClearBtn = document.getElementById('publication-clear-btn');
        UI.pubsShownCount = document.getElementById('pubs-shown-count');
        UI.pubsLoadMoreBtn = document.getElementById('pubs-toggle-more');

        const grid = UI.pubsGrid; // Usa a referência cacheada
        // --- FIM ALTERAÇÃO ---
        
        if (!grid) return;

        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        isIndexPage = !!UI.chartContainer; // Usa a referência cacheada
        // --- FIM ALTERAÇÃO ---
        
        allArticles = window.fallbackData?.scholarData?.articles || [];
        showingPubsCount = isIndexPage ? initialPubsToShow : allArticles.length;
        
        attachEventListeners();
        renderPublications();

        if (isIndexPage) {
            const metricsCard = document.querySelector('.scholar-summary-card');
            if (metricsCard) {
                const metricsObserver = new IntersectionObserver((entries, observer) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            setScholarMetrics();
                            startMetricsAnimation();
                            renderInteractiveChart(citationGraphData, allArticles);
                            observer.unobserve(entry.target);
                        }
                    });
                }, { threshold: 0.1 });
                metricsObserver.observe(metricsCard);
            } else {
                setScholarMetrics();
                startMetricsAnimation();
                renderInteractiveChart(citationGraphData, allArticles);
            }
        }
        
        // --- ALTERAÇÃO (Sugestão 2: Pub/Sub) ---
        // Módulo se inscreve no evento ao invés de expor uma global
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', reRenderWithCurrentLang);
        }
        // window.scholarScript = { renderAll: reRenderWithCurrentLang }; // REMOVIDO
        // --- FIM ALTERAÇÃO ---
    }
    
    return { 
        init, 
        renderAll: reRenderWithCurrentLang, // Mantido para referência interna se necessário
        allArticles: () => allArticles
    };
})();


// =================================================================================
// Módulo: Copiar para a Área de Transferência
// =================================================================================
const ClipboardCopier = {
    init() {
        const emailToCopy = 'tiago.olivoto@ufsc.br';

        // delegated: the footer is injected asynchronously, so its link may not exist yet
        document.addEventListener('click', (event) => {
            const trigger = event.target.closest('#copy-email-link, #copy-email-footer');
            if (!trigger) return;
            event.preventDefault();
            this.copyToClipboard(emailToCopy);
        });
    },

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            const successMessage = (typeof translations !== 'undefined' && translations[currentLang]?.emailCopied)
                ? translations[currentLang].emailCopied
                : 'E-mail copiado para a área de transferência!';
            this.showToast(successMessage);
        }).catch(err => {
            console.error('Falha ao copiar o texto: ', err);
            const errorMessage = (typeof translations !== 'undefined' && translations[currentLang]?.emailCopyFailed)
                ? translations[currentLang].emailCopyFailed
                : 'Falha ao copiar e-mail.';
            this.showToast(errorMessage, true);
        });
    },

    showToast(message, isError = false) {
        const toast = document.getElementById('toast-notification');
        if (toast) {
            toast.textContent = message;
            toast.style.backgroundColor = isError ? 'var(--error)' : 'var(--primary)';
            toast.classList.add('show');
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => { toast.style.backgroundColor = ''; }, 500);
            }, 3000);
        }
    }
};

// =================================================================================
// MÓDULO DE TRADUÇÃO E ESTADO GLOBAL
// --- ALTERAÇÃO: Modificado para carregar ambos JSONs com Promise.all ---
// =================================================================================

// ... (código inalterado)

// =================================================================================
// MÓDULO DE TRADUÇÃO E ESTADO GLOBAL
// =================================================================================

const LanguageManager = {
    currentLang: 'pt',
    _events: {},
    emitter: {
        on: (event, callback) => {
            if (!LanguageManager._events[event]) LanguageManager._events[event] = [];
            LanguageManager._events[event].push(callback);
        },
        emit: (event, data) => {
            if (!LanguageManager._events[event]) return;
            LanguageManager._events[event].forEach(callback => callback(data));
        }
    },

    /**
     * Ponto de entrada do módulo.
     * Carrega translations.json e fallback-data.json, depois inicializa o resto.
     */
    init() {
        console.log("LanguageManager.init: Iniciando carregamento de JSONs...");

        // Expõe o listener do emitter imediatamente
        window.AppEvents = { on: this.emitter.on.bind(this.emitter) };

        // CORREÇÃO FINAL: Buscar JSONs diretamente da raiz (sem caminhos relativos ou absolutos)
        Promise.all([
            fetch('/translations.json').then(response => {
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status} ao buscar translations.json`);
                return response.json();
            }),
            fetch('/fallback-data.json').then(response => {
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status} ao buscar fallback-data.json`);
                return response.json();
            })
        ])
        .then(([translationsData, fallbackData]) => {
            console.log("LanguageManager.init: JSONs carregados com sucesso.");
            window.translations = translationsData; // Armazena traduções globalmente
            window.fallbackData = fallbackData;      // Armazena fallback data globalmente

            // 1. Define o idioma inicial (dispara evento 'languageChanged')
            // Nas páginas geradas por scripts/build.mjs o idioma é o do endereço (data-lang).
            const browserLang = ['pt', 'en', 'es'].find(l => navigator.language.startsWith(l)) || 'pt';
            const initialLang = document.documentElement.dataset.lang || localStorage.getItem('lang') || browserLang;
            this.setLanguage(initialLang);

            // 2. Inicializa os componentes da página AGORA que os dados estão prontos
            initializePageComponents();

        })
        .catch(error => {
            // The page already contains the Portuguese text, so keep it usable
            // (static content stays visible) instead of replacing the whole body.
            console.error("Falha ao carregar translations.json/fallback-data.json:", error);
            document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
        });
    },
    
    subtitleState: {
        timeout: null,
        index: 0,
        charIndex: 0,
        isDeleting: false,
    },

    /**
     * Alterna o idioma no seletor de idioma simples (PT <-> EN).
     * Se você tiver um seletor mais complexo, este método deve ser ajustado.
     * ATENÇÃO: Se o switcher no HTML tem 3 estados (PT, EN, ES), o HTML deve chamar setLanguage('es').
     */
    toggleLanguage() {
        // Alterna entre os 3 idiomas de forma cíclica (PT -> EN -> ES -> PT)
        const availableLangs = ['pt', 'en', 'es'];
        const currentIndex = availableLangs.indexOf(this.currentLang);
        const nextIndex = (currentIndex + 1) % availableLangs.length;
        const newLang = availableLangs[nextIndex];
        this.setLanguage(newLang);
    },

    setLanguage(lang) {
        if (!translations || !translations[lang]) {
            console.warn(`setLanguage: Traduções para '${lang}' não encontradas.`);
            return;
        }

        // 1. Define o estado global e o atributo da página
        this.currentLang = lang;
        window.currentLang = lang;  
        // Define o atributo lang com o locale correto
        document.documentElement.lang = lang === 'pt' ? 'pt-BR' : (lang === 'en' ? 'en-US' : 'es');
        localStorage.setItem('lang', lang); // Salva a preferência de idioma

        // 2. Atualiza títulos da página e navegação (já prontos nas páginas geradas)
        if (!document.documentElement.dataset.lang) this._updatePageTitles(lang);

        // 3. Atualiza todos os elementos de conteúdo com base nos atributos `data-key`
        this._updateTextContent(lang);

        // 4. Atualiza a UI do seletor de idioma
        this._updateLanguageSwitcherUI(lang);

        // 5. Reinicia a animação do subtítulo
        this._restartSubtitleAnimation();
        
        // 6. Notifica outros módulos para se atualizarem com o novo idioma
        this._notifyOtherScripts();
        
        if (window.pageSetupScript && typeof window.pageSetupScript.updateTimelineButtons === 'function') {
            window.pageSetupScript.updateTimelineButtons();
        }
    },
    
    // ... (função typeAndEraseSubtitle inalterada) ...
    typeAndEraseSubtitle() {
        const subtitleEl = document.getElementById('subtitle');
        if (!subtitleEl) return;

        clearTimeout(this.subtitleState.timeout);

        const phrases = [
            translations[this.currentLang]['subtitle-1'],
            translations[this.currentLang]['subtitle-2'],
            translations[this.currentLang]['subtitle-3'],
            translations[this.currentLang]['subtitle-4']
        ].filter(Boolean); 

        if (phrases.length === 0) return;

        const state = this.subtitleState;
        const currentPhrase = phrases[state.index];
        let typeSpeed = 100;

        if (state.isDeleting) {
            state.charIndex--;
        } else {
            state.charIndex++;
        }

        subtitleEl.innerHTML = currentPhrase.substring(0, state.charIndex);

        if (!state.isDeleting && state.charIndex === currentPhrase.length) {
            state.isDeleting = true;
            typeSpeed = 2000; 
        } else if (state.isDeleting && state.charIndex === 0) {
            state.isDeleting = false;
            state.index = (state.index + 1) % phrases.length;
            typeSpeed = 500; 
        }

        state.timeout = setTimeout(() => this.typeAndEraseSubtitle(), typeSpeed);
    },

    // --- Métodos Privados Auxiliares ---
    _updatePageTitles(lang) {
        const bodyId = document.body.id || '';
        let pageTitleKey = 'page-title'; 
        let navTitleKey = '';

        if (bodyId.includes('projects')) {
            pageTitleKey = 'projects-page-title';
            navTitleKey = 'nav-title-projects';
        } else if (bodyId.includes('publications')) {
            pageTitleKey = 'publications-page-title';
            navTitleKey = 'nav-title-publications';
        } else if (bodyId.includes('privacy')) {
            pageTitleKey = 'privacy-page-title';
            navTitleKey = 'nav-title-privacy';
        }

        document.title = translations[lang][pageTitleKey] || 'Página';
        
        const navTitleEl = document.querySelector('.nav-title');
        if (navTitleEl && navTitleKey) {
            navTitleEl.textContent = translations[lang][navTitleKey];
        }
    },

    _updateTextContent(lang) {
        document.querySelectorAll('[data-key]').forEach(el => {
            const key = el.dataset.key;
            const translation = translations[lang][key];
            if (translation) el.innerHTML = translation;
        });

        document.querySelectorAll('[data-key-placeholder]').forEach(el => {
            el.placeholder = translations[lang][el.dataset.keyPlaceholder] || '';
        });
        document.querySelectorAll('[data-key-title]').forEach(el => {
            el.title = translations[lang][el.dataset.keyTitle] || '';
        });
        document.querySelectorAll('[data-key-aria-label]').forEach(el => {
            el.setAttribute('aria-label', translations[lang][el.dataset.keyAriaLabel] || '');
        });
    },

    /**
     * ATUALIZADA para dar suporte a PT/EN/ES no switcher.
     * Assume que os elementos do switcher são: .lang-pt, .lang-en, .lang-es
     */
    _updateLanguageSwitcherUI(lang) {
        document.querySelectorAll('.lang-switcher, .lang-switch-fixed, .lang-switch').forEach(button => {
            const ptEl = button.querySelector('.lang-pt');
            const enEl = button.querySelector('.lang-en');
            const esEl = button.querySelector('.lang-es');

            if (ptEl) ptEl.classList.toggle('active', lang === 'pt');
            if (enEl) enEl.classList.toggle('active', lang === 'en');
            // NOVO:
            if (esEl) esEl.classList.toggle('active', lang === 'es');
        });
    },

    _restartSubtitleAnimation() {
        if (document.getElementById('subtitle')) {
            clearTimeout(this.subtitleState.timeout);
            this.subtitleState.index = 0;
            this.subtitleState.charIndex = 0;
            this.subtitleState.isDeleting = false;
            this.typeAndEraseSubtitle();
        }
    },
    
    _notifyOtherScripts() {
        // Dispara o evento global. Módulos inscritos irão reagir.
        this.emitter.emit('languageChanged', this.currentLang);
    }
};

// Expor globalmente a função de alternância para ser usada no HTML (ex: onclick)
window.toggleLanguage = () => LanguageManager.toggleLanguage();
window.toggleTheme = () => ThemeManager.toggleTheme(); 
// Seletor de idioma: cada idioma tem seu endereço, informado no <link rel="alternate">.
// O cookie nf_lang faz o Netlify abrir a página inicial no idioma escolhido.
window.setLanguage = (lang) => {
    const current = document.documentElement.dataset.lang;
    if (!current) return LanguageManager.setLanguage(lang);
    document.cookie = `nf_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
    if (lang === current) return;
    const alt = document.querySelector(`link[rel="alternate"][hreflang^="${lang}"]`);
    if (alt) location.href = new URL(alt.href).pathname + location.hash;
};
// Re-applies the current language to content inserted later (e.g. the footer)
window.applyTranslations = (root = document) => {
    if (typeof translations === 'undefined' || !window.currentLang) return;
    const t = translations[window.currentLang] || {};
    root.querySelectorAll('[data-key]').forEach(el => { if (t[el.dataset.key]) el.innerHTML = t[el.dataset.key]; });
    root.querySelectorAll('[data-key-title]').forEach(el => { if (t[el.dataset.keyTitle]) el.title = t[el.dataset.keyTitle]; });
    root.querySelectorAll('[data-key-aria-label]').forEach(el => { if (t[el.dataset.keyAriaLabel]) el.setAttribute('aria-label', t[el.dataset.keyAriaLabel]); });
    root.querySelectorAll('[data-key-placeholder]').forEach(el => { if (t[el.dataset.keyPlaceholder]) el.placeholder = t[el.dataset.keyPlaceholder]; });
    if (window.pageSetupScript) window.pageSetupScript.renderAll();
};

// ... (Restante do código inalterado, como App, initializePageComponents, e DOMContentLoaded) ...

// =================================================================================
// MÓDULO PRINCIPAL DA APLICAÇÃO (UI & Interações)
// =================================================================================

const App = {
    UI: { // Cache para elementos do DOM
        nav: null,
        header: null,
        body: null,
        backToTopButton: null,
        timeline: null,
        copyEmailLink: null,
        toast: null
    },

    init() {
        console.log("App.init: Cacheando DOM e configurando listeners...");
        this._cacheDOMElements();
        this._initSetup();
    },

    _cacheDOMElements() {
        this.UI.nav = document.querySelector('nav');
        this.UI.header = document.querySelector('header');
        this.UI.body = document.body;
        this.UI.backToTopButton = document.querySelector('.back-to-top');
        this.UI.timeline = document.querySelector('.timeline');
        this.UI.copyEmailLink = document.getElementById('copy-email-link');
        this.UI.toast = document.getElementById('toast-notification');
    },

    _initSetup() {
        this._setupObservers();
        this._setupEventListeners();
    },

    // --- Configuração de Observadores (Animações de Scroll) ---
    _setupObservers() {
        this._setupRevealObserver();
        this._setupSkillObserver();
        this._setupNavObserver();
        this._setupStaggerEffect();
    },

    _setupRevealObserver() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) entry.target.classList.add('visible');
            });
        }, { threshold: 0.1 });
        document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    },

    _setupSkillObserver() {
        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    const level = entry.target.dataset.level;
                    const bar = entry.target.querySelector('.skill-bar');
                    if (bar && level) {
                        bar.style.setProperty('--proficiency-level', level);
                    }
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        document.querySelectorAll('.skill-item').forEach(el => observer.observe(el));
    },

    _setupNavObserver() {
        const sections = document.querySelectorAll('main > section[id]');
        const navLinks = document.querySelectorAll('nav .nav-link');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    navLinks.forEach(link => {
                        link.classList.remove('active');
                        if (link.getAttribute('href') === `#${id}`) {
                            link.classList.add('active');
                        }
                    });
                }
            });
        }, { rootMargin: '-40% 0px -60% 0px' });
        sections.forEach(section => observer.observe(section));
    },

    _setupStaggerEffect() {
        document.querySelectorAll('.stagger-children').forEach(container => {
            container.querySelectorAll('.reveal, .skill-item').forEach((child, index) => {
                child.style.setProperty('--stagger-index', index);
            });
        });
    },

    // --- Configuração de Listeners de Eventos ---
    _setupEventListeners() {
        window.addEventListener('scroll', this._handleScroll.bind(this), { passive: true });
        this.UI.body.addEventListener('mousemove', this._handleCardHover.bind(this));

        if (this.UI.timeline) {
            this.UI.timeline.addEventListener('click', this._handleTimelineToggle.bind(this));
        }
        // e-mail copy is handled by ClipboardCopier (a second listener here showed two toasts)
    },

    // --- Manipuladores de Eventos (Handlers) ---
    _handleScroll() {
        const scrollY = window.scrollY;
        
        if (this.UI.nav) {
            const isScrolled = this.UI.header 
                ? scrollY > this.UI.header.offsetHeight - 100 
                : scrollY > 50;
            this.UI.nav.classList.toggle('scrolled', isScrolled);
            if (this.UI.header) this.UI.body.classList.toggle('scrolled', isScrolled);
        }

        if (this.UI.backToTopButton) {
            this.UI.backToTopButton.classList.toggle('visible', scrollY > 300);
        }
    },

    _handleCardHover(event) {
        const card = event.target.closest('.card');
        if (card) {
            const rect = card.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            card.style.setProperty('--mouse-x', `${x}px`);
            card.style.setProperty('--mouse-y', `${y}px`);
        }
    },

    _handleTimelineToggle(event) {
        const button = event.target.closest('.toggle-details-btn');
        if (!button) return;

        const item = button.closest('.timeline-item');
        item.classList.toggle('expanded');

        const lang = LanguageManager.currentLang;
        const moreText = translations[lang]['toggle-details-more'] || 'Ver mais';
        const lessText = translations[lang]['toggle-details-less'] || 'Ver menos';
        
        button.textContent = item.classList.contains('expanded') ? lessText : moreText;

        const details = item.querySelector('.timeline-details');
        if (item.classList.contains('expanded') && details.dataset.key) {
            details.innerHTML = translations[lang][details.dataset.key] || '';
        }
    },

    _handleEmailCopy(event) {
        event.preventDefault();
        const emailToCopy = 'tiago.olivoto@ufsc.br';
        navigator.clipboard.writeText(emailToCopy)
            .then(() => this.showToast(`Email: ${emailToCopy} copiado!`))
            .catch(err => {
                console.error('Falha ao copiar email: ', err);
                this.showToast('Falha ao copiar o email.');
            });
    },

    // --- Funções Utilitárias ---
    showToast(message) {
        if (this.UI.toast) {
            this.UI.toast.textContent = message;
            this.UI.toast.classList.add('show');
            setTimeout(() => this.UI.toast.classList.remove('show'), 3000);
        }
    },
};

// =================================================================================
// Inicialização Centralizada dos Módulos
// --- ALTERAÇÃO: Simplificada, chamada após carregamento dos JSONs ---
// =================================================================================
// =================================================================================
// Módulo: Números de destaque no topo (citações, índice h, publicações, repositórios)
// Valores lidos do fallback-data.json; o HTML já traz valores estáticos como reserva.
// =================================================================================
const HeroStats = {
    init() {
        const box = document.querySelector('.hero-stats');
        const fd = window.fallbackData;
        if (!box || !fd) return;
        const table = fd.scholarData?.profile?.cited_by?.table || [];
        const values = {
            citations: table[0]?.citations?.all,
            hindex: table[1]?.h_index?.all,
            pubs: (fd.scholarData?.articles || []).length || undefined,
            repos: (fd.githubRepos || []).length || undefined
        };
        this.values = values;
        this.render();
        if (window.AppEvents) window.AppEvents.on('languageChanged', () => this.render());
    },
    render() {
        const locale = window.currentLang === 'pt' ? 'pt-BR' : (window.currentLang === 'es' ? 'es-ES' : 'en-US');
        document.querySelectorAll('.hero-stats [data-stat]').forEach(el => {
            const v = this.values?.[el.dataset.stat];
            if (v !== undefined && v !== null) el.textContent = Number(v).toLocaleString(locale);
        });
    }
};

function initializePageComponents() {
    console.log("initializePageComponents: Iniciando módulos..."); // Log para depuração
    HeroStats.init();
    
    // Inicializações de módulos que NÃO dependem do HTML específico (ex: Contato, Navegação)
    ParticleBackground.init();
    MobileNavHandler.init();
    PageSetup.init(); // Reage ao evento 'languageChanged' para a primeira atualização
    ClipboardCopier.init();
    ContactForm.init();
    
    // Módulos que precisam de dados de fallback ou DOM específico
    scholarScript.init();
    App.init(); // App gerencia UI geral, observers, etc.

    // >>> CHAMADA DO NOVO MÓDULO DE POSTS <<<
    // Chama o PostsModule APÓS os JSONs estarem carregados (garantido por esta função)
    if (window.PostsModule) {
        window.PostsModule.init();
    }
    // >>> FIM DA CHAMADA DO MÓDULO DE POSTS <<<

    // Inicializa GithubReposModule SE o elemento existir (Módulo de Projetos)
    if (document.getElementById('projects-list')) {
        GithubReposModule.init({
            listSelector: '#projects-list',
            metaSelector: '#projects-meta',
            searchSelector: '#project-search',
            clearBtnSelector: '#clear-btn',
            // Passa o seletor condicionalmente, se o botão 'Mostrar mais' existir
            loadMoreBtnSelector: document.getElementById('toggle-more') ? '#toggle-more' : undefined,
            shownCountSelector: '#shown-count',
            isPaginated: !!document.getElementById('toggle-more'),
            initialCount: 4, // Mantido 4, conforme seu código
            incrementCount: 4 // Mantido 4, conforme seu código
        });
    }
    
    console.log("initializePageComponents: Módulos inicializados."); // Log para depuração
}

// --- ALTERAÇÃO: Função removida, lógica integrada no LanguageManager.init ---
// function waitForFallbackDataAndInitialize() { /* ... REMOVIDO ... */ }
// --- FIM ALTERAÇÃO ---

// =================================================================================
// PONTO DE ENTRADA PRINCIPAL
// --- ALTERAÇÃO: Apenas chama LanguageManager.init que agora orquestra tudo ---
// =================================================================================
document.addEventListener('DOMContentLoaded', () => {
    console.log("DOMContentLoaded: Evento disparado. Iniciando LanguageManager...");
    LanguageManager.init(); // LanguageManager agora carrega JSONs e chama initializePageComponents
    ThemeManager.loadTheme(); // CARREGA O TEMA PRIMEIRO PARA EVITAR FLASH DE CONTEÚDO SEM ESTILO
});
// --- CARROSEL ---
document.addEventListener('DOMContentLoaded', function() {
  const carousels = document.querySelectorAll('.carousel');
  carousels.forEach(function(carousel) {
    const ul = carousel.querySelector('ul');
    const slides = carousel.querySelectorAll('ul li');
    const nextButton = carousel.querySelector('.next');
    const prevButton = carousel.querySelector('.prev');
    const bullets = carousel.querySelectorAll('ol li a');

    let currentSlide = 0;
    const totalSlides = slides.length;
    const duration = parseInt(carousel.getAttribute('duration')) || 7000;

    const updateCarousel = (index) => {
      ul.scrollTo({ left: slides[index].offsetLeft - ul.offsetLeft, behavior: 'smooth' });
      bullets.forEach((bullet, i) => {
        bullet.classList.toggle('active', i === index);
        bullet.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    };

    const nextSlide = () => {
      currentSlide = (currentSlide + 1) % totalSlides;
      updateCarousel(currentSlide);
    };

    const prevSlide = () => {
      currentSlide = (currentSlide - 1 + totalSlides) % totalSlides;
      updateCarousel(currentSlide);
    };

    nextButton.addEventListener('click', nextSlide);
    prevButton.addEventListener('click', prevSlide);

    bullets.forEach((bullet, index) => {
      bullet.addEventListener('click', (e) => {
        e.preventDefault();
        currentSlide = index;
        updateCarousel(currentSlide);
      });
    });

    // Autoplay: paused on hover/focus, while off-screen or with the tab hidden,
    // and disabled when the user prefers reduced motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let paused = false, inView = false;
    carousel.addEventListener('mouseenter', () => { paused = true; });
    carousel.addEventListener('mouseleave', () => { paused = false; });
    carousel.addEventListener('focusin', () => { paused = true; });
    carousel.addEventListener('focusout', () => { paused = false; });
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; }, { threshold: 0.3 }).observe(carousel);
    setInterval(() => { if (!paused && inView && !document.hidden) nextSlide(); }, duration);
  });
});

// =================================================================================
// Módulo: Gerenciador de Tema (Claro/Escuro)
// =================================================================================
const ThemeManager = {
    toggleTheme() {
        const isLight = document.body.classList.toggle('light-mode');
        const theme = isLight ? 'light' : 'dark';
        
        // Salva a preferência no localStorage
        localStorage.setItem('theme', theme);
        
        // Atualiza o ícone
        this._updateIcon(theme);
    },

    loadTheme() {
        const savedTheme = localStorage.getItem('theme');
        const systemPreference = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
        
        // Determina o tema a ser usado
        const themeToApply = savedTheme || systemPreference;
        
        if (themeToApply === 'light') {
            document.body.classList.add('light-mode');
        }
        
        this._updateIcon(themeToApply);
    },
    
    _updateIcon(theme) {
        // every theme button (fixed one on the hero and the one inside the nav)
        const btns = document.querySelectorAll('.theme-toggle-btn');
        if (!btns.length) return;

        // Ícones SVG para Lua (tema escuro) e Sol (tema claro)
        const moonIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 3a9 9 0 109 9c0-.66-.06-1.32-.18-1.95A9.09 9.09 0 0112 3z" /></svg>`;
        const sunIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zm4.258.75a.75.75 0 01.111.968l-1.5 2.5a.75.75 0 01-1.299-.75l1.5-2.5a.75.75 0 01.968-.111zM18 10.5a.75.75 0 01.75.75h2.25a.75.75 0 010 1.5H18.75a.75.75 0 01-.75-.75v-2.25zM12 18a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V18.75a.75.75 0 01.75-.75zm-4.258.75a.75.75 0 01-.968.111l-1.5 2.5a.75.75 0 01-.111.968l1.5-2.5a.75.75 0 01.75-.111zM6.75 12a.75.75 0 01-.75-.75H3.75a.75.75 0 010-1.5H6a.75.75 0 01.75.75v1.5zm-4.258-.75a.75.75 0 01-.111-.968l1.5-2.5a.75.75 0 011.299.75l-1.5 2.5a.75.75 0 01-.968.111zM12 9a3 3 0 100 6 3 3 0 000-6z" /></svg>`;
        
        const icon = document.body.classList.contains('light-mode') ? moonIcon : sunIcon;
        btns.forEach(btn => { btn.innerHTML = icon; });
    }
};
